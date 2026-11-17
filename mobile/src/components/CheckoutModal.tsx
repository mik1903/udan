import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { UpiAccount } from '../types';
import {
  CloseIcon,
  BanknoteIcon,
  QrCodeIcon,
  ArrowRightIcon,
  ClockIcon,
  AlertIcon,
} from './Icons';
import { CustomSpinner } from './CustomSpinner';
import { Colors } from '../theme/colors';

interface CheckoutModalProps {
  visible: boolean;
  grandTotal: number;
  paymentMode: 'CASH' | 'UPI';
  onSetPaymentMode: (mode: 'CASH' | 'UPI') => void;
  upiAccounts: UpiAccount[];
  selectedUpiId: string;
  onSelectUpiId: (id: string) => void;
  isProcessing: boolean;
  onConfirmPayment: (putOnHold?: boolean) => void;
  onClose: () => void;
}

export function CheckoutModal({
  visible,
  grandTotal,
  paymentMode,
  onSetPaymentMode,
  upiAccounts,
  selectedUpiId,
  onSelectUpiId,
  isProcessing,
  onConfirmPayment,
  onClose,
}: CheckoutModalProps) {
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
                    size={20}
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
                <Text style={styles.modeSub}>Manual drawer tender</Text>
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
                    size={20}
                    color={paymentMode === 'UPI' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'UPI' && styles.modeTitleActive,
                  ]}
                >
                  UPI Dynamic QR
                </Text>
                <Text style={styles.modeSub}>Instant verified sync</Text>
              </TouchableOpacity>
            </View>

            {/* Manual UPI Selector with Threshold Alert */}
            {paymentMode === 'UPI' && (
              <View style={styles.upiSection}>
                <View style={styles.upiHeaderRow}>
                  <Text style={styles.sectionLabel}>RECEIVING UPI ACCOUNT</Text>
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
