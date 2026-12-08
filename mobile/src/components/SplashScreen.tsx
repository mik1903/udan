import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  Dimensions,
  Easing,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SupabaseAuth, UserProfile } from '../services/supabaseAuth';

const { width } = Dimensions.get('window');
const CARD_SIZE = Math.min(width * 0.74, 300);

const appPackage = require('../../package.json');
const APP_VERSION: string = appPackage?.version || '1.0.9';

// Animated Svg Path wrapper for smooth native vector transitions
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface SplashScreenProps {
  onSessionCheckComplete: (profile: UserProfile | null) => void;
}

export function SplashScreen({ onSessionCheckComplete }: SplashScreenProps) {
  // Screen fade out on transition
  const screenOpacity = useRef(new Animated.Value(1)).current;

  // Vector Arrow animations
  const leftWingX = useRef(new Animated.Value(-24)).current;
  const leftWingOpacity = useRef(new Animated.Value(0)).current;

  const rightWingX = useRef(new Animated.Value(24)).current;
  const rightWingOpacity = useRef(new Animated.Value(0)).current;

  // Arrow elevation / scale settling
  const arrowScale = useRef(new Animated.Value(0.9)).current;

  // Brand Text "udan" animation
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(10)).current;

  // Minimalist linear progress indicator
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Vector wings assemble from left & right
    Animated.parallel([
      Animated.timing(leftWingOpacity, {
        toValue: 1,
        duration: 350,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(leftWingX, {
        toValue: 0,
        tension: 55,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(rightWingOpacity, {
        toValue: 1,
        duration: 350,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(rightWingX, {
        toValue: 0,
        tension: 55,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.spring(arrowScale, {
        toValue: 1,
        tension: 40,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. "udan" typography slides up gracefully
    Animated.sequence([
      Animated.delay(180),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // 3. Crisp modern progress bar
    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 0,
          duration: 800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    progressLoop.start();

    let isMounted = true;
    let sessionTimeout: ReturnType<typeof setTimeout> | undefined;

    // 4. Session verification logic matching the splash duration
    async function checkUserSession() {
      try {
        const presentationDuration = new Promise((resolve) => setTimeout(resolve, 1400));
        const sessionCheck = Promise.race([
          SupabaseAuth.getCurrentUser(),
          new Promise<null>((resolve) => {
            sessionTimeout = setTimeout(() => resolve(null), 12000);
          }),
        ]);
        const [profile] = await Promise.all([
          sessionCheck,
          presentationDuration,
        ]);

        if (isMounted) {
          onSessionCheckComplete(profile);
        }
      } catch (err) {
        console.warn('Session verification error on splash screen:', err);
        if (isMounted) {
          onSessionCheckComplete(null);
        }
      }
    }

    checkUserSession();

    return () => {
      isMounted = false;
      if (sessionTimeout) clearTimeout(sessionTimeout);
      progressLoop.stop();
    };
  }, []);

  const progressScale = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Main Brand Card - Exact geometry & color of official splash icon */}
      <View style={styles.brandCard}>
        {/* Animated Vector Emblem */}
        <Animated.View
          style={[
            styles.arrowContainer,
            {
              transform: [{ scale: arrowScale }],
            },
          ]}
        >
          {/* Left Wing (Pure White Vector) */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: leftWingOpacity,
                transform: [{ translateX: leftWingX }],
              },
            ]}
          >
            <Svg width={110} height={110} viewBox="0 0 100 100">
              <Path d="M 50 12 L 18 68 L 50 53 Z" fill="#FFFFFF" />
            </Svg>
          </Animated.View>

          {/* Right Wing (Official Emerald Green Vector #10B981) */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: rightWingOpacity,
                transform: [{ translateX: rightWingX }],
              },
            ]}
          >
            <Svg width={110} height={110} viewBox="0 0 100 100">
              <Path d="M 50 12 L 50 53 L 82 68 Z" fill="#10B981" />
            </Svg>
          </Animated.View>
        </Animated.View>

        {/* Official Wordmark "udan" & "Udan for Sales" */}
        <Animated.View
          style={{
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
            marginTop: 4,
            alignItems: 'center',
          }}
        >
          <Text style={styles.brandText}>udan</Text>
          <Text style={styles.brandSubText}>Udan for Sales</Text>
        </Animated.View>
      </View>

      {/* Bottom Footer: Progress bar, Made by MJ Studios & Current Version */}
      <View style={styles.footerContainer}>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressBar,
              {
                width: '100%',
                transform: [{ scaleX: progressScale }],
              },
            ]}
          />
        </View>

        <Animated.View style={[styles.metaContainer, { opacity: textOpacity }]}>
          <Text style={styles.madeByText}>
            Made by <Text style={styles.studioHighlight}>MJ Studios</Text>
          </Text>
          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>v{APP_VERSION}</Text>
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0D13',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCard: {
    width: CARD_SIZE,
    height: CARD_SIZE,
    borderRadius: CARD_SIZE * 0.28,
    backgroundColor: '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 28,
    elevation: 12,
  },
  arrowContainer: {
    width: 110,
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 42,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1.5,
    fontFamily: 'System',
    includeFontPadding: false,
  },
  brandSubText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#10B981',
    letterSpacing: 1.2,
    marginTop: 4,
  },
  footerContainer: {
    position: 'absolute',
    bottom: 42,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 14,
  },
  progressTrack: {
    width: 120,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 2,
  },
  metaContainer: {
    alignItems: 'center',
    gap: 6,
  },
  madeByText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.65)',
    letterSpacing: 0.6,
  },
  studioHighlight: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  versionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  versionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
    letterSpacing: 0.8,
  },
});
