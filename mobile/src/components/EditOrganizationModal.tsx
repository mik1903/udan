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
  Image,
  StatusBar,
} from 'react-native';
import {
  CloseIcon,
  StoreIcon,
  ShieldCheckIcon,
  CameraIcon,
  TrashIcon,
  CheckCircleIcon,
  SparklesIcon,
  PlusIcon,
  UsersIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { Organization } from '../types';
import { ImageService } from '../services/imageService';
import { GstinService } from '../services/gstinService';

interface EditOrganizationModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  organization: Organization | null;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    hasGst: boolean;
    gstNumber: string | null;
    address?: string;
    phone?: string;
    contactEmail?: string;
    orgImage?: string | null;
    legalName?: string;
    constitution?: string;
    owners?: string[];
  }) => Promise<void>;
}

interface GstVerifiedInfo {
  tradeName: string;
  legalName?: string;
  state?: string;
  constitution?: string;
  taxpayerType?: string;
  status: string;
}

const CONSTITUTION_OPTIONS = [
  'Individual / Proprietorship',
  'Partnership Firm / LLP',
  'Company (Pvt Ltd / Ltd)',
  'Hindu Undivided Family (HUF)',
];

function getConstitutionFromGstin(gstin: string, fetchedConstitution?: string): string {
  if (fetchedConstitution) {
    const fc = fetchedConstitution.toLowerCase();
    if (fc.includes('partner') || fc.includes('llp')) return 'Partnership Firm / LLP';
    if (fc.includes('private') || fc.includes('ltd') || fc.includes('company')) return 'Company (Pvt Ltd / Ltd)';
    if (fc.includes('huf') || fc.includes('hindu')) return 'Hindu Undivided Family (HUF)';
    if (fc.includes('trust')) return 'Trust';
    if (fc.includes('proprietor') || fc.includes('individual')) return 'Individual / Proprietorship';
    return fetchedConstitution;
  }
  const clean = (gstin || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (clean.length >= 6) {
    const constChar = clean.charAt(5); // 4th character of PAN (6th char of GSTIN)
    if (constChar === 'F') return 'Partnership Firm / LLP';
    if (constChar === 'C') return 'Company (Pvt Ltd / Ltd)';
    if (constChar === 'H') return 'Hindu Undivided Family (HUF)';
    if (constChar === 'T') return 'Trust';
    if (constChar === 'P') return 'Individual / Proprietorship';
  }
  return 'Individual / Proprietorship';
}

export function EditOrganizationModal({
  visible,
  organization,
  onClose,
  onSave,
  isDarkMode = false,
}: EditOrganizationModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const [name, setName] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [orgImage, setOrgImage] = useState<string | null>(null);
  const [legalName, setLegalName] = useState('');
  const [constitution, setConstitution] = useState('Individual / Proprietorship');
  const [owners, setOwners] = useState<string[]>(['']);
  const [isFetchingGst, setIsFetchingGst] = useState(false);
  const [gstVerifiedInfo, setGstVerifiedInfo] = useState<GstVerifiedInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && organization) {
      setName(organization.name || '');
      const rawGst = organization.gstNumber && organization.gstNumber !== 'Not Registered'
        ? organization.gstNumber.trim()
        : '';
      const initialHasGst = organization.hasGst !== undefined
        ? Boolean(organization.hasGst && rawGst)
        : Boolean(rawGst);
      setHasGst(initialHasGst);
      const cleanGst = initialHasGst ? rawGst : '';
      setGstNumber(cleanGst);
      setAddress(organization.address && organization.address !== 'Not Configured' ? organization.address : '');
      setPhone(organization.phone || '');
      setContactEmail(organization.featureDefaults?.contactEmail || '');
      setOrgImage(organization.orgImage || null);
      setLegalName(organization.legalName || '');

      const initConst =
        organization.constitution ||
        (initialHasGst ? getConstitutionFromGstin(cleanGst) : 'Individual / Proprietorship');
      setConstitution(initConst);

      if (organization.owners && organization.owners.length > 0) {
        setOwners(organization.owners);
      } else if (initConst.includes('Partnership')) {
        setOwners(['', '']);
      } else if (initConst.includes('Company')) {
        setOwners(['']);
      } else {
        setOwners([organization.legalName || '']);
      }

      if (initialHasGst && cleanGst.length === 15) {
        const parsed = GstinService.parseOffline(cleanGst);
        setGstVerifiedInfo({
          tradeName: organization.name || 'Registered Taxpayer',
          legalName: organization.legalName,
          state: parsed?.state || 'India',
          constitution: initConst,
          status: 'ACTIVE',
        });
      } else {
        setGstVerifiedInfo(null);
      }

      setError(null);
    }
  }, [visible, organization]);

  const handlePickOrgImage = async () => {
    const uri = await ImageService.pickImage();
    if (uri) setOrgImage(uri);
  };

  const fetchGstDetails = async (inputGstin: string) => {
    const clean = inputGstin.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().trim();
    if (clean.length !== 15) {
      setError('GSTIN must be exactly 15 characters.');
      return;
    }

    try {
      setIsFetchingGst(true);
      setError(null);
      const result = await GstinService.fetchGstinDetails(clean);
      const detectedConst = getConstitutionFromGstin(clean, result?.constitution);
      setConstitution(detectedConst);

      if (result && (result.success || result.tradeName || result.legalName || result.state)) {
        const detectedTrade = result.tradeName || result.legalName || '';
        if (detectedTrade) {
          setName(detectedTrade);
        }
        if (result.legalName) {
          setLegalName(result.legalName);
        }
        if (result.address) {
          setAddress(result.address);
        }

        // Configure owners array based on detected entity
        if (detectedConst.includes('Partnership')) {
          setOwners((prev) => {
            const filled = prev.filter((p) => p.trim().length > 0);
            if (filled.length >= 2) return filled;
            if (filled.length === 1) return [filled[0], ''];
            const firstP = result.contactName && !result.contactName.includes(detectedTrade) ? result.contactName : '';
            return [firstP, ''];
          });
        } else if (detectedConst.includes('Company')) {
          setOwners((prev) => {
            const filled = prev.filter((p) => p.trim().length > 0);
            if (filled.length >= 1) return filled;
            return [result.contactName || ''];
          });
        } else {
          // Proprietorship / Individual / HUF
          const owner = result.legalName || result.contactName || '';
          setOwners([owner]);
        }

        setGstVerifiedInfo({
          tradeName: detectedTrade || name || 'Registered Business',
          legalName: result.legalName,
          state: result.state,
          constitution: detectedConst,
          taxpayerType: result.taxpayerType || 'Regular',
          status: result.status || 'ACTIVE',
        });
      } else {
        // Fallback to offline parsing
        const offline = GstinService.parseOffline(clean);
        if (offline) {
          setGstVerifiedInfo({
            tradeName: name || 'Registered Business',
            state: offline.state,
            constitution: detectedConst,
            status: 'ACTIVE',
          });
          if (detectedConst.includes('Partnership')) {
            setOwners((prev) => (prev.length >= 2 ? prev : ['', '']));
          }
        }
      }
    } catch (err: any) {
      console.warn('GST fetch exception:', err);
    } finally {
      setIsFetchingGst(false);
    }
  };

  const handleGstinChange = (text: string) => {
    const clean = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    setGstNumber(clean);
    if (clean.length > 0 && !hasGst) {
      setHasGst(true);
    }
    if (clean.length === 15) {
      fetchGstDetails(clean);
    } else if (clean.length === 0) {
      setGstVerifiedInfo(null);
    }
  };

  const handleSelectConstitution = (selected: string) => {
    setConstitution(selected);
    if (selected.includes('Partnership')) {
      setOwners((prev) => {
        const filtered = prev.filter((o) => o.trim().length > 0);
        if (filtered.length >= 2) return filtered;
        if (filtered.length === 1) return [filtered[0], ''];
        return ['', ''];
      });
    } else if (selected.includes('Company')) {
      setOwners((prev) => {
        const filtered = prev.filter((o) => o.trim().length > 0);
        return filtered.length > 0 ? filtered : [''];
      });
    } else {
      setOwners((prev) => [prev[0] || legalName || '']);
    }
  };

  const handleOwnerChange = (text: string, index: number) => {
    setOwners((prev) => {
      const updated = [...prev];
      updated[index] = text;
      return updated;
    });
  };

  const handleAddOwner = () => {
    setOwners((prev) => [...prev, '']);
  };

  const handleRemoveOwner = (index: number) => {
    setOwners((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Store / Organization name is required.');
      return;
    }
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setError('Enter a valid contact email address.');
      return;
    }

    const isGst15 = gstNumber.trim().length === 15;
    if (hasGst && !gstNumber.trim()) {
      setError('Please provide a valid GST number or select No.');
      return;
    }

    if (hasGst && !isGst15) {
      setError('GSTIN must be 15 alphanumeric characters.');
      return;
    }

    const cleanedOwners = owners.map((o) => o.trim()).filter((o) => o.length > 0);
    const finalHasGst = Boolean(hasGst && isGst15);

    try {
      setLoading(true);
      setError(null);
      await onSave({
        name: name.trim(),
        hasGst: finalHasGst,
        gstNumber: finalHasGst ? gstNumber.trim().toUpperCase() : null,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        contactEmail: contactEmail.trim(),
        orgImage,
        legalName: legalName.trim() || undefined,
        constitution,
        owners: cleanedOwners,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update organization details.');
    } finally {
      setLoading(false);
    }
  };

  const isPartnership = constitution.toLowerCase().includes('partner') || constitution.toLowerCase().includes('llp');
  const isCompany = constitution.toLowerCase().includes('company') || constitution.toLowerCase().includes('ltd');
  const isHuf = constitution.toLowerCase().includes('huf') || constitution.toLowerCase().includes('hindu');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.iconCircle}>
                <StoreIcon size={18} color={isDark ? "#FFFFFF" : "#0F1115"} />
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
                  <CameraIcon size={14} color={isDark ? "#FFFFFF" : "#111827"} />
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
                  setGstVerifiedInfo(null);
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
                <View style={styles.gstHeaderRow}>
                  <Text style={styles.label}>GSTIN (GST Identification Number) *</Text>
                  {isFetchingGst && (
                    <View style={styles.fetchingIndicator}>
                      <ActivityIndicator size="small" color={isDark ? "#FFFFFF" : "#0F1115"} />
                      <Text style={styles.fetchingText}>Fetching GST...</Text>
                    </View>
                  )}
                </View>

                <View style={styles.gstInputRow}>
                  <TextInput
                    style={[styles.input, styles.gstInput, { flex: 1 }]}
                    value={gstNumber}
                    onChangeText={handleGstinChange}
                    placeholder="e.g. 24ABGFK2932G1ZJ"
                    placeholderTextColor={Colors.muted}
                    autoCapitalize="characters"
                    maxLength={15}
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    style={[
                      styles.fetchGstBtn,
                      (gstNumber.length !== 15 || isFetchingGst) && styles.fetchGstBtnDisabled,
                    ]}
                    onPress={() => fetchGstDetails(gstNumber)}
                    disabled={gstNumber.length !== 15 || isFetchingGst}
                    activeOpacity={0.8}
                  >
                    {isFetchingGst ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <SparklesIcon size={14} color="#FFFFFF" />
                        <Text style={styles.fetchGstBtnText}>Auto-Fill</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>

                <Text style={styles.hintText}>
                  15-digit alphanumeric code. Entering 15 digits will auto-fill store details & firm constitution.
                </Text>

                {/* Verified Box */}
                {gstVerifiedInfo && (
                  <View style={styles.verifiedBox}>
                    <View style={styles.verifiedHeaderRow}>
                      <CheckCircleIcon size={15} color="#10B981" />
                      <Text style={styles.verifiedBadgeTitle}>GST Verified • {gstVerifiedInfo.status}</Text>
                    </View>
                    <Text style={styles.verifiedTradeName}>{gstVerifiedInfo.tradeName}</Text>
                    {gstVerifiedInfo.legalName && gstVerifiedInfo.legalName !== gstVerifiedInfo.tradeName ? (
                      <Text style={styles.verifiedLegalName}>Legal Name: {gstVerifiedInfo.legalName}</Text>
                    ) : null}
                    <View style={styles.verifiedMetaRow}>
                      {gstVerifiedInfo.state && (
                        <Text style={styles.verifiedMetaText}>📍 {gstVerifiedInfo.state}</Text>
                      )}
                      {gstVerifiedInfo.state && gstVerifiedInfo.constitution && (
                        <Text style={styles.verifiedMetaDot}>•</Text>
                      )}
                      {gstVerifiedInfo.constitution && (
                        <Text style={styles.verifiedMetaText}>🏢 {gstVerifiedInfo.constitution}</Text>
                      )}
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.noGstNotice}>
                <Text style={styles.noGstNoticeText}>
                  Operating as an unregistered entity. Receipts will not include GST breakdown.
                </Text>
              </View>
            )}

            {/* Firm / Entity Constitution Selector */}
            <Text style={[styles.label, { marginTop: 14 }]}>Firm / Entity Constitution *</Text>
            <Text style={styles.fieldDesc}>
              Select the legal business structure to configure owner & partner fields
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.constPillsRow}
            >
              {CONSTITUTION_OPTIONS.map((type) => {
                const isSelected =
                  constitution.toLowerCase().includes(type.toLowerCase().split(' ')[0]) ||
                  constitution === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.constPill, isSelected && styles.constPillActive]}
                    onPress={() => handleSelectConstitution(type)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.constPillText, isSelected && styles.constPillTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Dynamic Owner / Partner / Director Fields */}
            {isPartnership ? (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderLeft}>
                    <UsersIcon size={16} color={isDark ? "#FFFFFF" : "#0F1115"} />
                    <Text style={styles.sectionTitle}>Partners in Firm *</Text>
                  </View>
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>
                      {owners.length} {owners.length === 1 ? 'Partner' : 'Partners'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Add the names of all partners registered in the partnership firm
                </Text>

                {owners.map((partner, index) => (
                  <View key={index} style={styles.dynamicRow}>
                    <View style={styles.partnerIndexPill}>
                      <Text style={styles.partnerIndexPillText}>Partner {index + 1}</Text>
                    </View>
                    <TextInput
                      style={[styles.input, styles.dynamicInput]}
                      value={partner}
                      onChangeText={(val) => handleOwnerChange(val, index)}
                      placeholder={`Partner ${index + 1} Full Name`}
                      placeholderTextColor={Colors.muted}
                    />
                    {owners.length > 2 && (
                      <TouchableOpacity
                        style={styles.removeRowBtn}
                        onPress={() => handleRemoveOwner(index)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <TrashIcon size={15} color="#DC2626" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}

                <TouchableOpacity style={styles.addRowBtn} onPress={handleAddOwner} activeOpacity={0.8}>
                  <PlusIcon size={14} color={isDark ? "#38BDF8" : "#0F1115"} />
                  <Text style={styles.addRowBtnText}>+ Add Another Partner</Text>
                </TouchableOpacity>
              </View>
            ) : isCompany ? (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderLeft}>
                    <UsersIcon size={16} color={isDark ? "#FFFFFF" : "#0F1115"} />
                    <Text style={styles.sectionTitle}>Company Directors *</Text>
                  </View>
                  <View style={styles.badgeContainer}>
                    <Text style={styles.badgeText}>
                      {owners.length} {owners.length === 1 ? 'Director' : 'Directors'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Add the names of managing directors or key managerial personnel
                </Text>

                {owners.map((director, index) => (
                  <View key={index} style={styles.dynamicRow}>
                    <View style={styles.partnerIndexPill}>
                      <Text style={styles.partnerIndexPillText}>Director {index + 1}</Text>
                    </View>
                    <TextInput
                      style={[styles.input, styles.dynamicInput]}
                      value={director}
                      onChangeText={(val) => handleOwnerChange(val, index)}
                      placeholder={`Director ${index + 1} Full Name`}
                      placeholderTextColor={Colors.muted}
                    />
                    {owners.length > 1 && (
                      <TouchableOpacity
                        style={styles.removeRowBtn}
                        onPress={() => handleRemoveOwner(index)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <TrashIcon size={15} color="#DC2626" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}

                <TouchableOpacity style={styles.addRowBtn} onPress={handleAddOwner} activeOpacity={0.8}>
                  <PlusIcon size={14} color={isDark ? "#38BDF8" : "#0F1115"} />
                  <Text style={styles.addRowBtnText}>+ Add Another Director</Text>
                </TouchableOpacity>
              </View>
            ) : isHuf ? (
              <View style={styles.sectionContainer}>
                <Text style={styles.label}>Karta / Family Head Name *</Text>
                <Text style={styles.sectionSubtitle}>Head of the Hindu Undivided Family</Text>
                <TextInput
                  style={styles.input}
                  value={owners[0] || ''}
                  onChangeText={(val) => setOwners([val])}
                  placeholder="e.g. Ramesh Patel (Karta)"
                  placeholderTextColor={Colors.muted}
                />
              </View>
            ) : (
              <View style={styles.sectionContainer}>
                <Text style={styles.label}>Proprietor / Owner Name *</Text>
                <Text style={styles.sectionSubtitle}>Full legal name of the sole proprietor</Text>
                <TextInput
                  style={styles.input}
                  value={owners[0] || ''}
                  onChangeText={(val) => setOwners([val])}
                  placeholder="e.g. Ramesh Patel"
                  placeholderTextColor={Colors.muted}
                />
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
            <Text style={[styles.label, { marginTop: 14 }]}>Business Contact Email</Text>
            <TextInput
              style={styles.input}
              value={contactEmail}
              onChangeText={setContactEmail}
              placeholder="e.g. help@yourbusiness.com"
              placeholderTextColor={Colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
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

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderRadius: 20,
    maxHeight: Platform.OS === 'android' ? '82%' : '88%',
    padding: 20,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : 'transparent',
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
    borderBottomColor: isDark ? '#20232B' : '#F3F4F6',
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
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#111827',
  },
  subtitle: {
    fontSize: 12,
    color: isDark ? '#94A3B8' : '#6B7280',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  errorBox: {
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FEE2E2',
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollBody: {
    paddingBottom: 12,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#374151',
    marginBottom: 4,
  },
  fieldDesc: {
    fontSize: 11.5,
    color: isDark ? '#94A3B8' : '#6B7280',
    marginBottom: 8,
    lineHeight: 15,
  },
  input: {
    backgroundColor: isDark ? '#20232B' : '#F9FAFB',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: isDark ? '#FFFFFF' : '#111827',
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
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    borderWidth: 1.5,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
  },
  togglePillActive: {
    backgroundColor: isDark ? '#FFFFFF' : '#0F1115',
    borderColor: isDark ? '#FFFFFF' : '#0F1115',
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#4B5563',
  },
  toggleTextActive: {
    color: isDark ? '#0F1115' : '#FFFFFF',
  },
  gstBox: {
    backgroundColor: isDark ? '#12141A' : '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: isDark ? '#20232B' : '#E5E7EB',
    marginTop: 4,
  },
  gstHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  fetchingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fetchingText: {
    fontSize: 11,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#4B5563',
  },
  gstInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fetchGstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: isDark ? '#FFFFFF' : '#0F1115',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  fetchGstBtnDisabled: {
    opacity: 0.4,
  },
  fetchGstBtnText: {
    color: isDark ? '#0F1115' : '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 11,
    color: isDark ? '#64748B' : '#6B7280',
    marginTop: 5,
  },
  verifiedBox: {
    backgroundColor: isDark ? '#132E20' : '#ECFDF5',
    borderColor: isDark ? '#065F46' : '#A7F3D0',
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
  },
  verifiedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedBadgeTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: isDark ? '#34D399' : '#065F46',
  },
  verifiedTradeName: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#064E3B',
    marginTop: 3,
  },
  verifiedLegalName: {
    fontSize: 11.5,
    color: isDark ? '#94A3B8' : '#047857',
    marginTop: 2,
  },
  verifiedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  verifiedMetaText: {
    fontSize: 11,
    color: isDark ? '#34D399' : '#065F46',
    fontWeight: '500',
  },
  verifiedMetaDot: {
    fontSize: 11,
    color: isDark ? '#10B981' : '#059669',
  },
  constPillsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 4,
    marginBottom: 8,
  },
  constPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
  },
  constPillActive: {
    backgroundColor: isDark ? '#FFFFFF' : '#0F1115',
    borderColor: isDark ? '#FFFFFF' : '#0F1115',
  },
  constPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#4B5563',
  },
  constPillTextActive: {
    color: isDark ? '#0F1115' : '#FFFFFF',
  },
  sectionContainer: {
    backgroundColor: isDark ? '#12141A' : '#F9FAFB',
    borderWidth: 1,
    borderColor: isDark ? '#20232B' : '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#111827',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#6B7280',
    marginBottom: 10,
    lineHeight: 14,
  },
  badgeContainer: {
    backgroundColor: isDark ? '#20232B' : '#E5E7EB',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: isDark ? '#CBD5E1' : '#374151',
  },
  dynamicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  partnerIndexPill: {
    backgroundColor: isDark ? '#20232B' : '#FFFFFF',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#D1D5DB',
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  partnerIndexPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? '#CBD5E1' : '#4B5563',
  },
  dynamicInput: {
    flex: 1,
    backgroundColor: isDark ? '#20232B' : '#FFFFFF',
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
    color: isDark ? '#FFFFFF' : '#111827',
  },
  removeRowBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    backgroundColor: isDark ? '#1E2433' : '#FFFFFF',
    borderWidth: 1,
    borderColor: isDark ? '#334155' : '#D1D5DB',
    borderRadius: 8,
    borderStyle: 'dashed',
    marginTop: 4,
  },
  addRowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#38BDF8' : '#111827',
  },
  noGstNotice: {
    backgroundColor: isDark ? '#12141A' : '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: isDark ? '#20232B' : '#E5E7EB',
    marginTop: 4,
  },
  noGstNoticeText: {
    fontSize: 12,
    color: isDark ? '#94A3B8' : '#6B7280',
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
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#4B5563',
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: isDark ? '#FFFFFF' : '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? '#0F1115' : '#FFFFFF',
  },
  optionalPhotoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  optionalTag: {
    backgroundColor: isDark ? '#20232B' : '#F3F4F6',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#E5E7EB',
  },
  optionalTagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#6B7280',
  },
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: isDark ? '#12141A' : '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: isDark ? '#20232B' : '#E5E7EB',
    padding: 12,
  },
  photoBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: isDark ? '#20232B' : '#E5E7EB',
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
    backgroundColor: isDark ? '#20232B' : '#FFFFFF',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#D1D5DB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  changePhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#111827',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FCA5A5',
    alignSelf: 'flex-start',
  },
  removePhotoBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#EF4444',
  },
  photoHintText: {
    fontSize: 11,
    color: isDark ? '#64748B' : '#9CA3AF',
  },
  });
}
