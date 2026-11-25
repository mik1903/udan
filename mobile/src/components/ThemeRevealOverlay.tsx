import React, { useState, forwardRef, useImperativeHandle, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions, Easing, Platform } from 'react-native';
import { SunIcon, MoonIcon } from './Icons';

export interface ThemeRevealHandle {
  reveal: (params: {
    nextIsDark: boolean;
    originX?: number;
    originY?: number;
    onThemeSwitch: () => void;
  }) => void;
}

const BASE_SIZE = 50;

export const ThemeRevealOverlay = forwardRef<ThemeRevealHandle, {}>((_props, ref) => {
  const [active, setActive] = useState(false);
  const [nextIsDark, setNextIsDark] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [targetScale, setTargetScale] = useState(30);

  const scaleAnim = useRef(new Animated.Value(0.01)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.01)).current;
  const rippleOpacity = useRef(new Animated.Value(0.8)).current;
  const iconScale = useRef(new Animated.Value(0.3)).current;
  const iconOpacity = useRef(new Animated.Value(1)).current;

  useImperativeHandle(ref, () => ({
    reveal({ nextIsDark: targetDark, originX, originY, onThemeSwitch }) {
      const { width: windowWidth, height: windowHeight } = Dimensions.get('window');

      // Determine center origin (fallback to sensible upper-right if unspecified)
      const x = originX !== undefined && originX > 0 ? originX : windowWidth - 55;
      const y = originY !== undefined && originY > 0 ? originY : 220;

      // Compute max distance from origin to any screen corner
      const dX = Math.max(x, windowWidth - x);
      const dY = Math.max(y, windowHeight - y);
      const maxRadius = Math.ceil(Math.hypot(dX, dY)) + 80;
      const computedScale = Math.max(25, (maxRadius * 2) / BASE_SIZE);

      setNextIsDark(targetDark);
      setOrigin({ x, y });
      setTargetScale(computedScale);
      setActive(true);

      // Reset animation values
      scaleAnim.setValue(0.01);
      overlayOpacity.setValue(1);
      rippleScale.setValue(0.01);
      rippleOpacity.setValue(0.85);
      iconScale.setValue(0.3);
      iconOpacity.setValue(1);

      // Trigger midpoint theme switch after circle expands enough to cover source
      const timer = setTimeout(() => {
        onThemeSwitch();
      }, 180);

      // Parallel spring/timing sequence
      Animated.parallel([
        // 1. Main Solid Expanding Reveal Circle
        Animated.timing(scaleAnim, {
          toValue: computedScale,
          duration: 440,
          easing: Easing.bezier(0.2, 0.0, 0.2, 1),
          useNativeDriver: true,
        }),

        // 2. Outer Concentric Wave / Ripple Ring
        Animated.timing(rippleScale, {
          toValue: computedScale * 1.08,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rippleOpacity, {
          toValue: 0,
          duration: 460,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),

        // 3. Central Burst Icon (Sun/Moon)
        Animated.sequence([
          Animated.parallel([
            Animated.spring(iconScale, {
              toValue: 1.25,
              tension: 100,
              friction: 6,
              useNativeDriver: true,
            }),
            Animated.timing(iconOpacity, {
              toValue: 1,
              duration: 100,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(iconOpacity, {
            toValue: 0,
            duration: 180,
            delay: 80,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        clearTimeout(timer);
        // Ensure switch has completed
        onThemeSwitch();

        // Smooth fade out of overlay circle to reveal newly rendered theme underneath
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }).start(() => {
          setActive(false);
        });
      });
    },
  }));

  if (!active) return null;

  const circleBgColor = nextIsDark ? '#0B0D13' : '#FFFFFF';
  const rippleBorderColor = nextIsDark ? '#10B981' : '#F59E0B';

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 999999 }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.container,
          {
            opacity: overlayOpacity,
          },
        ]}
      >
        {/* Outer Ripple Wave Shockwave */}
        <Animated.View
          style={[
            styles.baseCircle,
            {
              left: origin.x - BASE_SIZE / 2,
              top: origin.y - BASE_SIZE / 2,
              borderColor: rippleBorderColor,
              borderWidth: 3,
              backgroundColor: nextIsDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
              opacity: rippleOpacity,
              transform: [{ scale: rippleScale }],
            },
          ]}
        />

        {/* Main Solid Theme Reveal Circle */}
        <Animated.View
          style={[
            styles.baseCircle,
            {
              left: origin.x - BASE_SIZE / 2,
              top: origin.y - BASE_SIZE / 2,
              backgroundColor: circleBgColor,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        />

        {/* Floating Center Sun / Moon Burst Icon */}
        <Animated.View
          style={[
            styles.iconWrapper,
            {
              left: origin.x - 22,
              top: origin.y - 22,
              opacity: iconOpacity,
              transform: [{ scale: iconScale }],
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: nextIsDark ? '#16181F' : '#FEF3C7', borderColor: nextIsDark ? '#34D399' : '#F59E0B' }]}>
            {nextIsDark ? (
              <MoonIcon size={22} color="#34D399" strokeWidth={2.4} />
            ) : (
              <SunIcon size={22} color="#D97706" strokeWidth={2.4} />
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  baseCircle: {
    position: 'absolute',
    width: BASE_SIZE,
    height: BASE_SIZE,
    borderRadius: BASE_SIZE / 2,
  },
  iconWrapper: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
});
