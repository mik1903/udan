import { prisma } from '../prisma';
import { WhatsAppManager, normalizeWhatsAppDigits } from './whatsappManager';

export interface InvoiceOrderPayload {
  id: string;
  orderNumber: string;
  subtotal?: number;
  taxableSubtotal?: number;
  taxAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  isInterState?: boolean;
  discount?: number;
  totalAmount: number;
  paymentMode: string;
  paymentStatus: string;
  cashAmount?: number;
  upiAmount?: number;
  paymentReference?: string;
  createdAt?: string;
  customerPhone?: string;
  customerName?: string;
  customerGst?: string;
  customerTradeName?: string;
  customerAddress?: string;
  items?: Array<{
    productName: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
    totalPrice?: number;
  }>;
}

export interface OrganizationInfo {
  name?: string;
  businessName?: string;
  phone?: string;
  address?: string;
  gstNumber?: string;
  taxNumber?: string;
}

export interface LowStockItemPayload {
  id: string;
  name: string;
  currentStock: number;
  lowStockThreshold?: number;
  unit?: string;
}

export interface ZReportDigestPayload {
  date: string;
  dateDisplay: string;
  closedBy?: string;
  totalRevenue: number;
  cashSales: number;
  upiSales: number;
  totalInvoices: number;
  cancelledInvoices: number;
  cancelledAmount?: number;
  totalItemsSold: number;
  estimatedProfit: number;
  profitMargin: number;
  openingFloat: number;
  countedCash: number;
  expectedCash: number;
  cashVariance: number;
  lowStockCount?: number;
  topSellingProducts?: Array<{ name: string; quantity: number; revenue: number }>;
  closingNotes?: string;
}

function formatInvoiceText(order: InvoiceOrderPayload, org?: OrganizationInfo | null): string {
  const storeName = org?.businessName || org?.name || 'Udan Store';
  const phone = org?.phone || '';
  const address = org?.address || '';
  const gstin = org?.gstNumber || org?.taxNumber || '';
  const divider = '━━━━━━━━━━━━━━━━━━━━';

  const dateObj = order.createdAt ? new Date(order.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  let itemsList = '';
  if (order.items && order.items.length > 0) {
    itemsList = order.items
      .map((it) => {
        const qtyText = `${it.quantity}x`;
        const unit = Number(it.unitPrice || 0).toFixed(2);
        const total = Number(it.totalPrice ?? it.quantity * it.unitPrice).toFixed(2);
        const taxText = it.taxRate && it.taxRate > 0 ? ` (${it.taxRate}% GST)` : '';
        return `• *${qtyText}* ${it.productName}${taxText}\n   @ ₹${unit} = *₹${total}*`;
      })
      .join('\n\n');
  } else {
    itemsList = `• *1x* Quick Sale = *₹${Number(order.totalAmount || 0).toFixed(2)}*`;
  }

  const subtotal = Number(order.taxableSubtotal ?? order.subtotal ?? order.totalAmount ?? 0).toFixed(2);
  let taxSection = '';
  if (order.taxAmount && order.taxAmount > 0) {
    if (order.isInterState || (order.igstAmount && order.igstAmount > 0)) {
      taxSection = `IGST: ₹${Number(order.igstAmount || order.taxAmount).toFixed(2)}\nTotal GST: ₹${Number(order.taxAmount).toFixed(2)}\n`;
    } else if (order.cgstAmount !== undefined && order.sgstAmount !== undefined) {
      taxSection = `CGST: ₹${Number(order.cgstAmount).toFixed(2)}\nSGST: ₹${Number(order.sgstAmount).toFixed(2)}\nTotal GST: ₹${Number(order.taxAmount).toFixed(2)}\n`;
    } else {
      const half = (Number(order.taxAmount) / 2).toFixed(2);
      taxSection = `CGST: ₹${half}\nSGST: ₹${half}\nTotal GST: ₹${Number(order.taxAmount).toFixed(2)}\n`;
    }
  }

  const discountSection =
    order.discount && order.discount > 0 ? `Discount Applied: -₹${Number(order.discount).toFixed(2)}\n` : '';

  const statusText = order.paymentStatus === 'PAID' ? 'PAID ✅' : 'PENDING ⏳';
  let modeLine = '';
  if (order.paymentMode === 'SPLIT') {
    const cashPart = Number(order.cashAmount ?? 0).toFixed(2);
    const upiPart = Number(order.upiAmount ?? order.totalAmount).toFixed(2);
    modeLine = `*Payment:* SPLIT (${statusText})\n💵 Cash Collected: ₹${cashPart}\n📲 UPI Received: ₹${upiPart}`;
  } else {
    const mode = order.paymentMode === 'UPI' ? 'UPI / QR' : 'Cash';
    modeLine = `*Payment:* ${mode} (${statusText})`;
  }

  const refText =
    order.paymentReference && !order.paymentReference.startsWith('SPLIT:')
      ? `UTR / Ref: ${order.paymentReference}\n`
      : '';

  const customerSection =
    order.customerGst || order.customerName || order.customerPhone
      ? `👤 *BILLED TO:*\n${order.customerTradeName ? `🏢 *${order.customerTradeName.toUpperCase()}*\n` : ''}${order.customerName ? `👤 ${order.customerName}\n` : ''}${order.customerPhone ? `📞 +91 ${normalizeWhatsAppDigits(order.customerPhone).replace(/^91/, '')}\n` : ''}${order.customerGst ? `🏛 *GSTIN:* ${order.customerGst}\n` : ''}${order.customerAddress ? `📍 ${order.customerAddress}\n` : ''}${divider}\n`
      : '';

  return `🧾 *${order.customerGst ? 'B2B TAX INVOICE' : 'TAX INVOICE / RECEIPT'}*
🏪 *${storeName.toUpperCase()}*
${address ? `📍 ${address}\n` : ''}${phone ? `📞 Contact: ${phone}\n` : ''}${gstin ? `🏛 GSTIN: ${gstin}\n` : ''}${divider}
${customerSection}*Bill No:* #${order.orderNumber}
*Date & Time:* ${dateStr}, ${timeStr}

*ITEMS PURCHASED:*
${itemsList}
${divider}
Subtotal: ₹${subtotal}
${taxSection}${discountSection}*GRAND TOTAL: ₹${Number(order.totalAmount || 0).toFixed(2)}*

${modeLine}
${refText}${divider}
✨ _Thank you for shopping with us!_
🚀 _Automated Receipt via Udan POS_`;
}

function formatLowStockText(items: LowStockItemPayload[], org?: OrganizationInfo | null): string {
  const storeName = org?.businessName || org?.name || 'Your Store';
  const lines = items.map((item, idx) => {
    const status = item.currentStock <= 0 ? 'OUT OF STOCK ❌' : `${item.currentStock} ${item.unit || 'PCS'} left ⚠️`;
    return `${idx + 1}. *${item.name}* — ${status} (Min: ${item.lowStockThreshold ?? 5})`;
  });

  return `📦 *LOW STOCK ALERT — ${storeName.toUpperCase()}*
━━━━━━━━━━━━━━━━━━━━
The following ${items.length === 1 ? 'item needs' : `${items.length} items need`} restocking:

${lines.join('\n')}
━━━━━━━━━━━━━━━━━━━━
💡 _Open Restock Reminders in Udan POS to send supplier POs._`;
}

function formatZReportText(rep: ZReportDigestPayload, org?: OrganizationInfo | null): string {
  const storeName = org?.businessName || org?.name || 'Your Store';
  const varianceLine =
    Math.abs(rep.cashVariance) < 1
      ? '✅ Drawer Balanced (₹0.00)'
      : rep.cashVariance > 0
        ? `🟢 Cash Excess: +₹${rep.cashVariance.toFixed(2)}`
        : `🔴 Cash Short: -₹${Math.abs(rep.cashVariance).toFixed(2)}`;

  const topLines =
    rep.topSellingProducts && rep.topSellingProducts.length > 0
      ? `\n*TOP SELLING:*\n${rep.topSellingProducts
          .slice(0, 3)
          .map((p, i) => `${i + 1}. ${p.name} (${p.quantity} sold · ₹${p.revenue.toFixed(0)})`)
          .join('\n')}\n`
      : '';

  return `📊 *DAY-END Z-REPORT HISAB*
🏪 *${storeName.toUpperCase()}*
📅 *Date:* ${rep.dateDisplay}
${rep.closedBy ? `👤 *Closed By:* ${rep.closedBy}\n` : ''}━━━━━━━━━━━━━━━━━━━━
💰 *Net Sales:* ₹${rep.totalRevenue.toFixed(2)}
💵 *Cash Sales:* ₹${rep.cashSales.toFixed(2)}
📲 *UPI Sales:* ₹${rep.upiSales.toFixed(2)}
🧾 *Paid Bills:* ${rep.totalInvoices} (${rep.totalItemsSold} items)
🚫 *Cancelled Bills:* ${rep.cancelledInvoices}
📈 *Est. Profit:* ₹${rep.estimatedProfit.toFixed(2)} (${rep.profitMargin.toFixed(1)}%)
━━━━━━━━━━━━━━━━━━━━
*CASH DRAWER RECONCILIATION:*
Opening Float: ₹${rep.openingFloat.toFixed(2)}
Expected Cash: ₹${rep.expectedCash.toFixed(2)}
Counted Cash: ₹${rep.countedCash.toFixed(2)}
${varianceLine}
${topLines}${rep.lowStockCount ? `\n⚠️ *Low Stock Items:* ${rep.lowStockCount}\n` : ''}${rep.closingNotes ? `📝 *Notes:* ${rep.closingNotes}\n` : ''}━━━━━━━━━━━━━━━━━━━━
_Automated Closing Report via Udan POS_`;
}

function formatHoldReminderText(order: InvoiceOrderPayload, org?: OrganizationInfo | null): string {
  const storeName = org?.businessName || org?.name || 'Your Store';
  const dateObj = order.createdAt ? new Date(order.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return `🙏 *Payment Reminder — ${storeName.toUpperCase()}*

Hello${order.customerName ? ` ${order.customerName}` : ''},
This is a gentle reminder for your pending bill *#${order.orderNumber}* dated ${dateStr}.

💰 *Amount Due:* ₹${Number(order.totalAmount || 0).toFixed(2)}

Please reply or settle at the counter when convenient. Thank you!
_Sent via Udan POS_`;
}

export class WhatsAppAutomationService {
  public static async triggerAutoInvoice(
    orgId: string,
    order: InvoiceOrderPayload,
    organization?: OrganizationInfo | null,
    options?: { force?: boolean; overridePhone?: string }
  ) {
    const conn = await WhatsAppManager.getStatus(orgId);
    if (conn.status !== 'CONNECTED') {
      return { sent: false, skippedReason: 'WhatsApp is not linked' };
    }
    if (!options?.force && !conn.autoInvoiceOnPaid) {
      return { sent: false, skippedReason: 'Auto-invoice automation is turned off' };
    }

    const phone = options?.overridePhone || order.customerPhone;
    if (!phone || normalizeWhatsAppDigits(phone).length < 10) {
      return { sent: false, skippedReason: 'No valid customer phone number on order' };
    }

    if (!options?.force && order.id) {
      const alreadySent = await prisma.whatsAppMessageLog.findFirst({
        where: {
          orgId,
          triggerType: 'INVOICE',
          referenceId: order.id,
          status: { in: ['QUEUED', 'SENT'] },
        },
      });
      if (alreadySent) {
        return { sent: false, skippedReason: 'Invoice already sent for this order' };
      }
    }

    const text = formatInvoiceText(order, organization);
    const log = await WhatsAppManager.sendMessage(orgId, {
      recipientPhone: phone,
      message: text,
      triggerType: 'INVOICE',
      referenceId: order.id || order.orderNumber,
    });
    return { sent: log?.status === 'SENT' || log?.status === 'QUEUED', log };
  }

  public static async triggerLowStockAlert(
    orgId: string,
    items: LowStockItemPayload[],
    organization?: OrganizationInfo | null,
    options?: { force?: boolean }
  ) {
    if (!items || items.length === 0) {
      return { sent: false, skippedReason: 'No low stock items provided' };
    }

    const conn = await WhatsAppManager.getStatus(orgId);
    if (conn.status !== 'CONNECTED') {
      return { sent: false, skippedReason: 'WhatsApp is not linked' };
    }
    if (!options?.force && !conn.autoLowStockAlert) {
      return { sent: false, skippedReason: 'Low-stock alert automation is turned off' };
    }

    const ownerPhone = conn.ownerWhatsappPhone || conn.phoneNumber || organization?.phone;
    if (!ownerPhone || normalizeWhatsAppDigits(ownerPhone).length < 10) {
      return { sent: false, skippedReason: 'Owner WhatsApp number is not configured' };
    }

    let itemsToAlert = items;
    if (!options?.force) {
      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
      const recentAlerts = await prisma.whatsAppMessageLog.findMany({
        where: {
          orgId,
          triggerType: 'LOW_STOCK',
          status: { in: ['QUEUED', 'SENT'] },
          createdAt: { gte: twelveHoursAgo },
        },
        select: { referenceId: true },
      });
      const alertedIds = new Set(recentAlerts.flatMap((r) => (r.referenceId ? r.referenceId.split(',') : [])));
      itemsToAlert = items.filter((it) => !alertedIds.has(it.id));
      if (itemsToAlert.length === 0) {
        return { sent: false, skippedReason: 'Low-stock alert already sent recently for these items' };
      }
    }

    const text = formatLowStockText(itemsToAlert, organization);
    const log = await WhatsAppManager.sendMessage(orgId, {
      recipientPhone: ownerPhone,
      message: text,
      triggerType: 'LOW_STOCK',
      referenceId: itemsToAlert.map((i) => i.id).join(','),
    });
    return { sent: log?.status === 'SENT' || log?.status === 'QUEUED', log };
  }

  public static async triggerZReportDigest(
    orgId: string,
    report: ZReportDigestPayload,
    organization?: OrganizationInfo | null,
    options?: { force?: boolean }
  ) {
    const conn = await WhatsAppManager.getStatus(orgId);
    if (conn.status !== 'CONNECTED') {
      return { sent: false, skippedReason: 'WhatsApp is not linked' };
    }
    if (!options?.force && !conn.autoZReportDaily) {
      return { sent: false, skippedReason: 'Daily Z-Report automation is turned off' };
    }

    const ownerPhone = conn.ownerWhatsappPhone || conn.phoneNumber || organization?.phone;
    if (!ownerPhone || normalizeWhatsAppDigits(ownerPhone).length < 10) {
      return { sent: false, skippedReason: 'Owner WhatsApp number is not configured' };
    }

    if (!options?.force && report.date) {
      const alreadySent = await prisma.whatsAppMessageLog.findFirst({
        where: {
          orgId,
          triggerType: 'Z_REPORT',
          referenceId: report.date,
          status: { in: ['QUEUED', 'SENT'] },
        },
      });
      if (alreadySent) {
        return { sent: false, skippedReason: 'Z-Report already sent for this date' };
      }
    }

    const text = formatZReportText(report, organization);
    const log = await WhatsAppManager.sendMessage(orgId, {
      recipientPhone: ownerPhone,
      message: text,
      triggerType: 'Z_REPORT',
      referenceId: report.date,
    });
    return { sent: log?.status === 'SENT' || log?.status === 'QUEUED', log };
  }

  public static async triggerHoldOrderReminder(
    orgId: string,
    order: InvoiceOrderPayload,
    organization?: OrganizationInfo | null,
    options?: { force?: boolean }
  ) {
    const conn = await WhatsAppManager.getStatus(orgId);
    if (conn.status !== 'CONNECTED') {
      return { sent: false, skippedReason: 'WhatsApp is not linked' };
    }
    if (!options?.force && !conn.autoHoldOrderReminder) {
      return { sent: false, skippedReason: 'Hold order reminder automation is turned off' };
    }

    const phone = order.customerPhone;
    if (!phone || normalizeWhatsAppDigits(phone).length < 10) {
      return { sent: false, skippedReason: 'No valid customer phone number on hold order' };
    }

    if (!options?.force && order.id) {
      const cooldownMs = Math.max(1, conn.holdReminderHours || 24) * 60 * 60 * 1000;
      const cutoff = new Date(Date.now() - cooldownMs);
      const recent = await prisma.whatsAppMessageLog.findFirst({
        where: {
          orgId,
          triggerType: 'HOLD_REMINDER',
          referenceId: order.id,
          status: { in: ['QUEUED', 'SENT'] },
          createdAt: { gte: cutoff },
        },
      });
      if (recent) {
        return { sent: false, skippedReason: 'Reminder already sent within cooldown window' };
      }
    }

    const text = formatHoldReminderText(order, organization);
    const log = await WhatsAppManager.sendMessage(orgId, {
      recipientPhone: phone,
      message: text,
      triggerType: 'HOLD_REMINDER',
      referenceId: order.id || order.orderNumber,
    });
    return { sent: log?.status === 'SENT' || log?.status === 'QUEUED', log };
  }
}
