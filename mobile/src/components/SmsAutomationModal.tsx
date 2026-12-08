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
  Platform,
} from 'react-native';
import {
  CloseIcon,
  SmartphoneIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  RefreshIcon,
  SparklesIcon,
  LockIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { SmsAutomationService, normalizeSmsPhone, getTodayLocalDateKey } from '../services/smsAutomationService';
import { SmsAutomationConfig, SmsMessageLogItem, SmsQuotaSnapshot } from '../types';

interface SmsAutomationModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  organization?: any | null;
  canManage?: boolean;
  onClose: () => void;
  onConfigChanged?: (config: SmsAutomationConfig, hasPermission: boolean) => void;
}

export function SmsAutomationModal({
  visible,
  isDarkMode = false,
  organization,
  canManage = true,
  onClose,
  onConfigChanged,
}: SmsAutomationModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [config, setConfig] = useState<SmsAutomationConfig>(() => SmsAutomationService.getCachedConfig());
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  const [logs, setLogs] = useState<SmsMessageLogItem[]>([]);
  const [ownerPhoneInput, setOwnerPhoneInput] = useState<string>('');
  const [customLimitInput, setCustomLimitInput] = useState<string>('100');
  const [lowThresholdInput, setLowThresholdInput] = useState<string>('15');
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    const [cfg, perm, logList] = await Promise.all([
      SmsAutomationService.loadConfig(),
      SmsAutomationService.hasPermission(),
      SmsAutomationService.loadLogs(),
    ]);
    setConfig(cfg);
    setHasPermission(perm);
    setLogs(logList);
    setCustomLimitInput(String(cfg.planLimit || 100));
    setLowThresholdInput(String(cfg.lowSmsThreshold || 15));
    const defaultPhone = cfg.ownerSmsPhone || organization?.phone || '';
    const displayPhone = String(defaultPhone).replace(/\D/g, '').replace(/^91(\d{10})$/, '$1');
    setOwnerPhoneInput(displayPhone);
    onConfigChanged?.(cfg, perm);
  }, [organization?.phone, onConfigChanged]);

  useEffect(() => {
    if (visible) {
      loadState();
    }
  }, [visible, loadState]);

  const handleGrantPermission = async () => {
    const granted = await SmsAutomationService.requestPermission();
    setHasPermission(granted);
    onConfigChanged?.(config, granted);
    if (!granted) {
      Alert.alert(
        'SMS Permission Needed',
        'Enable SMS permission for Udan in Android App Settings to send automatic bill SMS from your SIM.'
      );
    }
  };

  const handleToggle = async (key: keyof SmsAutomationConfig, value: boolean) => {
    if (!canManage) return;
    if (value && Platform.OS === 'android' && !hasPermission) {
      const granted = await SmsAutomationService.requestPermission();
      setHasPermission(granted);
    }
    const updated = await SmsAutomationService.saveConfig({ [key]: value });
    setConfig(updated);
    onConfigChanged?.(updated, hasPermission);
  };

  const handleSaveOwnerPhone = async () => {
    if (!canManage) return;
    const digits = ownerPhoneInput.replace(/\D/g, '');
    if (digits && digits.length < 10) {
      Alert.alert('Invalid Number', 'Enter a valid 10-digit mobile number for owner alerts.');
      return;
    }
    const updated = await SmsAutomationService.saveConfig({ ownerSmsPhone: digits });
    setConfig(updated);
    onConfigChanged?.(updated, hasPermission);
    setNotice('Owner alert mobile saved.');
    setTimeout(() => setNotice(null), 2500);
  };

  const handleSendTest = async () => {
    const target = ownerPhoneInput.replace(/\D/g, '') || config.ownerSmsPhone || organization?.phone || '';
    if (!normalizeSmsPhone(target)) {
      Alert.alert('Phone Required', 'Enter your 10-digit Owner Alert Number first to test SIM SMS.');
      return;
    }
    if (!hasPermission) {
      const granted = await SmsAutomationService.requestPermission();
      setHasPermission(granted);
      if (!granted) return;
    }

    setIsSendingTest(true);
    setNotice(null);
    try {
      const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
      const res = await SmsAutomationService.sendSms(
        target,
        `${storeName}: SIM SMS automation is active! Auto bills, low-stock alerts, and day-end Z-Reports will be sent from this device SIM.`,
        'TEST',
        `test-${Date.now()}`
      );
      await loadState();
      if (res.sent) {
        setNotice(`Test SMS sent to ${normalizeSmsPhone(target)}!`);
      } else {
        Alert.alert('SMS Failed', res.error || 'Could not send test SMS.');
      }
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleRetryLog = async (entry: SmsMessageLogItem) => {
    const res = await SmsAutomationService.sendSms(
      entry.recipient,
      entry.message,
      entry.triggerType,
      entry.referenceId
    );
    await loadState();
    if (!res.sent) {
      Alert.alert('Retry Failed', res.error || 'Could not resend SMS.');
    }
  };

  const isAndroid = Platform.OS === 'android';
  const quota: SmsQuotaSnapshot = SmsAutomationService.getQuotaSnapshot();

  const handleSelectPlan = async (planName: string, planType: 'DAILY' | 'PACK', planLimit: number) => {
    if (!canManage) return;
    const updated = await SmsAutomationService.saveConfig({
      planName,
      planType,
      planLimit,
      lowSmsThreshold: Math.min(planLimit, Math.max(5, Math.round(planLimit * 0.15))),
    });
    setConfig(updated);
    setCustomLimitInput(String(updated.planLimit));
    setLowThresholdInput(String(updated.lowSmsThreshold));
    onConfigChanged?.(updated, hasPermission);
  };

  const handleSaveCustomPlan = async () => {
    if (!canManage) return;
    const limitNum = Math.max(1, parseInt(customLimitInput, 10) || 100);
    const threshNum = Math.max(1, Math.min(limitNum, parseInt(lowThresholdInput, 10) || 15));
    const updated = await SmsAutomationService.saveConfig({
      planName: config.planType === 'PACK' ? `Pack ${limitNum} SMS` : `Daily ${limitNum} SMS`,
      planLimit: limitNum,
      lowSmsThreshold: threshNum,
    });
    setConfig(updated);
    onConfigChanged?.(updated, hasPermission);
    setNotice('SMS plan limit & alert threshold saved.');
    setTimeout(() => setNotice(null), 2500);
  };

  const handleTogglePauseToday = async () => {
    if (!canManage) return;
    const updated = quota.isPausedToday
      ? await SmsAutomationService.resumeToday()
      : await SmsAutomationService.pauseForToday();
    setConfig(updated);
    onConfigChanged?.(updated, hasPermission);
  };

  const handleAdjustUsedOffset = async (delta: number) => {
    if (!canManage) return;
    const nextOffset = Math.max(0, (config.manualUsedOffset || 0) + delta);
    const updated = await SmsAutomationService.saveConfig({ manualUsedOffset: nextOffset });
    setConfig(updated);
    onConfigChanged?.(updated, hasPermission);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.smsBadge}>
                <SmartphoneIcon size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>SIM SMS Automations</Text>
                <Text style={styles.subtitle}>
                  Auto-send SMS receipts & alerts from your phone's SIM card
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={isDark ? '#94A3B8' : Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
            {/* Status & Permission Card */}
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: !isAndroid
                          ? '#94A3B8'
                          : hasPermission && config.enabled
                            ? '#10B981'
                            : '#F59E0B',
                      },
                    ]}
                  />
                  <Text style={styles.cardTitle}>
                    {!isAndroid
                      ? 'Android SIM Required'
                      : hasPermission && config.enabled
                        ? 'SIM SMS Ready & Active'
                        : hasPermission
                          ? 'SIM SMS Paused'
                          : 'SMS Permission Required'}
                  </Text>
                </View>
                <TouchableOpacity onPress={loadState} activeOpacity={0.7}>
                  <RefreshIcon size={15} color={isDark ? '#94A3B8' : Colors.muted} />
                </TouchableOpacity>
              </View>

              {!isAndroid ? (
                <Text style={[styles.helperText, { marginTop: 8 }]}>
                  Background SIM SMS works only on Android phones. On iPhone, use manual WhatsApp billing at checkout.
                </Text>
              ) : (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.helperText}>
                    Uses this phone's default SMS SIM directly (no server needed). Standard carrier limit is ~100 SMS/day per SIM.
                  </Text>

                  {notice ? (
                    <View style={styles.successBanner}>
                      <CheckCircleIcon size={14} color="#10B981" />
                      <Text style={styles.successBannerText}>{notice}</Text>
                    </View>
                  ) : null}

                  <View style={styles.actionsRow}>
                    {!hasPermission ? (
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={handleGrantPermission}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.primaryBtnText}>Allow SIM SMS Permission</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={handleSendTest}
                        disabled={isSendingTest}
                        activeOpacity={0.85}
                      >
                        {isSendingTest ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <SparklesIcon size={14} color="#FFFFFF" />
                            <Text style={styles.primaryBtnText}>Send Test SMS</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* Current SIM SMS Plan & Quota Card */}
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <View>
                  <Text style={styles.sectionHeading}>Current SIM SMS Plan</Text>
                  <Text style={styles.planNameLabel}>
                    {quota.planName} ({quota.planType === 'DAILY' ? 'Resets at midnight' : 'Pack balance'})
                  </Text>
                </View>
                <View
                  style={[
                    styles.quotaPill,
                    quota.isExhausted
                      ? styles.quotaPillRed
                      : quota.isLow
                        ? styles.quotaPillAmber
                        : styles.quotaPillGreen,
                  ]}
                >
                  <Text
                    style={[
                      styles.quotaPillText,
                      {
                        color: quota.isExhausted ? '#EF4444' : quota.isLow ? '#D97706' : '#10B981',
                      },
                    ]}
                  >
                    {quota.remaining} / {quota.limit} left
                  </Text>
                </View>
              </View>

              {/* Progress Bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${quota.percentUsed}%`,
                      backgroundColor: quota.isExhausted
                        ? '#EF4444'
                        : quota.isLow
                          ? '#F59E0B'
                          : '#10B981',
                    },
                  ]}
                />
              </View>

              <View style={[styles.cardRowBetween, { marginTop: 6 }]}>
                <Text style={styles.helperText}>
                  Used {quota.planType === 'DAILY' ? 'today' : 'in pack'}: {quota.used} SMS segments
                </Text>
                <Text style={styles.helperText}>Alert at ≤ {quota.lowThreshold} left</Text>
              </View>

              {/* Pause for Today Banner / Button */}
              {quota.isPausedToday ? (
                <View style={styles.pausedTodayBox}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pausedTodayTitle}>Auto-SMS Paused for Today</Text>
                    <Text style={styles.helperText}>
                      Disabled for {getTodayLocalDateKey()}. Automatically resumes tomorrow.
                    </Text>
                  </View>
                  {canManage && (
                    <TouchableOpacity style={styles.resumeBtn} onPress={handleTogglePauseToday}>
                      <Text style={styles.resumeBtnText}>Resume</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                canManage && (
                  <TouchableOpacity
                    style={[
                      styles.pauseTodayBtn,
                      (quota.isLow || quota.isExhausted) && styles.pauseTodayBtnWarn,
                    ]}
                    onPress={handleTogglePauseToday}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.pauseTodayBtnText,
                        (quota.isLow || quota.isExhausted) && { color: '#D97706' },
                      ]}
                    >
                      Disable Auto-SMS for Rest of Today
                    </Text>
                  </TouchableOpacity>
                )
              )}

              {/* Plan Presets */}
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Select SIM Plan Preset</Text>
              <View style={styles.presetRow}>
                {[
                  { label: '100 / day', name: 'Daily 100 SMS', type: 'DAILY' as const, limit: 100 },
                  { label: '50 / day', name: 'Daily 50 SMS', type: 'DAILY' as const, limit: 50 },
                  { label: '300 Pack', name: 'Pack 300 SMS', type: 'PACK' as const, limit: 300 },
                  { label: '1000 Pack', name: 'Pack 1000 SMS', type: 'PACK' as const, limit: 1000 },
                ].map((preset) => {
                  const active = config.planLimit === preset.limit && config.planType === preset.type;
                  return (
                    <TouchableOpacity
                      key={preset.name}
                      style={[styles.presetChip, active && styles.presetChipActive]}
                      onPress={() => handleSelectPlan(preset.name, preset.type, preset.limit)}
                      disabled={!canManage}
                    >
                      <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Custom Limit, Alert Threshold & External SMS Used */}
              <View style={styles.customPlanRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniLabel}>PLAN LIMIT</Text>
                  <TextInput
                    style={styles.miniInput}
                    keyboardType="numeric"
                    editable={canManage}
                    value={customLimitInput}
                    onChangeText={(t) => setCustomLimitInput(t.replace(/\D/g, ''))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniLabel}>LOW ALERT AT</Text>
                  <TextInput
                    style={styles.miniInput}
                    keyboardType="numeric"
                    editable={canManage}
                    value={lowThresholdInput}
                    onChangeText={(t) => setLowThresholdInput(t.replace(/\D/g, ''))}
                  />
                </View>
                {canManage && (
                  <TouchableOpacity style={styles.saveMiniBtn} onPress={handleSaveCustomPlan}>
                    <Text style={styles.saveSmallBtnText}>Apply</Text>
                  </TouchableOpacity>
                )}
              </View>

              {canManage && (
                <View style={[styles.cardRowBetween, { marginTop: 10 }]}>
                  <Text style={styles.helperText}>
                    Sent outside Udan today: {config.manualUsedOffset || 0}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity style={styles.stepBtn} onPress={() => handleAdjustUsedOffset(-5)}>
                      <Text style={styles.stepBtnText}>-5</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.stepBtn} onPress={() => handleAdjustUsedOffset(5)}>
                      <Text style={styles.stepBtnText}>+5</Text>
                    </TouchableOpacity>
                    {config.planType === 'PACK' && (
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={async () => {
                          const updated = await SmsAutomationService.resetPackUsage();
                          setConfig(updated);
                          onConfigChanged?.(updated, hasPermission);
                        }}
                      >
                        <Text style={styles.stepBtnText}>Reset Pack</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* Rules Card */}
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <Text style={styles.sectionHeading}>Automation Rules</Text>
                {!canManage && <LockIcon size={14} color="#F59E0B" />}
              </View>

              <View style={[styles.toggleRow, { paddingTop: 2 }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Enable Auto SIM SMS</Text>
                  <Text style={styles.toggleSub}>Master switch for all automatic SMS messages</Text>
                </View>
                <Switch
                  value={config.enabled}
                  onValueChange={(v) => handleToggle('enabled', v)}
                  disabled={!canManage || !isAndroid}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
                Owner Alert Mobile (Z-Reports & Low Stock)
              </Text>
              <View style={styles.ownerPhoneRow}>
                <View style={[styles.phoneRow, { flex: 1, marginBottom: 0 }]}>
                  <Text style={styles.prefixText}>+91</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit owner mobile"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="phone-pad"
                    maxLength={13}
                    editable={canManage}
                    value={ownerPhoneInput}
                    onChangeText={(txt) => setOwnerPhoneInput(txt.replace(/\D/g, ''))}
                  />
                </View>
                {canManage && (
                  <TouchableOpacity style={styles.saveSmallBtn} onPress={handleSaveOwnerPhone}>
                    <Text style={styles.saveSmallBtnText}>Save</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto-Send Bill SMS on Paid</Text>
                  <Text style={styles.toggleSub}>
                    Sends itemized bill SMS automatically when a customer number is entered
                  </Text>
                </View>
                <Switch
                  value={config.autoInvoiceOnPaid}
                  onValueChange={(v) => handleToggle('autoInvoiceOnPaid', v)}
                  disabled={!canManage || !isAndroid}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto Low-Stock Owner SMS</Text>
                  <Text style={styles.toggleSub}>
                    Alerts owner when sold items drop to reorder threshold (12h cooldown)
                  </Text>
                </View>
                <Switch
                  value={config.autoLowStockAlert}
                  onValueChange={(v) => handleToggle('autoLowStockAlert', v)}
                  disabled={!canManage || !isAndroid}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Auto Day-End Z-Report SMS</Text>
                  <Text style={styles.toggleSub}>
                    Sends Cash, UPI, Profit & drawer variance SMS when closing register
                  </Text>
                </View>
                <Switch
                  value={config.autoZReportDaily}
                  onValueChange={(v) => handleToggle('autoZReportDaily', v)}
                  disabled={!canManage || !isAndroid}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.toggleRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.toggleTitle}>Hold / Udhaar Bill Reminders</Text>
                  <Text style={styles.toggleSub}>
                    Allow automated payment reminder SMS for pending Hold orders
                  </Text>
                </View>
                <Switch
                  value={config.autoHoldOrderReminder}
                  onValueChange={(v) => handleToggle('autoHoldOrderReminder', v)}
                  disabled={!canManage || !isAndroid}
                  trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* Recent SMS Outbox Log */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>Recent SIM SMS Log ({logs.length})</Text>
              {logs.length === 0 ? (
                <Text style={styles.helperText}>
                  No SIM SMS dispatched yet. Grant permission and tap Send Test SMS above to verify.
                </Text>
              ) : (
                logs.slice(0, 15).map((item) => (
                  <View key={item.id} style={styles.logRow}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.logTypeBadge}>{item.triggerType}</Text>
                        <Text style={styles.logRecipient}>{item.recipient}</Text>
                      </View>
                      <Text style={styles.logPreview} numberOfLines={1}>
                        {item.message.replace(/\n+/g, ' · ')}
                      </Text>
                      {item.error ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <AlertCircleIcon size={11} color="#EF4444" />
                          <Text style={styles.logError}>{item.error}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text
                        style={[
                          styles.logStatus,
                          { color: item.status === 'SENT' ? '#10B981' : '#EF4444' },
                        ]}
                      >
                        {item.status}
                      </Text>
                      {item.status === 'FAILED' && canManage && (
                        <TouchableOpacity onPress={() => handleRetryLog(item)} style={styles.retryBtn}>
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
    smsBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#2563EB',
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
    actionsRow: {
      marginTop: 12,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#2563EB',
      borderRadius: 10,
      paddingVertical: 11,
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    sectionHeading: {
      fontSize: 13.5,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : '#0F172A',
      marginBottom: 8,
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#CBD5E1' : '#334155',
      marginBottom: 6,
    },
    ownerPhoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10,
    },
    phoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#CBD5E1',
      backgroundColor: isDark ? '#0F1117' : '#FFFFFF',
      borderRadius: 10,
      paddingHorizontal: 10,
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
    planNameLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#94A3B8' : '#64748B',
      marginTop: -4,
    },
    quotaPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    quotaPillGreen: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5',
    },
    quotaPillAmber: {
      backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7',
    },
    quotaPillRed: {
      backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEE2E2',
    },
    quotaPillText: {
      fontSize: 11.5,
      fontWeight: '800',
    },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: isDark ? '#252A36' : '#E2E8F0',
      marginTop: 12,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 4,
    },
    pausedTodayBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 12,
      padding: 10,
      borderRadius: 10,
      backgroundColor: isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB',
      borderWidth: 1,
      borderColor: isDark ? '#78350F' : '#FDE68A',
    },
    pausedTodayTitle: {
      fontSize: 12.5,
      fontWeight: '800',
      color: '#D97706',
    },
    resumeBtn: {
      backgroundColor: '#10B981',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 8,
    },
    resumeBtnText: {
      color: '#FFFFFF',
      fontSize: 11.5,
      fontWeight: '800',
    },
    pauseTodayBtn: {
      marginTop: 12,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#CBD5E1',
      backgroundColor: isDark ? '#1B1F2A' : '#F8FAFC',
      alignItems: 'center',
    },
    pauseTodayBtnWarn: {
      borderColor: '#F59E0B',
      backgroundColor: isDark ? 'rgba(245,158,11,0.10)' : '#FFFBEB',
    },
    pauseTodayBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: isDark ? '#E2E8F0' : '#334155',
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 10,
    },
    presetChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: isDark ? '#202430' : '#F1F5F9',
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#E2E8F0',
    },
    presetChipActive: {
      backgroundColor: '#2563EB',
      borderColor: '#2563EB',
    },
    presetChipText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: isDark ? '#CBD5E1' : '#334155',
    },
    presetChipTextActive: {
      color: '#FFFFFF',
    },
    customPlanRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
    },
    miniLabel: {
      fontSize: 9.5,
      fontWeight: '700',
      color: isDark ? '#94A3B8' : '#64748B',
      marginBottom: 4,
    },
    miniInput: {
      height: 36,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#CBD5E1',
      backgroundColor: isDark ? '#0F1117' : '#FFFFFF',
      paddingHorizontal: 10,
      fontSize: 13,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#0F172A',
    },
    saveMiniBtn: {
      height: 36,
      paddingHorizontal: 12,
      borderRadius: 8,
      backgroundColor: '#0F172A',
      justifyContent: 'center',
      alignItems: 'center',
    },
    stepBtn: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: isDark ? '#202430' : '#F1F5F9',
      borderWidth: 1,
      borderColor: isDark ? '#2E3444' : '#CBD5E1',
    },
    stepBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#E2E8F0' : '#334155',
    },
  });
