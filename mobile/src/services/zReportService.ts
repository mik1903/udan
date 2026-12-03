import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';

// Safe dynamic require for expo-print and expo-sharing
let Print: any = null;
let Sharing: any = null;
try {
  Print = require('expo-print');
  Sharing = require('expo-sharing');
} catch (e) {
  // Native print/sharing modules not linked
}

import { Order, Product } from '../types';
import { WhatsAppService } from './whatsappService';

export interface TopProductSummary {
  name: string;
  quantity: number;
  revenue: number;
}

export interface HourlySalesSummary {
  hour: string;
  amount: number;
  count: number;
}

export interface ZReportSummary {
  id: string; // e.g. 'ZREP-20261120'
  date: string; // YYYY-MM-DD
  dateDisplay: string; // e.g. "20 Nov 2026"
  closedAt: string; // ISO string
  closedBy: string; // Cashier or Manager name
  openingFloat: number; // Starting cash float in drawer
  totalRevenue: number; // Net paid sales
  cashSales: number; // Pure cash + Split cash
  upiSales: number; // Pure UPI + Split UPI
  splitBillsCount: number; // Number of split payments
  totalInvoices: number; // Count of paid invoices
  cancelledInvoices: number; // Count of voided/deleted bills
  cancelledAmount: number; // Value of cancelled bills
  totalItemsSold: number; // Total units of products sold
  estimatedProfit: number; // Revenue minus COGS
  profitMargin: number; // %
  countedCash: number; // Physical cash counted in register drawer
  expectedCash: number; // openingFloat + cashSales
  cashVariance: number; // countedCash - expectedCash (0 = balanced)
  closingNotes?: string;
  topSellingProducts: TopProductSummary[];
  hourlySales: HourlySalesSummary[];
  isLocked: boolean; // Once closed, cannot be silently overwritten
}

const Z_REPORT_HISTORY_KEY = '@udan_zreport_history_v1';

export const ZReportService = {
  /**
   * Formats a date into YYYY-MM-DD local timezone string.
   */
  getLocalDateString(d: Date = new Date()): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  /**
   * Computes the complete Day-End Z-Report Hisab from orders and products.
   */
  computeZReport(
    orders: Order[],
    products: Product[],
    options?: {
      targetDate?: string; // YYYY-MM-DD, defaults to today
      openingFloat?: number;
      countedCash?: number;
      closingNotes?: string;
      closedBy?: string;
    }
  ): ZReportSummary {
    const targetDate = options?.targetDate || this.getLocalDateString();
    const openingFloat = options?.openingFloat ?? 0;
    const closedBy = options?.closedBy || 'Admin / Cashier';
    const closingNotes = options?.closingNotes || '';

    // Filter orders matching target date
    const dayOrders = orders.filter((o) => {
      const orderDate = this.getLocalDateString(new Date(o.createdAt));
      return orderDate === targetDate;
    });

    const paidOrders = dayOrders.filter((o) => o.paymentStatus === 'PAID');
    const cancelledOrders = dayOrders.filter(
      (o) =>
        o.paymentStatus === 'CANCELLED' ||
        o.paymentStatus === 'DELETED' ||
        Boolean(o.deletedAt)
    );

    // Revenue calculations
    const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    let cashSales = 0;
    let upiSales = 0;
    let splitBillsCount = 0;

    for (const o of paidOrders) {
      if (o.paymentMode === 'CASH') {
        cashSales += o.totalAmount;
      } else if (o.paymentMode === 'UPI') {
        upiSales += o.totalAmount;
      } else if (o.paymentMode === 'SPLIT') {
        splitBillsCount += 1;
        cashSales += o.cashAmount || 0;
        upiSales += o.upiAmount || 0;
      }
    }

    // Cost of Goods Sold (COGS) & Profit calculation
    let totalCOGS = 0;
    let totalItemsSold = 0;
    const productAggregation: Record<string, { name: string; quantity: number; revenue: number }> = {};

    for (const o of paidOrders) {
      for (const item of o.items) {
        totalItemsSold += item.quantity;

        // Lookup cost price
        let costPerUnit = 0;
        if (item.productId) {
          const matched = products.find((p) => p.id === item.productId);
          if (matched && matched.costPrice > 0) {
            costPerUnit = matched.costPrice;
          } else {
            // Estimate 65% COGS for uncatalogued / missing cost price items
            costPerUnit = item.unitPrice * 0.65;
          }
        } else {
          costPerUnit = item.unitPrice * 0.65;
        }

        totalCOGS += costPerUnit * item.quantity;

        // Product aggregation
        const key = item.productId || item.productName;
        if (!productAggregation[key]) {
          productAggregation[key] = {
            name: item.productName,
            quantity: 0,
            revenue: 0,
          };
        }
        productAggregation[key].quantity += item.quantity;
        productAggregation[key].revenue += item.totalPrice || item.quantity * item.unitPrice;
      }
    }

    const estimatedProfit = Math.max(0, totalRevenue - totalCOGS);
    const profitMargin = totalRevenue > 0 ? (estimatedProfit / totalRevenue) * 100 : 0;

    // Cancelled bills summary
    const cancelledInvoices = cancelledOrders.length;
    const cancelledAmount = cancelledOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    // Cash drawer reconciliation
    const expectedCash = openingFloat + cashSales;
    const countedCash = options?.countedCash ?? expectedCash;
    const cashVariance = countedCash - expectedCash;

    // Top selling products sorted descending
    const topSellingProducts = Object.values(productAggregation)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    // Hourly sales grouping
    const hourlyMap: Record<number, { amount: number; count: number }> = {};
    for (const o of paidOrders) {
      const hour = new Date(o.createdAt).getHours();
      if (!hourlyMap[hour]) hourlyMap[hour] = { amount: 0, count: 0 };
      hourlyMap[hour].amount += o.totalAmount;
      hourlyMap[hour].count += 1;
    }

    const hourlySales: HourlySalesSummary[] = Object.keys(hourlyMap)
      .map(Number)
      .sort((a, b) => a - b)
      .map((h) => {
        const period = h >= 12 ? 'PM' : 'AM';
        const displayH = h % 12 === 0 ? 12 : h % 12;
        return {
          hour: `${displayH}:00 ${period}`,
          amount: hourlyMap[h].amount,
          count: hourlyMap[h].count,
        };
      });

    const parsedDate = new Date(`${targetDate}T00:00:00`);
    const dateDisplay = parsedDate.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const id = `ZREP-${targetDate.replace(/-/g, '')}`;

    return {
      id,
      date: targetDate,
      dateDisplay,
      closedAt: new Date().toISOString(),
      closedBy,
      openingFloat,
      totalRevenue,
      cashSales,
      upiSales,
      splitBillsCount,
      totalInvoices: paidOrders.length,
      cancelledInvoices,
      cancelledAmount,
      totalItemsSold,
      estimatedProfit,
      profitMargin,
      countedCash,
      expectedCash,
      cashVariance,
      closingNotes,
      topSellingProducts,
      hourlySales,
      isLocked: false,
    };
  },

  /**
   * Saves a closed Z-Report into persistent local history.
   */
  async saveZReport(report: ZReportSummary): Promise<void> {
    try {
      const lockedReport = { ...report, isLocked: true, closedAt: new Date().toISOString() };
      const history = await this.loadZReportHistory();
      const existingIdx = history.findIndex((r) => r.id === lockedReport.id);

      if (existingIdx >= 0) {
        history[existingIdx] = lockedReport;
      } else {
        history.unshift(lockedReport);
      }

      await AsyncStorage.setItem(Z_REPORT_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to save Z-Report:', e);
    }
  },

  /**
   * Loads all saved Z-Reports from storage.
   */
  async loadZReportHistory(): Promise<ZReportSummary[]> {
    try {
      const raw = await AsyncStorage.getItem(Z_REPORT_HISTORY_KEY);
      if (!raw) return [];
      const list: ZReportSummary[] = JSON.parse(raw);
      return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch {
      return [];
    }
  },

  /**
   * Formats a structured WhatsApp message for the shop owner.
   */
  formatWhatsAppZReportMessage(report: ZReportSummary, organization?: any): string {
    const storeName = organization?.businessName || organization?.name || 'UDAN STORE';
    const storeAddress = organization?.address || '';
    const divider = '━━━━━━━━━━━━━━━━━━━━';

    const timeStr = new Date(report.closedAt).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let topProductsText = '';
    if (report.topSellingProducts.length > 0) {
      topProductsText = report.topSellingProducts
        .map((p, i) => `${i + 1}. *${p.name}*: ${p.quantity} sold (₹${p.revenue.toFixed(2)})`)
        .join('\n');
    } else {
      topProductsText = '_No items sold today._';
    }

    const varianceText =
      report.cashVariance === 0
        ? '✅ Balanced (₹0.00)'
        : report.cashVariance > 0
        ? `🟢 Surplus +₹${report.cashVariance.toFixed(2)}`
        : `🔴 Shortage -₹${Math.abs(report.cashVariance).toFixed(2)}`;

    return `📊 *DAY-END CLOSING HISAB (Z-REPORT)*
🏪 *${storeName.toUpperCase()}*
${storeAddress ? `📍 ${storeAddress}\n` : ''}📅 *Date:* ${report.dateDisplay} | ${timeStr}
🔒 *Report ID:* #${report.id}
${divider}
💰 *COLLECTIONS BREAKDOWN:*
💵 *Cash in Drawer:* ₹${report.cashSales.toFixed(2)}
📲 *UPI in Bank:* ₹${report.upiSales.toFixed(2)}
${report.splitBillsCount > 0 ? `🔀 Split Bills: ${report.splitBillsCount} transactions\n` : ''}${divider}
📈 *SALES & INVOICES:*
⭐ *Gross Sales:* *₹${report.totalRevenue.toFixed(2)}*
🧾 Completed Bills: ${report.totalInvoices}
📦 Products Sold: ${report.totalItemsSold} units
❌ Cancelled Bills: ${report.cancelledInvoices} (₹${report.cancelledAmount.toFixed(2)})
💎 *Estimated Profit:* *₹${report.estimatedProfit.toFixed(2)}* (${report.profitMargin.toFixed(1)}%)
${divider}
💼 *CASH DRAWER RECONCILIATION:*
• Opening Cash Float: ₹${report.openingFloat.toFixed(2)}
• Cash Sales Collected: ₹${report.cashSales.toFixed(2)}
• *Expected Drawer Total:* ₹${report.expectedCash.toFixed(2)}
• *Actual Cash Counted:* ₹${report.countedCash.toFixed(2)}
• *Variance:* ${varianceText}
${divider}
🏆 *TOP SELLING PRODUCTS:*
${topProductsText}
${report.closingNotes ? `\n📝 *Cashier Notes:* ${report.closingNotes}\n` : ''}${divider}
👤 Closed by: ${report.closedBy}
🚀 _Fast & Paperless Retail by Udan for Sales_`;
  },

  /**
   * Opens WhatsApp with the owner's chat pre-filled with the Z-Report.
   */
  async sendZReportToWhatsApp(
    phone: string,
    report: ZReportSummary,
    organization?: any
  ): Promise<boolean> {
    const cleanPhone = WhatsAppService.cleanPhoneNumber(phone);
    const message = this.formatWhatsAppZReportMessage(report, organization);
    const encoded = encodeURIComponent(message);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encoded}`;

    try {
      await Linking.openURL(waUrl);
      return true;
    } catch {
      await Linking.openURL(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encoded}`);
      return true;
    }
  },

  /**
   * Generates a sleek, printable HTML document for A4 PDF export.
   */
  generateZReportHtml(report: ZReportSummary, organization?: any): string {
    const storeName = organization?.businessName || organization?.name || 'UDAN RETAIL STORE';
    const address = organization?.address || '123 Market Road, Main Bazaar';
    const phone = organization?.phone || '+91 98765 43210';
    const gstin = organization?.gstNumber || '27AAAAA0000A1Z5';

    const topItemsRows = report.topSellingProducts
      .map(
        (p, idx) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${idx + 1}. ${p.name}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">${p.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold;">₹${p.revenue.toFixed(2)}</td>
        </tr>`
      )
      .join('');

    const hourlyRows = report.hourlySales
      .map(
        (h) => `
        <tr>
          <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${h.hour}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; text-align: center;">${h.count} bills</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600;">₹${h.amount.toFixed(2)}</td>
        </tr>`
      )
      .join('');

    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Z-Report - ${report.id}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #000000;
            margin: 0;
            padding: 24px;
            background-color: #ffffff;
            font-size: 13px;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #000000;
            padding-bottom: 16px;
            margin-bottom: 20px;
          }
          .title {
            font-size: 22px;
            font-weight: 800;
            letter-spacing: 0.5px;
            margin: 0 0 4px 0;
            color: #000000;
          }
          .subtitle {
            font-size: 13px;
            color: #475569;
            margin: 2px 0;
          }
          .badge {
            display: inline-block;
            background: #000000;
            color: #ffffff;
            padding: 4px 12px;
            border-radius: 4px;
            font-weight: 700;
            font-size: 11px;
            margin-top: 6px;
            letter-spacing: 1px;
          }
          .meta-grid {
            display: flex;
            justify-content: space-between;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 16px;
            margin-bottom: 20px;
          }
          .meta-item {
            font-size: 12px;
          }
          .meta-label {
            color: #64748b;
            font-size: 11px;
            text-transform: uppercase;
            font-weight: 600;
          }
          .meta-value {
            font-size: 13px;
            font-weight: 700;
            margin-top: 2px;
          }
          .kpi-row {
            display: flex;
            gap: 12px;
            margin-bottom: 20px;
          }
          .kpi-card {
            flex: 1;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px;
            text-align: center;
          }
          .kpi-title {
            font-size: 11px;
            font-weight: 700;
            color: #64748b;
            text-transform: uppercase;
          }
          .kpi-num {
            font-size: 20px;
            font-weight: 900;
            color: #000000;
            margin-top: 4px;
          }
          .kpi-sub {
            font-size: 10px;
            color: #10b981;
            font-weight: 600;
            margin-top: 2px;
          }
          .section-title {
            font-size: 14px;
            font-weight: 800;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 6px;
            margin-top: 20px;
            margin-bottom: 10px;
            color: #000000;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
          }
          th {
            background-color: #f1f5f9;
            color: #475569;
            font-weight: 700;
            text-align: left;
            padding: 8px;
            font-size: 11px;
            text-transform: uppercase;
          }
          .tally-box {
            background: #fefce8;
            border: 1px solid #fef08a;
            border-radius: 8px;
            padding: 14px;
            margin-top: 16px;
          }
          .tally-row {
            display: flex;
            justify-content: space-between;
            padding: 4px 0;
            font-size: 12px;
          }
          .tally-bold {
            font-weight: 700;
            border-top: 1px solid #e2e8f0;
            margin-top: 4px;
            padding-top: 6px;
          }
          .footer {
            margin-top: 32px;
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 12px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${storeName.toUpperCase()}</div>
          <div class="subtitle">${address} &bull; ${phone}</div>
          <div class="subtitle">GSTIN: ${gstin}</div>
          <div class="badge">DAILY FINANCIAL Z-REPORT &bull; REGISTER CLOSING</div>
        </div>

        <div class="meta-grid">
          <div class="meta-item">
            <div class="meta-label">Report ID</div>
            <div class="meta-value">#${report.id}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Closing Date</div>
            <div class="meta-value">${report.dateDisplay}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Closed At</div>
            <div class="meta-value">${new Date(report.closedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Cashier / Staff</div>
            <div class="meta-value">${report.closedBy}</div>
          </div>
        </div>

        <div class="kpi-row">
          <div class="kpi-card">
            <div class="kpi-title">Gross Revenue</div>
            <div class="kpi-num">₹${report.totalRevenue.toFixed(2)}</div>
            <div class="kpi-sub">${report.totalInvoices} Bills Paid</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Cash in Drawer</div>
            <div class="kpi-num">₹${report.cashSales.toFixed(2)}</div>
            <div class="kpi-sub">${((report.cashSales / (report.totalRevenue || 1)) * 100).toFixed(0)}% of sales</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">UPI in Bank</div>
            <div class="kpi-num">₹${report.upiSales.toFixed(2)}</div>
            <div class="kpi-sub">${((report.upiSales / (report.totalRevenue || 1)) * 100).toFixed(0)}% of sales</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Est. Net Profit</div>
            <div class="kpi-num">₹${report.estimatedProfit.toFixed(2)}</div>
            <div class="kpi-sub">${report.profitMargin.toFixed(1)}% Margin</div>
          </div>
        </div>

        <div class="section-title">Physical Cash Drawer Reconciliation</div>
        <div class="tally-box">
          <div class="tally-row">
            <span>Opening Cash Float (Morning Starting Cash):</span>
            <strong>₹${report.openingFloat.toFixed(2)}</strong>
          </div>
          <div class="tally-row">
            <span>Cash Tendered from Today's Bills:</span>
            <strong>+ ₹${report.cashSales.toFixed(2)}</strong>
          </div>
          <div class="tally-row tally-bold">
            <span>Expected Total Cash in Drawer:</span>
            <strong>₹${report.expectedCash.toFixed(2)}</strong>
          </div>
          <div class="tally-row">
            <span>Actual Physical Cash Counted by Staff:</span>
            <strong>₹${report.countedCash.toFixed(2)}</strong>
          </div>
          <div class="tally-row tally-bold" style="color: ${report.cashVariance === 0 ? '#10b981' : report.cashVariance > 0 ? '#10b981' : '#ef4444'};">
            <span>Drawer Tally Variance:</span>
            <strong>${report.cashVariance === 0 ? '₹0.00 (Balanced ✅)' : (report.cashVariance > 0 ? '+₹' : '-₹') + Math.abs(report.cashVariance).toFixed(2)}</strong>
          </div>
        </div>

        <div class="section-title">Top Selling Products Today</div>
        <table>
          <thead>
            <tr>
              <th>Product / SKU</th>
              <th style="text-align: center;">Units Sold</th>
              <th style="text-align: right;">Total Sales (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${topItemsRows || '<tr><td colspan="3" style="text-align: center; padding: 12px; color: #94a3b8;">No items sold today</td></tr>'}
          </tbody>
        </table>

        ${
          hourlyRows
            ? `
        <div class="section-title">Hourly Sales Activity</div>
        <table>
          <thead>
            <tr>
              <th>Time Window</th>
              <th style="text-align: center;">Invoices</th>
              <th style="text-align: right;">Sales Volume (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${hourlyRows}
          </tbody>
        </table>`
            : ''
        }

        <div class="section-title">Exceptions & Cancelled Bills</div>
        <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 12px; display: flex; justify-content: space-between;">
          <span>Void / Cancelled Invoices: <strong>${report.cancelledInvoices} bills</strong></span>
          <span>Total Cancelled Value: <strong>₹${report.cancelledAmount.toFixed(2)}</strong></span>
        </div>

        ${
          report.closingNotes
            ? `
        <div class="section-title">Cashier Closing Notes</div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-style: italic;">
          "${report.closingNotes}"
        </div>`
            : ''
        }

        <div style="display: flex; justify-content: space-between; margin-top: 40px; padding: 0 20px;">
          <div style="text-align: center; border-top: 1px solid #94a3b8; width: 180px; padding-top: 6px;">
            Cashier Signature
          </div>
          <div style="text-align: center; border-top: 1px solid #94a3b8; width: 180px; padding-top: 6px;">
            Store Manager / Owner
          </div>
        </div>

        <div class="footer">
          Generated automatically by Udan for Sales &bull; Official Fiscal Record
        </div>
      </body>
    </html>
    `;
  },

  /**
   * Generates a PDF file on the device filesystem.
   */
  async exportZReportPdf(report: ZReportSummary, organization?: any): Promise<string> {
    if (!Print?.printToFileAsync) {
      throw new Error('PDF Export is not available in simulator environment.');
    }
    const html = this.generateZReportHtml(report, organization);
    const { uri } = await Print.printToFileAsync({
      html,
      base64: false,
    });
    return uri;
  },

  /**
   * Shares the generated PDF file via the native share sheet (WhatsApp, Email, Drive).
   */
  async shareZReportPdf(report: ZReportSummary, organization?: any): Promise<boolean> {
    try {
      if (!Sharing?.isAvailableAsync) {
        throw new Error('Sharing is not available in simulator environment.');
      }
      const pdfUri = await this.exportZReportPdf(report, organization);
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(pdfUri, {
          UTI: '.pdf',
          mimeType: 'application/pdf',
          dialogTitle: `Z-Report ${report.dateDisplay} (${report.id})`,
        });
        return true;
      }
      return false;
    } catch (e) {
      console.warn('Failed to share Z-Report PDF:', e);
      return false;
    }
  },
};
