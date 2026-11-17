import { Request, Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middlewares/auth';
import { PaymentMatcherService } from '../services/paymentMatcher';

export class PaymentController {
  /**
   * Android Notification / SMS Listener webhook
   * Can be authenticated via JWT or an Org API Key
   */
  public static async syncFromAndroidListener(req: Request, res: Response) {
    try {
      const authUser = (req as AuthRequest).user;
      const orgId = req.body.orgId || authUser?.orgId;
      const rawText = req.body.rawText || req.body.notificationText;
      const { source = 'ANDROID_LISTENER', amount, utr, receiverUpi } = req.body;

      if (!orgId) {
        return res.status(400).json({ error: 'orgId is required (or provide Authorization Bearer token)' });
      }

      let parsedPayload = {
        amount: amount !== undefined ? parseFloat(amount) : 0,
        utr: utr || undefined,
        receiverUpi: receiverUpi || undefined,
        rawText: rawText || `Direct sync of amount ${amount}`,
      };

      // If raw notification text was sent, parse it with regex
      if (rawText && (!amount || amount <= 0)) {
        const parsed = PaymentMatcherService.parseNotificationText(rawText);
        parsedPayload = {
          amount: parsed.amount,
          utr: parsed.utr || utr,
          receiverUpi: receiverUpi || parsed.receiverUpi,
          rawText: rawText,
        };
      }

      if (!parsedPayload.amount || parsedPayload.amount <= 0) {
        return res.status(400).json({
          error: 'Could not detect payment amount from notification text',
          rawText,
        });
      }

      const matchResult = await PaymentMatcherService.processIncomingPayment(
        orgId,
        parsedPayload,
        source
      );

      return res.json({
        success: true,
        matched: matchResult.matched,
        order: matchResult.order,
        paymentLog: matchResult.paymentLog,
      });
    } catch (err: any) {
      console.error('[PaymentController.syncFromAndroidListener] Error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Simulator endpoint to test the payment detection & multi-device sync
   */
  public static async simulateIncomingPayment(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { text, amount, utr, receiverUpi } = req.body;

      const randomUtr = utr || Math.floor(100000000000 + Math.random() * 900000000000).toString();
      const sampleText =
        text ||
        `Received ₹${parseFloat(amount || 100).toFixed(2)} on PhonePe via UPI (Ref: ${randomUtr})`;

      const parsed = PaymentMatcherService.parseNotificationText(sampleText);
      if (amount) {
        parsed.amount = parseFloat(amount);
      }
      if (!parsed.utr) {
        parsed.utr = randomUtr;
      }
      if (receiverUpi) {
        parsed.receiverUpi = receiverUpi;
      }

      const matchResult = await PaymentMatcherService.processIncomingPayment(
        orgId,
        parsed,
        'SIMULATION'
      );

      return res.json({
        simulated: true,
        parsed,
        matched: matchResult.matched,
        order: matchResult.order,
        paymentLog: matchResult.paymentLog,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async listLogs(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { limit = 50 } = req.query;

      const logs = await prisma.paymentLog.findMany({
        where: { orgId },
        include: { order: { select: { orderNumber: true, totalAmount: true } } },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string, 10),
      });

      return res.json({ paymentLogs: logs });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async manualMatch(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { orderId, utr } = req.body;

      if (!orderId) {
        return res.status(400).json({ error: 'orderId is required' });
      }

      const order = await prisma.order.findFirst({
        where: { id: orderId, orgId, paymentStatus: { in: ['PENDING', 'HOLD'] } },
        include: { items: true, assignedUpi: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Pending order not found' });
      }

      const result = await PaymentMatcherService.processIncomingPayment(
        orgId,
        {
          amount: order.totalAmount,
          utr: utr || `MANUAL-${Date.now()}`,
          rawText: `Cashier manually verified order #${order.orderNumber}`,
          receiverUpi: order.assignedUpi?.upiId,
        },
        'MANUAL_VERIFY'
      );

      return res.json({ message: 'Order manually verified and marked as PAID', result });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}
