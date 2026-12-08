import React, { useState } from 'react';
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
import { Colors } from '../theme/colors';
import {
  ArrowLeftIcon,
  ShieldCheckIcon,
  UserIcon,
  PlusIcon,
  TrashIcon,
  CheckCircleIcon,
  CameraIcon,
  ImageIcon,
} from './Icons';
import { SupabaseAuth, UserProfile, TeamMember } from '../services/supabaseAuth';
import { ImageService } from '../services/imageService';
import { useResponsive } from '../hooks/useResponsive';
import { FadeInSlide } from './ui/DesignSystem';
import { LightColors, Radius, WebInteractiveStyle } from '../theme/colors';

interface RegisterScreenProps {
  onBack: () => void;
  onNavigateLogin: () => void;
  onAuthSuccess: (profile: UserProfile) => void;
}

export function RegisterScreen({
  onBack,
  onNavigateLogin,
  onAuthSuccess,
}: RegisterScreenProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const { width } = useResponsive();
  const isWide = width >= 640;

  // Step 1: Store & Admin Details
  const [orgName, setOrgName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');
  const [orgImage, setOrgImage] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);

  const handlePickOrgImage = async () => {
    const uri = await ImageService.pickImage();
    if (uri) setOrgImage(uri);
  };

  const handlePickProfileImage = async () => {
    const uri = await ImageService.pickImage();
    if (uri) setProfileImage(uri);
  };

  // Step 2: Starter Products
  const [products, setProducts] = useState<Array<{ name: string; price: string; stock: string }>>([]);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('20');

  // Step 3: Team Members
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'CASHIER' | 'ADMIN'>('CASHIER');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStep1Next = () => {
    if (!orgName.trim() || !adminName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
      setError('Please fill in Store Name, Admin Name, Email, and Password.');
      return;
    }

    if (adminPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (hasGst && !gstNumber.trim()) {
      setError('Please provide your 15-character GSTIN or select No.');
      return;
    }

    setError(null);
    setStep(2);
  };

  const handleAddProduct = () => {
    if (!newProdName.trim() || !newProdPrice.trim()) {
      setError('Enter product name and selling price.');
      return;
    }
    setProducts((prev) => [
      ...prev,
      {
        name: newProdName.trim(),
        price: newProdPrice.trim(),
        stock: newProdStock.trim() || '10',
      },
    ]);
    setNewProdName('');
    setNewProdPrice('');
    setNewProdStock('20');
    setError(null);
  };

  const handleRemoveProduct = (index: number) => {
    setProducts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddMember = () => {
    if (!newMemberName.trim() || !newMemberEmail.trim()) {
      setError('Enter team member name and email');
      return;
    }

    setTeamMembers((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: newMemberName.trim(),
        email: newMemberEmail.trim().toLowerCase(),
        role: newMemberRole,
        basePassword: 'UdanPass2026!',
      },
    ]);

    setNewMemberName('');
    setNewMemberEmail('');
    setError(null);
  };

  const handleRemoveMember = (id: string) => {
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleCompleteRegistration = async () => {
    if (!orgName.trim() || !adminName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
      setError('Store details and admin account are required.');
      setStep(1);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const profile = await SupabaseAuth.registerOrganization({
        orgName: orgName.trim(),
        adminName: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
        hasGst,
        gstNumber: hasGst ? gstNumber.trim().toUpperCase() : undefined,
        orgImage: orgImage || undefined,
        profileImage: profileImage || undefined,
        teamMembers,
      });

      onAuthSuccess(profile);
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleTopBack = () => {
    if (step === 3) {
      setStep(2);
    } else if (step === 2) {
      setStep(1);
    } else {
      onBack();
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, isWide && styles.safeAreaWide]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={isWide ? LightColors.background : LightColors.surface}
        translucent={false}
      />

      {/* Top Navigation Bar */}
      <View style={[styles.navBar, isWide && styles.navBarWide]}>
        <TouchableOpacity
          style={[styles.backBtn, WebInteractiveStyle]}
          onPress={handleTopBack}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ArrowLeftIcon size={18} color={LightColors.textPrimary} strokeWidth={2.4} />
        </TouchableOpacity>

        <View style={styles.stepProgressWrap}>
          <Text style={styles.stepBadgeText}>Step {step} of 3</Text>
          <View style={styles.stepProgressTrack}>
            {[1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.stepProgressBar,
                  idx <= step && styles.stepProgressBarActive,
                ]}
              />
            ))}
          </View>
        </View>

        <View style={styles.brandLogoBox}>
          <Image
            source={require('../../assets/images/udan_logo.png')}
            style={styles.logoImg}
          />
        </View>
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
          {/* Error Banner */}
          {error && (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* ===================== STEP 1 ===================== */}
          {step === 1 && (
            <View>
              <View style={styles.headerBlock}>
                <Text style={styles.title}>Store & Admin Setup</Text>
                <Text style={styles.subtitle}>
                  Create your store workspace. You will have full Admin rights to manage inventory, UPI routing, and staff.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Store / Organization Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Modern Retail Store"
                  placeholderTextColor="#9CA3AF"
                  value={orgName}
                  onChangeText={(t) => {
                    setOrgName(t);
                    if (error) setError(null);
                  }}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Admin Full Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Rahul Sharma"
                  placeholderTextColor="#9CA3AF"
                  value={adminName}
                  onChangeText={(t) => {
                    setAdminName(t);
                    if (error) setError(null);
                  }}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Admin Work Email *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. rahul@modernretail.in"
                  placeholderTextColor="#9CA3AF"
                  value={adminEmail}
                  onChangeText={(t) => {
                    setAdminEmail(t);
                    if (error) setError(null);
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Admin Password *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Min 6 characters"
                  placeholderTextColor="#9CA3AF"
                  value={adminPassword}
                  onChangeText={(t) => {
                    setAdminPassword(t);
                    if (error) setError(null);
                  }}
                  secureTextEntry
                />
              </View>

              {/* GST Registered Toggle: Yes or No */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>GST Registered Store?</Text>
                <View style={styles.gstToggleRow}>
                  <TouchableOpacity
                    style={[styles.gstTogglePill, hasGst && styles.gstTogglePillActive]}
                    onPress={() => setHasGst(true)}
                    activeOpacity={0.8}
                  >
                    <ShieldCheckIcon size={14} color={hasGst ? '#FFFFFF' : '#6B7280'} />
                    <Text style={[styles.gstToggleText, hasGst && styles.gstToggleTextActive]}>
                      Yes (Registered)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.gstTogglePill, !hasGst && styles.gstTogglePillActive]}
                    onPress={() => {
                      setHasGst(false);
                      setGstNumber('');
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.gstToggleText, !hasGst && styles.gstToggleTextActive]}>
                      No (Unregistered)
                    </Text>
                  </TouchableOpacity>
                </View>

                {hasGst ? (
                  <View style={styles.gstFieldBox}>
                    <Text style={styles.gstFieldLabel}>GSTIN (GST Identification Number) *</Text>
                    <TextInput
                      style={styles.gstFieldInput}
                      placeholder="e.g. 27AAAAA0000A1Z5"
                      placeholderTextColor="#9CA3AF"
                      value={gstNumber}
                      onChangeText={(v) => setGstNumber(v.toUpperCase())}
                      autoCapitalize="characters"
                      maxLength={15}
                      autoCorrect={false}
                    />
                    <Text style={styles.gstHintText}>
                      Enter your 15-character official Indian GSTIN.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.gstNoticeBox}>
                    <Text style={styles.gstNoticeText}>
                      Store will operate without GST on receipts. You can add your GSTIN anytime later in Store Settings.
                    </Text>
                  </View>
                )}
              </View>

              {/* Optional Organization / Store Picture */}
              <View style={styles.fieldGroup}>
                <View style={styles.optionalHeaderRow}>
                  <Text style={styles.label}>Organization / Store Picture</Text>
                  <View style={styles.optionalTag}>
                    <Text style={styles.optionalTagText}>Optional</Text>
                  </View>
                </View>
                {orgImage ? (
                  <View style={styles.imagePreviewCard}>
                    <Image source={{ uri: orgImage }} style={styles.orgImagePreview} />
                    <View style={styles.imagePreviewInfo}>
                      <Text style={styles.imagePreviewTitle}>Store Picture Selected</Text>
                      <Text style={styles.imagePreviewSub}>Displayed on billing terminal & receipts</Text>
                      <View style={styles.imageActionRow}>
                        <TouchableOpacity style={styles.imageActionBtn} onPress={handlePickOrgImage} activeOpacity={0.75}>
                          <Text style={styles.imageActionBtnText}>Change</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.imageActionBtn, styles.imageRemoveBtn]} onPress={() => setOrgImage(null)} activeOpacity={0.75}>
                          <Text style={styles.imageRemoveBtnText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.uploadCard} onPress={handlePickOrgImage} activeOpacity={0.75}>
                    <View style={styles.uploadIconCircle}>
                      <ImageIcon size={19} color="#374151" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.uploadTitle}>Upload Store Picture or Logo</Text>
                      <Text style={styles.uploadSub}>Tap to choose a store picture from gallery</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Optional Admin Profile Picture */}
              <View style={styles.fieldGroup}>
                <View style={styles.optionalHeaderRow}>
                  <Text style={styles.label}>Admin Profile Picture</Text>
                  <View style={styles.optionalTag}>
                    <Text style={styles.optionalTagText}>Optional</Text>
                  </View>
                </View>
                {profileImage ? (
                  <View style={styles.imagePreviewCard}>
                    <Image source={{ uri: profileImage }} style={styles.profileAvatarPreview} />
                    <View style={styles.imagePreviewInfo}>
                      <Text style={styles.imagePreviewTitle}>Profile Picture Selected</Text>
                      <Text style={styles.imagePreviewSub}>Visible in your store profile & access badge</Text>
                      <View style={styles.imageActionRow}>
                        <TouchableOpacity style={styles.imageActionBtn} onPress={handlePickProfileImage} activeOpacity={0.75}>
                          <Text style={styles.imageActionBtnText}>Change</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.imageActionBtn, styles.imageRemoveBtn]} onPress={() => setProfileImage(null)} activeOpacity={0.75}>
                          <Text style={styles.imageRemoveBtnText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.uploadCard} onPress={handlePickProfileImage} activeOpacity={0.75}>
                    <View style={[styles.uploadIconCircle, { borderRadius: 20 }]}>
                      <CameraIcon size={19} color="#374151" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.uploadTitle}>Upload Profile Picture</Text>
                      <Text style={styles.uploadSub}>Tap to choose your avatar or profile photo</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleStep1Next}
                activeOpacity={0.88}
              >
                <Text style={styles.primaryBtnText}>Next: Products Setup →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ===================== STEP 2 ===================== */}
          {step === 2 && (
            <View>
              <View style={styles.stepHeaderRow}>
                <View>
                  <Text style={styles.title}>Initial Products</Text>
                  <Text style={styles.subtitle}>Add starter products or skip to do it later.</Text>
                </View>
                <TouchableOpacity onPress={() => setStep(3)} activeOpacity={0.75}>
                  <Text style={styles.skipLink}>Skip step →</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Product Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Basmati Rice 25 kg"
                  placeholderTextColor="#9CA3AF"
                  value={newProdName}
                  onChangeText={setNewProdName}
                />
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.label}>Selling Price (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="250"
                    placeholderTextColor="#9CA3AF"
                    value={newProdPrice}
                    onChangeText={setNewProdPrice}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Opening Stock</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="20"
                    placeholderTextColor="#9CA3AF"
                    value={newProdStock}
                    onChangeText={setNewProdStock}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.addInlineBtn}
                onPress={handleAddProduct}
                activeOpacity={0.8}
              >
                <PlusIcon size={15} color="#FFFFFF" />
                <Text style={styles.addInlineBtnText}>Add Item to Initial Catalog</Text>
              </TouchableOpacity>

              {products.length > 0 && (
                <View style={styles.previewContainer}>
                  <Text style={styles.previewTitle}>Added Items ({products.length}):</Text>
                  {products.map((p, idx) => (
                    <View key={idx} style={styles.previewRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.previewName}>{p.name}</Text>
                        <Text style={styles.previewSub}>₹{p.price} • {p.stock} units</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRemoveProduct(idx)}>
                        <TrashIcon size={16} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setStep(1)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>← Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginLeft: 10 }]}
                  onPress={() => setStep(3)}
                  activeOpacity={0.88}
                >
                  <Text style={styles.primaryBtnText}>Next: Team Setup →</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ===================== STEP 3 ===================== */}
          {step === 3 && (
            <View>
              <View style={styles.stepHeaderRow}>
                <View>
                  <Text style={styles.title}>Team & Staff</Text>
                  <Text style={styles.subtitle}>Invite cashiers to bill customers.</Text>
                </View>
                <TouchableOpacity onPress={handleCompleteRegistration} activeOpacity={0.75}>
                  <Text style={styles.skipLink}>Skip & Finish →</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Member Full Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Ramesh Kumar"
                  placeholderTextColor="#9CA3AF"
                  value={newMemberName}
                  onChangeText={setNewMemberName}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Member Work Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. ramesh@modernretail.in"
                  placeholderTextColor="#9CA3AF"
                  value={newMemberEmail}
                  onChangeText={setNewMemberEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Terminal Role</Text>
                <View style={styles.roleRow}>
                  <TouchableOpacity
                    style={[styles.roleChip, newMemberRole === 'CASHIER' && styles.roleChipActive]}
                    onPress={() => setNewMemberRole('CASHIER')}
                    activeOpacity={0.8}
                  >
                    <UserIcon size={14} color={newMemberRole === 'CASHIER' ? '#111827' : '#6B7280'} />
                    <Text style={[styles.roleChipText, newMemberRole === 'CASHIER' && styles.roleChipTextActive]}>
                      Cashier (Billing only)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.roleChip, newMemberRole === 'ADMIN' && styles.roleChipActive]}
                    onPress={() => setNewMemberRole('ADMIN')}
                    activeOpacity={0.8}
                  >
                    <ShieldCheckIcon size={14} color={newMemberRole === 'ADMIN' ? '#111827' : '#6B7280'} />
                    <Text style={[styles.roleChipText, newMemberRole === 'ADMIN' && styles.roleChipTextActive]}>
                      Admin (Full Access)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={styles.addInlineBtn}
                onPress={handleAddMember}
                activeOpacity={0.8}
              >
                <PlusIcon size={15} color="#FFFFFF" />
                <Text style={styles.addInlineBtnText}>Add Team Member</Text>
              </TouchableOpacity>

              {teamMembers.length > 0 && (
                <View style={styles.previewContainer}>
                  <Text style={styles.previewTitle}>Team Members ({teamMembers.length}):</Text>
                  {teamMembers.map((m) => (
                    <View key={m.id} style={styles.previewRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.previewName}>{m.name}</Text>
                        <Text style={styles.previewSub}>{m.email} • {m.role}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRemoveMember(m.id)}>
                        <TrashIcon size={16} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setStep(2)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>← Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginLeft: 10 }, loading && styles.primaryBtnDisabled]}
                  onPress={handleCompleteRegistration}
                  disabled={loading}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Complete Store Setup</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Footer link to switch to Login */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>Already have a store account?</Text>
            <TouchableOpacity onPress={onNavigateLogin} activeOpacity={0.8} style={WebInteractiveStyle}>
              <Text style={styles.footerAction}>Sign In</Text>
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
    paddingTop: 0,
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
  stepProgressWrap: {
    alignItems: 'center',
    gap: 5,
  },
  stepProgressTrack: {
    flexDirection: 'row',
    gap: 5,
    width: 112,
  },
  stepProgressBar: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: LightColors.border,
  },
  stepProgressBarActive: {
    backgroundColor: LightColors.primary,
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: LightColors.textSecondary,
  },
  brandLogoBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E232B',
  },
  logoImg: {
    width: 28,
    height: 28,
    borderRadius: 7,
    resizeMode: 'contain',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
  },
  scrollContentWide: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 36,
  },
  formCard: {
    width: '100%',
  },
  formCardWide: {
    maxWidth: 520,
    backgroundColor: LightColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: LightColors.border,
    padding: 32,
  },
  headerBlock: {
    marginBottom: 24,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  skipLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
    paddingTop: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#6B7280',
    lineHeight: 19,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  rowTwo: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 14.5,
    color: '#111827',
    fontWeight: '500',
  },
  gstToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  gstTogglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  gstTogglePillActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  gstToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  gstToggleTextActive: {
    color: '#FFFFFF',
  },
  gstFieldBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
  },
  gstFieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 6,
  },
  gstFieldInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 1,
  },
  gstHintText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 6,
  },
  gstNoticeBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  gstNoticeText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 16,
  },
  addInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#374151',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  addInlineBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  previewContainer: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  previewName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#111827',
  },
  previewSub: {
    fontSize: 11.5,
    color: '#6B7280',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  roleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  roleChipActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  roleChipTextActive: {
    color: '#92400E',
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 24,
  },
  secondaryBtn: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#374151',
    fontSize: 14.5,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: '#111827',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  footerPrompt: {
    fontSize: 13.5,
    color: '#6B7280',
    fontWeight: '500',
  },
  footerAction: {
    fontSize: 13.5,
    color: '#111827',
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  optionalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  optionalTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionalTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
  },
  uploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    borderRadius: 14,
    padding: 14,
  },
  uploadIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  uploadSub: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 2,
  },
  imagePreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 12,
  },
  orgImagePreview: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
  profileAvatarPreview: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E5E7EB',
  },
  imagePreviewInfo: {
    flex: 1,
  },
  imagePreviewTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#111827',
  },
  imagePreviewSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
    marginBottom: 6,
  },
  imageActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  imageActionBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  imageActionBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#374151',
  },
  imageRemoveBtn: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  imageRemoveBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#DC2626',
  },
});
