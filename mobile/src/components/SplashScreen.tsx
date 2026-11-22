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
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1300,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();

    let isMounted = true;

    // 4. Session verification logic matching the splash duration
    async function checkUserSession() {
      try {
        const presentationDuration = new Promise((resolve) => setTimeout(resolve, 1400));
        let [profile] = await Promise.all([
          SupabaseAuth.getCurrentUser(),
          presentationDuration,
        ]);

        if (!profile) {
          try {
            profile = await SupabaseAuth.signIn('mihirjariwala334@gmail.com', '123456');
          } catch (autoLoginErr) {
            console.warn('Auto login fallback failed:', autoLoginErr);
          }
        }

        if (isMounted) {
          // Smooth fade out into main app
          Animated.timing(screenOpacity, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
          }).start(() => {
            if (isMounted) {
              onSessionCheckComplete(profile);
            }
          });
        }
      } catch (err) {
        console.warn('Session verification error on splash screen:', err);
        if (isMounted) {
          Animated.timing(screenOpacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            if (isMounted) {
              onSessionCheckComplete(null);
            }
          });
        }
      }
    }

    checkUserSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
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

        {/* Official Wordmark "udan" */}
        <Animated.View
          style={{
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
            marginTop: 4,
          }}
        >
          <Text style={styles.brandText}>udan</Text>
        </Animated.View>
      </View>

      {/* Sleek, subtle progress line indicator */}
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressBar,
            {
              width: progressWidth,
            },
          ]}
        />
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
  progressTrack: {
    position: 'absolute',
    bottom: 50,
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
});
