import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Order } from '../types';
import { formatQuantityWithUnit } from '../utils/unitHelper';

export interface CustomerContact {
  phone: string;
  name?: string;
  gstNumber?: string;
  tradeName?: string;
  address?: string;
  totalSpent: number;
  visitCount: number;
  lastVisit: string; // ISO date
  lastOrderNumber: string;
}

const CUSTOMER_DIR_KEY = '@udan_customer_directory';

export const WhatsAppService = {
  /**
   * Sanitizes phone number to standard international format (defaults to India +91 if 10 digits).
   */
  cleanPhoneNumber(raw: string, defaultCountryCode = '91'): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10) {
      return `${defaultCountryCode}${digits}`;
    }
    // If it starts with 0 and has 11 digits, strip 0 and prepend 91
    if (digits.length === 11 && digits.startsWith('0')) {
      return `${defaultCountryCode}${digits.slice(1)}`;
    }
    return digits;
  },

  /**
   * Validates if string has at least 10 valid digits.
   */
  isValidPhoneNumber(raw: string): boolean {
    const digits = raw.replace(/\D/g, '');
    return digits.length >= 10;
  },

  /**
   * Formats a professional, high-clarity tax invoice for WhatsApp chats.
   */
  formatInvoiceMessage(order: Order, organization?: any | null): string {
    const storeName = organization?.businessName || organization?.name || 'Udan Store';
    const phone = organization?.phone || '';
    const address = organization?.address || '';
    const gstin = organization?.gstNumber || organization?.taxNumber || '';
    const orderNum = order.orderNumber;

    const dateStr = new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timeStr = new Date(order.createdAt || Date.now()).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const divider = '━━━━━━━━━━━━━━━━━━━━';

    let itemsList = '';
    if (order.items && order.items.length > 0) {
      itemsList = order.items
        .map((it) => {
          const qtyText = it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `${it.quantity}x`;
          const unit = it.unitPrice.toFixed(2);
          const total = (it.totalPrice || it.quantity * it.unitPrice).toFixed(2);
          const taxText = it.taxRate && it.taxRate > 0 ? ` (${it.taxRate}% GST)` : '';
          return `• *${qtyText}* ${it.productName}${taxText}\n   @ ₹${unit} = *₹${total}*`;
        })
        .join('\n\n');
    } else {
      itemsList = `• *1x* Quick Sale = *₹${order.totalAmount.toFixed(2)}*`;
    }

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
    let modeLine = '';
    if (order.paymentMode === 'SPLIT') {
      const cashPart = order.cashAmount !== undefined ? order.cashAmount.toFixed(2) : '0.00';
      const upiPart = order.upiAmount !== undefined ? order.upiAmount.toFixed(2) : order.totalAmount.toFixed(2);
      modeLine = `*Payment:* SPLIT (${statusText})\n💵 Cash Collected: ₹${cashPart}\n📲 UPI Received: ₹${upiPart}`;
    } else {
      const mode = order.paymentMode === 'UPI' ? 'UPI / QR' : 'Cash';
      modeLine = `*Payment:* ${mode} (${statusText})`;
    }

    const refText = order.paymentReference && !order.paymentReference.startsWith('SPLIT:') ? `UTR / Ref: ${order.paymentReference}\n` : '';

    const customerSection = (order.customerGst || order.customerName || order.customerPhone)
      ? `👤 *BILLED TO (CUSTOMER):*\n${order.customerTradeName ? `🏢 *${order.customerTradeName.toUpperCase()}*\n` : ''}${order.customerName ? `👤 Contact: ${order.customerName}\n` : ''}${order.customerPhone ? `📞 Mobile: +91 ${order.customerPhone.replace(/^91/, '')}\n` : ''}${order.customerGst ? `🏛 *GSTIN:* ${order.customerGst}\n` : ''}${order.customerAddress ? `📍 ${order.customerAddress}\n` : ''}${divider}\n`
      : '';

    return `🧾 *${order.customerGst ? 'B2B TAX INVOICE' : 'TAX INVOICE / RECEIPT'}*
🏪 *${storeName.toUpperCase()}*
${address ? `📍 ${address}\n` : ''}${phone ? `📞 Contact: ${phone}\n` : ''}${gstin ? `🏛 GSTIN: ${gstin}\n` : ''}${divider}
${customerSection}*Bill No:* #${orderNum}
*Date & Time:* ${dateStr}, ${timeStr}

*ITEMS PURCHASED:*
${itemsList}
${divider}
Subtotal: ₹${subtotal}
${taxSection}${discountSection}*GRAND TOTAL: ₹${order.totalAmount.toFixed(2)}*

${modeLine}
${refText}${divider}
✨ _Thank you for shopping with us!_
_Please visit again._
🚀 _Fast & Paperless Billing by Udan for Sales_`;
  },

  /**
   * Opens WhatsApp directly with customer chat and pre-filled receipt.
   */
  async sendInvoice(
    phone: string,
    order: Order,
    organization?: any | null
  ): Promise<boolean> {
    const cleanPhone = this.cleanPhoneNumber(phone);
    const message = this.formatInvoiceMessage(order, organization);
    const encoded = encodeURIComponent(message);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encoded}`;

    try {
      await Linking.openURL(waUrl);
      return true;
    } catch {
      // Fallback
      await Linking.openURL(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encoded}`);
      return true;
    }
  },

  /**
   * Opens a blank or custom message to a customer (e.g. for festival promotions).
   */
  async sendMessage(phone: string, message: string): Promise<boolean> {
    const cleanPhone = this.cleanPhoneNumber(phone);
    const encoded = encodeURIComponent(message);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encoded}`;
    try {
      await Linking.openURL(waUrl);
      return true;
    } catch {
      return false;
    }
  },

  // ===================== CUSTOMER DIRECTORY (FESTIVAL LIST) =====================

  /**
   * Loads all saved customers from local storage.
   */
  async loadCustomers(): Promise<CustomerContact[]> {
    try {
      const raw = await AsyncStorage.getItem(CUSTOMER_DIR_KEY);
      if (!raw) return [];
      const list: CustomerContact[] = JSON.parse(raw);
      return list.sort((a, b) => new Date(b.lastVisit).getTime() - new Date(a.lastVisit).getTime());
    } catch {
      return [];
    }
  },

  /**
   * Saves or updates a customer in the directory after invoicing.
   */
  async saveCustomer(
    phone: string,
    amount: number,
    orderNumber: string,
    name?: string,
    gstNumber?: string,
    tradeName?: string,
    address?: string
  ): Promise<CustomerContact[]> {
    try {
      const sanitizedPhone = this.cleanPhoneNumber(phone);
      if (sanitizedPhone.length < 10) return await this.loadCustomers();

      const existing = await this.loadCustomers();
      const existingIdx = existing.findIndex((c) => c.phone === sanitizedPhone);

      const now = new Date().toISOString();
      if (existingIdx >= 0) {
        existing[existingIdx] = {
          ...existing[existingIdx],
          name: name?.trim() || existing[existingIdx].name,
          gstNumber: gstNumber?.trim() || existing[existingIdx].gstNumber,
          tradeName: tradeName?.trim() || existing[existingIdx].tradeName,
          address: address?.trim() || existing[existingIdx].address,
          totalSpent: (existing[existingIdx].totalSpent || 0) + amount,
          visitCount: (existing[existingIdx].visitCount || 0) + 1,
          lastVisit: now,
          lastOrderNumber: orderNumber,
        };
      } else {
        existing.unshift({
          phone: sanitizedPhone,
          name: name?.trim() || undefined,
          gstNumber: gstNumber?.trim() || undefined,
          tradeName: tradeName?.trim() || undefined,
          address: address?.trim() || undefined,
          totalSpent: amount,
          visitCount: 1,
          lastVisit: now,
          lastOrderNumber: orderNumber,
        });
      }

      await AsyncStorage.setItem(CUSTOMER_DIR_KEY, JSON.stringify(existing));
      return existing;
    } catch (err) {
      console.warn('Failed to save customer to directory:', err);
      return [];
    }
  },

  /**
   * Searches the customer directory by phone or name.
   */
  async searchCustomers(query: string): Promise<CustomerContact[]> {
    const all = await this.loadCustomers();
    if (!query.trim()) return all;
    const lower = query.toLowerCase().trim();
    return all.filter(
      (c) => c.phone.includes(lower) || (c.name && c.name.toLowerCase().includes(lower))
    );
  },

  /**
   * Generates a clean comma-separated or newline string for festival broadcasts.
   */
  exportBroadcastList(customers: CustomerContact[]): string {
    return customers
      .map((c) => (c.name ? `${c.name}: +${c.phone}` : `+${c.phone}`))
      .join('\n');
  },
};
