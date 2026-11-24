import { Linking, Platform, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Order } from '../types';
import { formatQuantityWithUnit } from '../utils/unitHelper';

export interface BluetoothPrinterDevice {
  id: string;
  name: string;
  type: 'BLUETOOTH' | 'NETWORK' | 'USB';
  paperWidth: '58mm' | '80mm';
  isConnected?: boolean;
  lastConnected?: string;
}

const PAIRED_PRINTERS_KEY = '@udan_paired_printers';
const ACTIVE_PRINTER_KEY = '@udan_active_printer';

export const ThermalPrinterService = {
  // Line widths in standard Font A monospace
  WIDTH_58MM: 32,
  WIDTH_80MM: 48,

  /**
   * Center text within specified line width.
   */
  centerText(text: string, width: number): string {
    if (text.length >= width) return text.slice(0, width);
    const leftPad = Math.floor((width - text.length) / 2);
    const rightPad = width - text.length - leftPad;
    return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
  },

  /**
   * Format a two-column line (Left: Name/Qty, Right: Price).
   */
  padLine(left: string, right: string, width: number): string {
    const spaceNeeded = width - left.length - right.length;
    if (spaceNeeded > 0) {
      return left + ' '.repeat(spaceNeeded) + right;
    }
    // Truncate left if overflow
    const maxLeft = width - right.length - 1;
    return left.slice(0, maxLeft) + ' ' + right;
  },

  /**
   * Creates a solid divider line.
   */
  divider(char = '-', width: number): string {
    return char.repeat(width);
  },

  /**
   * Formats a clean, high-contrast monospace receipt slip for 58mm (32 chars) or 80mm (48 chars).
   */
  formatReceiptText(
    order: Order,
    organization?: any | null,
    paperWidth: '58mm' | '80mm' = '58mm'
  ): string {
    const width = paperWidth === '80mm' ? this.WIDTH_80MM : this.WIDTH_58MM;
    const storeName = organization?.businessName || organization?.name || 'UDAN RETAIL STORE';
    const address = organization?.address || '';
    const phone = organization?.phone || '';
    const gstin = organization?.gstNumber || organization?.taxNumber || '';

    const dateStr = new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timeStr = new Date(order.createdAt || Date.now()).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const lines: string[] = [];

    // Header
    lines.push(this.centerText(storeName.toUpperCase(), width));
    if (address) lines.push(this.centerText(address, width));
    if (phone) lines.push(this.centerText(`Ph: ${phone}`, width));
    if (gstin) lines.push(this.centerText(`GSTIN: ${gstin}`, width));
    lines.push(this.divider('-', width));

    // Bill Info
    lines.push(this.padLine(`Bill: #${order.orderNumber}`, `${dateStr} ${timeStr}`, width));
    if (order.customerGst || order.customerName) {
      if (order.customerGst) lines.push(this.padLine('GSTIN (BUYER):', order.customerGst, width));
      if (order.customerTradeName) lines.push(this.padLine('BUYER:', order.customerTradeName.slice(0, width - 7), width));
      if (order.customerName) lines.push(this.padLine('CONTACT:', order.customerName.slice(0, width - 9), width));
      if (order.customerPhone) lines.push(this.padLine('PHONE:', `+91 ${order.customerPhone.replace(/^91/, '')}`, width));
    }
    lines.push(this.divider('-', width));

    // Column Headers
    if (paperWidth === '80mm') {
      lines.push(this.padLine('Item Description         Qty   Rate', 'Total', width));
    } else {
      lines.push(this.padLine('Item (Qty x Rate)', 'Total', width));
    }
    lines.push(this.divider('-', width));

    // Items
    if (order.items && order.items.length > 0) {
      order.items.forEach((it) => {
        const qty = it.quantity;
        const qtyDisplay = qty < 1 ? formatQuantityWithUnit(qty, 'KG') : `${qty}`;
        const rate = it.unitPrice.toFixed(2);
        const itemTotal = (it.totalPrice || qty * it.unitPrice).toFixed(2);

        if (paperWidth === '80mm') {
          const nameCol = it.productName.slice(0, 22).padEnd(22);
          const qtyCol = `${qtyDisplay}`.padStart(7);
          const rateCol = `₹${rate}`.padStart(9);
          const left = `${nameCol}${qtyCol}${rateCol}`;
          lines.push(this.padLine(left, `₹${itemTotal}`, width));
        } else {
          // 58mm (2-inch compact)
          lines.push(it.productName.slice(0, width));
          const subDetails = ` ${qtyDisplay} x ₹${rate}`;
          lines.push(this.padLine(subDetails, `₹${itemTotal}`, width));
        }
      });
    } else {
      lines.push(this.padLine('Quick Sale (1 item)', `₹${order.totalAmount.toFixed(2)}`, width));
    }

    lines.push(this.divider('-', width));

    // Financial Breakdown
    const subtotal = (order.taxableSubtotal || order.subtotal || order.totalAmount).toFixed(2);
    lines.push(this.padLine('Taxable Amount:', `₹${subtotal}`, width));

    if (order.discount && order.discount > 0) {
      lines.push(this.padLine('Discount:', `-₹${order.discount.toFixed(2)}`, width));
    }

    if (order.taxAmount && order.taxAmount > 0) {
      if (order.isInterState || (order.igstAmount && order.igstAmount > 0)) {
        lines.push(this.padLine('IGST:', `₹${(order.igstAmount || order.taxAmount).toFixed(2)}`, width));
      } else if (order.cgstAmount !== undefined && order.sgstAmount !== undefined) {
        lines.push(this.padLine('CGST:', `₹${order.cgstAmount.toFixed(2)}`, width));
        lines.push(this.padLine('SGST:', `₹${order.sgstAmount.toFixed(2)}`, width));
      } else {
        const half = (order.taxAmount / 2).toFixed(2);
        lines.push(this.padLine('CGST:', `₹${half}`, width));
        lines.push(this.padLine('SGST:', `₹${half}`, width));
      }
      lines.push(this.padLine('Total GST:', `₹${order.taxAmount.toFixed(2)}`, width));
    }

    lines.push(this.divider('=', width));
    lines.push(this.padLine('GRAND TOTAL:', `Rs.${order.totalAmount.toFixed(2)}`, width));
    lines.push(this.divider('=', width));

    // Payment Settlement
    const status = order.paymentStatus === 'PAID' ? 'PAID' : 'PENDING';
    if (order.paymentMode === 'SPLIT') {
      const cashPart = order.cashAmount !== undefined ? order.cashAmount.toFixed(2) : '0.00';
      const upiPart = order.upiAmount !== undefined ? order.upiAmount.toFixed(2) : order.totalAmount.toFixed(2);
      lines.push(this.padLine('Mode: SPLIT (CASH+UPI)', `Status: ${status}`, width));
      lines.push(this.padLine(' Cash Tendered:', `Rs.${cashPart}`, width));
      lines.push(this.padLine(' UPI Received:', `Rs.${upiPart}`, width));
    } else {
      const mode = order.paymentMode === 'UPI' ? 'UPI PAYMENT' : 'CASH PAYMENT';
      lines.push(this.padLine(`Mode: ${mode}`, `Status: ${status}`, width));
      if (order.paymentReference) {
        lines.push(this.padLine('Ref/UTR:', order.paymentReference, width));
      }
    }

    lines.push(this.divider('-', width));
    lines.push(this.centerText('THANK YOU FOR YOUR VISIT!', width));
    lines.push(this.centerText('PLEASE COME AGAIN', width));
    lines.push(this.centerText('*** Powered by Udan POS ***', width));

    return lines.join('\n');
  },

  /**
   * Generates authentic ESC/POS binary bytecode stream for thermal receipt printers.
   * ESC @ : Initialize printer
   * ESC a 1 : Center
   * ESC ! 0x30 : Double Height & Double Width
   * GS V 66 0 : Cut paper
   */
  generateEscPosCommands(
    order: Order,
    organization?: any | null,
    paperWidth: '58mm' | '80mm' = '58mm'
  ): string {
    const rawText = this.formatReceiptText(order, organization, paperWidth);

    // ESC/POS control codes
    const ESC = '\x1B';
    const GS = '\x1D';
    const INIT = `${ESC}@`; // Initialize
    const CUT = `${GS}V\x41\x03`; // Feed and cut
    const DRAWER = `${ESC}p\x00\x19\xFA`; // Cash drawer kick pulse

    // Prepend init and append line feeds & cut
    return `${INIT}\n${rawText}\n\n\n\n${CUT}${order.paymentMode === 'CASH' ? DRAWER : ''}`;
  },

  /**
   * Formats a short diagnostic test slip to verify paper feed, alignment, and print density.
   */
  generateTestSlip(paperWidth: '58mm' | '80mm' = '58mm'): string {
    const width = paperWidth === '80mm' ? this.WIDTH_80MM : this.WIDTH_58MM;
    const lines = [
      this.centerText('UDAN POS PRINTER TEST', width),
      this.centerText(`Format: ${paperWidth} Monospace`, width),
      this.divider('=', width),
      this.padLine('Paper Width:', paperWidth, width),
      this.padLine('Columns:', `${width} chars`, width),
      this.padLine('Test Timestamp:', new Date().toLocaleTimeString(), width),
      this.divider('-', width),
      this.centerText('0123456789 ABCDEF', width),
      this.centerText('Alignment: OK | Feed: OK', width),
      this.divider('=', width),
      this.centerText('TEST PRINT SUCCESSFUL', width),
    ];
    return lines.join('\n');
  },

  // ===================== BLUETOOTH PRINTER MANAGEMENT =====================

  /**
   * Loads list of paired / known Bluetooth printers from local storage.
   */
  async getPairedPrinters(): Promise<BluetoothPrinterDevice[]> {
    try {
      const raw = await AsyncStorage.getItem(PAIRED_PRINTERS_KEY);
      if (!raw) {
        // Return default popular printer profiles for easy 1-tap connection
        return [
          {
            id: 'bt-printer-01',
            name: 'MPT-II (Bluetooth Mini)',
            type: 'BLUETOOTH',
            paperWidth: '58mm',
            isConnected: false,
          },
          {
            id: 'bt-printer-02',
            name: 'RPP02N / POS-58',
            type: 'BLUETOOTH',
            paperWidth: '58mm',
            isConnected: false,
          },
          {
            id: 'bt-printer-03',
            name: 'TVS RP3150 / 80mm',
            type: 'BLUETOOTH',
            paperWidth: '80mm',
            isConnected: false,
          },
        ];
      }
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  /**
   * Retrieves active connected printer.
   */
  async getActivePrinter(): Promise<BluetoothPrinterDevice | null> {
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_PRINTER_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Sets active connected printer.
   */
  async setActivePrinter(device: BluetoothPrinterDevice | null): Promise<void> {
    try {
      if (device) {
        await AsyncStorage.setItem(ACTIVE_PRINTER_KEY, JSON.stringify(device));
      } else {
        await AsyncStorage.removeItem(ACTIVE_PRINTER_KEY);
      }
    } catch (err) {
      console.warn('Failed to set active printer:', err);
    }
  },

  /**
   * Saves a newly paired Bluetooth printer.
   */
  async savePairedPrinter(device: BluetoothPrinterDevice): Promise<BluetoothPrinterDevice[]> {
    try {
      const current = await this.getPairedPrinters();
      const filtered = current.filter((p) => p.id !== device.id);
      filtered.unshift(device);
      await AsyncStorage.setItem(PAIRED_PRINTERS_KEY, JSON.stringify(filtered));
      return filtered;
    } catch {
      return [];
    }
  },

  // ===================== HARDWARE DISPATCH / PRINT JOB =====================

  /**
   * Dispatches the print job to connected Bluetooth thermal printer or ESC/POS service.
   * Supports:
   * 1. RawBT / Bluetooth ESC/POS print services (widely used in India with 58/80mm mini-printers)
   * 2. System Share / Print intent fallback
   */
  async printOrder(
    order: Order,
    organization?: any | null,
    paperWidth: '58mm' | '80mm' = '58mm'
  ): Promise<{ success: boolean; method: string; message: string }> {
    const escPosContent = this.generateEscPosCommands(order, organization, paperWidth);
    const plainText = this.formatReceiptText(order, organization, paperWidth);

    // 1. Try RawBT Print Service URL scheme (The #1 standard for Android Bluetooth ESC/POS printers)
    // rawbt:data:base64,...
    try {
      const base64Data = Buffer ? Buffer.from(escPosContent).toString('base64') : btoa(escPosContent);
      const rawbtUri = `rawbt:data:base64,${base64Data}`;

      const canRawbt = await Linking.canOpenURL(rawbtUri).catch(() => false);
      if (canRawbt) {
        await Linking.openURL(rawbtUri);
        return {
          success: true,
          method: 'RAWBT_BLUETOOTH',
          message: `Dispatched to Bluetooth thermal printer (${paperWidth})`,
        };
      }
    } catch {
      // Continue to fallback
    }

    // 2. Fallback: Native Share / System Print dialog
    try {
      await Share.share({
        title: `Receipt #${order.orderNumber}`,
        message: plainText,
      });
      return {
        success: true,
        method: 'SYSTEM_PRINT',
        message: `Receipt slip ready for printer (${paperWidth})`,
      };
    } catch (err: any) {
      return {
        success: false,
        method: 'ERROR',
        message: err?.message || 'Could not dispatch print job',
      };
    }
  },

  /**
   * Formats a complete Day-End Closing Z-Report for thermal printers.
   */
  formatZReportText(
    report: any,
    organization?: any | null,
    paperWidth: '58mm' | '80mm' = '58mm'
  ): string {
    const width = paperWidth === '80mm' ? this.WIDTH_80MM : this.WIDTH_58MM;
    const storeName = organization?.businessName || organization?.name || 'UDAN RETAIL STORE';
    const lines: string[] = [];

    lines.push(this.centerText(storeName.toUpperCase(), width));
    lines.push(this.centerText('*** END OF DAY Z-REPORT ***', width));
    lines.push(this.centerText('DAILY REGISTER CLOSING TALLY', width));
    lines.push(this.divider('=', width));

    lines.push(this.padLine('Report ID:', `#${report.id}`, width));
    lines.push(this.padLine('Date:', report.dateDisplay, width));
    lines.push(this.padLine('Closed At:', new Date(report.closedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), width));
    lines.push(this.padLine('Closed By:', report.closedBy, width));
    lines.push(this.divider('-', width));

    lines.push(this.centerText('-- COLLECTIONS & REVENUE --', width));
    lines.push(this.padLine('Total Invoices:', `${report.totalInvoices} Paid`, width));
    lines.push(this.padLine('Cash Sales:', `Rs.${report.cashSales.toFixed(2)}`, width));
    lines.push(this.padLine('UPI Sales:', `Rs.${report.upiSales.toFixed(2)}`, width));
    if (report.splitBillsCount > 0) {
      lines.push(this.padLine('Split Bills:', `${report.splitBillsCount} bills`, width));
    }
    lines.push(this.divider('-', width));
    lines.push(this.padLine('GROSS SALES:', `Rs.${report.totalRevenue.toFixed(2)}`, width));
    lines.push(this.padLine('Est. Profit:', `Rs.${report.estimatedProfit.toFixed(2)} (${report.profitMargin.toFixed(0)}%)`, width));
    lines.push(this.divider('-', width));

    lines.push(this.centerText('-- CASH DRAWER TALLY --', width));
    lines.push(this.padLine('Opening Float:', `Rs.${report.openingFloat.toFixed(2)}`, width));
    lines.push(this.padLine('Cash Collected:', `Rs.${report.cashSales.toFixed(2)}`, width));
    lines.push(this.padLine('Expected Drawer:', `Rs.${report.expectedCash.toFixed(2)}`, width));
    lines.push(this.padLine('Counted Cash:', `Rs.${report.countedCash.toFixed(2)}`, width));
    const varSymbol = report.cashVariance === 0 ? 'Rs.0.00' : (report.cashVariance > 0 ? '+Rs.' : '-Rs.') + Math.abs(report.cashVariance).toFixed(2);
    lines.push(this.padLine('Tally Variance:', varSymbol, width));
    lines.push(this.divider('-', width));

    if (report.cancelledInvoices > 0) {
      lines.push(this.padLine('Void/Cancelled:', `${report.cancelledInvoices} bills (Rs.${report.cancelledAmount.toFixed(2)})`, width));
      lines.push(this.divider('-', width));
    }

    if (report.topSellingProducts && report.topSellingProducts.length > 0) {
      lines.push(this.centerText('-- TOP PRODUCTS SOLD --', width));
      report.topSellingProducts.slice(0, 4).forEach((p: any, i: number) => {
        lines.push(this.padLine(`${i + 1}. ${p.name.slice(0, 16)}`, `${p.quantity}x Rs.${p.revenue.toFixed(0)}`, width));
      });
      lines.push(this.divider('-', width));
    }

    lines.push('');
    lines.push(this.centerText('Cashier: _______________', width));
    lines.push('');
    lines.push(this.centerText('Manager: _______________', width));
    lines.push(this.divider('=', width));
    lines.push(this.centerText('Udan POS Fiscal Summary', width));

    return lines.join('\n');
  },

  /**
   * Dispatches the Z-Report to Bluetooth thermal printer or native print sheet.
   */
  async printZReport(
    report: any,
    organization?: any | null,
    paperWidth: '58mm' | '80mm' = '58mm'
  ): Promise<{ success: boolean; method: string; message: string }> {
    const rawText = this.formatZReportText(report, organization, paperWidth);

    const ESC = '\x1B';
    const GS = '\x1D';
    const INIT = `${ESC}@`;
    const CUT = `${GS}V\x41\x03`;
    const DRAWER = `${ESC}p\x00\x19\xFA`;
    const escPosContent = `${INIT}\n${rawText}\n\n\n\n${CUT}${DRAWER}`;

    try {
      const base64Data = Buffer ? Buffer.from(escPosContent).toString('base64') : btoa(escPosContent);
      const rawbtUri = `rawbt:data:base64,${base64Data}`;

      const canRawbt = await Linking.canOpenURL(rawbtUri).catch(() => false);
      if (canRawbt) {
        await Linking.openURL(rawbtUri);
        return {
          success: true,
          method: 'RAWBT_BLUETOOTH',
          message: `Dispatched Z-Report to Bluetooth printer (${paperWidth})`,
        };
      }
    } catch {
      // Continue to fallback
    }

    try {
      await Share.share({
        title: `Z-Report ${report.id}`,
        message: rawText,
      });
      return {
        success: true,
        method: 'SYSTEM_PRINT',
        message: `Z-Report slip ready for printer (${paperWidth})`,
      };
    } catch (err: any) {
      return {
        success: false,
        method: 'ERROR',
        message: err?.message || 'Could not dispatch print job',
      };
    }
  },
};
