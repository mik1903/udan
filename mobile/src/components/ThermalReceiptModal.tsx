import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
  Clipboard,
  Platform,
} from 'react-native';
import { Order } from '../types';
import {
  CloseIcon,
  PrinterIcon,
  BluetoothIcon,
  CheckCircleIcon,
  ShareIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  SparklesIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import {
  ThermalPrinterService,
  BluetoothPrinterDevice,
} from '../services/thermalPrinterService';

interface ThermalReceiptModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  order: Order | null;
  organization?: any | null;
  paperWidth: '58mm' | '80mm';
  onSetPaperWidth: (width: '58mm' | '80mm') => void;
  autoPrintEnabled: boolean;
  onSetAutoPrint: (enabled: boolean) => void;
  onClose: () => void;
  onPrinted?: () => void;
}

export function ThermalReceiptModal({
  visible,
  isDarkMode = false,
  order,
  organization,
  paperWidth,
  onSetPaperWidth,
  autoPrintEnabled,
  onSetAutoPrint,
  onClose,
  onPrinted,
}: ThermalReceiptModalProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const [activePrinter, setActivePrinter] = useState<BluetoothPrinterDevice | null>(null);
  const [pairedList, setPairedList] = useState<BluetoothPrinterDevice[]>([]);
  const [showDevicePicker, setShowDevicePicker] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [copyNotice, setCopyNotice] = useState<boolean>(false);

  useEffect(() => {
    if (visible) {
      loadPrinterInfo();
    }
  }, [visible]);

  const loadPrinterInfo = async () => {
    const active = await ThermalPrinterService.getActivePrinter();
    const paired = await ThermalPrinterService.getPairedPrinters();
    setActivePrinter(active || paired[0] || null);
    setPairedList(paired);
  };

  if (!visible || !order) return null;

  const receiptSlipText = ThermalPrinterService.formatReceiptText(order, organization, paperWidth);

  const handleSelectPrinter = async (dev: BluetoothPrinterDevice) => {
    await ThermalPrinterService.setActivePrinter(dev);
    setActivePrinter(dev);
    setShowDevicePicker(false);
  };

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const res = await ThermalPrinterService.printOrder(order, organization, paperWidth);
      if (res.success) {
        if (onPrinted) onPrinted();
      }
    } catch (err: any) {
      Alert.alert('Print Error', err?.message || 'Failed to print receipt slip.');
    } finally {
      setIsPrinting(false);
    }
  };

  const handleTestPrint = async () => {
    const testText = ThermalPrinterService.generateTestSlip(paperWidth);
    Clipboard.setString(testText);
    setCopyNotice(true);
    setTimeout(() => setCopyNotice(false), 2500);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.dismissOverlay} onPress={onClose} activeOpacity={1} />

        <View style={styles.sheetContent}>
          {/* Top Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.printerIconCircle}>
                <PrinterIcon size={18} color="#FFFFFF" strokeWidth={2.4} />
              </View>
              <View>
                <Text style={styles.title}>Bluetooth Thermal Printer</Text>
                <Text style={styles.subTitle}>58mm / 80mm wireless paper slip</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Paper Width & Bluetooth Device Strip */}
          <View style={styles.topControlSection}>
            {/* 58mm / 80mm Segmented Tabs */}
            <View style={styles.widthSegmentedBox}>
              <TouchableOpacity
                style={[styles.widthTab, paperWidth === '58mm' && styles.widthTabActive]}
                onPress={() => onSetPaperWidth('58mm')}
                activeOpacity={0.8}
              >
                <Text style={[styles.widthTabText, paperWidth === '58mm' && styles.widthTabTextActive]}>
                  58mm (2" Mini)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.widthTab, paperWidth === '80mm' && styles.widthTabActive]}
                onPress={() => onSetPaperWidth('80mm')}
                activeOpacity={0.8}
              >
                <Text style={[styles.widthTabText, paperWidth === '80mm' && styles.widthTabTextActive]}>
                  80mm (3" Standard)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Connected Printer Status Bar */}
            <TouchableOpacity
              style={styles.deviceStatusBar}
              onPress={() => setShowDevicePicker(!showDevicePicker)}
              activeOpacity={0.75}
            >
              <View style={styles.deviceStatusLeft}>
                <BluetoothIcon size={16} color={activePrinter ? '#2563EB' : '#94A3B8'} />
                <View>
                  <Text style={styles.deviceName}>
                    {activePrinter ? activePrinter.name : 'No Bluetooth Printer Connected'}
                  </Text>
                  <Text style={styles.deviceMeta}>
                    {activePrinter ? 'Paired via Bluetooth • Ready to print' : 'Tap to select or pair printer'}
                  </Text>
                </View>
              </View>
              {showDevicePicker ? (
                <ChevronUpIcon size={16} color="#64748B" />
              ) : (
                <ChevronDownIcon size={16} color="#64748B" />
              )}
            </TouchableOpacity>

            {/* Bluetooth Device Picker Dropdown */}
            {showDevicePicker && (
              <View style={styles.deviceDropdown}>
                <Text style={styles.dropdownTitle}>PAIRED PRINTERS (TAP TO CONNECT):</Text>
                {pairedList.map((dev) => {
                  const isSelected = activePrinter?.id === dev.id;
                  return (
                    <TouchableOpacity
                      key={dev.id}
                      style={[styles.printerOptionRow, isSelected && styles.printerOptionRowActive]}
                      onPress={() => handleSelectPrinter(dev)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.optionLeft}>
                        <BluetoothIcon size={14} color={isSelected ? '#059669' : '#64748B'} />
                        <Text style={[styles.printerOptionName, isSelected && styles.printerOptionNameActive]}>
                          {dev.name}
                        </Text>
                      </View>
                      {isSelected ? <CheckCircleIcon size={14} color="#059669" /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Authentic Physical Thermal Receipt Preview Paper Slip */}
          <ScrollView style={styles.slipScrollArea} showsVerticalScrollIndicator={false}>
            <View style={styles.paperSlipOuter}>
              {/* Jagged / Perforated Top Edge */}
              <View style={styles.perforatedEdgeTop} />

              <View style={styles.paperSlipBody}>
                <View style={styles.paperWatermark}>
                  <Text style={styles.watermarkText}>
                    {paperWidth === '80mm' ? '80MM THERMAL SLIP' : '58MM THERMAL SLIP'}
                  </Text>
                </View>

                {/* Monospaced Receipt Content */}
                <Text style={styles.receiptMonoText}>{receiptSlipText}</Text>
              </View>

              {/* Jagged / Perforated Bottom Edge */}
              <View style={styles.perforatedEdgeBottom} />
            </View>

            {/* Auto-Print Toggle Card */}
            <View style={styles.autoPrintRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.autoPrintTitle}>Auto-Print on Checkout</Text>
                <Text style={styles.autoPrintSub}>
                  Instantly dispatch paper slip whenever a sale is completed
                </Text>
              </View>
              <Switch
                value={autoPrintEnabled}
                onValueChange={onSetAutoPrint}
                trackColor={{ false: '#E2E8F0', true: '#000000' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footerContainer}>
            <TouchableOpacity
              style={styles.printActionBtn}
              onPress={handlePrint}
              disabled={isPrinting}
              activeOpacity={0.85}
            >
              <PrinterIcon size={18} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.printActionBtnText}>
                {isPrinting ? 'Sending to Printer...' : `Print ${paperWidth} Paper Slip`}
              </Text>
            </TouchableOpacity>

            <View style={styles.secondaryActionsRow}>
              <TouchableOpacity
                style={styles.testSlipBtn}
                onPress={handleTestPrint}
                activeOpacity={0.7}
              >
                <Text style={styles.testSlipBtnText}>
                  {copyNotice ? 'Test Slip Copied!' : 'Copy Test Slip'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.doneBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissOverlay: {
    flex: 1,
  },
  sheetContent: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: Platform.OS === 'android' ? '86%' : '92%',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 12,
    overflow: 'hidden',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: isDark ? '#2E3544' : '#E5E7EB',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#20232B' : '#ECEFF2',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  printerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : Colors.black,
    letterSpacing: -0.3,
  },
  subTitle: {
    fontSize: 12,
    color: isDark ? '#94A3B8' : Colors.muted,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  topControlSection: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 8,
  },
  widthSegmentedBox: {
    flexDirection: 'row',
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    borderRadius: 12,
    padding: 3,
  },
  widthTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  widthTabActive: {
    backgroundColor: isDark ? '#FFFFFF' : '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  widthTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
  },
  widthTabTextActive: {
    color: isDark ? '#0F1115' : '#000000',
    fontWeight: '800',
  },
  deviceStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deviceStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  deviceName: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  deviceMeta: {
    fontSize: 10,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  deviceDropdown: {
    backgroundColor: isDark ? '#1E2433' : '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#CBD5E1',
    padding: 10,
    marginTop: 8,
  },
  dropdownTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#64748B',
    marginBottom: 6,
  },
  printerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  printerOptionRowActive: {
    backgroundColor: isDark ? '#132E20' : '#ECFDF5',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  printerOptionName: {
    fontSize: 12,
    color: isDark ? '#CBD5E1' : '#334155',
    fontWeight: '600',
  },
  printerOptionNameActive: {
    color: isDark ? '#34D399' : '#065F46',
    fontWeight: '800',
  },
  slipScrollArea: {
    flex: 1,
    backgroundColor: isDark ? '#0B0D13' : '#E2E8F0',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  paperSlipOuter: {
    backgroundColor: '#FFFFFC',
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#D1D5DB',
  },
  paperSlipInner: {
    padding: 14,
  },
  slipCenter: {
    alignItems: 'center',
    marginBottom: 6,
  },
  slipStoreName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  slipStoreSub: {
    fontSize: 9.5,
    color: '#475569',
    marginTop: 1,
    textAlign: 'center',
  },
  slipStoreGst: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000000',
    marginTop: 2,
    textAlign: 'center',
  },
  slipDottedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    borderStyle: 'dashed',
    marginVertical: 6,
  },
  slipMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 1,
  },
  slipMetaText: {
    fontSize: 9,
    color: '#475569',
  },
  slipTableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  slipTableHeadText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: 0.2,
  },
  slipItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 2,
  },
  slipItemLeft: {
    flex: 1,
    marginRight: 6,
  },
  slipItemName: {
    fontSize: 10,
    fontWeight: '700',
    color: '#000000',
  },
  slipItemSub: {
    fontSize: 8.5,
    color: '#64748B',
  },
  slipItemTotal: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000000',
  },
  slipTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  slipTotalLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#000000',
  },
  slipTotalVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#000000',
  },
  slipFooter: {
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 4,
  },
  slipThanksText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: 0.5,
  },
  slipPoweredText: {
    fontSize: 8,
    color: '#94A3B8',
    marginTop: 2,
  },
  perforatedEdgeTop: {
    height: 6,
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#E2E8F0',
    borderStyle: 'dashed',
  },
  paperSlipBody: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  paperWatermark: {
    alignItems: 'center',
    marginBottom: 8,
  },
  watermarkText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
  },
  receiptMonoText: {
    fontSize: 11,
    color: isDark ? '#FFFFFF' : '#111827',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    lineHeight: 16,
    letterSpacing: -0.2,
  },
  perforatedEdgeBottom: {
    height: 8,
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: isDark ? '#2A2E39' : '#E2E8F0',
    borderStyle: 'dashed',
  },
  autoPrintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? '#20232B' : '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#CBD5E1',
  },
  autoPrintTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  autoPrintSub: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 2,
  },
  footerContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#2A2E39' : '#F1F5F9',
    gap: 8,
  },
  printActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? '#FFFFFF' : '#000000',
    borderRadius: 14,
    height: 50,
    gap: 8,
    shadowColor: isDark ? '#FFFFFF' : '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  printActionBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: isDark ? '#0F1115' : '#FFFFFF',
    letterSpacing: 0.3,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  testSlipBtn: {
    paddingVertical: 6,
  },
  testSlipBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#60A5FA' : '#2563EB',
  },
  doneBtn: {
    paddingVertical: 6,
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
  },
  });
}
