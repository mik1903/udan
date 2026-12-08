import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Image,
} from 'react-native';
import {
  ArrowLeftIcon,
  EyeIcon,
  EyeOffIcon,
  AlertCircleIcon,
} from './Icons';
import { SupabaseAuth, UserProfile } from '../services/supabaseAuth';
import { useResponsive } from '../hooks/useResponsive';
import { FadeInSlide } from './ui/DesignSystem';
import { LightColors, Radius, WebInteractiveStyle } from '../theme/colors';

interface LoginScreenProps {
  onBack: () => void;
  onNavigateRegister: () => void;
  onAuthSuccess: (profile: UserProfile) => void;
}

export function LoginScreen({
  onBack,
  onNavigateRegister,
  onAuthSuccess,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const { width } = useResponsive();
  const isWide = width >= 640;

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please provide your work email and password.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const profile = await SupabaseAuth.signIn(email.trim(), password);
      onAuthSuccess(profile);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, isWide && styles.safeAreaWide]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={isWide ? LightColors.background : LightColors.surface}
        translucent={false}
      />

      <View style={[styles.navBar, isWide && styles.navBarWide]}>
        <TouchableOpacity
          style={[styles.backBtn, WebInteractiveStyle]}
          onPress={onBack}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back to welcome screen"
        >
          <ArrowLeftIcon size={18} color={LightColors.textPrimary} strokeWidth={2.4} />
        </TouchableOpacity>

        <View style={styles.brandLockup}>
          <View style={styles.brandLogoBox}>
            <Image
              source={require('../../assets/images/udan_logo.png')}
              style={styles.logoImg}
            />
          </View>
          <Text style={styles.brandWordmark}>udan</Text>
        </View>

        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, isWide && styles.scrollContentWide]}
          keyboardShouldPersistTaps="handled"
        >
          <FadeInSlide offset={8} style={[styles.formCard, isWide && styles.formCardWide]}>
            <View style={styles.headerBlock}>
              <Text style={styles.title}>Sign in to your store</Text>
              <Text style={styles.subtitle}>
                Access Udan billing terminal, live inventory catalog, and real-time UPI payment sync.
              </Text>
            </View>

            {error && (
              <View style={styles.errorBox} accessibilityRole="alert">
                <AlertCircleIcon size={16} color={LightColors.redText} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Work Email</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'email' && styles.inputFocused,
                  Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                placeholder="admin@yourstore.in"
                placeholderTextColor={LightColors.textSubtle}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                accessibilityLabel="Work Email"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View
                style={[
                  styles.passwordContainer,
                  focusedField === 'password' && styles.inputFocused,
                ]}
              >
                <TextInput
                  ref={passwordInputRef}
                  style={[
                    styles.passwordInput,
                    Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                  ]}
                  placeholder="Enter your password"
                  placeholderTextColor={LightColors.textSubtle}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (error) setError(null);
                  }}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleSignIn}
                  accessibilityLabel="Password"
                />
                <TouchableOpacity
                  style={[styles.eyeBtn, WebInteractiveStyle]}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOffIcon size={19} color={LightColors.textMuted} />
                  ) : (
                    <EyeIcon size={19} color={LightColors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.submitBtnDisabled, WebInteractiveStyle]}
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Sign In to Terminal"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Sign In to Terminal</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>New store?</Text>
              <TouchableOpacity
                onPress={onNavigateRegister}
                activeOpacity={0.8}
                accessibilityRole="link"
                style={WebInteractiveStyle}
              >
                <Text style={styles.footerAction}>Register Organization & Team</Text>
              </TouchableOpacity>
            </View>
          </FadeInSlide>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: LightColors.surface,
  },
  safeAreaWide: {
    backgroundColor: LightColors.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: LightColors.borderLight,
    backgroundColor: LightColors.surface,
  },
  navBarWide: {
    paddingHorizontal: 32,
    borderBottomColor: LightColors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: LightColors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: LightColors.border,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E232B',
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '800',
    color: LightColors.textPrimary,
    letterSpacing: -0.5,
  },
  logoImg: {
    width: 26,
    height: 26,
    borderRadius: 7,
    resizeMode: 'contain',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 40,
  },
  scrollContentWide: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
  },
  formCard: {
    width: '100%',
  },
  formCardWide: {
    maxWidth: 440,
    backgroundColor: LightColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: LightColors.border,
    padding: 32,
  },
  headerBlock: {
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: LightColors.textPrimary,
    letterSpacing: -0.6,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: LightColors.textMuted,
    lineHeight: 20,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LightColors.redBg,
    borderWidth: 1,
    borderColor: LightColors.redBorder,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 20,
  },
  errorText: {
    flex: 1,
    color: LightColors.redText,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: LightColors.textSecondary,
    marginBottom: 7,
  },
  input: {
    backgroundColor: LightColors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: LightColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14.5,
    color: LightColors.textPrimary,
    fontWeight: '500',
  },
  inputFocused: {
    backgroundColor: LightColors.surface,
    borderColor: LightColors.primary,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LightColors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: LightColors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 48,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 14.5,
    color: LightColors.textPrimary,
    fontWeight: '500',
  },
  eyeBtn: {
    paddingLeft: 10,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtn: {
    backgroundColor: LightColors.primary,
    height: 50,
    borderRadius: Radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerPrompt: {
    fontSize: 13.5,
    color: LightColors.textMuted,
    fontWeight: '500',
  },
  footerAction: {
    fontSize: 13.5,
    color: LightColors.textPrimary,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
