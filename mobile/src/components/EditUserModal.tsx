import React, { useState, useEffect } from 'react';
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
  member: TeamMember | null;
  isOwner?: boolean;
  onClose: () => void;
  onSave: (updates: {
    id: string;
    name: string;
    role: 'ADMIN' | 'CASHIER';
    phone?: string;
    isActive: boolean;
    newPassword?: string;
  }) => Promise<void>;
  onToggleStatus?: (member: TeamMember) => void | Promise<void>;
}

export function EditUserModal({
  visible,
  member,
  isOwner = false,
  onClose,
  onSave,
  onToggleStatus,
}: EditUserModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'CASHIER'>('CASHIER');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && member) {
      setName(member.name || '');
      setEmail(member.email || '');
      setRole((member.role as 'ADMIN' | 'CASHIER') || 'CASHIER');
      setPhone(member.phone || '');
      setIsActive(member.isActive !== false);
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
        role: isOwner ? 'ADMIN' : role,
        phone: phone.trim() || undefined,
        isActive: isOwner ? true : isActive,
        newPassword: newPassword.trim() || undefined,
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
                  ? 'Update your operator display name and credentials'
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

            {/* Email (Read Only Account Identifier) */}
            <Text style={styles.fieldLabel}>WORK EMAIL (LOGIN ID)</Text>
            <View style={styles.readOnlyEmailBox}>
              <Text style={styles.readOnlyEmailText}>{email || 'No email configured'}</Text>
              <Text style={styles.readOnlyNote}>Account ID</Text>
            </View>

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
                      POS billing & cash checkout only.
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
                    ? 'Account is active. Staff can log into POS terminal.'
                    : 'Account is suspended. Staff cannot log in until reactivated.'}
                </Text>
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

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '90%',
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
    borderBottomColor: '#F3F4F6',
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
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.3,
  },
  subText: {
    fontSize: 12.5,
    color: '#6B7280',
    lineHeight: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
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
    color: '#4B5563',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 10,
  },
  fieldInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: '#111827',
    fontWeight: '600',
  },
  readOnlyEmailBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  readOnlyEmailText: {
    fontSize: 14,
    color: '#4B5563',
    fontWeight: '600',
  },
  readOnlyNote: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#9CA3AF',
    textTransform: 'uppercase',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleBox: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
  },
  roleBoxActive: {
    borderColor: '#111827',
    backgroundColor: '#FFFFFF',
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
    color: '#6B7280',
  },
  roleBoxTitleActive: {
    color: '#111827',
  },
  roleBoxDesc: {
    fontSize: 11,
    color: '#9CA3AF',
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
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 10,
  },
  statusPillActive: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  statusPillDisabled: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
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
    backgroundColor: '#D1D5DB',
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
  },
  statusPillTextActive: {
    color: '#065F46',
  },
  statusPillTextDisabled: {
    color: '#991B1B',
  },
  statusHelperText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 6,
    marginLeft: 2,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14.5,
    color: '#111827',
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
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4B5563',
  },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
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
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  quickToggleBtnEnable: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  quickToggleBtnTextDisable: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  quickToggleBtnTextEnable: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#059669',
  },
});
