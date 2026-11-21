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
}

export function DayEndClosingModal({
  visible,
  onClose,
  orders,
  products,
  organization,
  userProfile,
  onRegisterClosed,
}: DayEndClosingModalProps) {
  const [activeTab, setActiveTab] = useState<'CLOSING' | 'HISTORY'>('CLOSING');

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
      <SafeAreaView style={styles.container}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <View style={styles.headerLeft}>
            <View style={styles.headerIconCircle}>
              <ReceiptIcon size={20} color="#F8FAFC" />
            </View>
            <View>
              <Text style={styles.headerTitle}>DAY-END CLOSING HISAB</Text>
              <Text style={styles.headerSubtitle}>
                End-of-Day Z-Report • Daily Cash & Bank Settlement
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
            <CloseIcon size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Tab Switcher: Today's Closing vs Historical Z-Reports */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'CLOSING' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('CLOSING');
              setSelectedHistory(null);
            }}
            activeOpacity={0.8}
          >
            <ClockIcon size={14} color={activeTab === 'CLOSING' ? '#0F172A' : '#64748B'} strokeWidth={2.2} />
            <Text style={[styles.tabBtnText, activeTab === 'CLOSING' && styles.tabBtnTextActive]}>
              Today's Hisab ({report.dateDisplay})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'HISTORY' && styles.tabBtnActive]}
            onPress={() => setActiveTab('HISTORY')}
            activeOpacity={0.8}
          >
            <ReceiptIcon size={14} color={activeTab === 'HISTORY' ? '#0F172A' : '#64748B'} strokeWidth={2.2} />
            <Text style={[styles.tabBtnText, activeTab === 'HISTORY' && styles.tabBtnTextActive]}>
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
              <View style={styles.kpiCard}>
                <View style={styles.kpiHeaderRow}>
                  <BanknoteIcon size={16} color="#10B981" />
                  <Text style={styles.kpiLabel}>CASH IN DRAWER</Text>
                </View>
                <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                  ₹{report.cashSales.toFixed(2)}
                </Text>
                <Text style={styles.kpiSub}>From today's cash & split bills</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeaderRow}>
                  <QrCodeIcon size={16} color="#38BDF8" />
                  <Text style={styles.kpiLabel}>UPI IN BANK</Text>
                </View>
                <Text style={[styles.kpiValue, { color: '#38BDF8' }]}>
                  ₹{report.upiSales.toFixed(2)}
                </Text>
                <Text style={styles.kpiSub}>Direct account credits</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeaderRow}>
                  <ReceiptIcon size={16} color="#A78BFA" />
                  <Text style={styles.kpiLabel}>GROSS SALES</Text>
                </View>
                <Text style={styles.kpiValue}>₹{report.totalRevenue.toFixed(2)}</Text>
                <Text style={styles.kpiSub}>{report.totalInvoices} completed bills</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeaderRow}>
                  <SparklesIcon size={16} color="#10B981" />
                  <Text style={styles.kpiLabel}>TOTAL PROFIT</Text>
                </View>
                <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                  ₹{report.estimatedProfit.toFixed(2)}
                </Text>
                <Text style={styles.kpiSub}>{report.profitMargin.toFixed(1)}% gross margin</Text>
              </View>
            </View>

            {/* Cancelled Bills Callout Banner */}
            <View style={styles.cancelledBanner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AlertCircleIcon size={18} color="#EF4444" />
                <Text style={styles.cancelledTitle}>
                  {report.cancelledInvoices === 0
                    ? '0 Cancelled Bills Today'
                    : `${report.cancelledInvoices} Cancelled Bills (₹${report.cancelledAmount.toFixed(2)})`}
                </Text>
              </View>
              <Text style={styles.cancelledSub}>
                {report.cancelledInvoices === 0
                  ? 'Zero voided transactions recorded.'
                  : 'Items were automatically returned back to inventory stock.'}
              </Text>
            </View>

            {/* Physical Cash Drawer Tally & Reconciliation */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Physical Cash Drawer Tally</Text>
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

              <Text style={styles.sectionSubtitle}>
                Count physical cash in the register to reconcile expected vs actual cash.
              </Text>

              <View style={styles.tallyInputsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputFieldLabel}>Morning Cash Float (₹)</Text>
                  <TextInput
                    style={styles.tallyInput}
                    value={openingFloatText}
                    onChangeText={setOpeningFloatText}
                    keyboardType="numeric"
                    placeholder="1000"
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.inputFieldHint}>Starting change in drawer</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.inputFieldLabel}>Counted Cash in Drawer (₹)</Text>
                  <TextInput
                    style={[styles.tallyInput, styles.tallyInputCounted]}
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
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Top Selling Products Today</Text>
              <Text style={styles.sectionSubtitle}>Highest volume movers across today's bills</Text>

              {report.topSellingProducts.length > 0 ? (
                report.topSellingProducts.map((p, idx) => (
                  <View key={idx} style={styles.productRow}>
                    <View style={styles.productRank}>
                      <Text style={styles.rankNum}>#{idx + 1}</Text>
                    </View>
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{p.name}</Text>
                      <Text style={styles.productQty}>{p.quantity} units sold</Text>
                    </View>
                    <Text style={styles.productRevenue}>₹{p.revenue.toFixed(2)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.noProductsText}>No sales recorded for this date yet.</Text>
              )}
            </View>

            {/* Cashier Notes */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Cashier Closing Notes (Optional)</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="e.g., Shortage of ₹50 due to round-off; Supplier delivery received at 4 PM"
                placeholderTextColor="#64748B"
                value={closingNotes}
                onChangeText={setClosingNotes}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Destination WhatsApp & Thermal Settings */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Owner WhatsApp & Printer Format</Text>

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
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <>
                  <LockIcon size={18} color="#000000" strokeWidth={2.5} />
                  <Text style={styles.lockRegisterText}>Confirm & Lock Register for Today</Text>
                  <ArrowRightIcon size={16} color="#000000" strokeWidth={2.5} />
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
    backgroundColor: '#0B0D13',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    backgroundColor: '#0F172A',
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
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: 0.6,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    padding: 6,
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 6,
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
    backgroundColor: '#334155',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  tabBtnTextActive: {
    color: '#F8FAFC',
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
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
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
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#F8FAFC',
    marginVertical: 2,
  },
  kpiSub: {
    fontSize: 10,
    color: '#64748B',
  },
  cancelledBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    marginBottom: 12,
  },
  cancelledTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#EF4444',
  },
  cancelledSub: {
    fontSize: 11,
    color: '#FCA5A5',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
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
    color: '#F8FAFC',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 12,
  },
  varianceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  varianceBalanced: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  varianceSurplus: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  varianceShortage: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  varianceText: {
    fontSize: 11,
    fontWeight: '800',
  },
  varianceTextBalanced: {
    color: '#10B981',
  },
  varianceTextSurplus: {
    color: '#10B981',
  },
  varianceTextShortage: {
    color: '#EF4444',
  },
  tallyInputsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 4,
  },
  inputFieldHint: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  tallyInput: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tallyInputCounted: {
    borderColor: '#10B981',
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  productRank: {
    width: 24,
  },
  rankNum: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10B981',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  productQty: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  productRevenue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10B981',
  },
  noProductsText: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  notesInput: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    fontSize: 12,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    textAlignVertical: 'top',
  },
  ownerPhoneRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-end',
  },
  ownerPhoneInput: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  paperWidthPills: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: '#334155',
  },
  widthPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  widthPillActive: {
    backgroundColor: '#334155',
  },
  widthPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  widthPillTextActive: {
    color: '#F8FAFC',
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
    backgroundColor: '#25D366',
  },
  pdfBtn: {
    backgroundColor: '#2563EB',
  },
  printBtn: {
    backgroundColor: '#475569',
  },
  lockRegisterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
  },
  lockRegisterText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  historyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 10,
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
    color: '#F8FAFC',
  },
  historyTime: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  historyRevenuePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  historyRevenueText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#10B981',
  },
  historyCardBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  historyBreakdownItem: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  historyDetailCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  backToHistoryBtn: {
    marginBottom: 12,
  },
  backToHistoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  lockedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10B981',
  },
  emptyHistoryCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#1E293B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 20,
  },
  emptyHistoryTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 12,
    marginBottom: 6,
  },
  emptyHistoryDesc: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
  },
});
