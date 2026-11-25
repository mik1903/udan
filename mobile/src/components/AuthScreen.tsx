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
import { ArrowRightIcon } from './Icons';
import { LoginScreen } from './LoginScreen';
import { RegisterScreen } from './RegisterScreen';
import { UserProfile } from '../services/supabaseAuth';

interface AuthScreenProps {
  onAuthSuccess: (profile: UserProfile) => void;
}

export function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [currentView, setCurrentView] = useState<'WELCOME' | 'LOGIN' | 'REGISTER'>('WELCOME');

  // Dedicated Full-Screen Login View
  if (currentView === 'LOGIN') {
    return (
      <LoginScreen
        onBack={() => setCurrentView('WELCOME')}
        onNavigateRegister={() => setCurrentView('REGISTER')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }

  // Dedicated Full-Screen Registration View
  if (currentView === 'REGISTER') {
    return (
      <RegisterScreen
        onBack={() => setCurrentView('WELCOME')}
        onNavigateLogin={() => setCurrentView('LOGIN')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }

  // Full-Screen Starting Screen (Hero with Photographic Background)
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Full-bleed Photo Background */}
      <Image
        source={require('../../assets/images/auth_bg.jpg')}
        style={StyleSheet.absoluteFillObject}
        resizeMode="cover"
      />

      {/* Premium Cinematic Vignette Gradient Overlay */}
      <Svg style={StyleSheet.absoluteFillObject} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="authVignetteGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0.5" />
            <Stop offset="25%" stopColor="#000000" stopOpacity="0.15" />
            <Stop offset="50%" stopColor="#000000" stopOpacity="0.35" />
            <Stop offset="70%" stopColor="#0A0B0E" stopOpacity="0.88" />
            <Stop offset="86%" stopColor="#0F1115" stopOpacity="0.98" />
            <Stop offset="100%" stopColor="#0F1115" stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#authVignetteGrad)" />
      </Svg>

      {/* Main Safe Overlay Content with Polished Margins and Padding */}
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.innerContent}>
          {/* Top Header Bar with Proper Notch Breathing Room */}
          <View style={styles.headerRow}>
            {/* Brand Logo Icon */}
            <View style={styles.brandLogoBox}>
              <Image
                source={require('../../assets/images/udan_logo.png')}
                style={styles.logoImg}
              />
            </View>

            {/* Top-Right Log In Pill Button */}
            <TouchableOpacity
              style={styles.topLoginBtn}
              onPress={() => setCurrentView('LOGIN')}
              activeOpacity={0.8}
            >
              <Text style={styles.topLoginBtnText}>Log in</Text>
            </TouchableOpacity>
          </View>

          {/* Bottom Hero & Actions with generous spacing above home indicator */}
          <View style={styles.bottomHero}>
            {/* Category Chip */}
            <View style={styles.heroBadge}>
              <View style={styles.liveGreenDot} />
              <Text style={styles.heroBadgeText}>NEXT-GEN RETAIL CLOUD</Text>
            </View>

            {/* Bold Display Headline */}
            <Text style={styles.headline}>
              Take control{'\n'}of your retail
            </Text>

            {/* Descriptive Subtitle */}
            <Text style={styles.subheadline}>
              Smart dynamic UPI QR billing, automated bank sync, and realtime inventory built for modern Indian stores.
            </Text>

            {/* Full-width "Get Started" Primary Action Button */}
            <TouchableOpacity
              style={styles.getStartedBtn}
              onPress={() => setCurrentView('REGISTER')}
              activeOpacity={0.88}
            >
              <Text style={styles.getStartedBtnText}>Get Started</Text>
              <View style={styles.btnArrowCircle}>
                <ArrowRightIcon size={14} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            </TouchableOpacity>

            {/* Secondary Footer Switch Link */}
            <View style={styles.footerLinkRow}>
              <Text style={styles.footerPromptText}>Already have a store account?</Text>
              <TouchableOpacity onPress={() => setCurrentView('LOGIN')} activeOpacity={0.8}>
                <Text style={styles.footerLoginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1115',
  },
  safeArea: {
    flex: 1,
  },
  innerContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: Platform.OS === 'ios' ? 20 : (StatusBar.currentHeight || 28) + 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  brandLogoBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: 'rgba(15, 17, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  logoImg: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },
  topLoginBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.38)',
  },
  topLoginBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  bottomHero: {
    width: '100%',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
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
    fontSize: 39,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 45,
    marginBottom: 12,
  },
  subheadline: {
    color: 'rgba(255, 255, 255, 0.74)',
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '400',
    marginBottom: 30,
    maxWidth: '96%',
  },
  getStartedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    height: 56,
    borderRadius: 28,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  getStartedBtnText: {
    color: '#0F1115',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginRight: 8,
  },
  btnArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0F1115',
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
    color: 'rgba(255, 255, 255, 0.6)',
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
