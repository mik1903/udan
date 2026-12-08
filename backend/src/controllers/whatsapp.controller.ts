import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth';
import { WhatsAppManager, normalizeWhatsAppDigits } from '../services/whatsappManager';
import { WhatsAppAutomationService } from '../services/whatsappAutomations';

const settingsSchema = z.object({
  ownerWhatsappPhone: z.string().max(25).nullable().optional(),
  autoInvoiceOnPaid: z.boolean().optional(),
  autoLowStockAlert: z.boolean().optional(),
  autoZReportDaily: z.boolean().optional(),
  autoHoldOrderReminder: z.boolean().optional(),
  holdReminderHours: z.number().int().min(1).max(720).optional(),
  dailyReportTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export class WhatsAppController {
  public static async getStatus(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const status = await WhatsAppManager.getStatus(orgId);
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to fetch WhatsApp status' });
    }
  }

  public static async startConnect(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { pairingPhone, fresh } = req.body || {};

      if (pairingPhone) {
        const digits = normalizeWhatsAppDigits(String(pairingPhone));
        if (digits.length < 10 || digits.length > 15) {
          return res.status(400).json({ error: 'Enter a valid 10-digit mobile number with optional country code.' });
        }
      }

      const status = await WhatsAppManager.startSession(orgId, {
        pairingPhone: pairingPhone ? String(pairingPhone) : undefined,
        fresh: Boolean(fresh),
      });
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Could not start WhatsApp pairing session' });
    }
  }

  public static async disconnect(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const status = await WhatsAppManager.disconnect(orgId);
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Could not disconnect WhatsApp' });
    }
  }

  public static async updateSettings(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const parsed = settingsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid automation settings payload' });
      }
      const status = await WhatsAppManager.updateSettings(orgId, parsed.data);
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to save WhatsApp settings' });
    }
  }

  public static async sendTest(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const status = await WhatsAppManager.getStatus(orgId);
      const targetPhone = req.body?.phone || status.ownerWhatsappPhone || status.phoneNumber;

      if (!targetPhone) {
        return res.status(400).json({ error: 'Provide a phone number or link WhatsApp first.' });
      }

      const storeName = req.body?.storeName || 'Udan POS';
      const log = await WhatsAppManager.sendMessage(orgId, {
        recipientPhone: String(targetPhone),
        message: `✅ *Udan POS WhatsApp Connected!*\n\nAutomated receipts, low-stock alerts, and day-end Z-Reports are now active for *${storeName}*.`,
        triggerType: 'TEST',
        referenceId: `test-${Date.now()}`,
      });
      return res.json({ log });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to send test message' });
    }
  }

  public static async getLogs(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 30;
      const logs = await WhatsAppManager.getMessageLogs(orgId, isNaN(limit) ? 30 : limit);
      return res.json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to load message logs' });
    }
  }

  public static async retryLog(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;
      const log = await WhatsAppManager.retryLog(orgId, id);
      return res.json({ log });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to retry message' });
    }
  }

  public static async triggerInvoice(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { order, organization, force, overridePhone } = req.body || {};
      if (!order || !order.orderNumber) {
        return res.status(400).json({ error: 'Order payload is required' });
      }
      const result = await WhatsAppAutomationService.triggerAutoInvoice(orgId, order, organization, {
        force: Boolean(force),
        overridePhone,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Could not trigger invoice message' });
    }
  }

  public static async triggerLowStock(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { items, organization, force } = req.body || {};
      const result = await WhatsAppAutomationService.triggerLowStockAlert(orgId, items || [], organization, {
        force: Boolean(force),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Could not trigger low-stock alert' });
    }
  }

  public static async triggerZReport(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { report, organization, force } = req.body || {};
      if (!report || !report.date) {
        return res.status(400).json({ error: 'Z-Report payload is required' });
      }
      const result = await WhatsAppAutomationService.triggerZReportDigest(orgId, report, organization, {
        force: Boolean(force),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Could not send Z-Report digest' });
    }
  }

  public static async triggerHoldReminder(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { order, organization, force } = req.body || {};
      if (!order || !order.orderNumber) {
        return res.status(400).json({ error: 'Hold order payload is required' });
      }
      const result = await WhatsAppAutomationService.triggerHoldOrderReminder(orgId, order, organization, {
        force: Boolean(force),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Could not send hold order reminder' });
    }
  }
}
