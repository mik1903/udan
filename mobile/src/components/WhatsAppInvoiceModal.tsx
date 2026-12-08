import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Order } from '../types';
import {
  CloseIcon,
  WhatsAppIcon,
  CheckIcon,
  UserIcon,
  ReceiptIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ShareIcon,
  StoreIcon,
  CheckCircleIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { WhatsAppService, CustomerContact } from '../services/whatsappService';
import { MessageTemplateService } from '../services/messageTemplateService';
// [DISABLED] Automatic WhatsApp backend disabled in favor of Android SIM SMS (manual WhatsApp kept enabled)
// import { WhatsAppAutomationService } from '../services/whatsappAutomationService';
import { GstinService } from '../services/gstinService';

interface WhatsAppInvoiceModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  order: Order | null;
  organization?: any | null;
  initialPhone?: string;
  isGstStore?: boolean;
  onClose: () => void;
  onSent?: (phone: string) => void;
  onEditTemplate?: () => void;
}

export function WhatsAppInvoiceModal({
  visible,
  order,
  organization,
  initialPhone = '',
  isGstStore = false,
  isDarkMode = false,
  onClose,
  onSent,
  onEditTemplate,
}: WhatsAppInvoiceModalProps) {
  const [phone, setPhone] = useState<string>(initialPhone);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerGst, setCustomerGst] = useState<string>('');
  const [customerTradeName, setCustomerTradeName] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [isFetchingGst, setIsFetchingGst] = useState<boolean>(false);
  const [gstError, setGstError] = useState<string | null>(null);
  const [recentCustomers, setRecentCustomers] = useState<CustomerContact[]>([]);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [, setTemplateVersion] = useState<number>(0);
  const styles = useMemo(() => createStyles(isDarkMode), [isDarkMode]);

  useEffect(() => {
    const unsub = MessageTemplateService.subscribe(() => {
      setTemplateVersion((v) => v + 1);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (visible) {
      MessageTemplateService.ensureLoaded(organization?.id).then(() => {
        setTemplateVersion((v) => v + 1);
      });
      const orderPhone = order?.customerPhone || initialPhone;
      if (orderPhone) {
        const clean = orderPhone.startsWith('91') && orderPhone.length === 12
          ? orderPhone.slice(2)
          : orderPhone;
        setPhone(clean);
      }
      if (order?.customerName) {
        setCustomerName(order.customerName);
      }
      if (order?.customerGst) {
        setCustomerGst(order.customerGst);
        setCustomerTradeName(order.customerTradeName || '');
        setCustomerAddress(order.customerAddress || '');
        if (!order?.customerName && order.customerTradeName) {
          setCustomerName(order.customerTradeName);
        }
      }
      loadRecent();
    }
  }, [visible, initialPhone, order]);

  const loadRecent = async () => {
    const list = await WhatsAppService.loadCustomers();
    setRecentCustomers(list.slice(0, 5));
  };

  if (!visible || !order) return null;

  const rawDigits = phone.replace(/\D/g, '');
  const isValidPhone = rawDigits.length >= 10;
  const previewOrder: Order = {
    ...order,
    customerPhone: phone.trim() || order.customerPhone,
    customerName: customerName.trim() || order.customerName,
    customerGst: customerGst.trim() || order.customerGst,
    customerTradeName: customerTradeName.trim() || order.customerTradeName,
    customerAddress: customerAddress.trim() || order.customerAddress,
  };
  const previewText = WhatsAppService.formatInvoiceMessage(previewOrder, organization);

  const handleSelectRecent = (c: CustomerContact) => {
    // Strip country code 91 if present for display in 10-digit input
    const displayDigits = c.phone.startsWith('91') && c.phone.length === 12
      ? c.phone.slice(2)
      : c.phone;
    setPhone(displayDigits);
    if (c.name) setCustomerName(c.name);
    if (c.gstNumber) {
      setCustomerGst(c.gstNumber);
      setCustomerTradeName(c.tradeName || c.name || '');
      setCustomerAddress(c.address || '');
    }
  };

  const handleFetchGst = async (overrideGst?: string) => {
    const target = overrideGst !== undefined ? overrideGst : customerGst;
    const clean = GstinService.sanitize(target);
    if (!clean || clean.length < 15) {
      setGstError('Enter a valid 15-character GSTIN');
      return;
    }
    setGstError(null);
    setIsFetchingGst(true);
    try {
      const result = await GstinService.fetchGstinDetails(clean);
      if (result.success) {
        setCustomerGst(result.gstin);
        setCustomerTradeName(result.tradeName);
        setCustomerAddress(result.address || '');
        if (result.contactName && !customerName) {
          setCustomerName(result.contactName);
        } else if (!customerName) {
          setCustomerName(result.tradeName);
        }
        if (result.mobile && !phone) {
          setPhone(result.mobile);
        }
      } else {
        setGstError(result.error || 'Failed to fetch GST details');
      }
    } catch {
      setGstError('Network error while verifying GSTIN');
    } finally {
      setIsFetchingGst(false);
    }
  };

  const handleSend = async () => {
    if (!isValidPhone || isSending) return;
    try {
      setIsSending(true);

      // Attach customer & GST details to order if present
      order.customerPhone = phone;
      if (customerName) {
        order.customerName = customerName;
      }
      if (customerGst) {
        order.customerGst = customerGst;
        order.customerTradeName = customerTradeName;
        order.customerAddress = customerAddress;
      }

      // 1. Save customer to directory with GST details
      await WhatsAppService.saveCustomer(
        phone,
        order.totalAmount,
        order.orderNumber,
        customerName.trim() || customerTradeName || undefined,
        customerGst.trim() || undefined,
        customerTradeName.trim() || undefined,
        customerAddress.trim() || undefined
      );

      // 2. Manual WhatsApp send (automatic WhatsApp backend is disabled)
      /*
      if (WhatsAppAutomationService.isAutoInvoiceReady()) {
        const autoRes = await WhatsAppAutomationService.tryAutoSendInvoice(order, organization, {
          force: true,
          overridePhone: phone,
        });
        if (autoRes.sent) {
          if (onSent) onSent(phone);
          onClose();
          return;
        }
      }
      */

      await WhatsAppService.sendInvoice(phone, order, organization);

      if (onSent) onSent(phone);
      onClose();
    } catch (err) {
      console.warn('Failed to dispatch WhatsApp:', err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <TouchableOpacity style={styles.dismissOverlay} onPress={onClose} activeOpacity={1} />

        <View style={styles.sheetContent}>
          {/* Top Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.waBadge}>
                <WhatsAppIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
              </View>
              <View>
                <Text style={styles.title}>Send WhatsApp Bill</Text>
                <Text style={styles.subTitle}>1-Tap digital invoice to customer chat</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollArea} keyboardShouldPersistTaps="handled">
            {/* Bill Summary Strip */}
            <View style={styles.billStrip}>
              <View>
                <Text style={styles.billOrderNumber}>Invoice #{order.orderNumber}</Text>
                <Text style={styles.billItemsCount}>
                  {order.items?.length || 1} {order.items?.length === 1 ? 'item' : 'items'} •{' '}
                  {order.paymentMode || 'CASH'}
                </Text>
              </View>
              <Text style={styles.billGrandTotal}>₹{order.totalAmount.toFixed(2)}</Text>
            </View>

            {/* Customer Phone Input Field */}
            <Text style={styles.inputLabel}>CUSTOMER PHONE NUMBER *</Text>
            <View style={[styles.phoneInputContainer, isValidPhone && styles.phoneInputValid]}>
              <View style={styles.countryCodeBadge}>
                <Text style={styles.flagIcon}>🇮🇳</Text>
                <Text style={styles.countryCodeText}>+91</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                placeholder="Enter 10-digit mobile number"
                placeholderTextColor="#94A3B8"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={13}
                autoFocus
              />
              {isValidPhone ? (
                <View style={styles.validCheckCircle}>
                  <CheckIcon size={12} color="#FFFFFF" strokeWidth={3} />
                </View>
              ) : null}
            </View>

            {/* Customer Name (Optional - for Festival Directory) */}
            <Text style={styles.inputLabel}>CUSTOMER NAME (OPTIONAL FOR DIRECTORY)</Text>
            <View style={styles.nameInputContainer}>
              <UserIcon size={16} color="#94A3B8" />
              <TextInput
                style={styles.nameInput}
                placeholder="e.g. Ramesh Bhai, Priya..."
                placeholderTextColor="#94A3B8"
                value={customerName}
                onChangeText={setCustomerName}
                maxLength={40}
              />
            </View>

            {/* Customer GSTIN / B2B Section if store is GST-registered */}
            {isGstStore && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.inputLabel}>CUSTOMER GSTIN (FOR B2B TAX INVOICE)</Text>
                {customerGst ? (
                  <View style={{ backgroundColor: isDarkMode ? '#14291F' : '#F0FDF4', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: isDarkMode ? '#065F46' : '#BBF7D0', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1, marginRight: 6 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: isDarkMode ? '#34D399' : '#166534' }}>{customerTradeName || 'B2B Customer'}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: isDarkMode ? '#4ADE80' : '#15803D', marginTop: 1 }}>GSTIN: {customerGst}</Text>
                        {customerAddress ? (
                          <Text style={{ fontSize: 10, color: isDarkMode ? '#94A3B8' : '#4B5563', marginTop: 2 }}>📍 {customerAddress}</Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setCustomerGst('');
                          setCustomerTradeName('');
                          setCustomerAddress('');
                        }}
                        style={{ padding: 4 }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#DC2626' }}>Change</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <View style={[styles.nameInputContainer, { flex: 1 }]}>
                      <StoreIcon size={16} color="#94A3B8" />
                      <TextInput
                        style={styles.nameInput}
                        placeholder="e.g. 24AAAAA0000A1Z5"
                        placeholderTextColor="#94A3B8"
                        value={customerGst}
                        onChangeText={(val) => {
                          const upper = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
                          setCustomerGst(upper);
                          setGstError(null);
                          if (upper.length === 15) {
                            handleFetchGst(upper);
                          }
                        }}
                        autoCapitalize="characters"
                        maxLength={15}
                      />
                    </View>
                    <TouchableOpacity
                      style={{
                        backgroundColor: customerGst.length >= 15 ? '#2563EB' : '#94A3B8',
                        paddingHorizontal: 12,
                        height: 44,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onPress={() => handleFetchGst()}
                      disabled={customerGst.length < 15 || isFetchingGst}
                    >
                      {isFetchingGst ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>Fetch</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
                {gstError ? (
                  <Text style={{ color: '#EF4444', fontSize: 11, marginTop: 4, fontWeight: '600' }}>{gstError}</Text>
                ) : null}
              </View>
            )}

            {/* Quick Pick: Recent Customers */}
            {recentCustomers.length > 0 && (
              <View style={styles.recentSection}>
                <Text style={styles.recentLabel}>RECENT CUSTOMERS (TAP TO AUTO-FILL):</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recentScroll}>
                  {recentCustomers.map((c) => {
                    const clean = c.phone.startsWith('91') ? c.phone.slice(2) : c.phone;
                    return (
                      <TouchableOpacity
                        key={c.phone}
                        style={styles.recentChip}
                        onPress={() => handleSelectRecent(c)}
                        activeOpacity={0.7}
                      >
                        <UserIcon size={11} color="#059669" />
                        <Text style={styles.recentChipName}>
                          {c.name ? `${c.name} (${clean.slice(-4)})` : clean}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Invoice Message Preview Toggle */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.previewToggle, { flex: 1, marginTop: 0 }]}
                onPress={() => setShowPreview(!showPreview)}
                activeOpacity={0.7}
              >
                <View style={styles.previewToggleLeft}>
                  <ReceiptIcon size={14} color="#64748B" />
                  <Text style={styles.previewToggleText}>Preview Invoice Message</Text>
                </View>
                {showPreview ? (
                  <ChevronUpIcon size={16} color="#64748B" />
                ) : (
                  <ChevronDownIcon size={16} color="#64748B" />
                )}
              </TouchableOpacity>
              {onEditTemplate ? (
                <TouchableOpacity
                  onPress={onEditTemplate}
                  style={{ marginLeft: 10, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: isDarkMode ? '#20232B' : '#F1F5F9', borderWidth: 1, borderColor: isDarkMode ? '#2E3544' : '#E2E8F0' }}
                  activeOpacity={0.75}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: isDarkMode ? '#34D399' : '#059669' }}>Edit Template</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {showPreview && (
              <View style={styles.previewBox}>
                <Text style={styles.previewContent}>{previewText}</Text>
              </View>
            )}

            {/* Benefits Notice */}
            <View style={styles.benefitNotice}>
              <Text style={styles.benefitText}>
                🌱 Saves paper costs • Adds to Festival Discount Directory automatically
              </Text>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footerContainer}>
            <TouchableOpacity
              style={[styles.sendBtn, !isValidPhone && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={!isValidPhone || isSending}
              activeOpacity={0.85}
            >
              <WhatsAppIcon size={20} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.sendBtnText}>
                {isSending ? 'Opening WhatsApp...' : 'Send on WhatsApp'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipBtn} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.skipBtnText}>Skip / Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (isDark: boolean) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissOverlay: {
    flex: 1,
  },
  sheetContent: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: Platform.OS === 'android' ? '86%' : '90%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: isDark ? '#2E3544' : '#CBD5E1',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#F1F5F9',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  waBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  subTitle: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  billStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    marginBottom: 16,
  },
  billOrderNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  billItemsCount: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 2,
  },
  billGrandTotal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#10B981',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#475569',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 4,
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    paddingHorizontal: 10,
    height: 50,
    marginBottom: 12,
  },
  phoneInputValid: {
    borderColor: '#10B981',
    backgroundColor: isDark ? '#14291F' : '#F0FDF4',
  },
  countryCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: isDark ? '#2A2E39' : '#CBD5E1',
    marginRight: 10,
  },
  flagIcon: {
    fontSize: 14,
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  phoneInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: isDark ? '#FFFFFF' : '#000000',
    paddingVertical: 0,
  },
  validCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 14,
    gap: 8,
  },
  nameInput: {
    flex: 1,
    fontSize: 14,
    color: isDark ? '#FFFFFF' : '#000000',
    paddingVertical: 0,
  },
  recentSection: {
    marginBottom: 14,
  },
  recentLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#64748B',
    marginBottom: 6,
  },
  recentScroll: {
    flexDirection: 'row',
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#14291F' : '#ECFDF5',
    borderWidth: 1,
    borderColor: isDark ? '#065F46' : '#A7F3D0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    gap: 5,
  },
  recentChipName: {
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#34D399' : '#065F46',
  },
  previewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#2A2E39' : '#F1F5F9',
    marginTop: 4,
  },
  previewToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
  },
  previewBox: {
    backgroundColor: isDark ? '#12141A' : '#F1F5F9',
    borderRadius: 12,
    padding: 14,
    marginVertical: 8,
  },
  previewContent: {
    fontSize: 11,
    color: isDark ? '#CBD5E1' : '#334155',
    lineHeight: 16,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  benefitNotice: {
    backgroundColor: isDark ? '#172554' : '#EFF6FF',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: isDark ? '#1E40AF' : '#BFDBFE',
  },
  benefitText: {
    fontSize: 11,
    color: isDark ? '#93C5FD' : '#1E40AF',
    fontWeight: '500',
    textAlign: 'center',
  },
  footerContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#2A2E39' : '#F1F5F9',
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25D366',
    borderRadius: 14,
    height: 50,
    gap: 8,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  sendBtnDisabled: {
    backgroundColor: isDark ? '#334155' : '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  sendBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
  },
});
