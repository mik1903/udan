/**
 * GST Calculation Service
 * 
 * Reusable, production-ready GST computation engine following the Indian Goods
 * and Services Tax (GST) Act and IGST Act rules:
 * 
 * 1. Independent line-item calculation for mixed GST slabs (0%, 5%, 12%, 18%, 28%).
 * 2. Proper deduction of discounts before calculating taxable value (Section 15 CGST Act).
 * 3. Place of supply determination & tax splitting:
 *    - Intra-State (Seller State == Place of Supply): CGST (Rate/2) + SGST (Rate/2)
 *    - Inter-State (Seller State != Place of Supply): IGST (Full Rate)
 *    - B2C counter sales: Intra-State by default (Section 10(1)(c) IGST Act).
 * 4. Multi-slab aggregation and breakdown for invoice display.
 * 5. Accurate monetary decimal handling and rounding.
 */

import { STATE_CODE_MAP, GstinService } from './gstinService';

export interface GstLineItemInput {
  productId?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number; // 0, 5, 12, 18, 28, etc.
  discount?: number; // Optional item-level discount in rupees
}

export interface GstLineItemResult {
  productId?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxRate: number;
  isExempt: boolean;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalTax: number;
  totalAmount: number;
}

export interface GstSlabSummary {
  taxRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface GstCalculationParams {
  items: GstLineItemInput[];
  discount?: string | number; // Cart-level discount
  discountType?: 'PERCENT' | 'FIXED';
  storeGstin?: string | null;
  storeState?: string | null;
  customerGstin?: string | null;
  placeOfSupplyState?: string | null; // Optional explicit place of supply code (e.g. '24') or name
  isGstStore?: boolean;
}

export interface GstCalculationResult {
  sellerGstin: string;
  sellerStateCode: string;
  sellerStateName: string;
  customerGstin: string;
  customerStateCode: string;
  customerStateName: string;
  placeOfSupplyCode: string;
  placeOfSupplyName: string;
  isB2B: boolean;
  isInterState: boolean;
  isGstApplicable: boolean;

  // Line items with calculated breakdown
  items: GstLineItemResult[];

  // Grouped breakdown by GST slab (e.g., 5%, 12%, 18%)
  slabSummaries: GstSlabSummary[];

  // Totals
  totalGross: number;
  totalDiscount: number;
  taxableSubtotal: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalGst: number;
  grandTotal: number;
  roundOff: number;
}

/**
 * Standard rounding to 2 decimal places to avoid floating point anomalies
 */
export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Invert STATE_CODE_MAP to lookup 2-digit code by state name
 */
const STATE_NAME_TO_CODE: Record<string, string> = {};
Object.entries(STATE_CODE_MAP).forEach(([code, name]) => {
  STATE_NAME_TO_CODE[name.toLowerCase().trim()] = code;
});

export const GstCalculationService = {
  /**
   * Resolves a 2-digit state code from GSTIN or state name
   */
  resolveStateCode(gstinOrName?: string | null): string {
    if (!gstinOrName) return '';
    const clean = gstinOrName.trim();
    if (clean.length >= 2) {
      const prefix = clean.slice(0, 2);
      if (STATE_CODE_MAP[prefix]) {
        return prefix;
      }
    }
    const lower = clean.toLowerCase();
    if (STATE_NAME_TO_CODE[lower]) {
      return STATE_NAME_TO_CODE[lower];
    }
    for (const [name, code] of Object.entries(STATE_NAME_TO_CODE)) {
      if (lower.includes(name) || name.includes(lower)) {
        return code;
      }
    }
    return '';
  },

  /**
   * Main calculation function
   */
  calculateGst(params: GstCalculationParams): GstCalculationResult {
    const {
      items = [],
      discount = 0,
      discountType = 'PERCENT',
      storeGstin = '',
      storeState = '',
      customerGstin = '',
      placeOfSupplyState = '',
      isGstStore = true,
    } = params;

    // 1. Resolve Seller State
    const sellerGstinClean = GstinService.sanitize(storeGstin || '');
    let sellerStateCode = this.resolveStateCode(sellerGstinClean);
    if (!sellerStateCode && storeState) {
      sellerStateCode = this.resolveStateCode(storeState);
    }
    if (!sellerStateCode) {
      sellerStateCode = '24'; // Default to Gujarat for Udan Store if unspecified
    }
    const sellerStateName = STATE_CODE_MAP[sellerStateCode] || 'Gujarat';

    // 2. Resolve Customer & Place of Supply
    const custGstinClean = GstinService.sanitize(customerGstin || '');
    let custStateCode = this.resolveStateCode(custGstinClean);
    const isB2B = Boolean(custGstinClean && (custGstinClean.length === 15 || custStateCode));
    let custStateName = custStateCode ? STATE_CODE_MAP[custStateCode] || '' : '';

    let posCode = '';
    if (placeOfSupplyState) {
      posCode = this.resolveStateCode(placeOfSupplyState);
    }
    if (!posCode && custStateCode) {
      posCode = custStateCode;
    }
    if (!posCode) {
      // Retail / B2C counter sale: intra-state by default
      posCode = sellerStateCode;
    }
    const posName = STATE_CODE_MAP[posCode] || sellerStateName;

    // 3. Determine Inter-State vs Intra-State
    // If seller state != place of supply state -> Inter-State (IGST)
    const isGstApplicable = Boolean(isGstStore && sellerGstinClean && sellerGstinClean !== 'NOT REGISTERED');
    const isInterState = Boolean(isGstApplicable && sellerStateCode && posCode && sellerStateCode !== posCode);

    // 4. Calculate Gross & Total Discount
    const validItems = items.filter((it) => it.quantity > 0);
    const totalGross = round2(
      validItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
    );

    const discountNum = typeof discount === 'string' ? parseFloat(discount) || 0 : Number(discount) || 0;
    let totalDiscountVal = 0;
    if (discountNum > 0 && totalGross > 0) {
      if (discountType === 'PERCENT') {
        totalDiscountVal = round2((totalGross * discountNum) / 100);
      } else {
        totalDiscountVal = round2(Math.min(totalGross, discountNum));
      }
    }

    // 5. Line-by-Line Calculation
    let remainingDiscountToAllocate = totalDiscountVal;
    const calculatedItems: GstLineItemResult[] = validItems.map((it, idx) => {
      const grossAmount = round2(it.quantity * it.unitPrice);
      let lineDiscount = 0;

      if (it.discount !== undefined && it.discount > 0) {
        lineDiscount = round2(Math.min(grossAmount, it.discount));
      } else if (totalDiscountVal > 0 && totalGross > 0) {
        if (idx === validItems.length - 1) {
          // Put remainder on last item to avoid rounding discrepancies
          lineDiscount = Math.min(grossAmount, remainingDiscountToAllocate);
        } else {
          lineDiscount = round2((grossAmount / totalGross) * totalDiscountVal);
          lineDiscount = Math.min(grossAmount, lineDiscount);
          remainingDiscountToAllocate = round2(remainingDiscountToAllocate - lineDiscount);
        }
      }

      const taxableAmount = Math.max(0, round2(grossAmount - lineDiscount));
      const rawTaxRate = isGstApplicable ? (it.taxRate ?? 0) : 0;
      const isExempt = rawTaxRate === 0;

      let cgstRate = 0;
      let cgstAmount = 0;
      let sgstRate = 0;
      let sgstAmount = 0;
      let igstRate = 0;
      let igstAmount = 0;
      let totalTax = 0;

      if (!isExempt && taxableAmount > 0) {
        if (isInterState) {
          igstRate = rawTaxRate;
          igstAmount = round2(taxableAmount * (rawTaxRate / 100));
          totalTax = igstAmount;
        } else {
          cgstRate = rawTaxRate / 2;
          sgstRate = rawTaxRate / 2;
          cgstAmount = round2(taxableAmount * (rawTaxRate / 200));
          sgstAmount = round2(taxableAmount * (rawTaxRate / 200));
          totalTax = round2(cgstAmount + sgstAmount);
        }
      }

      const totalAmount = round2(taxableAmount + totalTax);

      return {
        productId: it.productId,
        productName: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        grossAmount,
        discountAmount: lineDiscount,
        taxableAmount,
        taxRate: rawTaxRate,
        isExempt,
        cgstRate,
        cgstAmount,
        sgstRate,
        sgstAmount,
        igstRate,
        igstAmount,
        totalTax,
        totalAmount,
      };
    });

    // 6. Aggregate Totals
    const taxableSubtotal = round2(
      calculatedItems.reduce((sum, it) => sum + it.taxableAmount, 0)
    );
    const totalCgst = round2(
      calculatedItems.reduce((sum, it) => sum + it.cgstAmount, 0)
    );
    const totalSgst = round2(
      calculatedItems.reduce((sum, it) => sum + it.sgstAmount, 0)
    );
    const totalIgst = round2(
      calculatedItems.reduce((sum, it) => sum + it.igstAmount, 0)
    );
    const totalGst = round2(totalCgst + totalSgst + totalIgst);
    const exactGrandTotal = round2(taxableSubtotal + totalGst);
    const grandTotal = exactGrandTotal;
    const roundOff = 0;

    // 7. Group Slabs
    const slabMap: Record<number, GstSlabSummary> = {};
    calculatedItems.forEach((it) => {
      const rate = it.taxRate;
      if (!slabMap[rate]) {
        slabMap[rate] = {
          taxRate: rate,
          taxableAmount: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          igstAmount: 0,
          totalTax: 0,
        };
      }
      slabMap[rate].taxableAmount = round2(slabMap[rate].taxableAmount + it.taxableAmount);
      slabMap[rate].cgstAmount = round2(slabMap[rate].cgstAmount + it.cgstAmount);
      slabMap[rate].sgstAmount = round2(slabMap[rate].sgstAmount + it.sgstAmount);
      slabMap[rate].igstAmount = round2(slabMap[rate].igstAmount + it.igstAmount);
      slabMap[rate].totalTax = round2(slabMap[rate].totalTax + it.totalTax);
    });

    const slabSummaries: GstSlabSummary[] = Object.values(slabMap).sort((a, b) => a.taxRate - b.taxRate);

    return {
      sellerGstin: sellerGstinClean,
      sellerStateCode,
      sellerStateName,
      customerGstin: custGstinClean,
      customerStateCode: custStateCode,
      customerStateName: custStateName,
      placeOfSupplyCode: posCode,
      placeOfSupplyName: posName,
      isB2B,
      isInterState,
      isGstApplicable,
      items: calculatedItems,
      slabSummaries,
      totalGross,
      totalDiscount: totalDiscountVal,
      taxableSubtotal,
      totalCgst,
      totalSgst,
      totalIgst,
      totalGst,
      grandTotal,
      roundOff,
    };
  },
};
