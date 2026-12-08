import AsyncStorage from '@react-native-async-storage/async-storage';
import { templateDocument, validTemplate } from './businessCardCatalog';
import { Linking, Platform, Share } from 'react-native';
import {
  HomeCardAccentStyle,
  HomeCardConfig,
  HomeCardCornerStyle,
  HomeCardHeaderPosition,
  HomeCardLayoutId,
  HomeCardTextAlign,
  HomeCardTextPosition,
  HomeCardTextScale,
  HomeCardThemeId,
} from '../types';

let Print: any = null;
let Sharing: any = null;
let FileSystem: any = null;
try {
  Print = require('expo-print');
  Sharing = require('expo-sharing');
  FileSystem = require('expo-file-system');
} catch {
  // Native print/sharing modules unavailable in this runtime
}

const HOME_CARD_STORAGE_KEY = '@udan_home_card_config_v1';

export interface HomeCardThemePalette {
  id: HomeCardThemeId;
  label: string;
  cardBg: string;
  borderColor: string;
  textColor: string;
  subTextColor: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  tagBg: string;
  tagText: string;
  arcStops: [string, string, string, string, string];
  isLight: boolean;
}

export const HOME_CARD_THEMES: Record<HomeCardThemeId, HomeCardThemePalette> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Neon',
    cardBg: '#16181F',
    borderColor: '#2A2E39',
    textColor: '#FFFFFF',
    subTextColor: '#9CA3AF',
    pillBg: 'rgba(255, 255, 255, 0.12)',
    pillBorder: 'rgba(255, 255, 255, 0.25)',
    pillText: '#FFFFFF',
    tagBg: 'rgba(255, 255, 255, 0.08)',
    tagText: 'rgba(255, 255, 255, 0.78)',
    arcStops: ['#7C3AED', '#2563EB', '#06B6D4', '#10B981', '#FACC15'],
    isLight: false,
  },
  emerald: {
    id: 'emerald',
    label: 'Midnight Emerald',
    cardBg: '#063729',
    borderColor: '#0F5943',
    textColor: '#FFFFFF',
    subTextColor: '#A7F3D0',
    pillBg: 'rgba(16, 185, 129, 0.22)',
    pillBorder: 'rgba(52, 211, 153, 0.4)',
    pillText: '#ECFDF5',
    tagBg: 'rgba(255, 255, 255, 0.12)',
    tagText: '#D1FAE5',
    arcStops: ['#059669', '#10B981', '#34D399', '#A3E635', '#FDE047'],
    isLight: false,
  },
  indigo: {
    id: 'indigo',
    label: 'Royal Indigo',
    cardBg: '#17153B',
    borderColor: '#312E81',
    textColor: '#FFFFFF',
    subTextColor: '#C7D2FE',
    pillBg: 'rgba(129, 140, 248, 0.2)',
    pillBorder: 'rgba(165, 180, 252, 0.35)',
    pillText: '#EEF2FF',
    tagBg: 'rgba(255, 255, 255, 0.1)',
    tagText: '#E0E7FF',
    arcStops: ['#6366F1', '#8B5CF6', '#EC4899', '#38BDF8', '#2DD4BF'],
    isLight: false,
  },
  saffron: {
    id: 'saffron',
    label: 'Saffron Gold',
    cardBg: '#23180D',
    borderColor: '#5C3D1A',
    textColor: '#FFFBEB',
    subTextColor: '#FDE68A',
    pillBg: 'rgba(245, 158, 11, 0.22)',
    pillBorder: 'rgba(251, 191, 36, 0.42)',
    pillText: '#FEF3C7',
    tagBg: 'rgba(255, 255, 255, 0.1)',
    tagText: '#FDE68A',
    arcStops: ['#B45309', '#D97706', '#F59E0B', '#FBBF24', '#FEF08A'],
    isLight: false,
  },
  pearl: {
    id: 'pearl',
    label: 'Pearl Minimal',
    cardBg: '#FFFFFF',
    borderColor: '#CBD5E1',
    textColor: '#0F172A',
    subTextColor: '#475569',
    pillBg: '#F1F5F9',
    pillBorder: '#CBD5E1',
    pillText: '#0F172A',
    tagBg: '#ECFDF5',
    tagText: '#047857',
    arcStops: ['#0F172A', '#2563EB', '#06B6D4', '#10B981', '#F59E0B'],
    isLight: true,
  },
};

export const CARD_BADGE_PRESETS = [
  'LIVE STOCK',
  'VERIFIED STORE',
  'WHOLESALE',
  'OPEN DAILY',
  'FREE DELIVERY',
  'OFFICIAL CARD',
];

export const CARD_LAYOUT_OPTIONS: Array<{ id: HomeCardLayoutId; label: string; desc: string }> = [
  { id: 'classic', label: 'Classic', desc: 'Header top, hero & details' },
  { id: 'minimal', label: 'Minimal', desc: 'Clean editorial divider' },
  { id: 'split', label: 'Split', desc: 'Two-column balance' },
  { id: 'executive', label: 'Executive', desc: 'Centered crest & title' },
];

export const CARD_ACCENT_OPTIONS: Array<{ id: HomeCardAccentStyle; label: string }> = [
  { id: 'arc', label: 'Corner Arc' },
  { id: 'orb', label: 'Soft Glow' },
  { id: 'grid', label: 'Geo Lines' },
  { id: 'none', label: 'Clean' },
];

export const CARD_CORNER_OPTIONS: Array<{ id: HomeCardCornerStyle; label: string; radius: number }> = [
  { id: 'sharp', label: 'Crisp', radius: 10 },
  { id: 'rounded', label: 'Rounded', radius: 16 },
  { id: 'soft', label: 'Soft Pill', radius: 24 },
];

export const CARD_BG_SWATCHES = [
  { label: 'Theme Default', value: '' },
  { label: 'Obsidian', value: '#111318' },
  { label: 'Charcoal', value: '#1E232D' },
  { label: 'Forest', value: '#063729' },
  { label: 'Midnight', value: '#0F172A' },
  { label: 'Pure White', value: '#FFFFFF' },
  { label: 'Warm Cream', value: '#FAF8F5' },
];

export const CARD_ACCENT_SWATCHES = [
  { label: 'Default', value: '' },
  { label: 'Emerald', value: '#10B981' },
  { label: 'Cyan', value: '#06B6D4' },
  { label: 'Amber', value: '#F59E0B' },
  { label: 'Indigo', value: '#6366F1' },
  { label: 'Slate', value: '#94A3B8' },
];

export const DEFAULT_HOME_CARD_CONFIG: HomeCardConfig = {
  templateId: '',
  templateArtwork: '',
  themeId: 'obsidian',
  layout: 'classic',
  accentStyle: 'arc',
  cornerStyle: 'rounded',
  cardDensity: 'standard',
  textAlign: 'left',
  textPosition: 'center',
  headerPosition: 'top',
  textScale: 'regular',
  customBgColor: '',
  customTextColor: '',
  customAccentColor: '',
  displayName: '',
  badgeText: 'LIVE STOCK',
  tagline: '',
  contactName: '',
  phone: '',
  address: '',
  footerNote: '',
  showStockValueOnHome: true,
  showPhone: true,
  showEmail: true,
  showAddress: true,
  showGst: false,
  showLogo: true,
  showNeonArc: true,
};

let cachedConfig: HomeCardConfig = { ...DEFAULT_HOME_CARD_CONFIG };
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
  return orgId ? `${HOME_CARD_STORAGE_KEY}_${orgId}` : HOME_CARD_STORAGE_KEY;
}

function sanitizeConfig(raw?: Partial<HomeCardConfig> | null): HomeCardConfig {
  const themeId: HomeCardThemeId =
    raw?.themeId && Object.prototype.hasOwnProperty.call(HOME_CARD_THEMES, raw.themeId)
      ? raw.themeId
      : 'obsidian';
  const validLayouts: HomeCardLayoutId[] = ['classic', 'minimal', 'split', 'executive'];
  const validAccents: HomeCardAccentStyle[] = ['arc', 'orb', 'grid', 'none'];
  const validCorners: HomeCardCornerStyle[] = ['sharp', 'rounded', 'soft'];
  const validAligns: HomeCardTextAlign[] = ['left', 'center', 'right'];
  const validPos: HomeCardTextPosition[] = ['top', 'center', 'bottom'];
  const validHeaderPos: HomeCardHeaderPosition[] = ['top', 'bottom'];
  const validScales: HomeCardTextScale[] = ['compact', 'regular', 'large'];
  const validDensities = ['compact', 'standard', 'tall'] as const;

  const layout = raw?.layout && validLayouts.includes(raw.layout) ? raw.layout : 'classic';
  const accentStyle: HomeCardAccentStyle =
    raw?.accentStyle && validAccents.includes(raw.accentStyle)
      ? raw.accentStyle
      : raw?.showNeonArc === false
      ? 'none'
      : 'arc';
  const cornerStyle = raw?.cornerStyle && validCorners.includes(raw.cornerStyle) ? raw.cornerStyle : 'rounded';
  const cardDensity = raw?.cardDensity && validDensities.includes(raw.cardDensity) ? raw.cardDensity : 'standard';
  const textAlign = raw?.textAlign && validAligns.includes(raw.textAlign) ? raw.textAlign : 'left';
  const textPosition = raw?.textPosition && validPos.includes(raw.textPosition) ? raw.textPosition : 'center';
  const headerPosition =
    raw?.headerPosition && validHeaderPos.includes(raw.headerPosition) ? raw.headerPosition : 'top';
  const textScale = raw?.textScale && validScales.includes(raw.textScale) ? raw.textScale : 'regular';

  const templateId = validTemplate(raw);
  return {
    ...DEFAULT_HOME_CARD_CONFIG,
    ...raw,
    templateId,
    templateArtwork: templateId.startsWith('express-') ? raw?.templateArtwork : undefined,
    themeId,
    layout,
    accentStyle,
    cornerStyle,
    cardDensity,
    textAlign,
    textPosition,
    headerPosition,
    textScale,
    showNeonArc: accentStyle !== 'none',
  };
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ResolvedHomeCardFields {
  theme: HomeCardThemePalette;
  businessName: string;
  badgeText: string;
  tagline: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  footerNote: string;
  orgImage?: string;
}

export const HomeCardService = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getCachedConfig(): HomeCardConfig {
    return cachedConfig;
  },

  isCustomized(cfg?: HomeCardConfig | null): boolean {
    const c = cfg || cachedConfig;
    return (
      Boolean(c.templateId) ||
      c.themeId !== DEFAULT_HOME_CARD_CONFIG.themeId ||
      Boolean(c.displayName?.trim()) ||
      Boolean(c.tagline?.trim()) ||
      Boolean(c.contactName?.trim()) ||
      Boolean(c.footerNote?.trim()) ||
      (c.badgeText || 'LIVE STOCK') !== 'LIVE STOCK' ||
      !c.showStockValueOnHome ||
      c.showGst
    );
  },

  async loadConfig(
    orgId?: string | null,
    remoteOverride?: Partial<HomeCardConfig> | null
  ): Promise<HomeCardConfig> {
    if (remoteOverride && typeof remoteOverride === 'object') {
      const merged = sanitizeConfig(remoteOverride);
      cachedConfig = merged;
      await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(merged)).catch(() => {});
      await AsyncStorage.setItem(HOME_CARD_STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
      notifyListeners();
      return merged;
    }

    try {
      const orgRaw = orgId ? await AsyncStorage.getItem(getStorageKey(orgId)) : null;
      const raw = orgRaw || (await AsyncStorage.getItem(HOME_CARD_STORAGE_KEY));
      const parsed = raw ? JSON.parse(raw) : null;
      cachedConfig = sanitizeConfig(parsed);
    } catch {
      cachedConfig = { ...DEFAULT_HOME_CARD_CONFIG };
    }
    notifyListeners();
    return cachedConfig;
  },

  async saveConfig(
    patch: Partial<HomeCardConfig>,
    orgId?: string | null
  ): Promise<HomeCardConfig> {
    const next = sanitizeConfig({
      ...cachedConfig,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    cachedConfig = next;
    await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(next)).catch(() => {});
    await AsyncStorage.setItem(HOME_CARD_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    notifyListeners();
    return next;
  },

  async resetConfig(orgId?: string | null): Promise<HomeCardConfig> {
    const next: HomeCardConfig = {
      ...DEFAULT_HOME_CARD_CONFIG,
      updatedAt: new Date().toISOString(),
    };
    cachedConfig = next;
    await AsyncStorage.setItem(getStorageKey(orgId), JSON.stringify(next)).catch(() => {});
    await AsyncStorage.setItem(HOME_CARD_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    notifyListeners();
    return next;
  },

  resolveCardFields(
    config: HomeCardConfig,
    organization?: any | null
  ): ResolvedHomeCardFields {
    const baseTheme = HOME_CARD_THEMES[config.themeId] || HOME_CARD_THEMES.obsidian;
    const customBg = config.customBgColor?.trim();
    const validCustomBg = /^#[0-9a-f]{6}$/i.test(customBg || '');
    const rgb = validCustomBg ? [1, 3, 5].map(i => parseInt(customBg!.slice(i, i + 2), 16)) : [];
    const isLightCustomBg = validCustomBg && (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 >= 145;

    const theme: HomeCardThemePalette = customBg || config.customTextColor || config.customAccentColor
      ? {
          ...baseTheme,
          cardBg: customBg || baseTheme.cardBg,
          borderColor: isLightCustomBg ? '#CBD5E1' : baseTheme.borderColor,
          textColor: config.customTextColor?.trim() || (isLightCustomBg ? '#0F172A' : baseTheme.textColor),
          subTextColor: isLightCustomBg ? '#475569' : baseTheme.subTextColor,
          pillBg: isLightCustomBg ? '#F1F5F9' : baseTheme.pillBg,
          pillBorder: isLightCustomBg ? '#CBD5E1' : baseTheme.pillBorder,
          pillText: isLightCustomBg ? '#0F172A' : baseTheme.pillText,
          tagBg: isLightCustomBg ? '#ECFDF5' : baseTheme.tagBg,
          tagText: isLightCustomBg ? '#047857' : baseTheme.tagText,
          arcStops: config.customAccentColor?.trim()
            ? [
                config.customAccentColor.trim(),
                config.customAccentColor.trim(),
                config.customAccentColor.trim(),
                config.customAccentColor.trim(),
                config.customAccentColor.trim(),
              ]
            : baseTheme.arcStops,
          isLight: customBg ? isLightCustomBg : baseTheme.isLight,
        }
      : baseTheme;

    const businessName = (
      config.displayName?.trim() ||
      organization?.businessName ||
      organization?.name ||
      'UDAN STORE'
    ).trim();
    const badgeText = (config.badgeText?.trim() || 'LIVE STOCK').toUpperCase();
    const tagline = config.tagline?.trim() || '';
    const contactName = config.contactName?.trim() || '';
    const phone = config.showPhone ? (config.phone?.trim() || organization?.phone || '').trim() : '';
    const email = config.showEmail !== false ? (config.email?.trim() || organization?.featureDefaults?.contactEmail || '').trim() : '';
    const address = config.showAddress ? (config.address?.trim() || organization?.address || '').trim() : '';
    const gstin = config.showGst ? (organization?.gstNumber || organization?.taxNumber || '').trim() : '';
    const footerNote = config.footerNote?.trim() || '';
    const orgImage = config.showLogo ? (config.customLogoUrl || organization?.orgImage) : undefined;

    return {
      theme,
      businessName,
      badgeText,
      tagline,
      contactName,
      phone,
      email,
      address,
      gstin,
      footerNote,
      orgImage,
    };
  },

  formatShareText(config: HomeCardConfig, organization?: any | null): string {
    const f = this.resolveCardFields(config, organization);
    const lines: string[] = [];
    lines.push(`🏪 *${f.businessName.toUpperCase()}*`);
    if (f.badgeText && f.badgeText !== 'LIVE STOCK') {
      lines.push(`🏷️ _${f.badgeText}_`);
    }
    if (f.tagline) {
      lines.push(`✨ ${f.tagline}`);
    }
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    if (f.contactName) lines.push(`👤 Contact: ${f.contactName}`);
    if (f.phone) lines.push(`📞 Phone / WhatsApp: ${f.phone}`);
    if (f.email) lines.push(`✉️ Email: ${f.email}`);
    if (f.address) lines.push(`📍 Address: ${f.address}`);
    if (f.gstin) lines.push(`🏛 GSTIN: ${f.gstin}`);
    if (f.footerNote) {
      lines.push('━━━━━━━━━━━━━━━━━━━━');
      lines.push(`ℹ️ ${f.footerNote}`);
    }
    lines.push('\n_Shared via Udan for Sales_');
    return lines.join('\n');
  },

  async shareToWhatsApp(config: HomeCardConfig, organization?: any | null): Promise<boolean> {
    try {
      await this.shareCardImage(config, organization);
      return true;
    } catch {
      await Share.share({ message: this.formatShareText(config, organization) });
      return true;
    }
  },

  async shareNativeText(config: HomeCardConfig, organization?: any | null): Promise<boolean> {
    try {
      await this.shareCardImage(config, organization);
      return true;
    } catch {
      const f = this.resolveCardFields(config, organization);
      await Share.share({
        title: `${f.businessName} — Business Card`,
        message: this.formatShareText(config, organization),
      });
      return true;
    }
  },

  async shareCardImage(config: HomeCardConfig, organization?: any | null): Promise<boolean> {
    if (!FileSystem?.cacheDirectory || !Sharing?.shareAsync || !(await Sharing.isAvailableAsync())) {
      throw new Error('Image sharing is unavailable on this device.');
    }
    const f = this.resolveCardFields(config, organization);
    const artwork = config.templateArtwork || '';
    const filename = `${(f.businessName || 'udan-card').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.svg`;
    const uri = `${FileSystem.cacheDirectory}${filename}`;
    if (/^data:image\/(?:png|jpeg|webp);base64,/i.test(artwork)) {
      const match = artwork.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/i);
      if (match) {
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const artworkUri = `${FileSystem.cacheDirectory}${filename.replace(/\.svg$/, `.${ext}`)}`;
        await FileSystem.writeAsStringAsync(artworkUri, match[2], { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(artworkUri, { mimeType: `image/${match[1]}`, dialogTitle: `${f.businessName} — Business Card` });
        return true;
      }
    }
    const accent = f.theme.arcStops[2] || '#10B981';
    const bg = f.theme.cardBg || '#16181F';
    const fg = f.theme.textColor || '#FFFFFF';
    const muted = f.theme.subTextColor || '#A7B0BE';
    const esc = (value: string) => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char] || char));
    const lines = [f.contactName, f.phone, f.address, f.footerNote].filter(Boolean);
    const templateName = config.templateId ? `Template ${config.templateId.replace(/^[^-]+-/, '')}` : 'Digital Business Card';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${esc(bg)}"/><stop offset="1" stop-color="${esc(accent)}" stop-opacity=".65"/></linearGradient></defs>
      <rect width="1200" height="675" rx="42" fill="url(#g)"/><circle cx="1060" cy="70" r="220" fill="${esc(accent)}" opacity=".22"/><path d="M0 555 Q300 470 610 560 T1200 520" fill="none" stroke="${esc(accent)}" stroke-width="18" opacity=".65"/>
      <text x="78" y="100" fill="${esc(muted)}" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3">${esc(templateName.toUpperCase())}</text>
      <text x="78" y="270" fill="${esc(fg)}" font-family="Arial,sans-serif" font-size="68" font-weight="800">${esc(f.businessName)}</text>
      <text x="78" y="324" fill="${esc(muted)}" font-family="Arial,sans-serif" font-size="28">${esc(f.tagline || f.badgeText || 'Business card')}</text>
      <line x1="78" y1="390" x2="1122" y2="390" stroke="${esc(fg)}" opacity=".25"/>
      ${lines.map((line, index) => `<text x="78" y="${455 + index * 38}" fill="${esc(fg)}" font-family="Arial,sans-serif" font-size="24">${esc(line)}</text>`).join('')}
      <text x="1122" y="605" text-anchor="end" fill="${esc(muted)}" font-family="Arial,sans-serif" font-size="18">Shared via Udan</text>
    </svg>`;
    await FileSystem.writeAsStringAsync(uri, svg, { encoding: FileSystem.EncodingType.UTF8 });
    await Sharing.shareAsync(uri, { UTI: 'public.image', mimeType: 'image/svg+xml', dialogTitle: `${f.businessName} — Business Card` });
    return true;
  },

  generateCardHtml(config: HomeCardConfig, organization?: any | null): string {
    const f = this.resolveCardFields(config, organization);
    const styled = templateDocument(config, f);
    if (styled) return styled;
    const badgeLabel =
      f.badgeText === 'LIVE STOCK' ? 'OFFICIAL BUSINESS CARD' : f.badgeText;
    const monogram = f.businessName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'UD';

    const gradientCss = `linear-gradient(135deg, ${f.theme.arcStops[0]}, ${f.theme.arcStops[2]}, ${f.theme.arcStops[4]})`;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              background: #f1f5f9;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              padding: 36px;
            }
            .card {
              width: 100%;
              max-width: 580px;
              background: ${f.theme.cardBg};
              border: 2px solid ${f.theme.borderColor};
              border-radius: 28px;
              padding: 34px;
              color: ${f.theme.textColor};
              position: relative;
              overflow: hidden;
              box-shadow: 0 20px 50px rgba(0,0,0,0.18);
            }
            .top {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
              margin-bottom: 26px;
              position: relative;
              z-index: 2;
            }
            .brand-row {
              display: flex;
              align-items: center;
              gap: 14px;
            }
            .logo {
              width: 52px;
              height: 52px;
              border-radius: 14px;
              object-fit: cover;
              border: 1px solid ${f.theme.pillBorder};
            }
            .monogram {
              width: 52px;
              height: 52px;
              border-radius: 14px;
              background: ${f.theme.pillBg};
              border: 1px solid ${f.theme.pillBorder};
              display: flex;
              align-items: center;
              justify-content: center;
              font-weight: 800;
              font-size: 20px;
              color: ${f.theme.pillText};
            }
            .badge {
              padding: 6px 12px;
              border-radius: 10px;
              background: ${f.theme.tagBg};
              color: ${f.theme.tagText};
              font-size: 11px;
              font-weight: 800;
              letter-spacing: 0.8px;
            }
            .title {
              font-size: 28px;
              font-weight: 900;
              letter-spacing: -0.4px;
              margin-bottom: 6px;
              position: relative;
              z-index: 2;
            }
            .tagline {
              font-size: 15px;
              color: ${f.theme.subTextColor};
              margin-bottom: 22px;
              line-height: 1.45;
              position: relative;
              z-index: 2;
            }
            .divider {
              height: 1px;
              background: ${f.theme.pillBorder};
              margin: 18px 0;
              opacity: 0.45;
              position: relative;
              z-index: 2;
            }
            .details {
              display: flex;
              flex-direction: column;
              gap: 10px;
              font-size: 14px;
              color: ${f.theme.textColor};
              position: relative;
              z-index: 2;
            }
            .detail-row {
              display: flex;
              gap: 8px;
              align-items: baseline;
            }
            .detail-label {
              color: ${f.theme.subTextColor};
              font-weight: 600;
              min-width: 82px;
            }
            .footer-note {
              margin-top: 20px;
              padding: 10px 14px;
              border-radius: 12px;
              background: ${f.theme.pillBg};
              border: 1px solid ${f.theme.pillBorder};
              font-size: 13px;
              font-weight: 600;
              color: ${f.theme.pillText};
              position: relative;
              z-index: 2;
            }
            .arc {
              position: absolute;
              right: -45px;
              bottom: -45px;
              width: 190px;
              height: 190px;
              border-radius: 50%;
              border: 18px solid transparent;
              background: ${gradientCss} border-box;
              -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
              -webkit-mask-composite: xor;
              opacity: 0.9;
            }
            .powered {
              margin-top: 18px;
              font-size: 11px;
              color: ${f.theme.subTextColor};
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div>
            <div class="card">
              <div class="top">
                <div class="brand-row">
                  ${
                    f.orgImage
                      ? `<img class="logo" src="${escapeHtml(f.orgImage)}" />`
                      : `<div class="monogram">${escapeHtml(monogram)}</div>`
                  }
                </div>
                <div class="badge">${escapeHtml(badgeLabel)}</div>
              </div>

              <div class="title">${escapeHtml(f.businessName)}</div>
              ${f.tagline ? `<div class="tagline">${escapeHtml(f.tagline)}</div>` : ''}

              <div class="divider"></div>

              <div class="details">
                ${f.contactName ? `<div class="detail-row"><span class="detail-label">Contact</span><span>${escapeHtml(f.contactName)}</span></div>` : ''}
                ${f.phone ? `<div class="detail-row"><span class="detail-label">Phone</span><span>${escapeHtml(f.phone)}</span></div>` : ''}
                ${f.email ? `<div class="detail-row"><span class="detail-label">Email</span><span>${escapeHtml(f.email)}</span></div>` : ''}
                ${f.address ? `<div class="detail-row"><span class="detail-label">Address</span><span>${escapeHtml(f.address)}</span></div>` : ''}
                ${f.gstin ? `<div class="detail-row"><span class="detail-label">GSTIN</span><span>${escapeHtml(f.gstin)}</span></div>` : ''}
              </div>

              ${f.footerNote ? `<div class="footer-note">${escapeHtml(f.footerNote)}</div>` : ''}
              ${config.showNeonArc ? `<div class="arc"></div>` : ''}
            </div>
            <div class="powered">Digital Business Card &bull; Udan for Sales</div>
          </div>
        </body>
      </html>
    `;
  },

  async shareCardPdf(config: HomeCardConfig, organization?: any | null): Promise<boolean> {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;width:720px;height:540px;left:-10000px;border:0';
      frame.srcdoc = this.generateCardHtml(config, organization);
      await new Promise<void>((resolve, reject) => {
        frame.onload = () => {
          try {
            const page = frame.contentWindow;
            if (!page) throw new Error('Could not open the print dialog.');
            page.addEventListener('afterprint', () => frame.remove(), { once: true });
            page.focus();
            page.print();
            resolve();
          } catch (error) {
            frame.remove();
            reject(error);
          }
        };
        document.body.appendChild(frame);
      });
      return true;
    }
    if (!Print?.printToFileAsync || !Sharing?.isAvailableAsync) {
      if (!config.templateId) return this.shareNativeText(config, organization);
      throw new Error('PDF sharing is unavailable on this device.');
    }
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      if (!config.templateId) return this.shareNativeText(config, organization);
      throw new Error('PDF sharing is unavailable on this device.');
    }
    const html = this.generateCardHtml(config, organization);
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    const f = this.resolveCardFields(config, organization);
    await Sharing.shareAsync(uri, {
      UTI: '.pdf',
      mimeType: 'application/pdf',
      dialogTitle: `${f.businessName} — Digital Business Card`,
    });
    return true;
  },
};
