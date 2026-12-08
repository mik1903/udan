import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Alert,
} from 'react-native';
import {
  CloseIcon,
  WhatsAppIcon,
  SmartphoneIcon,
  ReceiptIcon,
  RefreshIcon,
  CheckCircleIcon,
  EditIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { MessageTemplatesConfig, Order } from '../types';
import {
  MessageTemplateService,
  TemplateChannel,
  TEMPLATE_VARIABLE_CHIPS,
  DEFAULT_WHATSAPP_INVOICE_TEMPLATE,
  DEFAULT_SMS_INVOICE_TEMPLATE,
  DEFAULT_HOLD_REMINDER_TEMPLATE,
  buildSamplePreviewOrder,
} from '../services/messageTemplateService';

interface MessageTemplatesModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  organization?: any | null;
  sampleOrder?: Order | null;
  initialChannel?: TemplateChannel;
  onClose: () => void;
  onSaveTemplates?: (templates: MessageTemplatesConfig) => Promise<void> | void;
}

export function MessageTemplatesModal({
  visible,
  isDarkMode = false,
  organization,
  sampleOrder,
  initialChannel = 'whatsapp',
  onClose,
  onSaveTemplates,
}: MessageTemplatesModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [activeChannel, setActiveChannel] = useState<TemplateChannel>(initialChannel);
  const [whatsappTemplate, setWhatsappTemplate] = useState<string>(DEFAULT_WHATSAPP_INVOICE_TEMPLATE);
  const [smsTemplate, setSmsTemplate] = useState<string>(DEFAULT_SMS_INVOICE_TEMPLATE);
  const [holdTemplate, setHoldTemplate] = useState<string>(DEFAULT_HOLD_REMINDER_TEMPLATE);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const hasSelectionRef = useRef<boolean>(false);

  useEffect(() => {
    if (visible) {
      setActiveChannel(initialChannel);
      setNotice(null);
      hasSelectionRef.current = false;
      MessageTemplateService.loadTemplates(
        organization?.id,
        organization?.featureDefaults?.messageTemplates
      ).then((cfg) => {
        setWhatsappTemplate(cfg.whatsappInvoiceTemplate);
        setSmsTemplate(cfg.smsInvoiceTemplate);
        setHoldTemplate(cfg.holdReminderTemplate);
      });
    }
  }, [visible, initialChannel, organization?.id, organization?.featureDefaults?.messageTemplates]);

  const activeText =
    activeChannel === 'whatsapp'
      ? whatsappTemplate
      : activeChannel === 'sms'
        ? smsTemplate
        : holdTemplate;

  const setActiveText = (val: string) => {
    if (activeChannel === 'whatsapp') setWhatsappTemplate(val);
    else if (activeChannel === 'sms') setSmsTemplate(val);
    else setHoldTemplate(val);
  };

  const handleInsertToken = (token: string) => {
    const current = activeText;
    if (hasSelectionRef.current) {
      const { start, end } = selectionRef.current;
      const safeStart = Math.max(0, Math.min(start, current.length));
      const safeEnd = Math.max(safeStart, Math.min(end, current.length));
      const next = current.slice(0, safeStart) + token + current.slice(safeEnd);
      const nextPos = safeStart + token.length;
      selectionRef.current = { start: nextPos, end: nextPos };
      setActiveText(next);
    } else {
      const sep = current.length > 0 && !current.endsWith('\n') && !current.endsWith(' ') ? ' ' : '';
      setActiveText(current + sep + token);
    }
  };

  const previewOrder = useMemo(() => buildSamplePreviewOrder(sampleOrder), [sampleOrder]);

  const livePreview = useMemo(() => {
    if (activeChannel === 'whatsapp') {
      return MessageTemplateService.renderWhatsAppInvoice(previewOrder, organization, whatsappTemplate);
    }
    if (activeChannel === 'sms') {
      return MessageTemplateService.renderSmsInvoice(previewOrder, organization, smsTemplate);
    }
    return MessageTemplateService.renderHoldReminder(previewOrder, organization, holdTemplate);
  }, [activeChannel, previewOrder, organization, whatsappTemplate, smsTemplate, holdTemplate]);

  const smsSegments = Math.max(1, Math.ceil(livePreview.length / 160));

  const isCurrentDefault =
    activeChannel === 'whatsapp'
      ? whatsappTemplate.trim() === DEFAULT_WHATSAPP_INVOICE_TEMPLATE.trim()
      : activeChannel === 'sms'
        ? smsTemplate.trim() === DEFAULT_SMS_INVOICE_TEMPLATE.trim()
        : holdTemplate.trim() === DEFAULT_HOLD_REMINDER_TEMPLATE.trim();

  const handleResetCurrent = () => {
    Alert.alert(
      'Reset Template?',
      'Restore this message template back to the default Udan format?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            if (activeChannel === 'whatsapp') setWhatsappTemplate(DEFAULT_WHATSAPP_INVOICE_TEMPLATE);
            else if (activeChannel === 'sms') setSmsTemplate(DEFAULT_SMS_INVOICE_TEMPLATE);
            else setHoldTemplate(DEFAULT_HOLD_REMINDER_TEMPLATE);
            setNotice('Restored default template. Tap Save to apply.');
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    if (!whatsappTemplate.trim() || !smsTemplate.trim() || !holdTemplate.trim()) {
      Alert.alert('Empty Template', 'Message templates cannot be completely empty.');
      return;
    }

    setIsSaving(true);
    setNotice(null);
    try {
      const saved = await MessageTemplateService.saveTemplates(
        {
          whatsappInvoiceTemplate: whatsappTemplate,
          smsInvoiceTemplate: smsTemplate,
          holdReminderTemplate: holdTemplate,
        },
        organization?.id
      );
      if (onSaveTemplates) {
        await onSaveTemplates(saved);
      }
      setNotice('Templates saved! Future invoices will use this format.');
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save message templates.');
    } finally {
      setIsSaving(false);
    }
  };

  const availableChips = useMemo(
    () => TEMPLATE_VARIABLE_CHIPS.filter((c) => c.channels.includes(activeChannel)),
    [activeChannel]
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerBadge}>
                <EditIcon size={17} color="#FFFFFF" strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Invoice Message Templates</Text>
                <Text style={styles.subtitle}>
                  Customize the invoice messages sent to your customers
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={isDark ? '#94A3B8' : Colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Channel Tabs */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabPill, activeChannel === 'whatsapp' && styles.tabPillActiveWa]}
              onPress={() => {
                hasSelectionRef.current = false;
                setActiveChannel('whatsapp');
              }}
              activeOpacity={0.8}
            >
              <WhatsAppIcon
                size={14}
                color={activeChannel === 'whatsapp' ? '#FFFFFF' : '#25D366'}
              />
              <Text style={[styles.tabText, activeChannel === 'whatsapp' && styles.tabTextActive]}>
                WhatsApp Bill
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabPill, activeChannel === 'sms' && styles.tabPillActiveSms]}
              onPress={() => {
                hasSelectionRef.current = false;
                setActiveChannel('sms');
              }}
              activeOpacity={0.8}
            >
              <SmartphoneIcon
                size={14}
                color={activeChannel === 'sms' ? '#FFFFFF' : '#2563EB'}
              />
              <Text style={[styles.tabText, activeChannel === 'sms' && styles.tabTextActive]}>
                SIM SMS Bill
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabPill, activeChannel === 'hold' && styles.tabPillActiveHold]}
              onPress={() => {
                hasSelectionRef.current = false;
                setActiveChannel('hold');
              }}
              activeOpacity={0.8}
            >
              <ReceiptIcon
                size={14}
                color={activeChannel === 'hold' ? '#FFFFFF' : '#D97706'}
              />
              <Text style={[styles.tabText, activeChannel === 'hold' && styles.tabTextActive]}>
                Due Reminder
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            {notice ? (
              <View style={styles.noticeBanner}>
                <CheckCircleIcon size={14} color="#10B981" />
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}

            {/* Insert Placeholder Chips */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>TAP TO INSERT DYNAMIC FIELD</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipsScroll}
              >
                {availableChips.map((chip) => (
                  <TouchableOpacity
                    key={chip.token}
                    style={styles.varChip}
                    onPress={() => handleInsertToken(chip.token)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.varChipText}>+ {chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Template Text Editor */}
            <View style={styles.sectionBlock}>
              <View style={styles.editorHeaderRow}>
                <Text style={styles.sectionLabel}>MESSAGE TEMPLATE</Text>
                {!isCurrentDefault && (
                  <TouchableOpacity
                    style={styles.resetInlineBtn}
                    onPress={handleResetCurrent}
                    activeOpacity={0.75}
                  >
                    <RefreshIcon size={12} color="#EF4444" />
                    <Text style={styles.resetInlineText}>Reset Default</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                style={styles.templateInput}
                multiline
                textAlignVertical="top"
                value={activeText}
                onChangeText={setActiveText}
                onSelectionChange={(e) => {
                  selectionRef.current = e.nativeEvent.selection;
                  hasSelectionRef.current = true;
                }}
                placeholder="Enter your invoice message template..."
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
              />

              <Text style={styles.helperHint}>
                Keep {'{{variable}}'} placeholders intact so customer bill details fill in automatically.
              </Text>
            </View>

            {/* Live Preview */}
            <View style={styles.sectionBlock}>
              <View style={styles.editorHeaderRow}>
                <Text style={styles.sectionLabel}>
                  LIVE PREVIEW ({sampleOrder ? `BILL #${sampleOrder.orderNumber}` : 'SAMPLE BILL'})
                </Text>
                {(activeChannel === 'sms' || activeChannel === 'hold') && (
                  <Text
                    style={[
                      styles.charBadge,
                      smsSegments > 1 && { color: '#D97706' },
                    ]}
                  >
                    {livePreview.length} chars · {smsSegments} SMS {smsSegments === 1 ? 'part' : 'parts'}
                  </Text>
                )}
              </View>

              <View
                style={[
                  styles.previewBubble,
                  activeChannel === 'whatsapp' && styles.previewBubbleWa,
                ]}
              >
                <Text style={styles.previewText}>{livePreview}</Text>
              </View>
            </View>
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.75}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Template</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '92%',
      backgroundColor: isDark ? '#0F1117' : '#F8FAFC',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 24 : 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    headerBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#10B981',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 16.5,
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
    tabRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    tabPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 8,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    },
    tabPillActiveWa: {
      backgroundColor: '#059669',
      borderColor: '#059669',
    },
    tabPillActiveSms: {
      backgroundColor: '#2563EB',
      borderColor: '#2563EB',
    },
    tabPillActiveHold: {
      backgroundColor: '#D97706',
      borderColor: '#D97706',
    },
    tabText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: isDark ? '#CBD5E1' : '#334155',
    },
    tabTextActive: {
      color: '#FFFFFF',
    },
    noticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
      borderWidth: 1,
      borderColor: isDark ? '#065F46' : '#A7F3D0',
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginBottom: 10,
    },
    noticeText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#34D399' : '#065F46',
      flex: 1,
    },
    sectionBlock: {
      marginBottom: 14,
    },
    editorHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.4,
      color: isDark ? '#94A3B8' : '#64748B',
      marginBottom: 6,
    },
    chipsScroll: {
      gap: 7,
      paddingVertical: 2,
    },
    varChip: {
      backgroundColor: isDark ? '#1E2330' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2E3544' : '#CBD5E1',
      borderRadius: 16,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    varChipText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: isDark ? '#34D399' : '#0F172A',
    },
    resetInlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEE2E2',
      marginBottom: 4,
    },
    resetInlineText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: '#EF4444',
    },
    templateInput: {
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#CBD5E1',
      borderRadius: 12,
      padding: 12,
      minHeight: 165,
      maxHeight: 240,
      fontSize: 12.5,
      lineHeight: 18,
      color: isDark ? '#F8FAFC' : '#0F172A',
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
    helperHint: {
      fontSize: 10.5,
      color: isDark ? '#64748B' : '#64748B',
      marginTop: 5,
    },
    charBadge: {
      fontSize: 10.5,
      fontWeight: '700',
      color: isDark ? '#94A3B8' : '#475569',
      marginBottom: 4,
    },
    previewBubble: {
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E2E8F0',
      borderRadius: 14,
      padding: 12,
    },
    previewBubbleWa: {
      backgroundColor: isDark ? '#12261E' : '#ECFDF5',
      borderColor: isDark ? '#1E4635' : '#A7F3D0',
    },
    previewText: {
      fontSize: 12,
      lineHeight: 17.5,
      color: isDark ? '#E2E8F0' : '#1E293B',
    },
    footer: {
      flexDirection: 'row',
      gap: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: isDark ? '#20232B' : '#E2E8F0',
    },
    cancelBtn: {
      flex: 1,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? '#1E2330' : '#E2E8F0',
    },
    cancelBtnText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: isDark ? '#CBD5E1' : '#334155',
    },
    saveBtn: {
      flex: 2,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#10B981',
    },
    saveBtnText: {
      fontSize: 14,
      fontWeight: '800',
      color: '#FFFFFF',
    },
  });
