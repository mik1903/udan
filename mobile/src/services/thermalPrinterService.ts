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
   * If text is longer than width, cleanly wraps words into centered lines.
   */
  centerText(text: string, width: number): string {
    if (!text) return '';
    const trimmed = text.trim();
    if (trimmed.length <= width) {
      const leftPad = Math.floor((width - trimmed.length) / 2);
      const rightPad = width - trimmed.length - leftPad;
      return ' '.repeat(leftPad) + trimmed + ' '.repeat(rightPad);
    }
    // Multiline word wrap
    const words = trimmed.split(/\s+/);
    const resultLines: string[] = [];
    let curLine = '';
    for (const w of words) {
      if (!curLine) {
        curLine = w.slice(0, width);
      } else if (curLine.length + 1 + w.length <= width) {
        curLine += ' ' + w;
      } else {
        const leftPad = Math.floor((width - curLine.length) / 2);
        const rightPad = width - curLine.length - leftPad;
        resultLines.push(' '.repeat(leftPad) + curLine + ' '.repeat(rightPad));
        curLine = w.slice(0, width);
      }
    }
    if (curLine) {
      const leftPad = Math.floor((width - curLine.length) / 2);
      const rightPad = width - curLine.length - leftPad;
      resultLines.push(' '.repeat(leftPad) + curLine + ' '.repeat(rightPad));
    }
    return resultLines.join('\n');
  },

  /**
   * Format a two-column line (Left: Name/Qty, Right: Price).
   * Strictly guarantees the line is exactly `width` characters.
   */
  padLine(left: string, right: string, width: number): string {
    const leftTrim = left.trim();
    const rightTrim = right.trim();
    const spaceNeeded = width - leftTrim.length - rightTrim.length;
    if (spaceNeeded > 0) {
      return leftTrim + ' '.repeat(spaceNeeded) + rightTrim;
    }
    if (spaceNeeded === 0) {
      return leftTrim + rightTrim;
    }
    // Truncate left if overflow, ensuring at least 1 space before right
    const maxLeft = Math.max(0, width - rightTrim.length - 1);
    return leftTrim.slice(0, maxLeft) + ' ' + rightTrim;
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
    if (!order) return this.generateTestSlip(paperWidth);

    const width = paperWidth === '80mm' ? this.WIDTH_80MM : this.WIDTH_58MM;
    const storeName = organization?.businessName || organization?.name || 'UDAN RETAIL STORE';
    const address = organization?.address || '';
    const phone = organization?.phone || '';
    const gstin = organization?.gstNumber || organization?.taxNumber || '';

    const d = new Date(order.createdAt || Date.now());
    const dateStr = d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
    const timeStr = d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const lines: string[] = [];

    // Header
    lines.push(this.centerText(storeName.toUpperCase(), width));
    if (address) lines.push(this.centerText(address, width));
    if (phone) lines.push(this.centerText(`Ph: ${phone}`, width));
    if (gstin) lines.push(this.centerText(`GSTIN: ${gstin}`, width));
    lines.push(this.divider('-', width));

    // Bill Info
    const billLabel = `Bill: #${order.orderNumber || '---'}`;
    const dateTimeLabel = `${dateStr} ${timeStr}`;
    if (billLabel.length + 1 + dateTimeLabel.length <= width) {
      lines.push(this.padLine(billLabel, dateTimeLabel, width));
    } else {
      lines.push(billLabel.slice(0, width));
      lines.push(this.padLine('Date:', dateTimeLabel, width));
    }

    if (order.customerGst || order.customerName || order.customerTradeName) {
      if (order.customerTradeName) {
        lines.push(this.padLine('BUYER:', order.customerTradeName.slice(0, width - 7), width));
      } else if (order.customerName) {
        lines.push(this.padLine('CUSTOMER:', order.customerName.slice(0, width - 10), width));
      }
      if (order.customerGst) {
        lines.push(this.padLine('GSTIN:', order.customerGst.slice(0, width - 7), width));
      }
      if (order.customerPhone) {
        const cleanPhone = order.customerPhone.replace(/\D/g, '').slice(-10);
        lines.push(this.padLine('PHONE:', `+91 ${cleanPhone}`, width));
      }
    }
    lines.push(this.divider('-', width));

    // Column Headers & Items
    if (paperWidth === '80mm') {
      // 80mm table: 20 chars name, 5 chars qty, 10 chars rate, 10 chars total, 3 gap spaces = 48 chars
      lines.push('Item Description        Qty       Rate     Total');
      lines.push(this.divider('-', width));

      if (order.items && order.items.length > 0) {
        order.items.forEach((it) => {
          const qty = Number(it.quantity) || 1;
          const qtyDisplay = qty < 1 ? formatQuantityWithUnit(qty, 'KG') : `${qty}`;
          const unitPriceNum = Number(it.unitPrice) || 0;
          const rate = unitPriceNum.toFixed(2);
          const totalPriceNum = it.totalPrice !== undefined && it.totalPrice !== null ? Number(it.totalPrice) : qty * unitPriceNum;
          const itemTotal = totalPriceNum.toFixed(2);
          const pName = (it.productName || 'Item').trim();

          const nameCol = pName.slice(0, 20).padEnd(20);
          const qtyCol = `${qtyDisplay}`.padStart(5);
          const rateCol = `Rs.${rate}`.padStart(10);
          const totalCol = `Rs.${itemTotal}`.padStart(10);
          lines.push(`${nameCol} ${qtyCol} ${rateCol} ${totalCol}`);
        });
      } else {
        const orderTotal = Number(order.totalAmount) || 0;
        lines.push(this.padLine('Quick Sale (1 item)', `Rs.${orderTotal.toFixed(2)}`, width));
      }
    } else {
      // 58mm compact layout
      lines.push(this.padLine('Item (Qty x Rate)', 'Total', width));
      lines.push(this.divider('-', width));

      if (order.items && order.items.length > 0) {
        order.items.forEach((it) => {
          const qty = Number(it.quantity) || 1;
          const qtyDisplay = qty < 1 ? formatQuantityWithUnit(qty, 'KG') : `${qty}`;
          const unitPriceNum = Number(it.unitPrice) || 0;
          const rate = unitPriceNum.toFixed(2);
          const totalPriceNum = it.totalPrice !== undefined && it.totalPrice !== null ? Number(it.totalPrice) : qty * unitPriceNum;
          const itemTotal = totalPriceNum.toFixed(2);
          const pName = (it.productName || 'Item').trim();

          lines.push(pName.slice(0, width));
          const subDetails = `  ${qtyDisplay} x Rs.${rate}`;
          lines.push(this.padLine(subDetails, `Rs.${itemTotal}`, width));
        });
      } else {
        const orderTotal = Number(order.totalAmount) || 0;
        lines.push(this.padLine('Quick Sale (1 item)', `Rs.${orderTotal.toFixed(2)}`, width));
      }
    }

    lines.push(this.divider('-', width));

    // Financial Breakdown
    const rawSubtotal = order.taxableSubtotal !== undefined && order.taxableSubtotal !== null
      ? Number(order.taxableSubtotal)
      : (order.subtotal !== undefined && order.subtotal !== null ? Number(order.subtotal) : Number(order.totalAmount || 0));
    const subtotal = (rawSubtotal || 0).toFixed(2);
    lines.push(this.padLine('Taxable Amount:', `Rs.${subtotal}`, width));

    const discountNum = Number(order.discount) || 0;
    if (discountNum > 0) {
      lines.push(this.padLine('Discount:', `-Rs.${discountNum.toFixed(2)}`, width));
    }

    const taxAmountNum = Number(order.taxAmount) || 0;
    if (taxAmountNum > 0) {
      const igstNum = Number(order.igstAmount) || 0;
      if (order.isInterState || igstNum > 0) {
        lines.push(this.padLine('IGST:', `Rs.${(igstNum || taxAmountNum).toFixed(2)}`, width));
      } else if (order.cgstAmount !== undefined && order.sgstAmount !== undefined) {
        lines.push(this.padLine('CGST:', `Rs.${Number(order.cgstAmount).toFixed(2)}`, width));
        lines.push(this.padLine('SGST:', `Rs.${Number(order.sgstAmount).toFixed(2)}`, width));
      } else {
        const half = (taxAmountNum / 2).toFixed(2);
        lines.push(this.padLine('CGST:', `Rs.${half}`, width));
        lines.push(this.padLine('SGST:', `Rs.${half}`, width));
      }
      lines.push(this.padLine('Total GST:', `Rs.${taxAmountNum.toFixed(2)}`, width));
    }

    const grandTotalNum = Number(order.totalAmount) || 0;
    lines.push(this.divider('=', width));
    lines.push(this.padLine('GRAND TOTAL:', `Rs.${grandTotalNum.toFixed(2)}`, width));
    lines.push(this.divider('=', width));

    // Payment Settlement
    const status = order.paymentStatus === 'PAID' ? 'PAID' : 'PENDING';
    if (order.paymentMode === 'SPLIT') {
      const cashPart = order.cashAmount !== undefined && order.cashAmount !== null ? Number(order.cashAmount).toFixed(2) : '0.00';
      const upiPart = order.upiAmount !== undefined && order.upiAmount !== null ? Number(order.upiAmount).toFixed(2) : grandTotalNum.toFixed(2);
      lines.push(this.padLine('Mode: SPLIT (CASH+UPI)', `Status: ${status}`, width));
      lines.push(this.padLine(' Cash Tendered:', `Rs.${cashPart}`, width));
      lines.push(this.padLine(' UPI Received:', `Rs.${upiPart}`, width));
    } else {
      const mode = order.paymentMode === 'UPI' ? 'UPI PAYMENT' : 'CASH PAYMENT';
      lines.push(this.padLine(`Payment: ${mode}`, `Status: ${status}`, width));
      if (order.paymentReference) {
        lines.push(this.padLine('Ref/UTR:', order.paymentReference.slice(0, width - 9), width));
      }
    }

    lines.push(this.divider('-', width));
    lines.push(this.centerText('THANK YOU FOR YOUR VISIT!', width));
    lines.push(this.centerText('PLEASE VISIT AGAIN', width));
    lines.push(this.centerText('*** Udan for Sales ***', width));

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
      this.centerText('UDAN PRINTER TEST', width),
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
    lines.push(this.centerText('Udan for Sales • Summary', width));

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
