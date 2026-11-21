/**
 * Milo Neo-Fintech Design System Tokens
 * Clean, modern fintech aesthetic supporting both Light Mode and Inverted Dark Mode
 * (In Dark Mode: white surfaces become black and black elements become white)
 */
export const LightColors = {
  // Canvas & Surfaces
  background: '#F8F9FA',      // Ultra-clean light gray page canvas
  surface: '#FFFFFF',         // Pure white card surfaces
  surfaceRaised: '#F1F3F5',   // Subtle secondary raised surfaces, pills, inputs
  surfaceHover: '#E9ECEF',    // Hover / pressed state
  border: '#E5E7EB',          // Delicate hairline card divider
  borderLight: '#F3F4F6',     // Ultra-light borders

  // Primary Theme: Deep Obsidian Black & White (Milo Style)
  black: '#0F1115',           // Bold primary buttons, active pills, deep contrast
  white: '#FFFFFF',           // Pure white
  primary: '#0F1115',         // Primary action color
  primaryText: '#FFFFFF',     // Text on primary buttons

  // Signature Milo Virtual Card (Dark Luxe Card)
  cardDark: '#16181F',        // Hero virtual credit card background
  cardDarkSurface: '#20232B', // Inner elements on dark card
  cardDarkText: '#FFFFFF',    // White text on dark card
  cardDarkMuted: '#9CA3AF',   // Muted text on dark card

  // Holographic & Neon Arc Gradients
  neonGreen: '#10B981',
  neonCyan: '#06B6D4',
  neonPurple: '#8B5CF6',
  neonPink: '#EC4899',
  neonYellow: '#FBBF24',

  // Typography
  textPrimary: '#111827',     // Main headers and titles
  textSecondary: '#4B5563',   // Subheadings and descriptive text
  textMuted: '#9CA3AF',       // Micro-copy and placeholder text
  textLight: '#FFFFFF',       // Inverted text

  // Status Badges & Metrics
  green: '#10B981',
  greenBg: '#ECFDF5',
  greenText: '#065F46',

  amber: '#F59E0B',
  amberBg: '#FFFBEB',
  amberText: '#92400E',

  red: '#EF4444',
  redBg: '#FEF2F2',
  redText: '#991B1B',

  // Compatibility Tokens
  obsidian: '#F8F9FA',
  onyx: '#FFFFFF',
  charcoal: '#F1F3F5',
  charcoalLight: '#E5E7EB',
  ivory: '#111827',
  ivoryMuted: '#4B5563',
  muted: '#9CA3AF',
  mutedDark: '#D1D5DB',
  gold: '#0F1115',
  goldDark: '#000000',
  goldLight: '#262930',
  goldBg: 'rgba(15, 17, 21, 0.05)',
  goldBgStrong: 'rgba(15, 17, 21, 0.1)',
  goldTextDark: '#FFFFFF',
};

export const DarkColors = {
  // In Dark Mode: white surfaces become black and black elements become white
  background: '#0B0D13',      // Deep pitch black page canvas
  surface: '#16181F',         // Dark card surfaces (inverted from white)
  surfaceRaised: '#20232B',   // Raised inputs, chips, search bars
  surfaceHover: '#2A2E39',    // Pressed state
  border: '#2A2E39',          // Subtle dark borders
  borderLight: '#1E212B',

  black: '#FFFFFF',           // Inverted: black becomes white!
  white: '#0B0D13',           // Inverted: white becomes black!
  primary: '#FFFFFF',         // Primary action button becomes crisp white
  primaryText: '#0F1115',     // Dark text on inverted white primary buttons

  cardDark: '#12141A',
  cardDarkSurface: '#1A1D24',
  cardDarkText: '#FFFFFF',
  cardDarkMuted: '#9CA3AF',

  neonGreen: '#10B981',
  neonCyan: '#06B6D4',
  neonPurple: '#8B5CF6',
  neonPink: '#EC4899',
  neonYellow: '#FBBF24',

  textPrimary: '#F8FAFC',     // Crisp white text (was #111827)
  textSecondary: '#94A3B8',   // Light muted text (was #4B5563)
  textMuted: '#64748B',
  textLight: '#FFFFFF',

  green: '#10B981',
  greenBg: 'rgba(16, 185, 129, 0.15)',
  greenText: '#34D399',

  amber: '#F59E0B',
  amberBg: 'rgba(245, 158, 11, 0.15)',
  amberText: '#FBBF24',

  red: '#EF4444',
  redBg: 'rgba(239, 68, 68, 0.15)',
  redText: '#F87171',

  obsidian: '#0B0D13',
  onyx: '#16181F',
  charcoal: '#20232B',
  charcoalLight: '#2A2E39',
  ivory: '#F8FAFC',
  ivoryMuted: '#94A3B8',
  muted: '#64748B',
  mutedDark: '#475569',
  gold: '#FFFFFF',
  goldDark: '#F1F3F5',
  goldLight: '#E2E8F0',
  goldBg: 'rgba(255, 255, 255, 0.08)',
  goldBgStrong: 'rgba(255, 255, 255, 0.15)',
  goldTextDark: '#0F1115',
};

export const Colors = { ...LightColors };

export function getThemeColors(isDark: boolean) {
  return isDark ? DarkColors : LightColors;
}

