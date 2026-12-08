import { Api, setActiveOrgId } from './api';
import { Order, Product, WhatsAppAutomationStatus } from '../types';
import { ZReportSummary } from './zReportService';

let cachedStatus: WhatsAppAutomationStatus | null = null;

function compactOrg(organization?: any | null) {
  if (!organization) return null;
  return {
    id: organization.id,
    name: organization.name,
    businessName: organization.businessName,
    phone: organization.phone,
    address: organization.address,
    gstNumber: organization.gstNumber,
    taxNumber: organization.taxNumber,
  };
}

export const WhatsAppAutomationService = {
  getCachedStatus(): WhatsAppAutomationStatus | null {
    return cachedStatus;
  },

  setOrg(orgId?: string | null) {
    setActiveOrgId(orgId || null);
  },

  async refreshStatus(orgId?: string | null): Promise<WhatsAppAutomationStatus | null> {
    if (orgId) setActiveOrgId(orgId);
    try {
      const status = (await Api.getWhatsAppStatus()) as WhatsAppAutomationStatus;
      cachedStatus = status;
      return status;
    } catch {
      return cachedStatus;
    }
  },

  isAutoInvoiceReady(): boolean {
    return Boolean(cachedStatus?.status === 'CONNECTED' && cachedStatus?.autoInvoiceOnPaid);
  },

  /**
   * Fires automatic WhatsApp invoice when an order becomes PAID and has a customer phone.
   * Never throws so POS checkout stays fast and resilient.
   */
  async tryAutoSendInvoice(
    order: Order,
    organization?: any | null,
    options?: { force?: boolean; overridePhone?: string }
  ): Promise<{ sent: boolean; skippedReason?: string }> {
    const phone = options?.overridePhone || order?.customerPhone;
    if (!phone) return { sent: false, skippedReason: 'No customer phone number' };

    try {
      const res = await Api.triggerWhatsAppInvoice({
        order,
        organization: compactOrg(organization),
        force: options?.force,
        overridePhone: options?.overridePhone,
      });
      return { sent: Boolean(res?.sent), skippedReason: res?.skippedReason };
    } catch (err: any) {
      return { sent: false, skippedReason: err?.message || 'Automation server unreachable' };
    }
  },

  /**
   * Fires automatic low-stock WhatsApp alert to owner if enabled.
   */
  async tryAutoLowStockAlert(
    products: Product[],
    organization?: any | null,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string }> {
    if (!products || products.length === 0) return { sent: false };
    try {
      const res = await Api.triggerWhatsAppLowStock({
        items: products.map((p) => ({
          id: p.id,
          name: p.name,
          currentStock: p.currentStock,
          lowStockThreshold: p.lowStockThreshold,
          unit: p.unit,
        })),
        organization: compactOrg(organization),
        force,
      });
      return { sent: Boolean(res?.sent), skippedReason: res?.skippedReason };
    } catch (err: any) {
      return { sent: false, skippedReason: err?.message || 'Automation server unreachable' };
    }
  },

  /**
   * Fires automatic Z-Report digest to owner's WhatsApp when day-end register closes.
   */
  async tryAutoZReport(
    report: ZReportSummary,
    organization?: any | null,
    lowStockCount = 0,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string }> {
    try {
      const res = await Api.triggerWhatsAppZReport({
        report: {
          ...report,
          lowStockCount,
        },
        organization: compactOrg(organization),
        force,
      });
      return { sent: Boolean(res?.sent), skippedReason: res?.skippedReason };
    } catch (err: any) {
      return { sent: false, skippedReason: err?.message || 'Automation server unreachable' };
    }
  },

  /**
   * Fires a reminder for a pending HOLD / credit bill.
   */
  async trySendHoldReminder(
    order: Order,
    organization?: any | null,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string }> {
    if (!order?.customerPhone) return { sent: false, skippedReason: 'No customer phone on hold bill' };
    try {
      const res = await Api.triggerWhatsAppHoldReminder({
        order,
        organization: compactOrg(organization),
        force,
      });
      return { sent: Boolean(res?.sent), skippedReason: res?.skippedReason };
    } catch (err: any) {
      return { sent: false, skippedReason: err?.message || 'Automation server unreachable' };
    }
  },
};
