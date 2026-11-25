import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Order, UpiAccount } from '../types';
import { CloseIcon, ClockIcon, ShieldCheckIcon, TrashIcon, CheckCircleIcon, WhatsAppIcon, PrinterIcon } from './Icons';
import { Colors } from '../theme/colors';

interface DynamicQrSheetProps {
  visible: boolean;
  isDarkMode?: boolean;
  order: Order | null;
  qrData: string | null;
  selectedUpi: UpiAccount | undefined;
  onPutOnHold: () => void;
  onManualPaid: (orderId: string, orderNumber: string) => void;
  onCancelOrder?: (orderId: string) => void;
  onOpenWhatsApp?: (order: Order) => void;
  onOpenThermalPrint?: (order: Order) => void;
  onClose: () => void;
}

export function DynamicQrSheet({
  visible,
  isDarkMode = false,
  order,
  qrData,
  selectedUpi,
  onPutOnHold,
  onManualPaid,
  onCancelOrder,
  onOpenWhatsApp,
  onOpenThermalPrint,
  onClose,
}: DynamicQrSheetProps) {
  if (!visible || !order) return null;

  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const receivingUpi = order.assignedUpi?.upiId || selectedUpi?.upiId || '';

  return (
    <View style={styles.backdrop}>
      <View style={styles.receiptCard}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.headerTitleRow}>
            <ShieldCheckIcon size={18} color={isDark ? "#FFFFFF" : Colors.black} />
            <Text style={styles.brandTitle}>SECURE UPI PAYMENT</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <CloseIcon size={18} color={Colors.muted} />
          </TouchableOpacity>
        </View>

        <View style={styles.cardContent}>
          {/* Amount Callout */}
          <View style={styles.amountBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Text style={styles.orderLabel}>Invoice #{order.orderNumber}</Text>
              {order.paymentMode === 'SPLIT' && (
                <View style={styles.splitBadge}>
                  <Text style={styles.splitBadgeText}>SPLIT UPI PORTION</Text>
                </View>
              )}
            </View>

            <Text style={styles.amountDisplay}>
              ₹{(order.paymentMode === 'SPLIT' && order.upiAmount !== undefined ? order.upiAmount : order.totalAmount).toFixed(2)}
            </Text>

            {order.paymentMode === 'SPLIT' ? (
              <Text style={[styles.promptText, { color: '#059669', fontWeight: '700' }]}>
                ₹{order.cashAmount?.toFixed(2) || '0.00'} in Cash • Scan for remaining ₹{order.upiAmount?.toFixed(2) || '0.00'}
              </Text>
            ) : (
              <Text style={styles.promptText}>Scan with PhonePe, GPay, Paytm, or BHIM</Text>
            )}
          </View>

          {/* Framed QR Code */}
          <View style={styles.qrWrapper}>
            <View style={styles.qrFrame}>
              <QRCode
                value={qrData || 'upi://pay'}
                size={190}
                color="#0F1115"
                backgroundColor="#FFFFFF"
              />
            </View>
          </View>

          {/* Payee Info */}
          <View style={styles.payeeInfoPill}>
            <Text style={styles.payeeLabel}>Receiving VPA:</Text>
            <Text style={styles.payeeVpa}>{receivingUpi}</Text>
          </View>
        </View>

        {/* Bottom Actions */}
        <View style={styles.cardFooter}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.parkOrderBtn}
              onPress={onPutOnHold}
              activeOpacity={0.85}
            >
              <ClockIcon size={15} color={isDark ? "#FFFFFF" : Colors.black} />
              <Text style={styles.parkOrderText}>Put on Hold</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.manualPaidBtn}
              onPress={() => onManualPaid(order.id, order.orderNumber)}
              activeOpacity={0.85}
            >
              <CheckCircleIcon size={15} color="#065F46" />
              <Text style={styles.manualPaidText}>Manually Paid</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.sharePrintRow}>
            {onOpenWhatsApp && (
              <TouchableOpacity
                style={styles.whatsAppActionBtn}
                onPress={() => onOpenWhatsApp(order)}
                activeOpacity={0.85}
              >
                <WhatsAppIcon size={14} color="#059669" />
                <Text style={styles.whatsAppActionText}>WhatsApp</Text>
              </TouchableOpacity>
            )}

            {onOpenThermalPrint && (
              <TouchableOpacity
                style={styles.thermalPrintBtn}
                onPress={() => onOpenThermalPrint(order)}
                activeOpacity={0.85}
              >
                <PrinterIcon size={14} color={isDark ? "#FFFFFF" : "#000000"} />
                <Text style={styles.thermalPrintBtnText}>Print Slip</Text>
              </TouchableOpacity>
            )}
          </View>

          {onCancelOrder && (
            <TouchableOpacity
              style={styles.cancelOrderBtn}
              onPress={() => onCancelOrder(order.id)}
              activeOpacity={0.85}
            >
              <TrashIcon size={14} color={Colors.red} />
              <Text style={styles.cancelOrderText}>Cancel Order & Restore Stock</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 17, 21, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    paddingHorizontal: 20,
  },
  receiptCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 12,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#20232B' : '#ECEFF2',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : Colors.black,
    letterSpacing: 0.8,
  },
  closeBtn: {
    padding: 4,
  },
  cardContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 0,
    alignItems: 'center',
  },
  amountBox: {
    alignItems: 'center',
    marginBottom: 14,
  },
  orderLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : Colors.muted,
  },
  splitBadge: {
    backgroundColor: isDark ? '#78350F' : '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  splitBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: isDark ? '#FEF3C7' : '#B45309',
  },
  amountDisplay: {
    fontSize: 32,
    fontWeight: '900',
    color: isDark ? '#FFFFFF' : Colors.black,
    letterSpacing: -1,
    marginTop: 2,
  },
  promptText: {
    fontSize: 11.5,
    color: isDark ? '#94A3B8' : Colors.muted,
    fontWeight: '500',
    marginTop: 4,
  },
  qrWrapper: {
    padding: 12,
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    marginBottom: 12,
  },
  qrFrame: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  payeeInfoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#20232B' : '#F1F3F5',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E5E7EB',
    gap: 6,
    marginBottom: 0,
  },
  payeeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : Colors.muted,
  },
  payeeVpa: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#38BDF8' : '#2563EB',
    letterSpacing: 0.2,
  },
  cardFooter: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#20232B' : '#ECEFF2',
    backgroundColor: isDark ? '#16181F' : '#FAFAFA',
    marginTop: 16,
    width: '100%',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  parkOrderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? '#20232B' : '#F8F9FA',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E5E7EB',
  },
  parkOrderText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : Colors.black,
  },
  manualPaidBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? '#14291F' : '#ECFDF5',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: isDark ? '#065F46' : '#A7F3D0',
  },
  manualPaidText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#34D399' : '#065F46',
  },
  cancelOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: isDark ? '#2D1515' : '#FEF2F2',
    borderWidth: 1,
    borderColor: isDark ? '#7F1D1D' : '#FEE2E2',
    marginTop: 8,
  },
  cancelOrderText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#F87171' : Colors.red,
  },
  sharePrintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  whatsAppActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: isDark ? '#14291F' : '#ECFDF5',
    borderWidth: 1,
    borderColor: isDark ? '#065F46' : '#A7F3D0',
  },
  whatsAppActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#34D399' : '#065F46',
  },
  thermalPrintBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#CBD5E1',
  },
  thermalPrintBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  });
}
