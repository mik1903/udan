import { Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middlewares/auth';
import { RealtimeEvents } from '../websocket/socketServer';

export class UpiController {
  public static async listAccounts(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;

      const accounts = await prisma.upiAccount.findMany({
        where: { orgId, isActive: true },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });

      // Calculate threshold flags
      const enriched = accounts.map((acc) => {
        const remaining = Math.max(0, acc.dailyCap - acc.currentDayReceived);
        const percentUsed = Math.min(100, Math.round((acc.currentDayReceived / acc.dailyCap) * 100));
        const isThresholdReached = acc.currentDayReceived >= acc.dailyCap;

        return {
          ...acc,
          remaining,
          percentUsed,
          isThresholdReached,
        };
      });

      return res.json({ upiAccounts: enriched });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async createAccount(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { upiId, payeeName, bankName, dailyCap = 50000.0, isDefault = false } = req.body;

      if (!upiId || !payeeName) {
        return res.status(400).json({ error: 'upiId and payeeName are required' });
      }

      // If set as default, unset other defaults
      if (isDefault) {
        await prisma.upiAccount.updateMany({
          where: { orgId },
          data: { isDefault: false },
        });
      }

      const account = await prisma.upiAccount.create({
        data: {
          orgId,
          upiId: upiId.trim().toLowerCase(),
          payeeName: payeeName.trim(),
          bankName: bankName?.trim(),
          dailyCap: parseFloat(dailyCap),
          isDefault,
        },
      });

      RealtimeEvents.notifyUpiUpdated(orgId, account);
      return res.status(201).json({ message: 'UPI account added successfully', account });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateAccount(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;
      const { upiId, payeeName, bankName, dailyCap, isDefault, isActive } = req.body;

      const existing = await prisma.upiAccount.findFirst({ where: { id, orgId } });
      if (!existing) {
        return res.status(404).json({ error: 'UPI account not found' });
      }

      if (isDefault) {
        await prisma.upiAccount.updateMany({
          where: { orgId },
          data: { isDefault: false },
        });
      }

      const updated = await prisma.upiAccount.update({
        where: { id },
        data: {
          upiId: upiId !== undefined ? upiId.trim().toLowerCase() : existing.upiId,
          payeeName: payeeName !== undefined ? payeeName.trim() : existing.payeeName,
          bankName: bankName !== undefined ? bankName.trim() : existing.bankName,
          dailyCap: dailyCap !== undefined ? parseFloat(dailyCap) : existing.dailyCap,
          isDefault: isDefault !== undefined ? isDefault : existing.isDefault,
          isActive: isActive !== undefined ? isActive : existing.isActive,
        },
      });

      RealtimeEvents.notifyUpiUpdated(orgId, updated);
      return res.json({ message: 'UPI account updated', account: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async deleteAccount(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const existing = await prisma.upiAccount.findFirst({ where: { id, orgId } });
      if (!existing) {
        return res.status(404).json({ error: 'UPI account not found' });
      }

      // Check if orders exist for this UPI account
      const ordersCount = await prisma.order.count({ where: { assignedUpiId: id } });
      if (ordersCount > 0) {
        // Soft delete
        await prisma.upiAccount.update({
          where: { id },
          data: { isActive: false, isDefault: false },
        });
      } else {
        await prisma.upiAccount.delete({ where: { id } });
      }

      // Ensure at least one remaining account is default if available
      const remainingAccounts = await prisma.upiAccount.findMany({
        where: { orgId, isActive: true },
      });
      if (remainingAccounts.length > 0 && !remainingAccounts.some((a) => a.isDefault)) {
        await prisma.upiAccount.update({
          where: { id: remainingAccounts[0].id },
          data: { isDefault: true },
        });
      }

      RealtimeEvents.notifyUpiUpdated(orgId, { id, deleted: true } as any);
      return res.json({ message: 'UPI account removed successfully', id });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async resetDailyTotals(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      if (id === 'all') {
        await prisma.upiAccount.updateMany({
          where: { orgId },
          data: { currentDayReceived: 0, lastResetDate: new Date() },
        });
        RealtimeEvents.notifyUpiUpdated(orgId, { resetAll: true } as any);
        return res.json({ message: 'All UPI daily totals reset to ₹0.00' });
      }

      const updated = await prisma.upiAccount.update({
        where: { id },
        data: { currentDayReceived: 0, lastResetDate: new Date() },
      });

      RealtimeEvents.notifyUpiUpdated(orgId, updated);
      return res.json({ message: `Daily total for ${updated.upiId} reset to ₹0.00`, account: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}
