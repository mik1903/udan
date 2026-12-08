import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Platform,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import {
  getThemeColors,
  Radius,
  Spacing,
  Typography,
  WebInteractiveStyle,
} from '../../theme/colors';
import { SearchIcon, CloseIcon } from '../Icons';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// ─── Subtle Entrance Animation ────────────────────────────────────────────────
export function FadeInSlide({
  children,
  delay = 0,
  offset = 8,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offset)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        delay,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        delay,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

// ─── Hairline Surface Card ────────────────────────────────────────────────────
export function AppCard({
  children,
  isDarkMode = false,
  raised = false,
  padding = Spacing.lg,
  style,
}: {
  children: React.ReactNode;
  isDarkMode?: boolean;
  raised?: boolean;
  padding?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  return (
    <View
      style={[
        {
          backgroundColor: raised ? theme.surfaceRaised : theme.surface,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: Radius.lg,
          padding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ─── Tactile Button ───────────────────────────────────────────────────────────
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export function AppButton({
  label,
  onPress,
  isDarkMode = false,
  variant = 'primary',
  size = 'md',
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  isDarkMode?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (val: number) => {
    Animated.spring(scale, {
      toValue: val,
      speed: 40,
      bounciness: 0,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const palette = {
    primary: { bg: theme.primary, border: theme.primary, text: theme.primaryText },
    secondary: { bg: theme.surfaceRaised, border: theme.border, text: theme.textPrimary },
    outline: { bg: theme.surface, border: theme.borderStrong, text: theme.textPrimary },
    ghost: { bg: 'transparent', border: 'transparent', text: theme.textSecondary },
    danger: { bg: theme.redBg, border: theme.redBorder, text: theme.redText },
    success: { bg: theme.greenBg, border: theme.greenBorder, text: theme.greenText },
  }[variant];

  const dims = {
    sm: { height: 34, px: 12, fontSize: 12, radius: Radius.sm + 2 },
    md: { height: 42, px: 16, fontSize: 13.5, radius: Radius.md },
    lg: { height: 50, px: 20, fontSize: 15, radius: Radius.md + 2 },
  }[size];

  return (
    <Animated.View style={[{ transform: [{ scale }] }, fullWidth && { width: '100%' }]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() => animateTo(0.97)}
        onPressOut={() => animateTo(1)}
        disabled={disabled || loading}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        accessibilityState={{ disabled: disabled || loading, busy: loading }}
        style={[
          {
            height: dims.height,
            paddingHorizontal: dims.px,
            borderRadius: dims.radius,
            backgroundColor: palette.bg,
            borderWidth: 1,
            borderColor: palette.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            opacity: disabled ? 0.5 : 1,
          },
          WebInteractiveStyle,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={palette.text} />
        ) : (
          <>
            {icon}
            <Text
              style={[
                {
                  color: palette.text,
                  fontSize: dims.fontSize,
                  fontWeight: '700',
                  letterSpacing: -0.1,
                },
                textStyle,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {trailingIcon}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Semantic Status Pill ─────────────────────────────────────────────────────
export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function StatusBadge({
  label,
  tone = 'neutral',
  isDarkMode = false,
  dot = false,
  icon,
  style,
}: {
  label: string;
  tone?: BadgeTone;
  isDarkMode?: boolean;
  dot?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  const colors = {
    neutral: { bg: theme.surfaceRaised, border: theme.border, text: theme.textSecondary, dot: theme.textMuted },
    success: { bg: theme.greenBg, border: theme.greenBorder, text: theme.greenText, dot: theme.green },
    warning: { bg: theme.amberBg, border: theme.amberBorder, text: theme.amberText, dot: theme.amber },
    danger: { bg: theme.redBg, border: theme.redBorder, text: theme.redText, dot: theme.red },
    info: { bg: theme.blueBg, border: theme.blueBorder, text: theme.blueText, dot: theme.blue },
  }[tone];

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: 1,
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: Radius.pill,
        },
        style,
      ]}
    >
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.dot }} />}
      {icon}
      <Text
        style={{
          color: colors.text,
          fontSize: 10.5,
          fontWeight: '700',
          letterSpacing: 0.2,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
export function SectionHeader({
  title,
  subtitle,
  right,
  isDarkMode = false,
  style,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  isDarkMode?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  return (
    <View style={[styles.sectionHeaderRow, style]}>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={[Typography.h2, { color: theme.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[Typography.bodySmall, { color: theme.textMuted, marginTop: 2 }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// ─── Search Field with Focus State ────────────────────────────────────────────
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search...',
  isDarkMode = false,
  rightSlot,
  style,
  ...rest
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  isDarkMode?: boolean;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
} & Omit<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'style'>) {
  const theme = getThemeColors(isDarkMode);
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.searchContainer,
        {
          backgroundColor: theme.surface,
          borderColor: focused ? theme.primary : theme.border,
        },
        style,
      ]}
    >
      <SearchIcon size={16} color={focused ? theme.textPrimary : theme.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSubtle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="search"
        style={[
          styles.searchInput,
          { color: theme.textPrimary },
          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
        ]}
        {...rest}
      />
      {value.length > 0 && (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={[styles.clearIconBtn, { backgroundColor: theme.surfaceRaised }, WebInteractiveStyle]}
        >
          <CloseIcon size={12} color={theme.textSecondary} strokeWidth={2.4} />
        </TouchableOpacity>
      )}
      {rightSlot}
    </View>
  );
}

// ─── Segmented Tabs ───────────────────────────────────────────────────────────
export interface SegmentOption<T extends string> {
  key: T;
  label: string;
  icon?: (active: boolean) => React.ReactNode;
  badge?: string | number;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  isDarkMode = false,
  style,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  isDarkMode?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segmentTrack,
        {
          backgroundColor: theme.surfaceRaised,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.key)}
            activeOpacity={0.85}
            style={[
              styles.segmentBtn,
              active && {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderWidth: 1,
              },
              WebInteractiveStyle,
            ]}
          >
            {opt.icon ? opt.icon(active) : null}
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12.5,
                fontWeight: active ? '700' : '600',
                color: active ? theme.textPrimary : theme.textMuted,
              }}
            >
              {opt.label}
            </Text>
            {opt.badge !== undefined && (
              <View
                style={{
                  backgroundColor: active ? theme.primary : theme.border,
                  paddingHorizontal: 6,
                  paddingVertical: 1,
                  borderRadius: Radius.pill,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '700',
                    color: active ? theme.primaryText : theme.textSecondary,
                  }}
                >
                  {opt.badge}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Empty State Card ─────────────────────────────────────────────────────────
export function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  isDarkMode = false,
  style,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  isDarkMode?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getThemeColors(isDarkMode);
  return (
    <View
      style={[
        styles.emptyCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      <View style={[styles.emptyIconCircle, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
        {icon}
      </View>
      <Text style={[Typography.h3, { color: theme.textPrimary, textAlign: 'center', marginBottom: 6 }]}>
        {title}
      </Text>
      <Text
        style={[
          Typography.bodySmall,
          { color: theme.textMuted, textAlign: 'center', maxWidth: 320, lineHeight: 19 },
        ]}
      >
        {subtitle}
      </Text>
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          isDarkMode={isDarkMode}
          size="md"
          style={{ marginTop: 16 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  clearIconBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 34,
    borderRadius: Radius.sm + 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    borderRadius: Radius.xl,
    borderWidth: 1,
    marginTop: 16,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
});
