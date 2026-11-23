/**
 * Unit of Measurement conversion, formatting, and calculation helpers
 */

export type UnitType = 'weight' | 'volume' | 'length' | 'discrete';

export function normalizeUnit(unit?: string): string {
  return (unit || 'PCS').trim().toUpperCase();
}

export function getUnitType(unit?: string): UnitType {
  const u = normalizeUnit(unit);
  if (['KG', 'G', 'GM', 'KGS', 'GRAM', 'KILOGRAM'].includes(u)) {
    return 'weight';
  }
  if (['LTR', 'L', 'ML', 'LITER', 'LITRE', 'MILLILITER'].includes(u)) {
    return 'volume';
  }
  if (['MTR', 'M', 'CM', 'METER', 'METRE', 'CENTIMETER'].includes(u)) {
    return 'length';
  }
  return 'discrete';
}

export function isWeighedOrMeasured(unit?: string): boolean {
  return getUnitType(unit) !== 'discrete';
}

/**
 * Formats a base quantity (e.g. 0.01 KG) into a human-friendly string (e.g. "10 g")
 */
export function formatQuantityWithUnit(quantity: number, unit?: string): string {
  if (quantity === undefined || quantity === null || isNaN(quantity)) {
    return '0';
  }

  const type = getUnitType(unit);
  const u = normalizeUnit(unit);

  if (type === 'weight') {
    if (quantity < 1) {
      const grams = Math.round(quantity * 1000 * 1000) / 1000;
      return `${parseFloat(grams.toFixed(1))} g`;
    }
    return `${parseFloat(quantity.toFixed(3))} kg`;
  }

  if (type === 'volume') {
    if (quantity < 1) {
      const ml = Math.round(quantity * 1000 * 1000) / 1000;
      return `${parseFloat(ml.toFixed(1))} ml`;
    }
    return `${parseFloat(quantity.toFixed(3))} L`;
  }

  if (type === 'length') {
    if (quantity < 1) {
      const cm = Math.round(quantity * 100 * 1000) / 1000;
      return `${parseFloat(cm.toFixed(1))} cm`;
    }
    return `${parseFloat(quantity.toFixed(2))} m`;
  }

  // Discrete units (PCS, PACK, BOX, etc.)
  if (u === 'PCS' || u === 'PC') {
    return `${quantity} ${quantity === 1 ? 'pc' : 'pcs'}`;
  }
  if (u === 'PACK' || u === 'PACKS') {
    return `${quantity} ${quantity === 1 ? 'pack' : 'packs'}`;
  }
  if (u === 'BOX' || u === 'BOXES') {
    return `${quantity} ${quantity === 1 ? 'box' : 'boxes'}`;
  }

  return `${quantity} ${unit || ''}`.trim();
}

/**
 * Converts a sub-unit input (e.g. 10 in 'g') to base unit (0.01 in KG)
 */
export function convertSubUnitToBase(value: number, subUnit: string): number {
  const s = subUnit.toLowerCase();
  if (s === 'g' || s === 'gm') {
    return value / 1000;
  }
  if (s === 'ml') {
    return value / 1000;
  }
  if (s === 'cm') {
    return value / 100;
  }
  // Base units ('kg', 'l', 'ltr', 'm', 'mtr', 'pcs', etc.)
  return value;
}

/**
 * Converts base unit (e.g. 0.01 KG) to display value in target sub-unit (10 in 'g')
 */
export function convertBaseToSubUnit(baseQty: number, targetSubUnit: string): number {
  const s = targetSubUnit.toLowerCase();
  if (s === 'g' || s === 'gm') {
    return Math.round(baseQty * 1000 * 1000) / 1000;
  }
  if (s === 'ml') {
    return Math.round(baseQty * 1000 * 1000) / 1000;
  }
  if (s === 'cm') {
    return Math.round(baseQty * 100 * 1000) / 1000;
  }
  return baseQty;
}

/**
 * Computes line total for a given unit price and base quantity
 */
export function calculateLineTotal(sellingPrice: number, baseQty: number): number {
  return Math.round(sellingPrice * baseQty * 100) / 100;
}
