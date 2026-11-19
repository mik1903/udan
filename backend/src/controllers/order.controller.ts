import { Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middlewares/auth';
import { RealtimeEvents } from '../websocket/socketServer';

export class OrderController {
  public static async createOrder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const userId = req.user!.userId;
      const {
        items,
        discount = 0.0,
        paymentMode = 'CASH', // CASH | UPI
        assignedUpiId,
        putOnHold = false,
        holdNote,
      } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Order must contain at least one item' });
      }

      // Fetch products to ensure price consistency and stock availability
      const productIds = items.map((i: any) => i.productId);
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, orgId, isActive: true },
      });

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      let subtotal = 0;
      let totalTax = 0;
      const processedItems: Array<{
        productId: string;
        productName: string;
        quantity: number;
        unitPrice: number;
        taxRate: number;
        totalPrice: number;
      }> = [];

      for (const item of items) {
        const prod = productMap.get(item.productId);
        if (!prod) {
          return res.status(400).json({ error: `Product ID ${item.productId} not found` });
        }

        const qty = parseFloat(item.quantity) || 1;
        const lineTotal = prod.sellingPrice * qty;
        const lineTax = (lineTotal * prod.taxRate) / 100;

        subtotal += lineTotal;
        totalTax += lineTax;

        processedItems.push({
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitPrice: prod.sellingPrice,
          taxRate: prod.taxRate,
          totalPrice: lineTotal,
        });
      }

      const totalAmount = Math.max(0, subtotal + totalTax - parseFloat(discount));

      // Generate human-readable order number
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const countToday = await prisma.order.count({
        where: {
          orgId,
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
        },
      });
      const orderNumber = `ORD-${todayStr}-${(countToday + 1).toString().padStart(4, '0')}`;

      // Handle UPI account selection
      let upiAccount = null;
      let dynamicUpiUri: string | null = null;

      if (paymentMode === 'UPI') {
        if (assignedUpiId) {
          upiAccount = await prisma.upiAccount.findFirst({
            where: { id: assignedUpiId, orgId, isActive: true },
          });
        }

        // If no UPI ID passed, grab the default or first active one
        if (!upiAccount) {
          upiAccount = await prisma.upiAccount.findFirst({
            where: { orgId, isActive: true },
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
          });
        }

        if (upiAccount) {
          // Standard NPCI dynamic UPI string
          const payeeNameEncoded = encodeURIComponent(upiAccount.payeeName);
          const noteEncoded = encodeURIComponent(`Bill ${orderNumber}`);
          dynamicUpiUri = `upi://pay?pa=${upiAccount.upiId}&pn=${payeeNameEncoded}&am=${totalAmount.toFixed(
            2
          )}&tr=${orderNumber}&cu=INR&tn=${noteEncoded}`;
        }
      }

      // Determine initial status
      let initialStatus = 'PENDING';
      let paidAt: Date | null = null;

      if (paymentMode === 'CASH') {
        initialStatus = 'PAID';
        paidAt = new Date();
      } else if (putOnHold) {
        initialStatus = 'HOLD';
      }

      // Execute order creation in a database transaction
      const order = await prisma.$transaction(async (tx) => {
        const createdOrder = await tx.order.create({
          data: {
            orgId,
            orderNumber,
            createdById: userId,
            subtotal,
            taxAmount: totalTax,
            discount: parseFloat(discount),
            totalAmount,
            paymentMode,
            paymentStatus: initialStatus,
            assignedUpiId: upiAccount?.id || null,
            paidAt,
            holdNote: holdNote || null,
            items: {
              create: processedItems.map((pi) => ({
                productId: pi.productId,
                productName: pi.productName,
                quantity: pi.quantity,
                unitPrice: pi.unitPrice,
                taxRate: pi.taxRate,
                totalPrice: pi.totalPrice,
              })),
            },
          },
          include: {
            items: true,
            assignedUpi: true,
            createdBy: { select: { id: true, name: true } },
          },
        });

        // If CASH, deduct inventory immediately
        if (paymentMode === 'CASH') {
          for (const pi of processedItems) {
            const currentProd = productMap.get(pi.productId);
            if (currentProd) {
              const newStock = Math.max(0, currentProd.currentStock - pi.quantity);
              await tx.product.update({
                where: { id: pi.productId },
                data: { currentStock: newStock },
              });

              await tx.stockLog.create({
                data: {
                  orgId,
                  productId: pi.productId,
                  changeType: 'SALE',
                  quantityChanged: -pi.quantity,
                  remainingStock: newStock,
                  notes: `Order #${orderNumber} (Cash)`,
                },
              });
            }
          }
        }

        return createdOrder;
      });

      // Broadcast to all shop devices
      if (initialStatus === 'HOLD') {
        RealtimeEvents.notifyOrderHeld(orgId, order);
      } else {
        RealtimeEvents.notifyOrderCreated(orgId, order);
      }

      if (paymentMode === 'CASH') {
        RealtimeEvents.notifyStockUpdated(orgId, {
          productId: 'bulk',
          currentStock: 0,
          changeType: 'SALE',
        });
      }

      return res.status(201).json({
        message:
          initialStatus === 'PAID'
            ? 'Bill created & paid successfully'
            : initialStatus === 'HOLD'
            ? 'Order placed on HOLD in background'
            : 'Order created, awaiting payment',
        order: {
          ...order,
          dynamicUpiUri,
        },
      });
    } catch (err: any) {
      console.error('[OrderController.createOrder] Error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  public static async holdOrder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;
      const { note } = req.body;

      const order = await prisma.order.findFirst({
        where: { id, orgId, paymentStatus: 'PENDING' },
      });

      if (!order) {
        return res.status(404).json({ error: 'Pending order not found' });
      }

      const updated = await prisma.order.update({
        where: { id },
        data: {
          paymentStatus: 'HOLD',
          holdNote: note || 'Held by cashier',
        },
        include: { items: true, assignedUpi: true, createdBy: { select: { id: true, name: true } } },
      });

      RealtimeEvents.notifyOrderHeld(orgId, updated);
      return res.json({ message: 'Order put on hold in background', order: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async listOrders(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { status, limit = 50 } = req.query;

      const where: any = { orgId };
      if (status && typeof status === 'string') {
        where.paymentStatus = status;
      }

      const orders = await prisma.order.findMany({
        where,
        include: {
          items: true,
          assignedUpi: true,
          createdBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string, 10),
      });

      // Enrich orders with dynamic UPI URI for fast QR presentation
      const defaultUpi = await prisma.upiAccount.findFirst({
        where: { orgId, isActive: true },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });

      const enriched = orders.map((o) => {
        const upi = o.assignedUpi || defaultUpi;
        let dynamicUpiUri: string | null = null;
        if (upi) {
          const payeeNameEncoded = encodeURIComponent(upi.payeeName);
          const noteEncoded = encodeURIComponent(`Bill ${o.orderNumber}`);
          dynamicUpiUri = `upi://pay?pa=${upi.upiId}&pn=${payeeNameEncoded}&am=${o.totalAmount.toFixed(
            2
          )}&tr=${o.orderNumber}&cu=INR&tn=${noteEncoded}`;
        }
        return {
          ...o,
          dynamicUpiUri,
        };
      });

      return res.json({ orders: enriched });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getOrderById(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const order = await prisma.order.findFirst({
        where: { id, orgId },
        include: {
          items: true,
          assignedUpi: true,
          createdBy: { select: { id: true, name: true } },
          paymentLogs: true,
        },
      });

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      let dynamicUpiUri = null;
      if (order.assignedUpi) {
        const payeeNameEncoded = encodeURIComponent(order.assignedUpi.payeeName);
        const noteEncoded = encodeURIComponent(`Bill ${order.orderNumber}`);
        dynamicUpiUri = `upi://pay?pa=${order.assignedUpi.upiId}&pn=${payeeNameEncoded}&am=${order.totalAmount.toFixed(
          2
        )}&tr=${order.orderNumber}&cu=INR&tn=${noteEncoded}`;
      }

      return res.json({ order: { ...order, dynamicUpiUri } });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async cancelOrder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const order = await prisma.order.findFirst({
        where: { id, orgId, paymentStatus: { in: ['PENDING', 'HOLD'] } },
        include: { items: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Pending or held order not found' });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const ord = await tx.order.update({
          where: { id },
          data: { paymentStatus: 'CANCELLED' },
        });

        for (const item of order.items) {
          if (item.productId && item.quantity > 0) {
            const product = await tx.product.findUnique({
              where: { id: item.productId },
            });
            if (product) {
              const newStock = product.currentStock + item.quantity;
              await tx.product.update({
                where: { id: item.productId },
                data: { currentStock: newStock },
              });

              await tx.stockLog.create({
                data: {
                  orgId,
                  productId: item.productId,
                  changeType: 'RETURN',
                  quantityChanged: item.quantity,
                  remainingStock: newStock,
                  notes: `Restored stock from cancelled order #${order.orderNumber}`,
                },
              });
            }
          }
        }

        return ord;
      });

      RealtimeEvents.notifyOrderCancelled(orgId, updated);

      return res.json({ message: 'Order cancelled and stock restored', order: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async deleteOrder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const order = await prisma.order.findFirst({
        where: { id, orgId },
        include: { items: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.paymentStatus === 'DELETED') {
        return res.json({ message: 'Order is already in Trash', order });
      }

      const shouldRestoreStock = order.paymentStatus !== 'CANCELLED';

      const backupData = JSON.stringify({
        origStatus: order.paymentStatus,
        deletedAt: new Date().toISOString(),
        prevHoldNote: order.holdNote || null,
        stockRestored: shouldRestoreStock,
      });

      const updated = await prisma.$transaction(async (tx) => {
        const ord = await tx.order.update({
          where: { id },
          data: {
            paymentStatus: 'DELETED',
            holdNote: `DELETED_BACKUP:${backupData}`,
          },
        });

        if (shouldRestoreStock) {
          for (const item of order.items) {
            if (item.productId && item.quantity > 0) {
              const product = await tx.product.findUnique({
                where: { id: item.productId },
              });
              if (product) {
                const newStock = product.currentStock + item.quantity;
                await tx.product.update({
                  where: { id: item.productId },
                  data: { currentStock: newStock },
                });

                await tx.stockLog.create({
                  data: {
                    orgId,
                    productId: item.productId,
                    changeType: 'RETURN',
                    quantityChanged: item.quantity,
                    remainingStock: newStock,
                    notes: `Restored stock from deleted order #${order.orderNumber}`,
                  },
                });

                RealtimeEvents.notifyStockUpdated(orgId, {
                  productId: item.productId,
                  currentStock: newStock,
                  changeType: 'RETURN',
                });
              }
            }
          }
        }

        return ord;
      });

      RealtimeEvents.notifyOrderDeleted(orgId, updated);
      return res.json({ message: 'Order moved to Trash and stock restored', order: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async restoreOrder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const order = await prisma.order.findFirst({
        where: { id, orgId, paymentStatus: 'DELETED' },
        include: { items: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Deleted order not found' });
      }

      let restoreStatus = 'PAID';
      let prevHoldNote: string | null = null;
      let stockWasRestored = true;

      if (order.holdNote && order.holdNote.startsWith('DELETED_BACKUP:')) {
        try {
          const parsed = JSON.parse(order.holdNote.replace('DELETED_BACKUP:', ''));
          restoreStatus = parsed.origStatus || 'PAID';
          prevHoldNote = parsed.prevHoldNote || null;
          if (parsed.stockRestored !== undefined) {
            stockWasRestored = parsed.stockRestored;
          } else {
            stockWasRestored = restoreStatus !== 'CANCELLED';
          }
        } catch {
          restoreStatus = 'PAID';
          stockWasRestored = true;
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const ord = await tx.order.update({
          where: { id },
          data: {
            paymentStatus: restoreStatus,
            holdNote: prevHoldNote,
          },
        });

        if (stockWasRestored && restoreStatus !== 'CANCELLED') {
          for (const item of order.items) {
            if (item.productId && item.quantity > 0) {
              const product = await tx.product.findUnique({
                where: { id: item.productId },
              });
              if (product) {
                const newStock = Math.max(0, product.currentStock - item.quantity);
                await tx.product.update({
                  where: { id: item.productId },
                  data: { currentStock: newStock },
                });

                await tx.stockLog.create({
                  data: {
                    orgId,
                    productId: item.productId,
                    changeType: 'SALE',
                    quantityChanged: -item.quantity,
                    remainingStock: newStock,
                    notes: `Re-deducted stock from restored order #${order.orderNumber}`,
                  },
                });

                RealtimeEvents.notifyStockUpdated(orgId, {
                  productId: item.productId,
                  currentStock: newStock,
                  changeType: 'SALE',
                });
              }
            }
          }
        }

        return ord;
      });

      RealtimeEvents.notifyOrderRestored(orgId, updated);
      return res.json({ message: 'Order restored successfully and stock adjusted', order: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}
