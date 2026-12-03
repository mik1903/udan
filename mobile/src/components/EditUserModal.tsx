import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Switch,
} from 'react-native';
import {
  CloseIcon,
  ShieldCheckIcon,
  UsersIcon,
  EyeIcon,
  EyeOffIcon,
  PowerIcon,
  UserCheckIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { TeamMember } from '../services/supabaseAuth';

interface EditUserModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  member: TeamMember | null;
  isOwner?: boolean;
  canEditEmail?: boolean;
  onClose: () => void;
  onSave: (updates: {
    id: string;
    name: string;
    email?: string;
    role: 'ADMIN' | 'CASHIER';
    phone?: string;
    isActive: boolean;
    newPassword?: string;
    barcodeScannerEnabled?: boolean;
    numpadPosEnabled?: boolean;
  }) => Promise<void>;
  onToggleStatus?: (member: TeamMember) => void | Promise<void>;
}

export function EditUserModal({
  visible,
  member,
  isOwner = false,
  canEditEmail = false,
  onClose,
  onSave,
  onToggleStatus,
  isDarkMode = false,
}: EditUserModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'CASHIER'>('CASHIER');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [barcodeScannerEnabled, setBarcodeScannerEnabled] = useState(true);
  const [numpadPosEnabled, setNumpadPosEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && member) {
      setName(member.name || '');
      setEmail(member.email || '');
      setRole((member.role as 'ADMIN' | 'CASHIER') || 'CASHIER');
      setPhone(member.phone || '');
      setIsActive(member.isActive !== false);
      setBarcodeScannerEnabled(member.barcodeScannerEnabled !== false);
      setNumpadPosEnabled(member.numpadPosEnabled !== false);
      setNewPassword('');
      setShowPassword(false);
      setError(null);
    }
  }, [visible, member]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Staff member name is required.');
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (canEditEmail && (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.'))) {
      setError('Please enter a valid work email address.');
      return;
    }

    if (newPassword.trim() && newPassword.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (!member) return;

    try {
      setLoading(true);
      setError(null);
      await onSave({
        id: member.id,
        name: name.trim(),
        ...(canEditEmail ? { email: trimmedEmail } : {}),
        role: isOwner ? 'ADMIN' : role,
        phone: phone.trim() || undefined,
        isActive: isOwner ? true : isActive,
        newPassword: newPassword.trim() || undefined,
        barcodeScannerEnabled,
        numpadPosEnabled,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update user details.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickToggleStatus = async () => {
    if (!member || isOwner) return;
    try {
      setLoading(true);
      setError(null);
      const nextStatus = !isActive;
      setIsActive(nextStatus);
      if (onToggleStatus) {
        await onToggleStatus({ ...member, isActive: nextStatus });
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to toggle account status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={() => {
        if (!loading) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={styles.titleRow}>
                <View style={styles.titleIconBox}>
                  <UsersIcon size={16} color="#111827" strokeWidth={2.4} />
                </View>
                <Text style={styles.titleText}>
                  {isOwner ? 'Edit Store Profile' : 'Edit Staff Member'}
                </Text>
              </View>
              <Text style={styles.subText}>
                {isOwner
                  ? 'Update your operator display name, email & credentials'
                  : 'Manage member permissions, credentials & account status'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              disabled={loading}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <CloseIcon size={18} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Full Name */}
            <Text style={styles.fieldLabel}>FULL NAME *</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="e.g. Rahul Sharma"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (error) setError(null);
              }}
              editable={!loading}
              autoCapitalize="words"
            />

            {/* Work Email (Editable by Store Owner) */}
            <Text style={styles.fieldLabel}>WORK EMAIL (LOGIN ID){canEditEmail ? ' *' : ''}</Text>
            {canEditEmail ? (
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. staff@store.com"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                editable={!loading}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            ) : (
              <View style={styles.readOnlyEmailBox}>
                <Text style={styles.readOnlyEmailText}>{email || 'No email configured'}</Text>
                <Text style={styles.readOnlyNote}>Account ID</Text>
              </View>
            )}

            {/* Access Role (Only non-owners) */}
            {!isOwner && (
              <>
                <Text style={styles.fieldLabel}>ACCESS ROLE</Text>
                <View style={styles.roleRow}>
                  <TouchableOpacity
                    style={[
                      styles.roleBox,
                      role === 'CASHIER' && styles.roleBoxActive,
                    ]}
                    onPress={() => setRole('CASHIER')}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    <View style={styles.roleBoxHeader}>
                      <ShieldCheckIcon
                        size={14}
                        color={role === 'CASHIER' ? '#1E40AF' : '#6B7280'}
                      />
                      <Text
                        style={[
                          styles.roleBoxTitle,
                          role === 'CASHIER' && styles.roleBoxTitleActive,
                        ]}
                      >
                        CASHIER
                      </Text>
                    </View>
                    <Text style={styles.roleBoxDesc}>
                      Sales billing & cash checkout only.
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.roleBox,
                      role === 'ADMIN' && styles.roleBoxActive,
                    ]}
                    onPress={() => setRole('ADMIN')}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    <View style={styles.roleBoxHeader}>
                      <ShieldCheckIcon
                        size={14}
                        color={role === 'ADMIN' ? '#92400E' : '#6B7280'}
                      />
                      <Text
                        style={[
                          styles.roleBoxTitle,
                          role === 'ADMIN' && styles.roleBoxTitleActive,
                        ]}
                      >
                        ADMIN
                      </Text>
                    </View>
                    <Text style={styles.roleBoxDesc}>
                      Full catalog, team & bank sync access.
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Account Status Toggle: Active vs Disabled */}
                <Text style={styles.fieldLabel}>ACCOUNT STATUS</Text>
                <View style={styles.statusRow}>
                  <TouchableOpacity
                    style={[
                      styles.statusPill,
                      isActive && styles.statusPillActive,
                    ]}
                    onPress={() => setIsActive(true)}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.statusDot, isActive ? styles.statusDotGreen : styles.statusDotMuted]} />
                    <Text
                      style={[
                        styles.statusPillText,
                        isActive && styles.statusPillTextActive,
                      ]}
                    >
                      Active
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.statusPill,
                      !isActive && styles.statusPillDisabled,
                    ]}
                    onPress={() => setIsActive(false)}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.statusDot, !isActive ? styles.statusDotRed : styles.statusDotMuted]} />
                    <Text
                      style={[
                        styles.statusPillText,
                        !isActive && styles.statusPillTextDisabled,
                      ]}
                    >
                      Disabled
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.statusHelperText}>
                  {isActive
                    ? 'Account is active. Staff can log into sales terminal.'
                    : 'Account is suspended. Staff cannot log in until reactivated.'}
                </Text>

                {/* Feature Permissions managed by Owner */}
                <Text style={styles.fieldLabel}>FEATURE ACCESS & TERMINAL DEFAULTS</Text>
                <View style={styles.featureCard}>
                  <View style={styles.featureRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.featureTitle}>Continuous Barcode Scanner</Text>
                      <Text style={styles.featureDesc}>Allow camera viewfinder & barcode lookup for this user</Text>
                    </View>
                    <Switch
                      value={barcodeScannerEnabled}
                      onValueChange={setBarcodeScannerEnabled}
                      trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>

                  <View style={[styles.featureRow, { borderTopWidth: 1, borderTopColor: isDark ? '#2A2E39' : '#F1F5F9', marginTop: 10, paddingTop: 10 }]}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.featureTitle}>Quick Sales Calculator</Text>
                      <Text style={styles.featureDesc}>Allow fast calculator billing mode for this user</Text>
                    </View>
                    <Switch
                      value={numpadPosEnabled}
                      onValueChange={setNumpadPosEnabled}
                      trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                </View>
              </>
            )}

            {/* Optional Password Update */}
            <Text style={styles.fieldLabel}>UPDATE PASSWORD (OPTIONAL)</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Leave blank to keep current"
                placeholderTextColor="#9CA3AF"
                value={newPassword}
                onChangeText={(t) => {
                  setNewPassword(t);
                  if (error) setError(null);
                }}
                secureTextEntry={!showPassword}
                editable={!loading}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                {showPassword ? (
                  <EyeOffIcon size={18} color="#6B7280" />
                ) : (
                  <EyeIcon size={18} color="#6B7280" />
                )}
              </TouchableOpacity>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, loading && styles.btnDisabled]}
                onPress={handleSave}
                disabled={loading}
                activeOpacity={0.88}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Quick Toggle Status Button at Bottom */}
            {!isOwner && onToggleStatus && (
              <TouchableOpacity
                style={[
                  styles.quickToggleBtn,
                  isActive ? styles.quickToggleBtnDisable : styles.quickToggleBtnEnable,
                ]}
                onPress={handleQuickToggleStatus}
                disabled={loading}
                activeOpacity={0.8}
              >
                {isActive ? (
                  <>
                    <PowerIcon size={14} color="#DC2626" strokeWidth={2.4} />
                    <Text style={styles.quickToggleBtnTextDisable}>
                      Disable This User
                    </Text>
                  </>
                ) : (
                  <>
                    <UserCheckIcon size={14} color="#059669" strokeWidth={2.4} />
                    <Text style={styles.quickToggleBtnTextEnable}>
                      Reactivate This User
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: Platform.OS === 'android' ? '82%' : '90%',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#20232B' : '#F3F4F6',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  titleIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    fontSize: 18,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#111827',
    letterSpacing: -0.3,
  },
  subText: {
    fontSize: 12.5,
    color: isDark ? '#94A3B8' : '#6B7280',
    lineHeight: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12.5,
    fontWeight: '600',
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 8,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#94A3B8' : '#4B5563',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 10,
  },
  fieldInput: {
    backgroundColor: isDark ? '#20232B' : '#F9FAFB',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: isDark ? '#FFFFFF' : '#111827',
    fontWeight: '600',
  },
  readOnlyEmailBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? '#12141A' : '#F3F4F6',
    borderWidth: 1.5,
    borderColor: isDark ? '#20232B' : '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  readOnlyEmailText: {
    fontSize: 14,
    color: isDark ? '#94A3B8' : '#4B5563',
    fontWeight: '600',
  },
  readOnlyNote: {
    fontSize: 10.5,
    fontWeight: '700',
    color: isDark ? '#64748B' : '#9CA3AF',
    textTransform: 'uppercase',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleBox: {
    flex: 1,
    backgroundColor: isDark ? '#20232B' : '#F9FAFB',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 12,
    padding: 12,
  },
  roleBoxActive: {
    borderColor: isDark ? '#FFFFFF' : '#111827',
    backgroundColor: isDark ? '#1E2433' : '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  roleBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  roleBoxTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: isDark ? '#94A3B8' : '#6B7280',
  },
  roleBoxTitleActive: {
    color: isDark ? '#FFFFFF' : '#111827',
  },
  roleBoxDesc: {
    fontSize: 11,
    color: isDark ? '#64748B' : '#9CA3AF',
    lineHeight: 15,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: isDark ? '#20232B' : '#F9FAFB',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 10,
  },
  statusPillActive: {
    borderColor: isDark ? '#065F46' : '#10B981',
    backgroundColor: isDark ? '#132E20' : '#ECFDF5',
  },
  statusPillDisabled: {
    borderColor: isDark ? 'rgba(239, 68, 68, 0.4)' : '#EF4444',
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotGreen: {
    backgroundColor: '#10B981',
  },
  statusDotRed: {
    backgroundColor: '#EF4444',
  },
  statusDotMuted: {
    backgroundColor: isDark ? '#4B5563' : '#D1D5DB',
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#6B7280',
  },
  statusPillTextActive: {
    color: isDark ? '#34D399' : '#065F46',
  },
  statusPillTextDisabled: {
    color: isDark ? '#F87171' : '#991B1B',
  },
  statusHelperText: {
    fontSize: 11,
    color: isDark ? '#64748B' : '#6B7280',
    marginTop: 6,
    marginLeft: 2,
  },
  featureCard: {
    backgroundColor: isDark ? '#181B22' : '#F8FAFC',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    marginTop: 6,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featureTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? '#F1F5F9' : '#1E293B',
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 11.5,
    color: isDark ? '#94A3B8' : '#64748B',
    lineHeight: 16,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#20232B' : '#F9FAFB',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14.5,
    color: isDark ? '#FFFFFF' : '#111827',
    fontWeight: '500',
  },
  eyeBtn: {
    paddingLeft: 8,
    paddingVertical: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: isDark ? '#2A2E39' : '#E5E7EB',
    backgroundColor: isDark ? '#20232B' : '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#4B5563',
  },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: isDark ? '#FFFFFF' : '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#0F1115' : '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  quickToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickToggleBtnDisable: {
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FFF1F2',
    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECDD3',
  },
  quickToggleBtnEnable: {
    backgroundColor: isDark ? '#132E20' : '#ECFDF5',
    borderColor: isDark ? '#065F46' : '#A7F3D0',
  },
  quickToggleBtnTextDisable: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#EF4444',
  },
  quickToggleBtnTextEnable: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? '#34D399' : '#059669',
  },
  });
}
