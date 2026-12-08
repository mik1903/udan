import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { ArrowRightIcon, CheckCircleIcon } from './Icons';
import { LoginScreen } from './LoginScreen';
import { RegisterScreen } from './RegisterScreen';
import { UserProfile } from '../services/supabaseAuth';
import { useResponsive } from '../hooks/useResponsive';
import { FadeInSlide } from './ui/DesignSystem';
import { WebInteractiveStyle } from '../theme/colors';

interface AuthScreenProps {
  onAuthSuccess: (profile: UserProfile) => void;
}

const HIGHLIGHTS = [
  'Dynamic UPI QR with instant settlement tracking',
  'Real-time inventory & low-stock alerts',
  'GST-ready thermal & WhatsApp billing',
];

export function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [currentView, setCurrentView] = useState<'WELCOME' | 'LOGIN' | 'REGISTER'>('WELCOME');
  const { width } = useResponsive();
  const isSplitDesktop = width >= 860;

  if (currentView === 'LOGIN') {
    return (
      <LoginScreen
        onBack={() => setCurrentView('WELCOME')}
        onNavigateRegister={() => setCurrentView('REGISTER')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }

  if (currentView === 'REGISTER') {
    return (
      <RegisterScreen
        onBack={() => setCurrentView('WELCOME')}
        onNavigateLogin={() => setCurrentView('LOGIN')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }

  if (isSplitDesktop) {
    return (
      <View style={styles.splitContainer}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

        {/* Left Editorial Visual Panel */}
        <View style={styles.splitLeftPane}>
          <Image
            source={require('../../assets/images/auth_bg.jpg')}
            style={styles.fullBleedImage}
            resizeMode="cover"
          />
          <Svg style={StyleSheet.absoluteFillObject} width="100%" height="100%" pointerEvents="none">
            <Defs>
              <LinearGradient id="splitVignette" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#090B10" stopOpacity="0.45" />
                <Stop offset="55%" stopColor="#090B10" stopOpacity="0.35" />
                <Stop offset="100%" stopColor="#090B10" stopOpacity="0.92" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#splitVignette)" />
          </Svg>

          <SafeAreaView style={{ flex: 1 }}>
            <View style={styles.splitLeftInner}>
              <View style={styles.brandLockup}>
                <View style={styles.brandLogoBox}>
                  <Image
                    source={require('../../assets/images/udan_logo.png')}
                    style={styles.logoImg}
                  />
                </View>
                <Text style={styles.brandWordmark}>udan</Text>
              </View>

              <FadeInSlide offset={12} style={styles.splitLeftBottom}>
                <View style={styles.heroBadge}>
                  <View style={styles.liveGreenDot} />
                  <Text style={styles.heroBadgeText}>NEXT-GEN RETAIL CLOUD</Text>
                </View>
                <Text style={styles.splitHeadline}>
                  Built for fast counters{'\n'}and modern Indian retail.
                </Text>
                <View style={styles.highlightsList}>
                  {HIGHLIGHTS.map((item) => (
                    <View key={item} style={styles.highlightRow}>
                      <CheckCircleIcon size={15} color="#10B981" strokeWidth={2.3} />
                      <Text style={styles.highlightText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </FadeInSlide>
            </View>
          </SafeAreaView>
        </View>

        {/* Right Action Panel */}
        <View style={styles.splitRightPane}>
          <FadeInSlide delay={60} offset={10} style={styles.splitActionCard}>
            <Text style={styles.splitPanelEyebrow}>STORE TERMINAL ACCESS</Text>
            <Text style={styles.splitPanelTitle}>Take control of your retail</Text>
            <Text style={styles.splitPanelSubtitle}>
              Smart dynamic UPI QR billing, automated bank sync, and real-time inventory built for your store team.
            </Text>

            <TouchableOpacity
              style={[styles.getStartedBtn, WebInteractiveStyle]}
              onPress={() => setCurrentView('REGISTER')}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Get Started"
            >
              <Text style={styles.getStartedBtnText}>Get Started</Text>
              <View style={styles.btnArrowCircle}>
                <ArrowRightIcon size={14} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryOutlineBtn, WebInteractiveStyle]}
              onPress={() => setCurrentView('LOGIN')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Sign in to existing store"
            >
              <Text style={styles.secondaryOutlineBtnText}>Log in to Store</Text>
            </TouchableOpacity>

            <View style={styles.footerLinkRow}>
              <Text style={styles.footerPromptText}>Setting up a new branch?</Text>
              <TouchableOpacity
                onPress={() => setCurrentView('REGISTER')}
                activeOpacity={0.8}
                accessibilityRole="link"
                style={WebInteractiveStyle}
              >
                <Text style={styles.footerLoginLink}>Create workspace</Text>
              </TouchableOpacity>
            </View>
          </FadeInSlide>
        </View>
      </View>
    );
  }

  // Mobile & Compact Viewport: Full-bleed Editorial Hero
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <Image
        source={require('../../assets/images/auth_bg.jpg')}
        style={styles.fullBleedImage}
        resizeMode="cover"
      />

      <Svg style={StyleSheet.absoluteFillObject} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="authVignetteGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0.52" />
            <Stop offset="25%" stopColor="#000000" stopOpacity="0.16" />
            <Stop offset="52%" stopColor="#000000" stopOpacity="0.38" />
            <Stop offset="72%" stopColor="#090B10" stopOpacity="0.88" />
            <Stop offset="88%" stopColor="#090B10" stopOpacity="0.98" />
            <Stop offset="100%" stopColor="#090B10" stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#authVignetteGrad)" />
      </Svg>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.innerContent}>
          <View style={styles.headerRow}>
            <View style={styles.brandLockup}>
              <View style={styles.brandLogoBox}>
                <Image
                  source={require('../../assets/images/udan_logo.png')}
                  style={styles.logoImg}
                />
              </View>
              <Text style={styles.brandWordmark}>udan</Text>
            </View>

            <TouchableOpacity
              style={[styles.topLoginBtn, WebInteractiveStyle]}
              onPress={() => setCurrentView('LOGIN')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Log in"
            >
              <Text style={styles.topLoginBtnText}>Log in</Text>
            </TouchableOpacity>
          </View>

          <FadeInSlide offset={12} style={styles.bottomHero}>
            <View style={styles.heroBadge}>
              <View style={styles.liveGreenDot} />
              <Text style={styles.heroBadgeText}>NEXT-GEN RETAIL CLOUD</Text>
            </View>

            <Text style={styles.headline}>
              Take control{'\n'}of your retail
            </Text>

            <Text style={styles.subheadline}>
              Smart dynamic UPI QR billing, automated bank sync, and realtime inventory built for modern Indian stores.
            </Text>

            <TouchableOpacity
              style={[styles.getStartedBtn, WebInteractiveStyle]}
              onPress={() => setCurrentView('REGISTER')}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Get Started"
            >
              <Text style={styles.getStartedBtnText}>Get Started</Text>
              <View style={styles.btnArrowCircle}>
                <ArrowRightIcon size={14} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            </TouchableOpacity>

            <View style={styles.footerLinkRow}>
              <Text style={styles.footerPromptText}>Already have a store account?</Text>
              <TouchableOpacity
                onPress={() => setCurrentView('LOGIN')}
                activeOpacity={0.8}
                accessibilityRole="link"
                style={WebInteractiveStyle}
              >
                <Text style={styles.footerLoginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </FadeInSlide>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090B10',
  },
  fullBleedImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#090B10',
  },
  splitLeftPane: {
    flex: 1.15,
    position: 'relative',
    overflow: 'hidden',
  },
  splitLeftInner: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 40,
  },
  splitLeftBottom: {
    maxWidth: 520,
  },
  splitHeadline: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.9,
    lineHeight: 41,
    marginBottom: 18,
  },
  highlightsList: {
    gap: 10,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  highlightText: {
    color: 'rgba(255, 255, 255, 0.86)',
    fontSize: 14,
    fontWeight: '500',
  },
  splitRightPane: {
    flex: 0.85,
    backgroundColor: '#0D1017',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  splitActionCard: {
    width: '100%',
    maxWidth: 380,
  },
  splitPanelEyebrow: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  splitPanelTitle: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 38,
    marginBottom: 12,
  },
  splitPanelSubtitle: {
    color: '#94A3B8',
    fontSize: 14.5,
    lineHeight: 22,
    marginBottom: 28,
  },
  secondaryOutlineBtn: {
    marginTop: 12,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryOutlineBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  safeArea: {
    flex: 1,
  },
  innerContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 20 : Platform.OS === 'web' ? 24 : (StatusBar.currentHeight || 20),
    paddingBottom: Platform.OS === 'ios' ? 24 : 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 17, 21, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  brandWordmark: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  logoImg: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  topLoginBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  topLoginBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  bottomHero: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  liveGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  heroBadgeText: {
    color: '#E5E7EB',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headline: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 44,
    marginBottom: 12,
  },
  subheadline: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '400',
    marginBottom: 28,
  },
  getStartedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    height: 54,
    borderRadius: 999,
    width: '100%',
  },
  getStartedBtnText: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginRight: 8,
  },
  btnArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 20,
    marginBottom: 4,
  },
  footerPromptText: {
    color: 'rgba(255, 255, 255, 0.68)',
    fontSize: 13,
    fontWeight: '500',
  },
  footerLoginLink: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
