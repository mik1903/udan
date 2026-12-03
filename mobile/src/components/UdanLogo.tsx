import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Rect,
  Circle,
  G,
} from 'react-native-svg';

interface UdanLogoProps {
  size?: number;
  variant?: 'gradient' | 'light' | 'dark' | 'monochrome';
  withContainer?: boolean;
  showText?: boolean;
  textColor?: string;
  badgeBg?: string;
}

export function UdanLogo({
  size = 28,
  variant = 'gradient',
  withContainer = false,
  showText = false,
  textColor = '#111827',
  badgeBg,
}: UdanLogoProps) {
  const containerSize = size * 1.5;

  const glyph = (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        {/* Radiant Gold to Amber Flight Gradient */}
        <LinearGradient id="udanGoldGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#FDE68A" />
          <Stop offset="35%" stopColor="#F59E0B" />
          <Stop offset="100%" stopColor="#D97706" />
        </LinearGradient>

        {/* Emerald Wing Accent Gradient */}
        <LinearGradient id="udanEmeraldGrad" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0%" stopColor="#059669" />
          <Stop offset="60%" stopColor="#10B981" />
          <Stop offset="100%" stopColor="#34D399" />
        </LinearGradient>

        {/* Subtle Depth Shadow */}
        <LinearGradient id="udanBackdrop" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#1E2330" />
          <Stop offset="100%" stopColor="#0B0D13" />
        </LinearGradient>
      </Defs>

      {/* Aerodynamic Soaring Wing (Udan = Flight) forming stylized dynamic 'U' */}
      {/* 1. Left Upward Ascending Pillar */}
      <Path
        d="M 10 12 C 10 9.79 11.79 8 14 8 C 16.21 8 18 9.79 18 12 V 24 C 18 29.52 22.48 34 28 34 C 33.52 34 38 29.52 38 24 V 18 C 38 15.79 39.79 14 42 14 C 44.21 14 46 15.79 46 18 V 24 C 46 33.94 37.94 42 28 42 C 18.06 42 10 33.94 10 24 Z"
        fill={
          variant === 'light'
            ? '#FFFFFF'
            : variant === 'dark'
            ? '#111827'
            : 'url(#udanGoldGrad)'
        }
      />

      {/* 2. Dynamic Soaring Flight Arrow / Origami Wing intersecting up-right */}
      <Path
        d="M 22 24 L 38 8 L 44 14 L 28 30 Z"
        fill={
          variant === 'light'
            ? 'rgba(255, 255, 255, 0.85)'
            : variant === 'dark'
            ? '#374151'
            : 'url(#udanEmeraldGrad)'
        }
      />

      {/* 3. Aerodynamic Wingtip Apex Sparkle Dot */}
      <Circle
        cx="40"
        cy="9"
        r="3"
        fill={variant === 'dark' ? '#111827' : '#FDE68A'}
      />
    </Svg>
  );

  const renderedIcon = withContainer ? (
    <View
      style={[
        styles.container,
        {
          width: containerSize,
          height: containerSize,
          borderRadius: containerSize * 0.28,
          backgroundColor:
            badgeBg || (variant === 'light' ? 'rgba(255,255,255,0.15)' : '#0F1115'),
        },
      ]}
    >
      {glyph}
    </View>
  ) : (
    glyph
  );

  if (!showText) {
    return renderedIcon;
  }

  return (
    <View style={styles.brandGroup}>
      {renderedIcon}
      <View style={styles.textColumn}>
        <View style={styles.titleRow}>
          <Text style={[styles.brandTitle, { color: textColor }]}>UDAN</Text>
          <View style={styles.salesBadge}>
            <Text style={styles.salesBadgeText}>FOR SALES</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textColumn: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  salesBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  salesBadgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#0F1115',
    letterSpacing: 0.4,
  },
});
