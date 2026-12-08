import catalog from '../data/businessCards.json';
import type { HomeCardConfig } from '../types';
import type { ResolvedHomeCardFields } from './homeCardService';

export const businessCards = catalog.cards;
export const expressCards = catalog.adobe;
export const collections = [...new Set(businessCards.map(card => card.collection))];
const faces = new Map(businessCards.map(card => [card.id, card]));
const expressIds = new Set(expressCards.map(card => card.id));

export function validArtwork(value: unknown): value is string {
  return typeof value === 'string' && value.length < 950000 &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function validTemplate(config?: Partial<HomeCardConfig> | null) {
  const id = config?.templateId;
  return id && (faces.has(id) || (expressIds.has(id) && validArtwork(config?.templateArtwork))) ? id : '';
}

function escapeText(value: string) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
}

export function templateDocument(config: HomeCardConfig, fields: ResolvedHomeCardFields, options: { compact?: boolean } = {}): string | undefined {
  const id = config.templateId;
  if (!id) return;
  const template = faces.get(id);
  const imported = !template && expressIds.has(id) && validArtwork(config.templateArtwork);
  if (!template && !imported) return;
  const initials = fields.businessName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const badge = fields.badgeText === 'LIVE STOCK' ? '' : fields.badgeText;
  const values: Record<string, string> = {
    name: fields.businessName, tag: fields.tagline || badge, contact: fields.contactName,
    phone: fields.phone, email: fields.email, initials,
  };
  const placement = config.elementPlacements || {};
  const clamp = (v: unknown, min: number, max: number, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  const elementStyle = (key: keyof typeof placement) => {
    const p = placement[key];
    return `--dx:${clamp(p?.x, -100, 100, 0)}vw;--dy:${clamp(p?.y, -100, 100, 0)}vw;--scale:${clamp(p?.scale, .5, 2, 1)}`;
  };
  const icon = (kind: 'phone' | 'email') => `<svg class="contact-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${kind === 'phone' ? '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.9a2 2 0 0 1-.6 1.8L7.7 9.7a16 16 0 0 0 6.6 6.6l1.3-1.3a2 2 0 0 1 1.8-.6l2.9.5a2 2 0 0 1 1.7 2z"/>' : '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'}</svg>`;
  const contactItem = (key: 'phone' | 'email') => values[key] ? `<span class="card-element contact-item" data-element="${key}" style="${elementStyle(key)}">${icon(key)}<span>${escapeText(values[key])}</span></span>` : '';
  const face = template
    ? template.face.replace(/{{(\w+)}}/g, (_, key: string) => {
      if (key === 'phone') return `${contactItem('phone')}${values.email ? `<span class="email-line">${contactItem('email')}</span>` : ''}`;
      const value = escapeText(values[key] || '');
      return ['name', 'tag', 'contact', 'phone'].includes(key) && value
        ? `<span class="card-element" data-element="${key}" style="${elementStyle(key as keyof typeof placement)}">${value}</span>` : value;
    })
    : `<div class="imported-face"><img class="imported" src="${config.templateArtwork}" alt="Personalized Adobe card">${fields.phone || fields.email ? `<div class="imported-contact">${contactItem('phone')}${fields.email ? `<span class="email-line">${contactItem('email')}</span>` : ''}</div>` : ''}</div>`;
  const lines = [
    ...(imported ? [fields.businessName, fields.tagline, fields.contactName] : []),
    (imported || fields.tagline) && badge, fields.address, fields.gstin && 'GSTIN ' + fields.gstin, fields.footerNote,
  ].filter((line): line is string => Boolean(line));
  const crop = config.logoCrop;
  const logo = config.showLogo && fields.orgImage && /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(fields.orgImage)
    ? `<span class="card-logo card-element" data-element="logo" style="${elementStyle('logo')};background:${config.logoBackground === 'white' ? '#fff' : 'transparent'}"><img src="${escapeText(fields.orgImage)}" alt="Business logo" style="transform:translate(${clamp(crop?.x,-50,50,0)}%,${clamp(crop?.y,-50,50,0)}%) scale(${clamp(crop?.zoom,1,3,1)})"></span>` : '';
  const contact = !options.compact && lines.length ? `<div class="more">${lines.map(line => '<div>'+escapeText(line)+'</div>').join('')}</div>` : '';
  const color = /^#[0-9a-f]{6}$/i.test(config.customBgColor || '') ? config.customBgColor! : '';
  const rgb = color ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : [];
  const ink = color && (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 < 145 ? '#ffffff' : '#17221e';
  const colorStyle = color && template ? `.card{background:${color} !important;color:${ink} !important;--bg:${color};--paper:${color};--ink:${ink};--type:${ink}}` : '';
  const cornerRadius = config.cornerStyle === 'soft' ? 24 : config.cornerStyle === 'sharp' ? 10 : 20;
  const cardThemeStyle = `.card{background-color:${fields.theme.cardBg} !important;color:${fields.theme.textColor} !important;border-color:${fields.theme.borderColor} !important}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${catalog.css}
html,body{margin:0;background:transparent}#business-card{width:100%;overflow-wrap:anywhere}
.card{width:100%;box-shadow:none;border-radius:${cornerRadius}px !important}${cardThemeStyle}${colorStyle}${fields.businessName.length > 17 ? '.card h2{font-size:' + (fields.businessName.length > 28 ? 5 : 7) + 'cqw}' : ''}
.card-face{position:relative;container-type:inline-size}.card-element{display:inline-block;position:relative;transform:translate(var(--dx,0),var(--dy,0)) scale(var(--scale,1));transform-origin:center;z-index:3}.contact-item{display:inline-flex;align-items:center;max-width:100%;font-size:min(3.1vw,14px);overflow-wrap:anywhere}.contact-icon{display:inline-block;flex:none;width:1em;height:1em;margin-right:.35em}.email-line{display:block}.card-logo{position:absolute;right:4%;bottom:6%;z-index:5;width:clamp(26px,10%,44px);aspect-ratio:1;border-radius:6px;background:transparent;overflow:hidden}.card-logo img{width:100%;height:100%;object-fit:contain;transform-origin:center}.imported-face{position:relative;border-radius:${cornerRadius}px;overflow:hidden}.imported{width:100%;height:auto;display:block}.imported-contact{position:absolute;left:4%;bottom:5%;max-width:70%;padding:4px 7px;border-radius:5px;background:rgba(255,255,255,.9);color:#1c2722;font:12px/1.4 system-ui}.more{padding:10px 5%;border-top:1px solid #dedede;font:13px/1.4 system-ui;color:#27313a}
@page{margin:12mm}@media print{#business-card{break-inside:avoid;max-width:175mm;margin:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div id="business-card"><div class="card-face">${face}${logo}</div>${contact}</div></body></html>`;
}

export function pickerDocument(cards: typeof businessCards, selected?: string) {
  const tiles = cards.map(card => {
    const sample: Record<string, string> = { name: card.name, tag: 'Business card', contact: '', phone: '', initials: 'UD' };
    const face = card.face.replace(/{{(\w+)}}/g, (_, key: string) => escapeText(sample[key] || ''));
    return `<button type="button" data-template="${card.id}" aria-pressed="${selected === card.id}">
      ${face}<strong>${card.id.slice(5)} · ${escapeText(card.name)}</strong></button>`;
  });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>${catalog.css}
    body{background:transparent}#business-card{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:2px}
    button{min-width:0;display:block;padding:3px;margin:0;border:2px solid transparent;border-radius:4px;background:#f5f5f2;color:#232724;text-align:left}
    button[aria-pressed=true]{border-color:#147e62}button>*{pointer-events:none}strong{display:block;padding:3px;font:600 11px system-ui}
    </style></head><body><div id="business-card">${tiles.join('')}</div></body></html>`;
}
