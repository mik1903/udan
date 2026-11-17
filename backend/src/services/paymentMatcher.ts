import { prisma } from '../prisma';
import { RealtimeEvents } from '../websocket/socketServer';

export interface ParsedPayment {
  amount: number;
  utr?: string;
  senderName?: string;
  receiverUpi?: string;
  rawText: string;
}

export class PaymentMatcherService {
  /**
   * Parse incoming raw notification text or SMS from Indian Banks / UPI apps
   */
  public static parseNotificationText(text: string): ParsedPayment {
    let amount = 0;
    let utr: string | undefined;
    let senderName: string | undefined;

    // 1. Regex to extract amount (handles ₹, Rs., Rs, INR)
    // Matches: ₹100, ₹ 100.50, Rs. 100, Rs 100.00, INR 100
    const amountRegex = /(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i;
    const amountMatch = text.match(amountRegex);
    if (amountMatch && amountMatch[1]) {
      const cleanNum = amountMatch[1].replace(/,/g, '');
      amount = parseFloat(cleanNum);
    }

    // 2. Regex to extract 12-digit UTR / UPI Reference Number
    // Matches: Ref: 432109876543, UTR: 432109876543, UPI/432109876543, Ref no 432109876543
    const utrRegex = /(?:UPI\/|Ref(?:\s*no)?:?\s*|UTR:?\s*|Ref:\s*)(\d{12})/i;
    const utrMatch = text.match(utrRegex);
    if (utrMatch && utrMatch[1]) {
      utr = utrMatch[1];
    } else {
      // Fallback: search for any standalone 12-digit sequence
      const standalone12Digit = text.match(/\b\d{12}\b/);
      if (standalone12Digit) {
        utr = standalone12Digit[0];
      }
    }

    // 3. Regex to extract sender name if present ("from Rahul Kumar" or "by UPI/4321.../Rahul...")
    const senderRegex = /(?:from|by)\s+([A-Za-z\s]+?)(?:\s+(?:via|on|ref|\(|$))/i;
    const senderMatch = text.match(senderRegex);
    if (senderMatch && senderMatch[1] && senderMatch[1].trim().length > 1) {
      senderName = senderMatch[1].trim();
    }

    return {
      amount,
      utr,
      senderName,
      rawText: text,
    };
  }

  /**
   * Match an incoming payment with active PENDING or HOLD orders
   */
  public static async processIncomingPayment(
    orgId: string,
    parsed: ParsedPayment,
    source: string = 'ANDROID_LISTENER'
  ) {
    if (!parsed.amount || parsed.amount <= 0) {
      throw new Error('Valid payment amount could not be extracted');
    }

    // Check if duplicate payment log already exists with this UTR (to prevent double processing)
    if (parsed.utr) {
      const existing = await prisma.paymentLog.findFirst({
        where: {
          orgId,
          utr: parsed.utr,
          isMatched: true,
        },
      });
      if (existing) {
        console.log(`[PaymentMatcher] Duplicate UTR ignored: ${parsed.utr}`);
        return { matched: false, reason: 'Duplicate UTR already processed', paymentLog: existing };
      }
    }

    // For active checkout (PENDING): 45 mins; for parked tickets (HOLD): 24 hours
    const pendingCutoff = new Date(Date.now() - 45 * 60 * 1000);
    const holdCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const candidateOrders = await prisma.order.findMany({
      where: {
        orgId,
        paymentMode: 'UPI',
        totalAmount: parsed.amount,
        OR: [
          { paymentStatus: 'PENDING', createdAt: { gte: pendingCutoff } },
          { paymentStatus: 'HOLD', createdAt: { gte: holdCutoff } },
        ],
      },
      include: {
        items: {
          include: { product: true },
        },
        assignedUpi: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (candidateOrders.length === 0) {
      // No order currently waiting for this amount. Save unattached PaymentLog for cashier manual lookup
      const orphanPayment = await prisma.paymentLog.create({
        data: {
          orgId,
          amount: parsed.amount,
          utr: parsed.utr,
          senderName: parsed.senderName,
          receiverUpi: parsed.receiverUpi,
          rawNotification: parsed.rawText,
          source,
          isMatched: false,
        },
      });

      console.log(`[PaymentMatcher] No pending order found for amount ₹${parsed.amount}. Logged orphan.`);
      RealtimeEvents.notifyPaymentReceived(orgId, orphanPayment);
      return { matched: false, reason: 'No pending order matches this amount', paymentLog: orphanPayment };
    }

    // Best candidate: matching assigned UPI ID if available, otherwise most recent pending order
    let targetOrder = candidateOrders[0];
    if (parsed.receiverUpi) {
      const upiMatched = candidateOrders.find(
        (o) => o.assignedUpi?.upiId.toLowerCase() === parsed.receiverUpi?.toLowerCase()
      );
      if (upiMatched) {
        targetOrder = upiMatched;
      }
    }

    // Atomic transaction: Update Order, Deduct Inventory, Update UPI account daily total, Record Payment
    const result = await prisma.$transaction(async (tx) => {
      // 1. Mark Order as PAID
      const updatedOrder = await tx.order.update({
        where: { id: targetOrder.id },
        data: {
          paymentStatus: 'PAID',
          paidAt: new Date(),
          paymentReference: parsed.utr || 'UPI-VERIFIED',
        },
        include: {
          items: true,
          assignedUpi: true,
          createdBy: { select: { id: true, name: true } },
        },
      });

      // 2. Deduct inventory for each item
      for (const item of targetOrder.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (product) {
          const newStock = Math.max(0, product.currentStock - item.quantity);
          await tx.product.update({
            where: { id: product.id },
            data: { currentStock: newStock },
          });

          await tx.stockLog.create({
            data: {
              orgId,
              productId: product.id,
              changeType: 'SALE',
              quantityChanged: -item.quantity,
              remainingStock: newStock,
              notes: `Order #${targetOrder.orderNumber} (UPI Paid)`,
            },
          });
        }
      }

      // 3. Update UPI Account received balance
      let updatedUpiAccount = null;
      if (targetOrder.assignedUpiId) {
        updatedUpiAccount = await tx.upiAccount.update({
          where: { id: targetOrder.assignedUpiId },
          data: {
            currentDayReceived: { increment: parsed.amount },
          },
        });
      }

      // 4. Create PaymentLog linked to this order
      const paymentLog = await tx.paymentLog.create({
        data: {
          orgId,
          orderId: targetOrder.id,
          amount: parsed.amount,
          utr: parsed.utr,
          senderName: parsed.senderName,
          receiverUpi: parsed.receiverUpi || targetOrder.assignedUpi?.upiId,
          rawNotification: parsed.rawText,
          source,
          isMatched: true,
        },
      });

      return { updatedOrder, paymentLog, updatedUpiAccount };
    });

    console.log(`[PaymentMatcher] Successfully matched Order #${result.updatedOrder.orderNumber} with payment ₹${parsed.amount}!`);

    // 5. Broadcast real-time event to ALL connected devices
    RealtimeEvents.notifyPaymentConfirmed(orgId, {
      order: result.updatedOrder,
      paymentLog: result.paymentLog,
    });

    RealtimeEvents.notifyStockUpdated(orgId, {
      productId: 'bulk',
      currentStock: 0,
      changeType: 'SALE',
    });

    if (result.updatedUpiAccount) {
      RealtimeEvents.notifyUpiUpdated(orgId, result.updatedUpiAccount);
    }

    return { matched: true, order: result.updatedOrder, paymentLog: result.paymentLog };
  }
}
