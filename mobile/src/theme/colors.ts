import { Platform } from 'react-native';

/**
 * Udan Precision Retail Design System Tokens
 * High-contrast monochrome primary palette with disciplined semantic accents
 * for Light Mode and Dark Mode.
 */
export const LightColors = {
  // Canvas & Surfaces
  background: '#F7F8FA',      // Soft neutral canvas
  surface: '#FFFFFF',         // Pure white card surface
  surfaceRaised: '#F1F3F6',   // Inputs, subtle pills, secondary containers
  surfaceHover: '#E8ECF1',    // Hover / pressed state
  border: '#E4E7EC',          // Hairline divider
  borderStrong: '#D0D5DD',    // Input / interactive borders
  borderLight: '#F2F4F7',     // Inner row dividers

  // Primary Theme: Ink Black & Pure White
  black: '#0F172A',
  white: '#FFFFFF',
  primary: '#0F172A',
  primaryText: '#FFFFFF',

  // Signature Store Card Surface
  cardDark: '#111318',
  cardDarkSurface: '#1B1E26',
  cardDarkText: '#FFFFFF',
  cardDarkMuted: '#98A2B3',

  // Disciplined Accents
  neonGreen: '#10B981',
  neonCyan: '#0EA5E9',
  neonPurple: '#6366F1',
  neonPink: '#EC4899',
  neonYellow: '#F59E0B',

  // Typography
  textPrimary: '#0F172A',
  textSecondary: '#475467',
  textMuted: '#667085',
  textSubtle: '#98A2B3',
  textLight: '#FFFFFF',

  // Semantic Status
  green: '#10B981',
  greenBg: '#ECFDF3',
  greenBorder: '#ABEFC6',
  greenText: '#067647',

  amber: '#F59E0B',
  amberBg: '#FFFAEB',
  amberBorder: '#FEDF89',
  amberText: '#B54708',

  red: '#EF4444',
  redBg: '#FEF3F2',
  redBorder: '#FECDCA',
  redText: '#B42318',

  blue: '#2563EB',
  blueBg: '#EFF6FF',
  blueBorder: '#BFDBFE',
  blueText: '#1D4ED8',

  // Compatibility Tokens (for legacy references)
  obsidian: '#F7F8FA',
  onyx: '#FFFFFF',
  charcoal: '#F1F3F6',
  charcoalLight: '#E4E7EC',
  ivory: '#0F172A',
  ivoryMuted: '#475467',
  muted: '#667085',
  mutedDark: '#D0D5DD',
  gold: '#0F172A',
  goldDark: '#000000',
  goldLight: '#1E293B',
  goldBg: 'rgba(15, 23, 42, 0.05)',
  goldBgStrong: 'rgba(15, 23, 42, 0.1)',
  goldTextDark: '#FFFFFF',
};

export const DarkColors: typeof LightColors = {
  background: '#090B10',      // Deep obsidian canvas
  surface: '#12151C',         // Elevated card surface
  surfaceRaised: '#1A1E28',   // Inputs, pills, nested containers
  surfaceHover: '#232836',    // Hover / pressed state
  border: '#242936',          // Crisp hairline dark border
  borderStrong: '#333A4C',    // Focus / interactive border
  borderLight: '#1B1F2A',     // Subtle inner divider

  black: '#FFFFFF',           // Inverted primary ink
  white: '#090B10',           // Inverted surface
  primary: '#FFFFFF',
  primaryText: '#0F172A',

  cardDark: '#12151C',
  cardDarkSurface: '#1A1E28',
  cardDarkText: '#FFFFFF',
  cardDarkMuted: '#94A3B8',

  neonGreen: '#10B981',
  neonCyan: '#38BDF8',
  neonPurple: '#818CF8',
  neonPink: '#F472B6',
  neonYellow: '#FBBF24',

  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  textLight: '#FFFFFF',

  green: '#10B981',
  greenBg: 'rgba(16, 185, 129, 0.14)',
  greenBorder: 'rgba(16, 185, 129, 0.28)',
  greenText: '#34D399',

  amber: '#F59E0B',
  amberBg: 'rgba(245, 158, 11, 0.14)',
  amberBorder: 'rgba(245, 158, 11, 0.28)',
  amberText: '#FBBF24',

  red: '#EF4444',
  redBg: 'rgba(239, 68, 68, 0.14)',
  redBorder: 'rgba(239, 68, 68, 0.28)',
  redText: '#F87171',

  blue: '#3B82F6',
  blueBg: 'rgba(59, 130, 246, 0.14)',
  blueBorder: 'rgba(59, 130, 246, 0.28)',
  blueText: '#60A5FA',

  obsidian: '#090B10',
  onyx: '#12151C',
  charcoal: '#1A1E28',
  charcoalLight: '#242936',
  ivory: '#F8FAFC',
  ivoryMuted: '#94A3B8',
  muted: '#94A3B8',
  mutedDark: '#475569',
  gold: '#FFFFFF',
  goldDark: '#F1F5F9',
  goldLight: '#E2E8F0',
  goldBg: 'rgba(255, 255, 255, 0.08)',
  goldBgStrong: 'rgba(255, 255, 255, 0.15)',
  goldTextDark: '#0F172A',
};

export type ThemeColors = typeof LightColors;

export const Colors = { ...LightColors };

export function getThemeColors(isDark: boolean): ThemeColors {
  return isDark ? DarkColors : LightColors;
}

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Typography = {
  display: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.7, lineHeight: 34 },
  h1: { fontSize: 24, fontWeight: '800' as const, letterSpacing: -0.5, lineHeight: 30 },
  h2: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.3, lineHeight: 24 },
  h3: { fontSize: 15, fontWeight: '700' as const, letterSpacing: -0.2, lineHeight: 20 },
  body: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
  bodySmall: { fontSize: 12.5, fontWeight: '500' as const, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.1 },
  caption: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.2 },
  overline: { fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.8 },
};

export const WebInteractiveStyle = Platform.select({
  web: {
    cursor: 'pointer' as any,
    transitionProperty: 'opacity, background-color, border-color, transform',
    transitionDuration: '150ms',
  } as any,
  default: {},
});

export const TabularNumsStyle = Platform.select({
  web: { fontVariantNumeric: 'tabular-nums' } as any,
  ios: { fontVariant: ['tabular-nums'] as any },
  default: {},
});
