import { Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middlewares/auth';
import { RealtimeEvents } from '../websocket/socketServer';

export class StockController {
  public static async restock(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { productId, quantity, costPrice, notes } = req.body;

      if (!productId || quantity === undefined || parseFloat(quantity) <= 0) {
        return res.status(400).json({ error: 'Valid productId and positive quantity are required' });
      }

      const qty = parseFloat(quantity);
      const product = await prisma.product.findFirst({
        where: { id: productId, orgId },
      });

      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const newStock = product.currentStock + qty;

      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.product.update({
          where: { id: productId },
          data: {
            currentStock: newStock,
            costPrice: costPrice !== undefined ? parseFloat(costPrice) : product.costPrice,
          },
        });

        const log = await tx.stockLog.create({
          data: {
            orgId,
            productId,
            changeType: 'RESTOCK',
            quantityChanged: qty,
            remainingStock: newStock,
            notes: notes || 'Supplier Restock',
          },
        });

        return { updated, log };
      });

      RealtimeEvents.notifyStockUpdated(orgId, {
        productId,
        currentStock: newStock,
        changeType: 'RESTOCK',
      });

      return res.json({
        message: `Successfully restocked ${qty} ${product.unit}`,
        product: result.updated,
        log: result.log,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async adjustStock(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { productId, newStockQuantity, reason, notes } = req.body;

      if (!productId || newStockQuantity === undefined) {
        return res.status(400).json({ error: 'productId and newStockQuantity are required' });
      }

      const product = await prisma.product.findFirst({
        where: { id: productId, orgId },
      });

      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const targetStock = Math.max(0, parseFloat(newStockQuantity));
      const difference = targetStock - product.currentStock;

      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.product.update({
          where: { id: productId },
          data: { currentStock: targetStock },
        });

        const log = await tx.stockLog.create({
          data: {
            orgId,
            productId,
            changeType: reason || 'ADJUSTMENT',
            quantityChanged: difference,
            remainingStock: targetStock,
            notes: notes || `Manual stock adjustment (${difference >= 0 ? '+' : ''}${difference})`,
          },
        });

        return { updated, log };
      });

      RealtimeEvents.notifyStockUpdated(orgId, {
        productId,
        currentStock: targetStock,
        changeType: 'ADJUSTMENT',
      });

      return res.json({
        message: 'Stock adjusted successfully',
        product: result.updated,
        log: result.log,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getLogs(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { productId, limit = 50 } = req.query;

      const where: any = { orgId };
      if (productId && typeof productId === 'string') {
        where.productId = productId;
      }

      const logs = await prisma.stockLog.findMany({
        where,
        include: { product: { select: { name: true, sku: true, unit: true } } },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string, 10),
      });

      return res.json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getLowStockAlerts(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;

      const products = await prisma.product.findMany({
        where: { orgId, isActive: true },
        orderBy: { currentStock: 'asc' },
      });

      const lowStockProducts = products.filter((p) => p.currentStock <= p.lowStockThreshold);

      return res.json({
        count: lowStockProducts.length,
        products: lowStockProducts,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}
