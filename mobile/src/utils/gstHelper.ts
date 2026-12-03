export interface GstSlab {
  rate: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const GST_SLABS: GstSlab[] = [
  { rate: 0, label: '0% (Exempt / Nil-Rated)', shortLabel: '0% GST (Exempt)', description: 'Fresh vegetables, milk, salt, unbranded grains' },
  { rate: 5, label: '5% (Essential Goods)', shortLabel: '5% GST (Essential)', description: 'Spices, tea, coffee, edible oil, medicines' },
  { rate: 12, label: '12% (Standard Lower)', shortLabel: '12% GST (Standard)', description: 'Ghee, butter, processed food, fruit juice' },
  { rate: 18, label: '18% (Standard General)', shortLabel: '18% GST (General)', description: 'Toiletries, confectionery, electronics, capital goods' },
  { rate: 28, label: '28% (Luxury & Aerated)', shortLabel: '28% GST (Luxury)', description: 'Aerated drinks, ACs, luxury automobiles' },
  { rate: 3, label: '3% (Gold & Jewellery)', shortLabel: '3% GST (Gold)', description: 'Gold, silver, jewellery' },
  { rate: 0.25, label: '0.25% (Precious Stones)', shortLabel: '0.25% GST (Stones)', description: 'Rough diamonds, cut & polished precious stones' },
];

export function getGstSlabDisplay(rateStr: string | number | undefined | null): string {
  if (rateStr === undefined || rateStr === null || rateStr === '') return 'Select GST Slab';
  const num = typeof rateStr === 'number' ? rateStr : parseFloat(rateStr);
  if (isNaN(num)) return 'Select GST Slab';
  const match = GST_SLABS.find((s) => s.rate === num);
  if (match) return match.shortLabel;
  return `${num}% GST (Custom)`;
}

/**
 * Strips internal metadata prefixes and payloads (GST_META, DELETED_BACKUP)
 * from order hold notes, returning only human-readable text.
 */
export function sanitizeHoldNote(note?: string | null): string | undefined {
  if (!note || typeof note !== 'string') return undefined;

  // Split lines to remove any internal metadata blocks
  const lines = note.split('\n');
  const validLines: string[] = [];
  let inMetaBlock = false;

  for (const line of lines) {
    if (line.includes('GST_META:') || line.includes('DELETED_BACKUP:')) {
      inMetaBlock = true;
      const beforeMeta = line.split(/(?:GST_META:|DELETED_BACKUP:)/)[0].trim();
      if (beforeMeta) validLines.push(beforeMeta);
      continue;
    }
    // If inside a multiline JSON block, skip continuation lines
    if (inMetaBlock) {
      if (
        line.trim().startsWith('{') ||
        line.trim().endsWith('}') ||
        line.trim().startsWith('"') ||
        line.trim().endsWith(',')
      ) {
        continue;
      }
      inMetaBlock = false;
    }
    const trimmed = line.trim();
    if (trimmed.length > 0) {
      validLines.push(trimmed);
    }
  }

  const result = validLines.join('\n').trim();
  return result.length > 0 ? result : undefined;
}
