import React from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { UpiAccount } from '../types';
import {
  CloseIcon,
  BanknoteIcon,
  QrCodeIcon,
  SplitIcon,
  ArrowRightIcon,
  ClockIcon,
  AlertIcon,
} from './Icons';
import { CustomSpinner } from './CustomSpinner';
import { Colors } from '../theme/colors';

interface CheckoutModalProps {
  visible: boolean;
  grandTotal: number;
  paymentMode: 'CASH' | 'UPI' | 'SPLIT';
  onSetPaymentMode: (mode: 'CASH' | 'UPI' | 'SPLIT') => void;
  splitCashAmount: string;
  onSetSplitCashAmount: (amt: string) => void;
  upiAccounts: UpiAccount[];
  selectedUpiId: string;
  onSelectUpiId: (id: string) => void;
  isProcessing: boolean;
  onConfirmPayment: (putOnHold?: boolean) => void;
  onClose: () => void;
  isGstStore?: boolean;
  customerName?: string;
  customerPhone?: string;
  customerGst?: string;
  customerTradeName?: string;
}

export function CheckoutModal({
  visible,
  grandTotal,
  paymentMode,
  onSetPaymentMode,
  splitCashAmount,
  onSetSplitCashAmount,
  upiAccounts,
  selectedUpiId,
  onSelectUpiId,
  isProcessing,
  onConfirmPayment,
  onClose,
  isGstStore,
  customerName,
  customerPhone,
  customerGst,
  customerTradeName,
}: CheckoutModalProps) {
  const cashNum = parseFloat(splitCashAmount) || 0;
  const cashVal = Math.min(grandTotal, Math.max(0, cashNum));
  const upiVal = Math.max(0, grandTotal - cashVal);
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
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetTitle}>Select Payment Tender</Text>
              <Text style={styles.sheetSub}>Choose settlement mode for customer bill</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
            {/* Amount Banner in Obsidian/Onyx */}
            <View style={styles.amountCard}>
              <Text style={styles.amountLabel}>TOTAL BILL DUE</Text>
              <Text style={styles.amountNumber}>₹{grandTotal.toFixed(2)}</Text>
            </View>

            {/* B2B Customer GST Banner if present */}
            {isGstStore && customerGst ? (
              <View style={{ backgroundColor: '#EFF6FF', borderRadius: 10, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#BFDBFE', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#1D4ED8', letterSpacing: 0.5 }}>B2B TAX INVOICE</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 1 }}>{customerTradeName || 'GST Customer'}</Text>
                  <Text style={{ fontSize: 11, color: '#2563EB', fontWeight: '600' }}>GSTIN: {customerGst}</Text>
                  {(customerName || customerPhone) && (
                    <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600', marginTop: 2 }}>
                      {customerName ? `👤 ${customerName}` : ''}{customerName && customerPhone ? ' • ' : ''}{customerPhone ? `📞 +91 ${customerPhone.replace(/^91/, '')}` : ''}
                    </Text>
                  )}
                </View>
                <View style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#1D4ED8' }}>B2B</Text>
                </View>
              </View>
            ) : null}

            {/* Tender Mode Segmented Control */}
            <Text style={styles.sectionLabel}>PAYMENT METHOD</Text>
            <View style={styles.modeGrid}>
              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'CASH' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('CASH')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'CASH' ? styles.modeIconActive : styles.modeIconInactive,
                  ]}
                >
                  <BanknoteIcon
                    size={18}
                    color={paymentMode === 'CASH' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'CASH' && styles.modeTitleActive,
                  ]}
                >
                  Cash
                </Text>
                <Text style={styles.modeSub}>Drawer cash</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'UPI' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('UPI')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'UPI' ? styles.modeIconActive : styles.modeIconInactive,
                  ]}
                >
                  <QrCodeIcon
                    size={18}
                    color={paymentMode === 'UPI' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'UPI' && styles.modeTitleActive,
                  ]}
                >
                  UPI QR
                </Text>
                <Text style={styles.modeSub}>Full digital</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'SPLIT' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('SPLIT')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'SPLIT' ? styles.modeIconSplitActive : styles.modeIconInactive,
                  ]}
                >
                  <SplitIcon
                    size={18}
                    color={paymentMode === 'SPLIT' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'SPLIT' && styles.modeTitleActive,
                  ]}
                >
                  Split
                </Text>
                <Text style={styles.modeSub}>Cash + UPI</Text>
              </TouchableOpacity>
            </View>

            {/* Split Breakdown Configuration Card */}
            {paymentMode === 'SPLIT' && (
              <View style={styles.splitCard}>
                <View style={styles.splitCardHeader}>
                  <Text style={styles.splitCardTitle}>SPLIT TENDER BREAKDOWN</Text>
                  <Text style={styles.splitTotalBanner}>Total: ₹{grandTotal.toFixed(2)}</Text>
                </View>

                {/* Cash Input & UPI Balance */}
                <View style={styles.splitInputRow}>
                  <View style={styles.splitInputField}>
                    <Text style={styles.splitFieldLabel}>CASH COLLECTED</Text>
                    <View style={styles.splitInputBox}>
                      <Text style={styles.rupeeSign}>₹</Text>
                      <TextInput
                        style={styles.splitTextInput}
                        value={splitCashAmount}
                        onChangeText={onSetSplitCashAmount}
                        placeholder="0"
                        placeholderTextColor="#94A3B8"
                        keyboardType="numeric"
                        selectTextOnFocus
                      />
                    </View>
                  </View>

                  <View style={styles.splitInputField}>
                    <Text style={styles.splitFieldLabel}>UPI QR AMOUNT</Text>
                    <View style={[styles.splitInputBox, styles.splitInputBoxDisabled]}>
                      <Text style={styles.rupeeSign}>₹</Text>
                      <Text style={styles.splitDisabledText}>{upiVal.toFixed(2)}</Text>
                    </View>
                  </View>
                </View>

                {/* Quick Split Ratio Chips */}
                <View style={styles.splitChipsRow}>
                  <TouchableOpacity
                    style={styles.splitChip}
                    onPress={() => onSetSplitCashAmount(Math.round(grandTotal / 2).toString())}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.splitChipText}>50% Split</Text>
                  </TouchableOpacity>

                  {[50, 100, 200, 500].filter((amt) => amt < grandTotal).map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      style={styles.splitChip}
                      onPress={() => onSetSplitCashAmount(amt.toString())}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.splitChipText}>₹{amt} Cash</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Visual Summary Pill */}
                <View style={styles.splitSummaryPill}>
                  <Text style={styles.splitSummaryText}>
                    💵 Collect ₹{cashVal.toFixed(2)} in Cash • 📲 Generate ₹{upiVal.toFixed(2)} UPI QR
                  </Text>
                </View>
              </View>
            )}

            {/* Manual UPI Selector with Threshold Alert */}
            {(paymentMode === 'UPI' || paymentMode === 'SPLIT') && (
              <View style={styles.upiSection}>
                <View style={styles.upiHeaderRow}>
                  <Text style={styles.sectionLabel}>
                    {paymentMode === 'SPLIT'
                      ? `RECEIVING UPI (FOR ₹${upiVal.toFixed(2)})`
                      : 'RECEIVING UPI ACCOUNT'}
                  </Text>
                  <Text style={styles.upiTip}>Manual Selection</Text>
                </View>

                {upiAccounts.map((acc) => {
                  const isSelected = selectedUpiId === acc.id;
                  const isOverLimit = acc.currentDayReceived >= 50000;
                  const percentUsed = Math.min(
                    100,
                    Math.round((acc.currentDayReceived / acc.dailyCap) * 100)
                  );

                  return (
                    <TouchableOpacity
                      key={acc.id}
                      style={[
                        styles.upiAccountItem,
                        isSelected && styles.upiAccountItemSelected,
                        isOverLimit && styles.upiAccountItemWarning,
                      ]}
                      onPress={() => onSelectUpiId(acc.id)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.upiLeft}>
                        <View style={styles.upiVpaRow}>
                          <Text style={styles.upiVpaText}>{acc.upiId}</Text>
                          {isOverLimit && (
                            <View style={styles.warningPill}>
                              <AlertIcon size={11} color={Colors.redText} />
                              <Text style={styles.warningPillText}>&gt; ₹50k LIMIT</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.upiBankName}>
                          {acc.payeeName} • {acc.bankName || 'Current Account'}
                        </Text>

                        {/* Threshold Bar */}
                        <View style={styles.miniBarBg}>
                          <View
                            style={[
                              styles.miniBarFill,
                              { width: `${percentUsed}%` },
                              isOverLimit && styles.miniBarFillWarning,
                            ]}
                          />
                        </View>
                        <Text style={styles.collectionText}>
                          Today: ₹{acc.currentDayReceived.toFixed(0)} / ₹{acc.dailyCap.toFixed(0)} ({percentUsed}%)
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleSelected,
                        ]}
                      >
                        {isSelected && <View style={styles.radioDot} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Actions */}
          <View style={styles.sheetFooter}>
            <TouchableOpacity
              style={[styles.primaryActionBtn, isProcessing && styles.btnDisabled]}
              onPress={() => onConfirmPayment(false)}
              disabled={isProcessing}
              activeOpacity={0.85}
            >
              {isProcessing ? (
                <CustomSpinner size={20} color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.primaryActionText}>
                    {paymentMode === 'CASH'
                      ? `Confirm Cash Payment (₹${grandTotal.toFixed(0)})`
                      : paymentMode === 'SPLIT'
                      ? `Collect ₹${cashVal.toFixed(0)} Cash & Gen ₹${upiVal.toFixed(0)} QR`
                      : 'Generate Dynamic UPI QR'}
                  </Text>
                  <ArrowRightIcon size={16} color="#FFFFFF" strokeWidth={2.8} />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.holdActionBtn}
              onPress={() => onConfirmPayment(true)}
              disabled={isProcessing}
              activeOpacity={0.85}
            >
              <ClockIcon size={16} color={Colors.black} />
              <Text style={styles.holdActionText}>Put on Hold & Bill Next Customer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissOverlay: {
    flex: 1,
  },
  sheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    paddingBottom: 24,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 12,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFF2',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 12,
    color: Colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  scrollArea: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    maxHeight: 380,
  },
  amountCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    marginBottom: 16,
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  amountNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.black,
    letterSpacing: -0.8,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  modeGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  modeCard: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#ECEFF2',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
  },
  modeCardActive: {
    borderColor: Colors.black,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
  },
  modeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  modeIconActive: {
    backgroundColor: Colors.black,
  },
  modeIconInactive: {
    backgroundColor: '#F1F3F5',
  },
  modeIconSplitActive: {
    backgroundColor: '#D97706',
  },
  splitCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 16,
  },
  splitCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  splitCardTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
  },
  splitTotalBanner: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  splitInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  splitInputField: {
    flex: 1,
  },
  splitFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#78350F',
    marginBottom: 4,
  },
  splitInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 42,
  },
  splitInputBoxDisabled: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  rupeeSign: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginRight: 4,
  },
  splitTextInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
    paddingVertical: 0,
  },
  splitDisabledText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#B45309',
  },
  splitChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  splitChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  splitChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  splitSummaryPill: {
    backgroundColor: 'rgba(217, 119, 6, 0.1)',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  splitSummaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  modeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.muted,
  },
  modeTitleActive: {
    color: Colors.black,
  },
  modeSub: {
    fontSize: 10,
    color: Colors.muted,
    marginTop: 2,
  },
  upiSection: {
    marginTop: 4,
  },
  upiHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  upiTip: {
    fontSize: 11,
    color: Colors.black,
    fontWeight: '600',
  },
  upiAccountItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  upiAccountItemSelected: {
    borderColor: Colors.black,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
  },
  upiAccountItemWarning: {
    borderColor: Colors.red,
  },
  upiLeft: {
    flex: 1,
    paddingRight: 12,
  },
  upiVpaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  upiVpaText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.black,
  },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.redBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  warningPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: Colors.redText,
  },
  upiBankName: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 2,
  },
  miniBarBg: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  miniBarFill: {
    height: '100%',
    backgroundColor: Colors.black,
    borderRadius: 2,
  },
  miniBarFillWarning: {
    backgroundColor: Colors.red,
  },
  collectionText: {
    fontSize: 10,
    color: Colors.muted,
    fontWeight: '600',
    marginTop: 4,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleSelected: {
    borderColor: Colors.black,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.black,
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#ECEFF2',
    gap: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.black,
    paddingVertical: 14,
    borderRadius: 16,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  holdActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 12,
    borderRadius: 16,
    gap: 6,
  },
  holdActionText: {
    color: Colors.black,
    fontSize: 13,
    fontWeight: '700',
  },
});
