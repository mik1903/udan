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
  Image,
} from 'react-native';
import { CloseIcon, StoreIcon, ShieldCheckIcon, CameraIcon, TrashIcon } from './Icons';
import { Colors } from '../theme/colors';
import { Organization } from '../types';
import { ImageService } from '../services/imageService';

interface EditOrganizationModalProps {
  visible: boolean;
  organization: Organization | null;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    hasGst: boolean;
    gstNumber: string | null;
    address?: string;
    phone?: string;
    orgImage?: string | null;
  }) => Promise<void>;
}

export function EditOrganizationModal({
  visible,
  organization,
  onClose,
  onSave,
}: EditOrganizationModalProps) {
  const [name, setName] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [orgImage, setOrgImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && organization) {
      setName(organization.name || '');
      const existingGst = organization.gstNumber && organization.gstNumber !== 'Not Registered';
      setHasGst(!!existingGst);
      setGstNumber(existingGst ? organization.gstNumber! : '');
      setAddress(organization.address && organization.address !== 'Not Configured' ? organization.address : '');
      setPhone(organization.phone || '');
      setOrgImage(organization.orgImage || null);
      setError(null);
    }
  }, [visible, organization]);

  const handlePickOrgImage = async () => {
    const uri = await ImageService.pickImage();
    if (uri) setOrgImage(uri);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Store / Organization name is required.');
      return;
    }

    if (hasGst && !gstNumber.trim()) {
      setError('Please provide a valid GST number or select No.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await onSave({
        name: name.trim(),
        hasGst,
        gstNumber: hasGst ? gstNumber.trim().toUpperCase() : null,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        orgImage,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update organization details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.iconCircle}>
                <StoreIcon size={18} color="#0F1115" />
              </View>
              <View>
                <Text style={styles.title}>Organization Details</Text>
                <Text style={styles.subtitle}>Configure store identity & GST status</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Store Name */}
            <Text style={styles.label}>Store / Business Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Udan Supermarket"
              placeholderTextColor={Colors.muted}
            />

            {/* Store Picture / Logo (Optional) */}
            <View style={styles.optionalPhotoHeader}>
              <Text style={styles.label}>Organization Picture / Logo</Text>
              <View style={styles.optionalTag}>
                <Text style={styles.optionalTagText}>Optional</Text>
              </View>
            </View>
            <View style={styles.photoPickerRow}>
              <View style={styles.photoBox}>
                <Image
                  source={orgImage ? { uri: orgImage } : require('../../assets/images/udan_logo.png')}
                  style={styles.photoPreview}
                />
              </View>
              <View style={styles.photoActions}>
                <TouchableOpacity style={styles.changePhotoBtn} onPress={handlePickOrgImage} activeOpacity={0.8}>
                  <CameraIcon size={14} color="#111827" />
                  <Text style={styles.changePhotoBtnText}>{orgImage ? 'Change Picture' : 'Upload Picture'}</Text>
                </TouchableOpacity>
                {orgImage ? (
                  <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setOrgImage(null)} activeOpacity={0.8}>
                    <TrashIcon size={14} color="#DC2626" />
                    <Text style={styles.removePhotoBtnText}>Remove Picture</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.photoHintText}>Uses default brand logo if not provided</Text>
                )}
              </View>
            </View>

            {/* GST Option: Yes or No */}
            <Text style={[styles.label, { marginTop: 14 }]}>GST Registered?</Text>
            <Text style={styles.fieldDesc}>
              Does your business have an official Goods and Services Tax identification number?
            </Text>

            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.togglePill, hasGst && styles.togglePillActive]}
                onPress={() => setHasGst(true)}
                activeOpacity={0.8}
              >
                <ShieldCheckIcon size={14} color={hasGst ? '#FFFFFF' : '#6B7280'} />
                <Text style={[styles.toggleText, hasGst && styles.toggleTextActive]}>
                  Yes (Registered)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.togglePill, !hasGst && styles.togglePillActive]}
                onPress={() => {
                  setHasGst(false);
                  setGstNumber('');
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.toggleText, !hasGst && styles.toggleTextActive]}>
                  No (Unregistered)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Conditional GSTIN Field */}
            {hasGst ? (
              <View style={styles.gstBox}>
                <Text style={styles.label}>GSTIN (GST Identification Number) *</Text>
                <TextInput
                  style={[styles.input, styles.gstInput]}
                  value={gstNumber}
                  onChangeText={(val) => setGstNumber(val.toUpperCase())}
                  placeholder="e.g. 27AAAAA0000A1Z5"
                  placeholderTextColor={Colors.muted}
                  autoCapitalize="characters"
                  maxLength={15}
                  autoCorrect={false}
                />
                <Text style={styles.hintText}>
                  15-digit alphanumeric code assigned under Indian GST law.
                </Text>
              </View>
            ) : (
              <View style={styles.noGstNotice}>
                <Text style={styles.noGstNoticeText}>
                  Operating as an unregistered entity. Receipts will not include GST breakdown.
                </Text>
              </View>
            )}

            {/* Store Address */}
            <Text style={[styles.label, { marginTop: 14 }]}>Store Address</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={address}
              onChangeText={setAddress}
              placeholder="e.g. Shop 12, Commercial Complex, Sector 4"
              placeholderTextColor={Colors.muted}
              multiline
              numberOfLines={2}
            />

            {/* Store Phone */}
            <Text style={[styles.label, { marginTop: 14 }]}>Contact Phone</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. +91 98765 43210"
              placeholderTextColor={Colors.muted}
              keyboardType="phone-pad"
            />

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={loading}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '85%',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollBody: {
    paddingBottom: 10,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
  },
  fieldDesc: {
    fontSize: 11.5,
    color: '#6B7280',
    marginBottom: 8,
    lineHeight: 15,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
  },
  gstInput: {
    letterSpacing: 1.5,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  multilineInput: {
    minHeight: 56,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  togglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  togglePillActive: {
    backgroundColor: '#0F1115',
    borderColor: '#0F1115',
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  gstBox: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 4,
  },
  hintText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
  },
  noGstNotice: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 4,
  },
  noGstNoticeText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 16,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  optionalPhotoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  optionalTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionalTagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 12,
  },
  photoBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  photoActions: {
    flex: 1,
    gap: 6,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  changePhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    alignSelf: 'flex-start',
  },
  removePhotoBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
  },
  photoHintText: {
    fontSize: 11,
    color: '#9CA3AF',
  },
});
