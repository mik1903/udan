import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Order } from '../types';
import { MessageTemplateService } from './messageTemplateService';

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
   * Formats a professional, high-clarity tax invoice for WhatsApp chats using the active store template.
   */
  formatInvoiceMessage(order: Order, organization?: any | null): string {
    return MessageTemplateService.renderWhatsAppInvoice(order, organization);
  },

  /**
   * Opens WhatsApp directly with customer chat and pre-filled receipt.
   */
  async sendInvoice(
    phone: string,
    order: Order,
    organization?: any | null
  ): Promise<boolean> {
    await MessageTemplateService.ensureLoaded(organization?.id);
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
