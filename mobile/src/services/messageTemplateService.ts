import AsyncStorage from '@react-native-async-storage/async-storage';
import { MessageTemplatesConfig, Order } from '../types';
import { formatQuantityWithUnit } from '../utils/unitHelper';

const TEMPLATES_STORAGE_KEY = '@udan_message_templates_v1';

export type TemplateChannel = 'whatsapp' | 'sms' | 'hold';

export interface TemplateVariableChip {
  token: string;
  label: string;
  channels: TemplateChannel[];
}

export const DEFAULT_WHATSAPP_INVOICE_TEMPLATE = `🧾 *{{invoice_title}}*
🏪 *{{store_name}}*
{{store_details}}{{divider}}
{{customer_section}}*Bill No:* #{{bill_number}}
*Date & Time:* {{date}}, {{time}}

*ITEMS PURCHASED:*
{{items}}
{{divider}}
Subtotal: ₹{{subtotal}}
{{tax_section}}{{discount_section}}*GRAND TOTAL: ₹{{grand_total}}*

{{payment_details}}{{divider}}
✨ _Thank you for shopping with us!_
_Please visit again._
🚀 _Fast & Paperless Billing by Udan for Sales_`;

export const DEFAULT_SMS_INVOICE_TEMPLATE = `{{store_name}}
Bill #{{bill_number}} ({{date}}, {{time}})
Items: {{items}}{{tax_part}}{{discount_part}}
TOTAL: Rs.{{grand_total}} ({{payment_mode}} - {{payment_status}})
Thank you for shopping with us!`;

export const DEFAULT_HOLD_REMINDER_TEMPLATE = `Payment Reminder - {{store_name}}
Hello{{customer_name_prefix}}, pending bill #{{bill_number}} of Rs.{{grand_total}} is due. Please settle at your convenience. Thank you!`;

export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplatesConfig = {
  whatsappInvoiceTemplate: DEFAULT_WHATSAPP_INVOICE_TEMPLATE,
  smsInvoiceTemplate: DEFAULT_SMS_INVOICE_TEMPLATE,
  holdReminderTemplate: DEFAULT_HOLD_REMINDER_TEMPLATE,
};

export const TEMPLATE_VARIABLE_CHIPS: TemplateVariableChip[] = [
  { token: '{{store_name}}', label: 'Store Name', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{bill_number}}', label: 'Bill No', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{date}}', label: 'Date', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{time}}', label: 'Time', channels: ['whatsapp', 'sms'] },
  { token: '{{items}}', label: 'Items List', channels: ['whatsapp', 'sms'] },
  { token: '{{items_count}}', label: 'Items Count', channels: ['whatsapp', 'sms'] },
  { token: '{{subtotal}}', label: 'Subtotal', channels: ['whatsapp', 'sms'] },
  { token: '{{tax_section}}', label: 'Tax Block', channels: ['whatsapp'] },
  { token: '{{tax_part}}', label: 'Tax Tag', channels: ['sms'] },
  { token: '{{tax_amount}}', label: 'GST Amount', channels: ['whatsapp', 'sms'] },
  { token: '{{discount_section}}', label: 'Discount Block', channels: ['whatsapp'] },
  { token: '{{discount_part}}', label: 'Discount Tag', channels: ['sms'] },
  { token: '{{discount_amount}}', label: 'Discount Amt', channels: ['whatsapp', 'sms'] },
  { token: '{{grand_total}}', label: 'Grand Total', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{payment_mode}}', label: 'Pay Mode', channels: ['whatsapp', 'sms'] },
  { token: '{{payment_status}}', label: 'Pay Status', channels: ['whatsapp', 'sms'] },
  { token: '{{payment_details}}', label: 'Pay Details', channels: ['whatsapp'] },
  { token: '{{customer_name}}', label: 'Customer Name', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{customer_phone}}', label: 'Customer Phone', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{customer_section}}', label: 'Customer Block', channels: ['whatsapp'] },
  { token: '{{store_details}}', label: 'Store Info', channels: ['whatsapp'] },
  { token: '{{store_address}}', label: 'Address', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{store_phone}}', label: 'Store Phone', channels: ['whatsapp', 'sms', 'hold'] },
  { token: '{{store_gstin}}', label: 'Store GSTIN', channels: ['whatsapp', 'sms'] },
  { token: '{{invoice_title}}', label: 'Invoice Title', channels: ['whatsapp'] },
  { token: '{{divider}}', label: 'Divider Line', channels: ['whatsapp'] },
];

let cachedTemplates: MessageTemplatesConfig = { ...DEFAULT_MESSAGE_TEMPLATES };
let hasLoadedFromStorage = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

function getStorageKey(orgId?: string | null): string {
  return orgId ? `${TEMPLATES_STORAGE_KEY}_${orgId}` : TEMPLATES_STORAGE_KEY;
}

function sanitizeTemplates(raw?: Partial<MessageTemplatesConfig> | null): MessageTemplatesConfig {
  const wa = typeof raw?.whatsappInvoiceTemplate === 'string' && raw.whatsappInvoiceTemplate.trim().length > 0
    ? raw.whatsappInvoiceTemplate
    : DEFAULT_WHATSAPP_INVOICE_TEMPLATE;
  const sms = typeof raw?.smsInvoiceTemplate === 'string' && raw.smsInvoiceTemplate.trim().length > 0
    ? raw.smsInvoiceTemplate
    : DEFAULT_SMS_INVOICE_TEMPLATE;
  const hold = typeof raw?.holdReminderTemplate === 'string' && raw.holdReminderTemplate.trim().length > 0
    ? raw.holdReminderTemplate
    : DEFAULT_HOLD_REMINDER_TEMPLATE;

  return {
    whatsappInvoiceTemplate: wa,
    smsInvoiceTemplate: sms,
    holdReminderTemplate: hold,
    updatedAt: raw?.updatedAt,
  };
}

function applyTemplateTokens(template: string, tokens: Record<string, string>): string {
  const rendered = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const normalizedKey = key.toLowerCase();
    return Object.prototype.hasOwnProperty.call(tokens, normalizedKey) ? tokens[normalizedKey] : match;
  });
  return rendered.replace(/\n{3,}/g, '\n\n').trim();
}

export function buildSamplePreviewOrder(recentOrder?: Order | null): Order {
  if (recentOrder) return recentOrder;
  return {
    id: 'sample-preview',
    orderNumber: '1048',
    subtotal: 420,
    taxableSubtotal: 400,
    taxAmount: 20,
    cgstAmount: 10,
    sgstAmount: 10,
    discount: 0,
    totalAmount: 420,
    paymentMode: 'UPI',
    paymentStatus: 'PAID',
    customerName: 'Ramesh Bhai',
    customerPhone: '9876543210',
    createdAt: new Date().toISOString(),
    items: [
      {
        productName: 'Amul Taaza Milk 1L',
        quantity: 2,
        unitPrice: 60,
        taxRate: 0,
        totalPrice: 120,
      },
      {
        productName: 'Basmati Rice 5kg',
        quantity: 1,
        unitPrice: 300,
        taxRate: 5,
        totalPrice: 300,
      },
    ],
  };
}

export const MessageTemplateService = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getCachedTemplates(): MessageTemplatesConfig {
    return cachedTemplates;
  },

  isCustomized(templates?: MessageTemplatesConfig | null): boolean {
    const t = templates || cachedTemplates;
    return (
      t.whatsappInvoiceTemplate.trim() !== DEFAULT_WHATSAPP_INVOICE_TEMPLATE.trim() ||
      t.smsInvoiceTemplate.trim() !== DEFAULT_SMS_INVOICE_TEMPLATE.trim() ||
      t.holdReminderTemplate.trim() !== DEFAULT_HOLD_REMINDER_TEMPLATE.trim()
    );
  },

  async ensureLoaded(orgId?: string | null): Promise<MessageTemplatesConfig> {
    if (hasLoadedFromStorage) return cachedTemplates;
    return this.loadTemplates(orgId);
  },

  async loadTemplates(orgId?: string | null, remoteOverride?: Partial<MessageTemplatesConfig> | null): Promise<MessageTemplatesConfig> {
    if (remoteOverride && (remoteOverride.whatsappInvoiceTemplate || remoteOverride.smsInvoiceTemplate || remoteOverride.holdReminderTemplate)) {
      const merged = sanitizeTemplates(remoteOverride);
      cachedTemplates = merged;
      hasLoadedFromStorage = true;
      await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(merged)).catch(() => {});
      await AsyncStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
      notifyListeners();
      return merged;
    }

    try {
      const orgRaw = orgId ? await AsyncStorage.getItem(getStorageKey(orgId)) : null;
      const globalRaw = orgRaw || (await AsyncStorage.getItem(TEMPLATES_STORAGE_KEY));
      const parsed = globalRaw ? JSON.parse(globalRaw) : null;
      cachedTemplates = sanitizeTemplates(parsed);
    } catch {
      cachedTemplates = { ...DEFAULT_MESSAGE_TEMPLATES };
    }
    hasLoadedFromStorage = true;
    notifyListeners();
    return cachedTemplates;
  },

  hydrateFromOrganization(organization?: any | null): MessageTemplatesConfig | null {
    const remote = organization?.featureDefaults?.messageTemplates;
    if (!remote) return null;
    const merged = sanitizeTemplates(remote);
    cachedTemplates = merged;
    hasLoadedFromStorage = true;
    AsyncStorage.setItem(getStorageKey(organization?.id), JSON.stringify(merged)).catch(() => {});
    AsyncStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
    notifyListeners();
    return merged;
  },

  async saveTemplates(
    patch: Partial<MessageTemplatesConfig>,
    orgId?: string | null
  ): Promise<MessageTemplatesConfig> {
    const next = sanitizeTemplates({
      ...cachedTemplates,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    cachedTemplates = next;
    hasLoadedFromStorage = true;
    await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(next)).catch(() => {});
    await AsyncStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    notifyListeners();
    return next;
  },

  async resetToDefaults(orgId?: string | null): Promise<MessageTemplatesConfig> {
    const next: MessageTemplatesConfig = {
      ...DEFAULT_MESSAGE_TEMPLATES,
      updatedAt: new Date().toISOString(),
    };
    cachedTemplates = next;
    hasLoadedFromStorage = true;
    await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(next)).catch(() => {});
    await AsyncStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    notifyListeners();
    return next;
  },

  renderWhatsAppInvoice(
    order: Order,
    organization?: any | null,
    templateOverride?: string
  ): string {
    const template =
      templateOverride && templateOverride.trim().length > 0
        ? templateOverride
        : organization?.featureDefaults?.messageTemplates?.whatsappInvoiceTemplate ||
          cachedTemplates.whatsappInvoiceTemplate ||
          DEFAULT_WHATSAPP_INVOICE_TEMPLATE;

    const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
    const phone = organization?.phone || '';
    const address = organization?.address || '';
    const gstin = organization?.gstNumber || organization?.taxNumber || '';
    const divider = '━━━━━━━━━━━━━━━━━━━━';

    const dateObj = new Date(order.createdAt || Date.now());
    const dateStr = dateObj.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timeStr = dateObj.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const itemsList =
      order.items && order.items.length > 0
        ? order.items
            .map((it) => {
              const qtyText = it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `${it.quantity}x`;
              const unit = it.unitPrice.toFixed(2);
              const total = (it.totalPrice || it.quantity * it.unitPrice).toFixed(2);
              const taxText = it.taxRate && it.taxRate > 0 ? ` (${it.taxRate}% GST)` : '';
              return `• *${qtyText}* ${it.productName}${taxText}\n   @ ₹${unit} = *₹${total}*`;
            })
            .join('\n\n')
        : `• *1x* Quick Sale = *₹${order.totalAmount.toFixed(2)}*`;

    const subtotal = (order.taxableSubtotal || order.subtotal || order.totalAmount).toFixed(2);
    let taxSection = '';
    if (order.taxAmount && order.taxAmount > 0) {
      if (order.isInterState || (order.igstAmount && order.igstAmount > 0)) {
        taxSection = `IGST: ₹${(order.igstAmount || order.taxAmount).toFixed(2)}\nTotal GST: ₹${order.taxAmount.toFixed(2)}\n`;
      } else if (order.cgstAmount !== undefined && order.sgstAmount !== undefined) {
        taxSection = `CGST: ₹${order.cgstAmount.toFixed(2)}\nSGST: ₹${order.sgstAmount.toFixed(2)}\nTotal GST: ₹${order.taxAmount.toFixed(2)}\n`;
      } else {
        const half = (order.taxAmount / 2).toFixed(2);
        taxSection = `CGST: ₹${half}\nSGST: ₹${half}\nTotal GST: ₹${order.taxAmount.toFixed(2)}\n`;
      }
    }

    const discountSection =
      order.discount && order.discount > 0
        ? `Discount Applied: -₹${order.discount.toFixed(2)}\n`
        : '';

    const statusText = order.paymentStatus === 'PAID' ? 'PAID ✅' : 'PENDING ⏳';
    let paymentModeLabel = 'Cash';
    let modeLine = '';
    if (order.paymentMode === 'SPLIT') {
      const cashPart = order.cashAmount !== undefined ? order.cashAmount.toFixed(2) : '0.00';
      const upiPart = order.upiAmount !== undefined ? order.upiAmount.toFixed(2) : order.totalAmount.toFixed(2);
      paymentModeLabel = 'SPLIT';
      modeLine = `*Payment:* SPLIT (${statusText})\n💵 Cash Collected: ₹${cashPart}\n📲 UPI Received: ₹${upiPart}`;
    } else {
      paymentModeLabel = order.paymentMode === 'UPI' ? 'UPI / QR' : 'Cash';
      modeLine = `*Payment:* ${paymentModeLabel} (${statusText})`;
    }

    const refText =
      order.paymentReference && !order.paymentReference.startsWith('SPLIT:')
        ? `UTR / Ref: ${order.paymentReference}\n`
        : '';

    const storeDetails = `${address ? `📍 ${address}\n` : ''}${phone ? `📞 Contact: ${phone}\n` : ''}${gstin ? `🏛 GSTIN: ${gstin}\n` : ''}`;

    const customerSection =
      order.customerGst || order.customerName || order.customerPhone
        ? `👤 *BILLED TO (CUSTOMER):*\n${order.customerTradeName ? `🏢 *${order.customerTradeName.toUpperCase()}*\n` : ''}${order.customerName ? `👤 Contact: ${order.customerName}\n` : ''}${order.customerPhone ? `📞 Mobile: +91 ${order.customerPhone.replace(/^91/, '')}\n` : ''}${order.customerGst ? `🏛 *GSTIN:* ${order.customerGst}\n` : ''}${order.customerAddress ? `📍 ${order.customerAddress}\n` : ''}${divider}\n`
        : '';

    const cleanCustPhone = order.customerPhone ? `+91 ${order.customerPhone.replace(/^91/, '')}` : '';

    return applyTemplateTokens(template, {
      invoice_title: order.customerGst ? 'B2B TAX INVOICE' : 'TAX INVOICE / RECEIPT',
      store_name: storeName,
      store_address: address,
      store_phone: phone,
      store_gstin: gstin,
      store_details: storeDetails,
      customer_section: customerSection,
      customer_name: order.customerName || order.customerTradeName || 'Valued Customer',
      customer_name_prefix: order.customerName ? ` ${order.customerName}` : '',
      customer_phone: cleanCustPhone,
      customer_gstin: order.customerGst || '',
      bill_number: String(order.orderNumber || ''),
      date: dateStr,
      time: timeStr,
      items: itemsList,
      items_count: String(order.items?.length || 1),
      subtotal,
      tax_section: taxSection,
      tax_amount: (order.taxAmount || 0).toFixed(2),
      discount_section: discountSection,
      discount_amount: (order.discount || 0).toFixed(2),
      grand_total: order.totalAmount.toFixed(2),
      payment_mode: paymentModeLabel,
      payment_status: statusText,
      payment_details: `${modeLine}\n${refText}`,
      payment_reference: order.paymentReference || '',
      divider,
    });
  },

  renderSmsInvoice(
    order: Order,
    organization?: any | null,
    templateOverride?: string
  ): string {
    const template =
      templateOverride && templateOverride.trim().length > 0
        ? templateOverride
        : organization?.featureDefaults?.messageTemplates?.smsInvoiceTemplate ||
          cachedTemplates.smsInvoiceTemplate ||
          DEFAULT_SMS_INVOICE_TEMPLATE;

    const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
    const dateObj = order.createdAt ? new Date(order.createdAt) : new Date();
    const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    const itemSummary =
      order.items && order.items.length > 0
        ? order.items
            .slice(0, 4)
            .map((it) => `${it.quantity}x ${it.productName} (Rs.${Number(it.totalPrice ?? it.quantity * it.unitPrice).toFixed(0)})`)
            .join(', ') + (order.items.length > 4 ? ` +${order.items.length - 4} more` : '')
        : `Quick Sale (Rs.${Number(order.totalAmount || 0).toFixed(0)})`;

    const taxPart = order.taxAmount && order.taxAmount > 0 ? ` | GST: Rs.${order.taxAmount.toFixed(2)}` : '';
    const discPart = order.discount && order.discount > 0 ? ` | Disc: Rs.${order.discount.toFixed(0)}` : '';
    const mode = order.paymentMode === 'SPLIT' ? 'CASH+UPI' : order.paymentMode || 'CASH';
    const status = order.paymentStatus === 'PAID' ? 'PAID' : order.paymentStatus;
    const subtotal = Number(order.taxableSubtotal || order.subtotal || order.totalAmount || 0).toFixed(2);

    return applyTemplateTokens(template, {
      store_name: storeName,
      store_address: organization?.address || '',
      store_phone: organization?.phone || '',
      store_gstin: organization?.gstNumber || organization?.taxNumber || '',
      bill_number: String(order.orderNumber || ''),
      date: dateStr,
      time: timeStr,
      items: itemSummary,
      items_count: String(order.items?.length || 1),
      subtotal,
      tax_part: taxPart,
      tax_amount: Number(order.taxAmount || 0).toFixed(2),
      discount_part: discPart,
      discount_amount: Number(order.discount || 0).toFixed(0),
      grand_total: Number(order.totalAmount || 0).toFixed(2),
      payment_mode: mode,
      payment_status: status,
      customer_name: order.customerName || order.customerTradeName || 'Customer',
      customer_name_prefix: order.customerName ? ` ${order.customerName}` : '',
      customer_phone: order.customerPhone ? `+91 ${order.customerPhone.replace(/^91/, '')}` : '',
    });
  },

  renderHoldReminder(
    order: Order,
    organization?: any | null,
    templateOverride?: string
  ): string {
    const template =
      templateOverride && templateOverride.trim().length > 0
        ? templateOverride
        : organization?.featureDefaults?.messageTemplates?.holdReminderTemplate ||
          cachedTemplates.holdReminderTemplate ||
          DEFAULT_HOLD_REMINDER_TEMPLATE;

    const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
    const dateObj = order.createdAt ? new Date(order.createdAt) : new Date();
    const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

    return applyTemplateTokens(template, {
      store_name: storeName,
      store_address: organization?.address || '',
      store_phone: organization?.phone || '',
      bill_number: String(order.orderNumber || ''),
      date: dateStr,
      grand_total: Number(order.totalAmount || 0).toFixed(2),
      customer_name: order.customerName || order.customerTradeName || 'Customer',
      customer_name_prefix: order.customerName ? ` ${order.customerName}` : '',
      customer_phone: order.customerPhone ? `+91 ${order.customerPhone.replace(/^91/, '')}` : '',
    });
  },
};
