import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  SafeAreaView,
  Alert,
  Vibration,
  ActivityIndicator,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { Order, Product } from '../types';
import { ZReportService, ZReportSummary } from '../services/zReportService';
import { ThermalPrinterService } from '../services/thermalPrinterService';
import {
  CloseIcon,
  WhatsAppIcon,
  PrinterIcon,
  FileTextIcon,
  LockIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ClockIcon,
  BanknoteIcon,
  QrCodeIcon,
  ReceiptIcon,
  SparklesIcon,
  ArrowRightIcon,
} from './Icons';

interface DayEndClosingModalProps {
  visible: boolean;
  onClose: () => void;
  orders: Order[];
  products: Product[];
  organization?: any | null;
  userProfile?: any | null;
  onRegisterClosed?: (report: ZReportSummary) => void;
  isDarkMode?: boolean;
}

export function DayEndClosingModal({
  visible,
  onClose,
  orders,
  products,
  organization,
  userProfile,
  onRegisterClosed,
  isDarkMode = false,
}: DayEndClosingModalProps) {
  const [activeTab, setActiveTab] = useState<'CLOSING' | 'HISTORY'>('CLOSING');

  const bg = isDarkMode ? '#0B0D13' : '#F8F9FA';
  const headerBg = isDarkMode ? '#12141A' : '#FFFFFF';
  const cardBg = isDarkMode ? '#16181F' : '#FFFFFF';
  const borderColor = isDarkMode ? '#2A2E39' : '#E5E7EB';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#111827';
  const textSecondary = isDarkMode ? '#94A3B8' : '#6B7280';
  const inputBg = isDarkMode ? '#20232B' : '#F9FAFB';
  const subBg = isDarkMode ? '#20232B' : '#F1F3F5';

  // Input states
  const [openingFloatText, setOpeningFloatText] = useState('1000');
  const [countedCashText, setCountedCashText] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm');

  // Async action flags
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // History state
  const [historyReports, setHistoryReports] = useState<ZReportSummary[]>([]);
  const [selectedHistory, setSelectedHistory] = useState<ZReportSummary | null>(null);

  // Computed Z-Report state
  const [report, setReport] = useState<ZReportSummary | null>(null);

  useEffect(() => {
    if (visible) {
      // Pre-fill owner phone from organization or current user
      const defaultPhone =
        organization?.phone ||
        userProfile?.phone ||
        '9876543210';
      setOwnerPhone(defaultPhone);

      // Load past Z-Reports history
      loadHistory();
    }
  }, [visible, organization, userProfile]);

  const loadHistory = async () => {
    const list = await ZReportService.loadZReportHistory();
    setHistoryReports(list);
  };

  // Re-compute Z-Report whenever orders, products, float, or counted cash changes
  useEffect(() => {
    if (!visible) return;

    const floatVal = parseFloat(openingFloatText) || 0;
    const countedVal = countedCashText.trim() ? parseFloat(countedCashText) : undefined;
    const closedByName = userProfile?.name || organization?.businessName || 'Admin';

    const computed = ZReportService.computeZReport(orders, products, {
      openingFloat: floatVal,
      countedCash: countedVal,
      closingNotes,
      closedBy: closedByName,
    });

    setReport(computed);

    // If counted cash wasn't typed yet, initialize it with the expected cash
    if (!countedCashText) {
      setCountedCashText(computed.expectedCash.toFixed(2));
    }
  }, [visible, orders, products, openingFloatText, countedCashText, closingNotes, userProfile]);

  if (!visible || !report) return null;

  const activeReportToDisplay = selectedHistory || report;

  // Handlers
  const handleSendWhatsApp = async () => {
    if (!ownerPhone.trim()) {
      Alert.alert('Phone Required', 'Please enter a valid WhatsApp number for the owner.');
      return;
    }
    setIsSendingWhatsApp(true);
    try {
      await ZReportService.sendZReportToWhatsApp(ownerPhone, activeReportToDisplay, organization);
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      await ZReportService.shareZReportPdf(activeReportToDisplay, organization);
    } catch (err: any) {
      Alert.alert('PDF Export Error', err.message || 'Could not export PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintSlip = async () => {
    setIsPrinting(true);
    try {
      const res = await ThermalPrinterService.printZReport(activeReportToDisplay, organization, paperWidth);
      if (res.success) {
        Alert.alert('Z-Report Printed', res.message);
      } else {
        Alert.alert('Print Notice', res.message);
      }
    } finally {
      setIsPrinting(false);
    }
  };

  const handleConfirmCloseRegister = async () => {
    Alert.alert(
      'Confirm Register Closing',
      `Close the register for ${report.dateDisplay}?\n\n• Gross Revenue: ₹${report.totalRevenue.toFixed(2)}\n• Cash in Drawer: ₹${report.cashSales.toFixed(2)}\n• UPI Collected: ₹${report.upiSales.toFixed(2)}\n• Counted Variance: ${report.cashVariance === 0 ? '₹0.00 (Balanced)' : (report.cashVariance > 0 ? '+₹' : '-₹') + Math.abs(report.cashVariance).toFixed(2)}\n\nThis will lock today's fiscal record.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm & Close Till',
          style: 'default',
          onPress: async () => {
            setIsSaving(true);
            try {
              Vibration.vibrate([0, 80, 50, 80]);
              await ZReportService.saveZReport(report);
              await loadHistory();
              if (onRegisterClosed) {
                onRegisterClosed(report);
              }
              Alert.alert('Register Closed', `Day-end Z-Report for ${report.dateDisplay} is locked and saved.`);
            } finally {
              setIsSaving(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: bg }]}>
        {/* Header Bar */}
        <View style={[styles.headerBar, { backgroundColor: headerBg, borderBottomColor: borderColor }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.headerIconCircle, { backgroundColor: subBg }]}>
              <ReceiptIcon size={20} color={isDarkMode ? '#FFFFFF' : '#000000'} />
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: textPrimary }]}>DAY-END CLOSING HISAB</Text>
              <Text style={[styles.headerSubtitle, { color: textSecondary }]}>
                End-of-Day Z-Report • Daily Cash & Bank Settlement
              </Text>
            </View>
          </View>
          <TouchableOpacity style={[styles.closeBtn, { backgroundColor: subBg }]} onPress={onClose} activeOpacity={0.7}>
            <CloseIcon size={20} color={isDarkMode ? '#FFFFFF' : '#000000'} />
          </TouchableOpacity>
        </View>

        {/* Tab Switcher: Today's Closing vs Historical Z-Reports */}
        <View style={[styles.tabBar, { backgroundColor: subBg, borderColor }]}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'CLOSING' && styles.tabBtnActive, isDarkMode && activeTab === 'CLOSING' && { backgroundColor: '#FFFFFF' }]}
            onPress={() => {
              setActiveTab('CLOSING');
              setSelectedHistory(null);
            }}
            activeOpacity={0.8}
          >
            <ClockIcon size={14} color={activeTab === 'CLOSING' ? (isDarkMode ? '#000000' : '#000000') : textSecondary} strokeWidth={2.2} />
            <Text style={[styles.tabBtnText, { color: textSecondary }, activeTab === 'CLOSING' && styles.tabBtnTextActive, isDarkMode && activeTab === 'CLOSING' && { color: '#0F1115' }]}>
              Today's Hisab ({report.dateDisplay})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'HISTORY' && styles.tabBtnActive, isDarkMode && activeTab === 'HISTORY' && { backgroundColor: '#FFFFFF' }]}
            onPress={() => setActiveTab('HISTORY')}
            activeOpacity={0.8}
          >
            <ReceiptIcon size={14} color={activeTab === 'HISTORY' ? (isDarkMode ? '#000000' : '#000000') : textSecondary} strokeWidth={2.2} />
            <Text style={[styles.tabBtnText, { color: textSecondary }, activeTab === 'HISTORY' && styles.tabBtnTextActive, isDarkMode && activeTab === 'HISTORY' && { color: '#0F1115' }]}>
              Past Closures ({historyReports.length})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'HISTORY' ? (
          /* ===================== HISTORICAL Z-REPORTS ===================== */
          <ScrollView style={styles.contentScroll} contentContainerStyle={styles.scrollContent}>
            {selectedHistory ? (
              <View style={styles.historyDetailCard}>
                <TouchableOpacity
                  style={styles.backToHistoryBtn}
                  onPress={() => setSelectedHistory(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.backToHistoryText}>← Back to All Past Closures</Text>
                </TouchableOpacity>

                <View style={styles.lockedBadge}>
                  <LockIcon size={14} color="#10B981" />
                  <Text style={styles.lockedText}>LOCKED RECORD: #{selectedHistory.id}</Text>
                </View>

                {/* Render the selected past report metrics */}
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>GROSS REVENUE</Text>
                    <Text style={styles.kpiValue}>₹{selectedHistory.totalRevenue.toFixed(2)}</Text>
                    <Text style={styles.kpiSub}>{selectedHistory.totalInvoices} Bills Paid</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>CASH COLLECTED</Text>
                    <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                      ₹{selectedHistory.cashSales.toFixed(2)}
                    </Text>
                    <Text style={styles.kpiSub}>Counted: ₹{selectedHistory.countedCash.toFixed(2)}</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>UPI COLLECTED</Text>
                    <Text style={[styles.kpiValue, { color: '#38BDF8' }]}>
                      ₹{selectedHistory.upiSales.toFixed(2)}
                    </Text>
                    <Text style={styles.kpiSub}>In Bank</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>EST. PROFIT</Text>
                    <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                      ₹{selectedHistory.estimatedProfit.toFixed(2)}
                    </Text>
                    <Text style={styles.kpiSub}>{selectedHistory.profitMargin.toFixed(1)}% Margin</Text>
                  </View>
                </View>

                {/* Actions for this past report */}
                <View style={styles.actionsContainer}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.waBtn]}
                    onPress={handleSendWhatsApp}
                    activeOpacity={0.8}
                  >
                    <WhatsAppIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Send to WhatsApp</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.pdfBtn]}
                    onPress={handleExportPdf}
                    activeOpacity={0.8}
                  >
                    <FileTextIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Export PDF</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.printBtn]}
                    onPress={handlePrintSlip}
                    activeOpacity={0.8}
                  >
                    <PrinterIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Thermal Print</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : historyReports.length === 0 ? (
              <View style={styles.emptyHistoryCard}>
                <ClockIcon size={40} color="#64748B" />
                <Text style={styles.emptyHistoryTitle}>No Past Closures Yet</Text>
                <Text style={styles.emptyHistoryDesc}>
                  When you tap "Confirm & Close Till" at night, each daily Z-Report is archived here permanently.
                </Text>
              </View>
            ) : (
              historyReports.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.historyCard}
                  onPress={() => setSelectedHistory(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.historyCardTop}>
                    <View>
                      <Text style={styles.historyDate}>{item.dateDisplay}</Text>
                      <Text style={styles.historyTime}>
                        Closed at {new Date(item.closedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} by {item.closedBy}
                      </Text>
                    </View>
                    <View style={styles.historyRevenuePill}>
                      <Text style={styles.historyRevenueText}>₹{item.totalRevenue.toFixed(2)}</Text>
                    </View>
                  </View>

                  <View style={styles.historyCardBreakdown}>
                    <Text style={styles.historyBreakdownItem}>💵 Cash: ₹{item.cashSales.toFixed(2)}</Text>
                    <Text style={styles.historyBreakdownItem}>📲 UPI: ₹{item.upiSales.toFixed(2)}</Text>
                    <Text style={styles.historyBreakdownItem}>💎 Profit: ₹{item.estimatedProfit.toFixed(2)}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        ) : (
          /* ===================== TODAY'S CLOSING VIEW ===================== */
          <ScrollView style={styles.contentScroll} contentContainerStyle={styles.scrollContent}>
            {/* 4 Obsidian Gold KPI Summary Cards */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.kpiHeaderRow}>
                  <BanknoteIcon size={16} color="#10B981" />
                  <Text style={[styles.kpiLabel, { color: textSecondary }]}>CASH IN DRAWER</Text>
                </View>
                <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                  ₹{report.cashSales.toFixed(2)}
                </Text>
                <Text style={[styles.kpiSub, { color: textSecondary }]}>From today's cash & split bills</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.kpiHeaderRow}>
                  <QrCodeIcon size={16} color="#2563EB" />
                  <Text style={[styles.kpiLabel, { color: textSecondary }]}>UPI IN BANK</Text>
                </View>
                <Text style={[styles.kpiValue, { color: textPrimary }]}>
                  ₹{report.upiSales.toFixed(2)}
                </Text>
                <Text style={[styles.kpiSub, { color: textSecondary }]}>Direct account credits</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.kpiHeaderRow}>
                  <ReceiptIcon size={16} color="#6366F1" />
                  <Text style={[styles.kpiLabel, { color: textSecondary }]}>GROSS SALES</Text>
                </View>
                <Text style={[styles.kpiValue, { color: textPrimary }]}>₹{report.totalRevenue.toFixed(2)}</Text>
                <Text style={[styles.kpiSub, { color: textSecondary }]}>{report.totalInvoices} completed bills</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.kpiHeaderRow}>
                  <SparklesIcon size={16} color="#10B981" />
                  <Text style={[styles.kpiLabel, { color: textSecondary }]}>TOTAL PROFIT</Text>
                </View>
                <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                  ₹{report.estimatedProfit.toFixed(2)}
                </Text>
                <Text style={[styles.kpiSub, { color: textSecondary }]}>{report.profitMargin.toFixed(1)}% gross margin</Text>
              </View>
            </View>

            {/* Cancelled Bills Callout Banner */}
            <View style={[styles.cancelledBanner, isDarkMode && { backgroundColor: '#201618', borderColor: '#451A1A' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AlertCircleIcon size={18} color="#EF4444" />
                <Text style={styles.cancelledTitle}>
                  {report.cancelledInvoices === 0
                    ? '0 Cancelled Bills Today'
                    : `${report.cancelledInvoices} Cancelled Bills (₹${report.cancelledAmount.toFixed(2)})`}
                </Text>
              </View>
              <Text style={[styles.cancelledSub, isDarkMode && { color: '#FCA5A5' }]}>
                {report.cancelledInvoices === 0
                  ? 'Zero voided transactions recorded.'
                  : 'Items were automatically returned back to inventory stock.'}
              </Text>
            </View>

            {/* Physical Cash Drawer Tally & Reconciliation */}
            <View style={[styles.sectionCard, { backgroundColor: cardBg, borderColor }]}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: textPrimary }]}>Physical Cash Drawer Tally</Text>
                <View style={[styles.varianceBadge, report.cashVariance === 0 ? styles.varianceBalanced : report.cashVariance > 0 ? styles.varianceSurplus : styles.varianceShortage]}>
                  <Text style={[styles.varianceText, report.cashVariance === 0 ? styles.varianceTextBalanced : report.cashVariance > 0 ? styles.varianceTextSurplus : styles.varianceTextShortage]}>
                    {report.cashVariance === 0
                      ? 'Balanced (₹0.00)'
                      : report.cashVariance > 0
                      ? `Surplus +₹${report.cashVariance.toFixed(2)}`
                      : `Shortage -₹${Math.abs(report.cashVariance).toFixed(2)}`}
                  </Text>
                </View>
              </View>

              <Text style={[styles.sectionSubtitle, { color: textSecondary }]}>
                Count physical cash in the register to reconcile expected vs actual cash.
              </Text>

              <View style={styles.tallyInputsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputFieldLabel, { color: textSecondary }]}>Morning Cash Float (₹)</Text>
                  <TextInput
                    style={[styles.tallyInput, { backgroundColor: inputBg, borderColor, color: textPrimary }]}
                    value={openingFloatText}
                    onChangeText={setOpeningFloatText}
                    keyboardType="numeric"
                    placeholder="1000"
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.inputFieldHint}>Starting change in drawer</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputFieldLabel, { color: textSecondary }]}>Counted Cash in Drawer (₹)</Text>
                  <TextInput
                    style={[styles.tallyInput, styles.tallyInputCounted, { backgroundColor: inputBg, color: textPrimary }]}
                    value={countedCashText}
                    onChangeText={setCountedCashText}
                    keyboardType="numeric"
                    placeholder={report.expectedCash.toFixed(2)}
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.inputFieldHint}>Expected: ₹{report.expectedCash.toFixed(2)}</Text>
                </View>
              </View>
            </View>

            {/* Top Selling Products Today */}
            <View style={[styles.sectionCard, { backgroundColor: cardBg, borderColor }]}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>Top Selling Products Today</Text>
              <Text style={[styles.sectionSubtitle, { color: textSecondary }]}>Highest volume movers across today's bills</Text>

              {report.topSellingProducts.length > 0 ? (
                report.topSellingProducts.map((p, idx) => (
                  <View key={idx} style={[styles.productRow, { borderBottomColor: borderColor }]}>
                    <View style={[styles.productRank, { backgroundColor: subBg }]}>
                      <Text style={[styles.rankNum, { color: textPrimary }]}>#{idx + 1}</Text>
                    </View>
                    <View style={styles.productInfo}>
                      <Text style={[styles.productName, { color: textPrimary }]}>{p.name}</Text>
                      <Text style={[styles.productQty, { color: textSecondary }]}>{p.quantity} units sold</Text>
                    </View>
                    <Text style={[styles.productRevenue, { color: textPrimary }]}>₹{p.revenue.toFixed(2)}</Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.noProductsText, { color: textSecondary }]}>No sales recorded for this date yet.</Text>
              )}
            </View>

            {/* Cashier Notes */}
            <View style={[styles.sectionCard, { backgroundColor: cardBg, borderColor }]}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>Cashier Closing Notes (Optional)</Text>
              <TextInput
                style={[styles.notesInput, { backgroundColor: inputBg, borderColor, color: textPrimary }]}
                placeholder="e.g., Shortage of ₹50 due to round-off; Supplier delivery received at 4 PM"
                placeholderTextColor="#64748B"
                value={closingNotes}
                onChangeText={setClosingNotes}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Destination WhatsApp & Thermal Settings */}
            <View style={[styles.sectionCard, { backgroundColor: cardBg, borderColor }]}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>Owner WhatsApp & Printer Format</Text>

              <View style={styles.ownerPhoneRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputFieldLabel}>Owner WhatsApp Number</Text>
                  <TextInput
                    style={styles.ownerPhoneInput}
                    value={ownerPhone}
                    onChangeText={setOwnerPhone}
                    keyboardType="phone-pad"
                    placeholder="9876543210"
                    placeholderTextColor="#64748B"
                  />
                </View>

                <View>
                  <Text style={styles.inputFieldLabel}>Slip Width</Text>
                  <View style={styles.paperWidthPills}>
                    <TouchableOpacity
                      style={[styles.widthPill, paperWidth === '58mm' && styles.widthPillActive]}
                      onPress={() => setPaperWidth('58mm')}
                    >
                      <Text style={[styles.widthPillText, paperWidth === '58mm' && styles.widthPillTextActive]}>
                        58mm
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.widthPill, paperWidth === '80mm' && styles.widthPillActive]}
                      onPress={() => setPaperWidth('80mm')}
                    >
                      <Text style={[styles.widthPillText, paperWidth === '80mm' && styles.widthPillTextActive]}>
                        80mm
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            {/* 3-Way Sharing & Dispatch Actions */}
            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.waBtn]}
                onPress={handleSendWhatsApp}
                activeOpacity={0.8}
                disabled={isSendingWhatsApp}
              >
                {isSendingWhatsApp ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <WhatsAppIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Send to WhatsApp</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.pdfBtn]}
                onPress={handleExportPdf}
                activeOpacity={0.8}
                disabled={isExportingPdf}
              >
                {isExportingPdf ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <FileTextIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Export PDF</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.printBtn]}
                onPress={handlePrintSlip}
                activeOpacity={0.8}
                disabled={isPrinting}
              >
                {isPrinting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <PrinterIcon size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Thermal Print</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Master Lock Action */}
            <TouchableOpacity
              style={[styles.lockRegisterBtn, isSaving && { opacity: 0.7 }]}
              onPress={handleConfirmCloseRegister}
              activeOpacity={0.8}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <LockIcon size={18} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={styles.lockRegisterText}>Confirm & Lock Register for Today</Text>
                  <ArrowRightIcon size={16} color="#FFFFFF" strokeWidth={2.5} />
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 4 : 0,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#111827',
    letterSpacing: 0.6,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F5',
    padding: 4,
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  tabBtnTextActive: {
    color: '#111827',
  },
  contentScroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    width: (Dimensions.get('window').width - 38) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
    marginVertical: 2,
  },
  kpiSub: {
    fontSize: 10,
    color: '#9CA3AF',
  },
  cancelledBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginBottom: 12,
  },
  cancelledTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#DC2626',
  },
  cancelledSub: {
    fontSize: 11,
    color: '#991B1B',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 12,
  },
  varianceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  varianceBalanced: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  varianceSurplus: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  varianceShortage: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  varianceText: {
    fontSize: 11,
    fontWeight: '800',
  },
  varianceTextBalanced: {
    color: '#065F46',
  },
  varianceTextSurplus: {
    color: '#065F46',
  },
  varianceTextShortage: {
    color: '#DC2626',
  },
  tallyInputsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
  },
  inputFieldHint: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 2,
  },
  tallyInput: {
    backgroundColor: '#F8FAFC',
    color: '#111827',
    fontSize: 14,
    fontWeight: '700',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tallyInputCounted: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
    color: '#065F46',
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  productRank: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  rankNum: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10B981',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  productQty: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 1,
  },
  productRevenue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111827',
  },
  noProductsText: {
    fontSize: 12,
    color: '#9CA3AF',
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  notesInput: {
    backgroundColor: '#F8FAFC',
    color: '#111827',
    fontSize: 12,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    textAlignVertical: 'top',
  },
  ownerPhoneRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-end',
  },
  ownerPhoneInput: {
    backgroundColor: '#F8FAFC',
    color: '#111827',
    fontSize: 13,
    fontWeight: '600',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  paperWidthPills: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F5',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  widthPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  widthPillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
  },
  widthPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  widthPillTextActive: {
    color: '#111827',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  waBtn: {
    backgroundColor: '#10B981',
  },
  pdfBtn: {
    backgroundColor: '#0F1115',
  },
  printBtn: {
    backgroundColor: '#374151',
  },
  lockRegisterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F1115',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  lockRegisterText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  historyCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  historyTime: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 1,
  },
  historyRevenuePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  historyRevenueText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#065F46',
  },
  historyCardBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  historyBreakdownItem: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600',
  },
  historyDetailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  backToHistoryBtn: {
    marginBottom: 12,
  },
  backToHistoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  lockedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  emptyHistoryCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 20,
  },
  emptyHistoryTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginTop: 12,
    marginBottom: 6,
  },
  emptyHistoryDesc: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
});
