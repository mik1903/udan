import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  ActivityIndicator,
  Alert,
  Clipboard,
  Platform,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  CloseIcon,
  WhatsAppIcon,
  QrCodeIcon,
  SmartphoneIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  RefreshIcon,
  SparklesIcon,
  LockIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { Api, setActiveOrgId, getBackendUrl, setBackendUrl } from '../services/api';
import { WhatsAppAutomationService } from '../services/whatsappAutomationService';
import { WhatsAppAutomationStatus, WhatsAppMessageLogItem } from '../types';

interface WhatsAppAutomationModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  organization?: any | null;
  canManage?: boolean;
  onClose: () => void;
  onStatusChanged?: (status: WhatsAppAutomationStatus | null) => void;
}

export function WhatsAppAutomationModal({
  visible,
  isDarkMode = false,
  organization,
  canManage = true,
  onClose,
  onStatusChanged,
}: WhatsAppAutomationModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [status, setStatus] = useState<WhatsAppAutomationStatus | null>(null);
  const [logs, setLogs] = useState<WhatsAppMessageLogItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [pairMode, setPairMode] = useState<'CODE' | 'QR'>('CODE');
  const [pairingPhone, setPairingPhone] = useState<string>('');
  const [ownerPhoneInput, setOwnerPhoneInput] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [serverUrlInput, setServerUrlInput] = useState<string>('http://192.168.29.30:5001');

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      if (organization?.id) setActiveOrgId(organization.id);
      const [s, l] = await Promise.all([
        Api.getWhatsAppStatus(),
        Api.getWhatsAppLogs(20).catch(() => ({ logs: [] })),
      ]);
      setStatus(s);
      setLogs(l?.logs || []);
      setServerError(null);
      if (!ownerPhoneInput && (s?.ownerWhatsappPhone || s?.phoneNumber)) {
        const display = String(s.ownerWhatsappPhone || s.phoneNumber).replace(/^91(\d{10})$/, '$1');
        setOwnerPhoneInput(display);
      }
      onStatusChanged?.(s);
      WhatsAppAutomationService.refreshStatus(organization?.id).catch(() => {});
    } catch (err: any) {
      setServerError(err?.message || 'Cannot reach Udan backend server.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [organization?.id, ownerPhoneInput, onStatusChanged]);

  useEffect(() => {
    if (visible) {
      getBackendUrl().then(setServerUrlInput).catch(() => {});
      if (!pairingPhone && organization?.phone) {
        const clean = String(organization.phone).replace(/\D/g, '').replace(/^91(\d{10})$/, '$1');
        setPairingPhone(clean);
      }
      loadData();
    }
  }, [visible]);

  // Poll while pairing so QR / Pairing Code / Connected transition updates automatically
  useEffect(() => {
    if (!visible || status?.status !== 'PAIRING') return;
    const timer = setInterval(() => {
      loadData(true);
    }, 2500);
    return () => clearInterval(timer);
  }, [visible, status?.status, loadData]);

  const handleStartPairing = async () => {
    if (!canManage) return;
    if (pairMode === 'CODE') {
      const digits = pairingPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        Alert.alert('Invalid Phone', 'Enter your 10-digit WhatsApp mobile number.');
        return;
      }
    }

    setIsActionLoading(true);
    setServerError(null);
    try {
      const res = await Api.connectWhatsApp(
        pairMode === 'CODE'
          ? { pairingPhone: pairingPhone.trim(), fresh: true }
          : { fresh: true }
      );
      setStatus(res);
      onStatusChanged?.(res);
    } catch (err: any) {
      setServerError(err?.message || 'Could not start WhatsApp linking.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDisconnect = () => {
    if (!canManage) return;
    Alert.alert(
      'Unlink WhatsApp?',
      'Automated WhatsApp receipts and alerts will pause until you link an account again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: async () => {
            setIsActionLoading(true);
            try {
              const res = await Api.disconnectWhatsApp();
              setStatus(res);
              onStatusChanged?.(res);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not disconnect WhatsApp.');
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleToggleRule = async (
    key: 'autoInvoiceOnPaid' | 'autoLowStockAlert' | 'autoZReportDaily' | 'autoHoldOrderReminder',
    value: boolean
  ) => {
    if (!canManage || !status) return;
    const prev = status;
    setStatus({ ...status, [key]: value });
    try {
      const updated = await Api.updateWhatsAppSettings({ [key]: value });
      setStatus(updated);
      onStatusChanged?.(updated);
      WhatsAppAutomationService.refreshStatus(organization?.id).catch(() => {});
    } catch (err: any) {
      setStatus(prev);
      Alert.alert('Update Failed', err?.message || 'Could not save automation setting.');
    }
  };

  const handleSaveOwnerPhone = async () => {
    if (!canManage) return;
    const digits = ownerPhoneInput.replace(/\D/g, '');
    if (digits && digits.length < 10) {
      Alert.alert('Invalid Number', 'Enter a valid 10-digit WhatsApp number for owner alerts.');
      return;
    }
    setIsActionLoading(true);
    try {
      const updated = await Api.updateWhatsAppSettings({
        ownerWhatsappPhone: digits ? digits : null,
      });
      setStatus(updated);
      setTestNotice('Owner alert number saved.');
      setTimeout(() => setTestNotice(null), 2500);
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not update owner number.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSendTest = async () => {
    setIsActionLoading(true);
    setTestNotice(null);
    try {
      const target = ownerPhoneInput.replace(/\D/g, '') || status?.ownerWhatsappPhone || status?.phoneNumber || undefined;
      await Api.sendWhatsAppTest(target, organization?.name);
      setTestNotice('Test message dispatched! Check your WhatsApp.');
      await loadData(true);
    } catch (err: any) {
      Alert.alert('Test Failed', err?.message || 'Could not send test message.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRetryLog = async (logId: string) => {
    try {
      await Api.retryWhatsAppLog(logId);
      await loadData(true);
    } catch (err: any) {
      Alert.alert('Retry Failed', err?.message || 'Could not retry message.');
    }
  };

  const handleCopyPairingCode = () => {
    if (!status?.pairingCode) return;
    Clipboard.setString(status.pairingCode.replace(/-/g, ''));
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const isConnected = status?.status === 'CONNECTED';
  const isPairing = status?.status === 'PAIRING';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.waBadge}>
                <WhatsAppIcon size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>WhatsApp Automations</Text>
                <Text style={styles.subtitle}>
                  Link the owner's WhatsApp to auto-send receipts & daily alerts
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={isDark ? '#94A3B8' : Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
            {isLoading && !status ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#25D366" />
                <Text style={styles.helperText}>Checking WhatsApp link status...</Text>
              </View>
            ) : null}

            {serverError ? (
              <View style={[styles.errorBox, { flexDirection: 'column', alignItems: 'stretch' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <AlertCircleIcon size={16} color="#DC2626" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.errorTitle}>Backend Server Offline / Unreachable</Text>
                    <Text style={styles.errorBody}>
                      {serverError} · If a VPN is active on your phone, pause it or verify the backend URL below:
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => loadData()} style={styles.retryChip}>
                    <RefreshIcon size={14} color="#DC2626" />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        borderWidth: 1,
                        borderColor: isDark ? '#4B2525' : '#FCA5A5',
                        borderRadius: 8,
                        paddingHorizontal: 10,
                        height: 36,
                        fontSize: 12,
                        backgroundColor: isDark ? '#1A1111' : '#FFFFFF',
                      },
                    ]}
                    value={serverUrlInput}
                    onChangeText={setServerUrlInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="http://192.168.29.30:5001"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                  />
                  <TouchableOpacity
                    onPress={async () => {
                      await setBackendUrl(serverUrlInput);
                      await loadData();
                    }}
                    style={{
                      backgroundColor: '#DC2626',
                      paddingHorizontal: 12,
                      height: 36,
                      borderRadius: 8,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>Connect</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* Connection Status Card */}
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: isConnected
                          ? '#10B981'
                          : isPairing
                            ? '#F59E0B'
                            : '#94A3B8',
                      },
                    ]}
                  />
                  <Text style={styles.cardTitle}>
                    {isConnected
                      ? 'WhatsApp Linked & Active'
                      : isPairing
                        ? 'Waiting to Pair Device...'
                        : 'WhatsApp Not Linked'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => loadData(true)} activeOpacity={0.7}>
                  <RefreshIcon size={15} color={isDark ? '#94A3B8' : Colors.muted} />
                </TouchableOpacity>
              </View>

              {isConnected ? (
                <View style={{ marginTop: 10 }}>
                  <Text style={styles.connectedPhone}>
                    +{status?.phoneNumber || 'Linked'}
                    {status?.pushName ? ` · ${status.pushName}` : ''}
                  </Text>
                  <Text style={styles.helperText}>
                    Messages are dispatched automatically in the background from this account.
                  </Text>
                  {testNotice ? (
                    <View style={styles.successBanner}>
                      <CheckCircleIcon size={14} color="#10B981" />
                      <Text style={styles.successBannerText}>{testNotice}</Text>
                    </View>
                  ) : null}
                  <View style={styles.connectedActions}>
                    <TouchableOpacity
                      style={styles.testBtn}
                      onPress={handleSendTest}
                      disabled={isActionLoading}
                      activeOpacity={0.8}
                    >
                      <SparklesIcon size={14} color="#FFFFFF" />
                      <Text style={styles.testBtnText}>Send Test Message</Text>
                    </TouchableOpacity>
                    {canManage && (
                      <TouchableOpacity
                        style={styles.unlinkBtn}
                        onPress={handleDisconnect}
                        disabled={isActionLoading}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.unlinkBtnText}>Unlink</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ) : !canManage ? (
                <View style={styles.lockedRow}>
                  <LockIcon size={15} color="#F59E0B" />
                  <Text style={styles.helperText}>
                    Only the Store Owner or Admin can link or configure the store WhatsApp account.
                  </Text>
                </View>
              ) : (
                <View style={{ marginTop: 12 }}>
                  {/* Mode Tabs */}
                  <View style={styles.tabRow}>
                    <TouchableOpacity
                      style={[styles.tabPill, pairMode === 'CODE' && styles.tabPillActive]}
                      onPress={() => setPairMode('CODE')}
                    >
                      <SmartphoneIcon
                        size={14}
                        color={pairMode === 'CODE' ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569'}
                      />
                      <Text style={[styles.tabPillText, pairMode === 'CODE' && styles.tabPillTextActive]}>
                        Pairing Code (1 Phone)
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.tabPill, pairMode === 'QR' && styles.tabPillActive]}
                      onPress={() => setPairMode('QR')}
                    >
                      <QrCodeIcon
                        size={14}
                        color={pairMode === 'QR' ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569'}
                      />
                      <Text style={[styles.tabPillText, pairMode === 'QR' && styles.tabPillTextActive]}>
                        Scan QR Code
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {pairMode === 'CODE' ? (
                    <View style={{ marginTop: 12 }}>
                      <Text style={styles.fieldLabel}>Owner's WhatsApp Number</Text>
                      <View style={styles.phoneRow}>
                        <Text style={styles.prefixText}>+91</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="10-digit mobile number"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          keyboardType="phone-pad"
                          maxLength={13}
                          value={pairingPhone}
                          onChangeText={setPairingPhone}
                        />
                      </View>
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={handleStartPairing}
                        disabled={isActionLoading}
                        activeOpacity={0.85}
                      >
                        {isActionLoading ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryBtnText}>
                            {isPairing && status?.pairingCode ? 'Regenerate Pairing Code' : 'Get 8-Digit Pairing Code'}
                          </Text>
                        )}
                      </TouchableOpacity>

                      {status?.pairingCode ? (
                        <View style={styles.codeBox}>
                          <Text style={styles.codeCaption}>ENTER THIS CODE IN WHATSAPP → LINKED DEVICES</Text>
                          <TouchableOpacity onPress={handleCopyPairingCode} activeOpacity={0.8}>
                            <Text style={styles.pairingCodeText}>{status.pairingCode}</Text>
                          </TouchableOpacity>
                          <Text style={styles.copyHint}>
                            {copiedCode ? '✅ Code copied! Open WhatsApp now.' : 'Tap code to copy · Link with phone number instead'}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ marginTop: 12, alignItems: 'center' }}>
                      {status?.qrCode ? (
                        <View style={styles.qrWrapper}>
                          <QRCode value={status.qrCode} size={185} backgroundColor="#FFFFFF" color="#0F172A" />
                        </View>
                      ) : null}
                      <TouchableOpacity
                        style={[styles.primaryBtn, { width: '100%' }]}
                        onPress={handleStartPairing}
                        disabled={isActionLoading}
                        activeOpacity={0.85}
                      >
                        {isActionLoading ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryBtnText}>
                            {status?.qrCode ? 'Refresh QR Code' : 'Generate WhatsApp QR'}
                          </Text>
                        )}
                      </TouchableOpacity>
                      <Text style={[styles.helperText, { textAlign: 'center', marginTop: 8 }]}>
                        Open WhatsApp on another device → Linked Devices → Link a Device → Scan QR
                      </Text>
                    </View>
                  )}

                  {status?.lastError ? (
                    <Text style={styles.inlineWarning}>Note: {status.lastError}</Text>
                  ) : null}
                </View>
              )}
            </View>

            {/* Automation Rules Section */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>Automation Rules</Text>

              <Text style={styles.fieldLabel}>Owner Alert Recipient (Z-Reports & Low Stock)</Text>
              <View style={styles.ownerPhoneRow}>
                <View style={[styles.phoneRow, { flex: 1, marginBottom: 0 }]}>
                  <Text style={styles.prefixText}>+91</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Owner WhatsApp number"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="phone-pad"
                    editable={canManage}
                    value={ownerPhoneInput}
                    onChangeText={setOwnerPhoneInput}
                  />
                </View>
                {canManage && (
                  <TouchableOpacity
                    style={styles.saveSmallBtn}
                    onPress={handleSaveOwnerPhone}
                    disabled={isActionLoading}
                  >
                    <Text style={styles.saveSmallBtnText}>Save</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto-Send Invoice on Paid</Text>
                  <Text style={styles.toggleSub}>
                    Sends GST receipt automatically when bill is paid & customer phone is entered
                  </Text>
                </View>
                <Switch
                  value={Boolean(status?.autoInvoiceOnPaid ?? true)}
                  onValueChange={(v) => handleToggleRule('autoInvoiceOnPaid', v)}
                  disabled={!canManage}
                  trackColor={{ false: '#CBD5E1', true: '#25D366' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto Low-Stock Owner Alert</Text>
                  <Text style={styles.toggleSub}>
                    Messages owner when sold items hit reorder threshold (12h cooldown per item)
                  </Text>
                </View>
                <Switch
                  value={Boolean(status?.autoLowStockAlert ?? true)}
                  onValueChange={(v) => handleToggleRule('autoLowStockAlert', v)}
                  disabled={!canManage}
                  trackColor={{ false: '#CBD5E1', true: '#25D366' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto Day-End Z-Report Hisab</Text>
                  <Text style={styles.toggleSub}>
                    Sends full Cash/UPI & variance summary to owner when closing the register
                  </Text>
                </View>
                <Switch
                  value={Boolean(status?.autoZReportDaily ?? true)}
                  onValueChange={(v) => handleToggleRule('autoZReportDaily', v)}
                  disabled={!canManage}
                  trackColor={{ false: '#CBD5E1', true: '#25D366' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.toggleRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Hold / Udhaar Bill Reminders</Text>
                  <Text style={styles.toggleSub}>
                    Enables automated payment reminder messages for pending Hold bills
                  </Text>
                </View>
                <Switch
                  value={Boolean(status?.autoHoldOrderReminder ?? false)}
                  onValueChange={(v) => handleToggleRule('autoHoldOrderReminder', v)}
                  disabled={!canManage}
                  trackColor={{ false: '#CBD5E1', true: '#25D366' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* Recent Automated Dispatches */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>Recent Automated Messages ({logs.length})</Text>
              {logs.length === 0 ? (
                <Text style={styles.helperText}>
                  No automated messages sent yet. Link WhatsApp above to begin.
                </Text>
              ) : (
                logs.slice(0, 12).map((item) => (
                  <View key={item.id} style={styles.logRow}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.logTypeBadge}>{item.triggerType}</Text>
                        <Text style={styles.logRecipient}>+{item.recipient}</Text>
                      </View>
                      <Text style={styles.logPreview} numberOfLines={1}>
                        {item.message.replace(/\*/g, '').replace(/\n+/g, ' ')}
                      </Text>
                      {item.error ? <Text style={styles.logError}>{item.error}</Text> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text
                        style={[
                          styles.logStatus,
                          item.status === 'SENT'
                            ? { color: '#10B981' }
                            : item.status === 'FAILED'
                              ? { color: '#EF4444' }
                              : { color: '#F59E0B' },
                        ]}
                      >
                        {item.status}
                      </Text>
                      {item.status === 'FAILED' && canManage && (
                        <TouchableOpacity onPress={() => handleRetryLog(item.id)} style={styles.retryBtn}>
                          <Text style={styles.retryBtnText}>Retry</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '92%',
      backgroundColor: isDark ? '#0F1117' : '#F8FAFC',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    waBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#25D366',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : '#0F172A',
    },
    subtitle: {
      fontSize: 11.5,
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: 1,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: isDark ? '#1E2330' : '#E2E8F0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerBox: {
      paddingVertical: 20,
      alignItems: 'center',
      gap: 8,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: isDark ? 'rgba(220,38,38,0.14)' : '#FEF2F2',
      borderColor: '#FCA5A5',
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    },
    errorTitle: {
      fontSize: 12.5,
      fontWeight: '700',
      color: '#DC2626',
    },
    errorBody: {
      fontSize: 11,
      color: isDark ? '#FCA5A5' : '#991B1B',
      marginTop: 2,
    },
    retryChip: {
      padding: 6,
      borderRadius: 8,
      backgroundColor: isDark ? '#2A1818' : '#FEE2E2',
    },
    card: {
      backgroundColor: isDark ? '#161922' : '#FFFFFF',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? '#252A36' : '#E2E8F0',
      padding: 14,
      marginBottom: 12,
    },
    cardRowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    cardTitle: {
      fontSize: 14.5,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : '#0F172A',
    },
    connectedPhone: {
      fontSize: 15,
      fontWeight: '800',
      color: '#10B981',
      marginBottom: 4,
    },
    helperText: {
      fontSize: 11.5,
      lineHeight: 16,
      color: isDark ? '#94A3B8' : '#64748B',
    },
    successBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5',
      borderRadius: 8,
      padding: 8,
      marginTop: 10,
    },
    successBannerText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: '#10B981',
    },
    connectedActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
    },
    testBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#25D366',
      borderRadius: 10,
      paddingVertical: 10,
    },
    testBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '800',
    },
    unlinkBtn: {
      paddingHorizontal: 16,
      justifyContent: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: '#FCA5A5',
      backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : '#FEF2F2',
    },
    unlinkBtnText: {
      color: '#EF4444',
      fontSize: 12.5,
      fontWeight: '700',
    },
    lockedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      padding: 10,
      borderRadius: 10,
      backgroundColor: isDark ? '#1E2330' : '#FEF3C7',
    },
    tabRow: {
      flexDirection: 'row',
      gap: 8,
    },
    tabPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: isDark ? '#202430' : '#F1F5F9',
    },
    tabPillActive: {
      backgroundColor: '#0F172A',
    },
    tabPillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: isDark ? '#94A3B8' : '#475569',
    },
    tabPillTextActive: {
      color: '#FFFFFF',
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#CBD5E1' : '#334155',
      marginBottom: 6,
    },
    phoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#CBD5E1',
      backgroundColor: isDark ? '#0F1117' : '#FFFFFF',
      borderRadius: 10,
      paddingHorizontal: 10,
      marginBottom: 10,
      height: 42,
    },
    prefixText: {
      fontSize: 13,
      fontWeight: '700',
      color: isDark ? '#94A3B8' : '#64748B',
      marginRight: 8,
    },
    input: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '600',
      color: isDark ? '#FFFFFF' : '#0F172A',
    },
    primaryBtn: {
      backgroundColor: '#25D366',
      borderRadius: 10,
      paddingVertical: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    codeBox: {
      marginTop: 12,
      padding: 14,
      borderRadius: 12,
      backgroundColor: isDark ? '#111827' : '#ECFDF5',
      borderWidth: 1,
      borderColor: '#10B981',
      alignItems: 'center',
    },
    codeCaption: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
      color: '#10B981',
      marginBottom: 6,
    },
    pairingCodeText: {
      fontSize: 28,
      fontWeight: '900',
      letterSpacing: 4,
      color: isDark ? '#FFFFFF' : '#065F46',
    },
    copyHint: {
      fontSize: 11,
      color: isDark ? '#94A3B8' : '#047857',
      marginTop: 6,
      fontWeight: '600',
    },
    qrWrapper: {
      padding: 14,
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      marginBottom: 12,
    },
    inlineWarning: {
      marginTop: 8,
      fontSize: 11,
      color: '#F59E0B',
      fontWeight: '600',
    },
    sectionHeading: {
      fontSize: 13.5,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : '#0F172A',
      marginBottom: 10,
    },
    ownerPhoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
    },
    saveSmallBtn: {
      backgroundColor: '#0F172A',
      paddingHorizontal: 14,
      height: 42,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    saveSmallBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '700',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#222733' : '#F1F5F9',
    },
    toggleTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#0F172A',
    },
    toggleSub: {
      fontSize: 11,
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: 2,
      lineHeight: 15,
    },
    logRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#222733' : '#F1F5F9',
      gap: 10,
    },
    logTypeBadge: {
      fontSize: 9.5,
      fontWeight: '800',
      color: '#2563EB',
      backgroundColor: isDark ? 'rgba(37,99,235,0.18)' : '#EFF6FF',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
    },
    logRecipient: {
      fontSize: 12,
      fontWeight: '700',
      color: isDark ? '#E2E8F0' : '#1E293B',
    },
    logPreview: {
      fontSize: 11,
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: 2,
    },
    logError: {
      fontSize: 10.5,
      color: '#EF4444',
      marginTop: 2,
    },
    logStatus: {
      fontSize: 10.5,
      fontWeight: '800',
    },
    retryBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: isDark ? '#2A1818' : '#FEE2E2',
    },
    retryBtnText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: '#EF4444',
    },
  });
