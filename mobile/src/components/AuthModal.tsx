import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors } from '../theme/colors';
import {
  UserIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  PlusIcon,
  TrashIcon,
  CloseIcon,
  StoreIcon,
  ArrowRightIcon,
  SparklesIcon,
} from './Icons';
import { SupabaseAuth, UserProfile, TeamMember } from '../services/supabaseAuth';

interface AuthModalProps {
  visible: boolean;
  onClose: () => void;
  onAuthSuccess: (profile: UserProfile) => void;
  initialMode?: 'LOGIN' | 'REGISTER_ORG';
  canClose?: boolean;
}

export function AuthModal({
  visible,
  onClose,
  onAuthSuccess,
  initialMode = 'LOGIN',
  canClose = true,
}: AuthModalProps) {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER_ORG'>(initialMode);
  const [step, setStep] = useState<1 | 2 | 3>(1); // For registration wizard

  useEffect(() => {
    setMode('LOGIN');
    setStep(1);
    setError(null);
  }, []);

  // Login inputs
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Org registration inputs
  const [orgName, setOrgName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');

  // Initial product inputs (Step 2)
  const [products, setProducts] = useState<Array<{ name: string; price: string; stock: string }>>([]);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('');

  // Team members (Step 3)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'CASHIER' | 'ADMIN'>('CASHIER');
  const [basePassword, setBasePassword] = useState('UdanPass2026!');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setError('Please provide email and password');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const profile = await SupabaseAuth.signIn(loginEmail, loginPassword);
      onAuthSuccess(profile);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddProduct = () => {
    if (!newProdName.trim() || !newProdPrice.trim()) return;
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
    setNewProdStock('');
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
        basePassword: basePassword || 'UdanPass2026!',
      },
    ]);

    setNewMemberName('');
    setNewMemberEmail('');
    setError(null);
  };

  const handleCompleteRegistration = async () => {
    if (!orgName.trim() || !adminName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
      setError('Organization name, admin name, email, and password are required.');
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
        teamMembers,
      });

      setSuccessMsg(`Organization "${orgName}" created! Team passwords dispatched.`);
      setTimeout(() => {
        onAuthSuccess(profile);
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  // Quick fill helper for testing
  const handleQuickDemo = (role: 'ADMIN' | 'CASHIER') => {
    if (role === 'ADMIN') {
      setLoginEmail('admin@udan.store');
      setLoginPassword('Admin@123456');
    } else {
      setLoginEmail('cashier@udan.store');
      setLoginPassword('Cashier@123456');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.brandTitle}>UDAN</Text>
              <Text style={styles.brandSubtitle}>
                {mode === 'LOGIN'
                  ? 'Udan for Sales • Sign in to access your store'
                  : `Udan for Sales • Setup Step ${step} of 3`}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {mode === 'REGISTER_ORG' && (
                <TouchableOpacity
                  onPress={() => {
                    setMode('LOGIN');
                    setStep(1);
                    setError(null);
                  }}
                  style={styles.headerSignInBtn}
                >
                  <Text style={styles.headerSignInText}>Sign In</Text>
                </TouchableOpacity>
              )}
              {canClose && (
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <CloseIcon size={20} color={Colors.muted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {successMsg && (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{successMsg}</Text>
            </View>
          )}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* ===================== MODE: LOGIN ===================== */}
            {mode === 'LOGIN' ? (
              <View>
                <Text style={styles.inputLabel}>Work Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="name@organization.com"
                  placeholderTextColor={Colors.muted}
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />

                <Text style={[styles.inputLabel, { marginTop: 14 }]}>Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={Colors.muted}
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  secureTextEntry
                />

                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#000000" />
                  ) : (
                    <Text style={styles.submitBtnText}>Sign In to Terminal</Text>
                  )}
                </TouchableOpacity>

                {/* Quick Test Demo Helpers */}
                <View style={styles.demoFillSection}>
                  <Text style={styles.demoLabel}>Instant role demo fill:</Text>
                  <View style={styles.demoButtonsRow}>
                    <TouchableOpacity
                      style={styles.demoBtn}
                      onPress={() => handleQuickDemo('ADMIN')}
                    >
                      <ShieldCheckIcon size={14} color={Colors.gold} />
                      <Text style={styles.demoBtnText}>Admin Login</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.demoBtn}
                      onPress={() => handleQuickDemo('CASHIER')}
                    >
                      <UserIcon size={14} color={Colors.muted} />
                      <Text style={styles.demoBtnText}>Cashier Login</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Switch to Register */}
                <TouchableOpacity
                  style={styles.switchModeBtn}
                  onPress={() => {
                    setMode('REGISTER_ORG');
                    setStep(1);
                    setError(null);
                  }}
                >
                  <Text style={styles.switchModeText}>
                    New store? <Text style={styles.switchModeBold}>Register Organization & Team</Text>
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* ===================== MODE: REGISTER ORGANIZATION WIZARD ===================== */
              <View>
                {step === 1 && (
                  <View>
                    <Text style={styles.stepTitle}>1. Organization & Admin Account</Text>
                    <Text style={styles.stepDesc}>
                      Create your store workspace. You will have full Admin rights to manage products, UPI bank routes, and cashiers.
                    </Text>

                    <Text style={styles.inputLabel}>Store / Organization Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Modern Retail Store"
                      placeholderTextColor={Colors.muted}
                      value={orgName}
                      onChangeText={setOrgName}
                    />

                    <Text style={[styles.inputLabel, { marginTop: 12 }]}>Admin Full Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Rahul Sharma"
                      placeholderTextColor={Colors.muted}
                      value={adminName}
                      onChangeText={setAdminName}
                    />

                    <Text style={[styles.inputLabel, { marginTop: 12 }]}>Admin Email *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. rahul@modernretail.in"
                      placeholderTextColor={Colors.muted}
                      value={adminEmail}
                      onChangeText={setAdminEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />

                    <Text style={[styles.inputLabel, { marginTop: 12 }]}>Admin Password *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Min 6 characters"
                      placeholderTextColor={Colors.muted}
                      value={adminPassword}
                      onChangeText={setAdminPassword}
                      secureTextEntry
                    />

                    {/* GST Registration Option: Yes or No */}
                    <Text style={[styles.inputLabel, { marginTop: 14 }]}>GST Registered?</Text>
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
                          placeholderTextColor={Colors.muted}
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

                    <TouchableOpacity
                      style={styles.submitBtn}
                      onPress={() => {
                        if (!orgName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
                          setError('Please fill in organization name, email and password.');
                          return;
                        }
                        if (hasGst && !gstNumber.trim()) {
                          setError('Please enter your 15-character GST number or select No.');
                          return;
                        }
                        setError(null);
                        setStep(2);
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.submitBtnText}>Next: Products Setup →</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {step === 2 && (
                  <View>
                    <View style={styles.stepHeaderRow}>
                      <Text style={styles.stepTitle}>2. Starter Products (Optional)</Text>
                      <TouchableOpacity onPress={() => setStep(3)}>
                        <Text style={styles.skipLink}>Skip this step →</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.stepDesc}>
                      Add starter inventory items now, or skip and add them anytime from the Stock screen.
                    </Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Product name (e.g. Basmati Rice 5kg)"
                      placeholderTextColor={Colors.muted}
                      value={newProdName}
                      onChangeText={setNewProdName}
                    />

                    <View style={styles.inlineRow}>
                      <TextInput
                        style={[styles.input, { flex: 1, marginRight: 8 }]}
                        placeholder="Price (₹)"
                        placeholderTextColor={Colors.muted}
                        value={newProdPrice}
                        onChangeText={newProdPrice => setNewProdPrice(newProdPrice)}
                        keyboardType="numeric"
                      />
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Initial Stock"
                        placeholderTextColor={Colors.muted}
                        value={newProdStock}
                        onChangeText={setNewProdStock}
                        keyboardType="numeric"
                      />
                    </View>

                    <TouchableOpacity
                      style={styles.addInlineBtn}
                      onPress={handleAddProduct}
                    >
                      <PlusIcon size={16} color={Colors.white} />
                      <Text style={styles.addInlineBtnText}>Add to Initial List</Text>
                    </TouchableOpacity>

                    {products.length > 0 && (
                      <View style={styles.previewList}>
                        <Text style={styles.previewHeader}>Added Products ({products.length}):</Text>
                        {products.map((p, idx) => (
                          <View key={idx} style={styles.previewItem}>
                            <Text style={styles.previewItemName}>{p.name}</Text>
                            <Text style={styles.previewItemMeta}>₹{p.price} • {p.stock} in stock</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.wizardFooterRow}>
                      <TouchableOpacity
                        style={styles.backBtn}
                        onPress={() => setStep(1)}
                      >
                        <Text style={styles.backBtnText}>← Back</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.submitBtn, { flex: 1, marginLeft: 10 }]}
                        onPress={() => setStep(3)}
                      >
                        <Text style={styles.submitBtnText}>Next: Team Setup →</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {step === 3 && (
                  <View>
                    <View style={styles.stepHeaderRow}>
                      <Text style={styles.stepTitle}>3. Team & Cashier Permissions</Text>
                      <TouchableOpacity onPress={handleCompleteRegistration}>
                        <Text style={styles.skipLink}>Skip & Finish →</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.stepDesc}>
                      Invite cashiers/salesmen. Cashiers can only perform billing & payments; they cannot add, edit, or delete inventory products.
                    </Text>

                    <Text style={styles.inputLabel}>Member Full Name</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Ramesh Kumar"
                      placeholderTextColor={Colors.muted}
                      value={newMemberName}
                      onChangeText={setNewMemberName}
                    />

                    <Text style={[styles.inputLabel, { marginTop: 10 }]}>Member Work Email</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="ramesh@udan.store"
                      placeholderTextColor={Colors.muted}
                      value={newMemberEmail}
                      onChangeText={setNewMemberEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />

                    {/* Role Selector */}
                    <Text style={[styles.inputLabel, { marginTop: 10 }]}>Role & Access</Text>
                    <View style={styles.rolePicker}>
                      <TouchableOpacity
                        style={[
                          styles.roleOption,
                          newMemberRole === 'CASHIER' && styles.roleOptionActive,
                        ]}
                        onPress={() => setNewMemberRole('CASHIER')}
                      >
                        <UserIcon
                          size={15}
                          color={newMemberRole === 'CASHIER' ? Colors.goldTextDark : Colors.muted}
                        />
                        <View style={{ marginLeft: 6 }}>
                          <Text
                            style={[
                              styles.roleOptionTitle,
                              newMemberRole === 'CASHIER' && styles.roleOptionTitleActive,
                            ]}
                          >
                            Cashier / Salesman
                          </Text>
                          <Text style={styles.roleOptionSub}>Billing only • No product editing</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.roleOption,
                          newMemberRole === 'ADMIN' && styles.roleOptionActive,
                        ]}
                        onPress={() => setNewMemberRole('ADMIN')}
                      >
                        <ShieldCheckIcon
                          size={15}
                          color={newMemberRole === 'ADMIN' ? Colors.goldTextDark : Colors.muted}
                        />
                        <View style={{ marginLeft: 6 }}>
                          <Text
                            style={[
                              styles.roleOptionTitle,
                              newMemberRole === 'ADMIN' && styles.roleOptionTitleActive,
                            ]}
                          >
                            Admin / Manager
                          </Text>
                          <Text style={styles.roleOptionSub}>Full access to products & settings</Text>
                        </View>
                      </TouchableOpacity>
                    </View>

                    {/* Base Password Notice */}
                    <View style={styles.basePassBox}>
                      <Text style={styles.basePassLabel}>Team Member Initial Password:</Text>
                      <TextInput
                        style={styles.basePassInput}
                        value={basePassword}
                        onChangeText={setBasePassword}
                      />
                      <Text style={styles.basePassNote}>
                        This password will be dispatched to their email so they can log into their device terminal.
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.addInlineBtn}
                      onPress={handleAddMember}
                    >
                      <PlusIcon size={16} color={Colors.white} />
                      <Text style={styles.addInlineBtnText}>Add Team Member</Text>
                    </TouchableOpacity>

                    {teamMembers.length > 0 && (
                      <View style={styles.previewList}>
                        <Text style={styles.previewHeader}>Configured Members ({teamMembers.length}):</Text>
                        {teamMembers.map((m) => (
                          <View key={m.id} style={styles.previewItem}>
                            <View>
                              <Text style={styles.previewItemName}>{m.name} ({m.role})</Text>
                              <Text style={styles.previewItemMeta}>{m.email}</Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => setTeamMembers((prev) => prev.filter((t) => t.id !== m.id))}
                            >
                              <TrashIcon size={16} color={Colors.red} />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.wizardFooterRow}>
                      <TouchableOpacity
                        style={styles.backBtn}
                        onPress={() => setStep(2)}
                      >
                        <Text style={styles.backBtnText}>← Back</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.submitBtn, { flex: 1, marginLeft: 10 }]}
                        onPress={handleCompleteRegistration}
                        disabled={loading}
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color="#000000" />
                        ) : (
                          <Text style={styles.submitBtnText}>Complete Setup 🎉</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.switchModeBtn}
                  onPress={() => {
                    setMode('LOGIN');
                    setError(null);
                  }}
                >
                  <Text style={styles.switchModeText}>
                    Already registered? <Text style={styles.switchModeBold}>Sign in here</Text>
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '90%',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 12,
  },
  headerSignInBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  headerSignInText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F1115',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F1115',
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '600',
  },
  successBox: {
    backgroundColor: '#DCFCE7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  successText: {
    color: '#15803D',
    fontSize: 12.5,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 10,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
  },
  submitBtn: {
    backgroundColor: Colors.black,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  demoFillSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  demoLabel: {
    fontSize: 11.5,
    color: '#6B7280',
    fontWeight: '600',
    marginBottom: 8,
  },
  demoButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  demoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F2937',
  },
  switchModeBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchModeText: {
    fontSize: 12.5,
    color: '#4B5563',
  },
  switchModeBold: {
    color: '#0F1115',
    fontWeight: '700',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  stepDesc: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 14,
    lineHeight: 17,
  },
  skipLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  inlineRow: {
    flexDirection: 'row',
    marginTop: 8,
  },
  addInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 10,
    gap: 6,
  },
  addInlineBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  previewList: {
    marginTop: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  previewHeader: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  previewItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  previewItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  previewItemMeta: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 1,
  },
  wizardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
  },
  backBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  rolePicker: {
    gap: 8,
    marginTop: 4,
  },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#F9FAFB',
  },
  roleOptionActive: {
    borderColor: Colors.gold || '#EBC02D',
    backgroundColor: 'rgba(235, 192, 45, 0.1)',
  },
  roleOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  roleOptionTitleActive: {
    color: '#0F1115',
  },
  roleOptionSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  basePassBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  basePassLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#374151',
  },
  basePassInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
    marginTop: 4,
    color: '#111827',
  },
  basePassNote: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 4,
    lineHeight: 14,
  },
  gstToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    marginBottom: 8,
  },
  gstTogglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  gstTogglePillActive: {
    backgroundColor: '#0F1115',
    borderColor: '#0F1115',
  },
  gstToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  gstToggleTextActive: {
    color: '#FFFFFF',
  },
  gstFieldBox: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 4,
    marginBottom: 6,
  },
  gstFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  gstFieldInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#111827',
  },
  gstHintText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
  },
  gstNoticeBox: {
    backgroundColor: '#F9FAFB',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 2,
    marginBottom: 6,
  },
  gstNoticeText: {
    fontSize: 11.5,
    color: '#6B7280',
    lineHeight: 16,
  },
});
