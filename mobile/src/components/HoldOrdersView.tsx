import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Order } from '../types';
import { CheckIcon, TrashIcon, CheckCircleIcon, QrCodeIcon } from './Icons';
import { Colors } from '../theme/colors';

interface HoldOrdersViewProps {
  orders: Order[];
  onManualVerify: (orderId: string, orderNumber: string) => void;
  onCancelOrder: (orderId: string) => void;
  onOpenQrAgain: (order: Order) => void;
}

export function HoldOrdersView({
  orders,
  onManualVerify,
  onCancelOrder,
  onOpenQrAgain,
}: HoldOrdersViewProps) {
  const holdList = orders.filter(
    (o) => o.paymentStatus === 'HOLD' || o.paymentStatus === 'PENDING'
  );

  return (
    <View style={styles.container}>
      {/* Top Banner */}
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Hold & Pending Orders ({holdList.length})</Text>
          <Text style={styles.subheading}>
            Background sync queue • Auto-clears when payment arrives
          </Text>
        </View>

        <View style={styles.liveTag}>
          <View style={styles.liveDot} />
          <Text style={styles.liveTagText}>LIVE SYNC</Text>
        </View>
      </View>

      <FlatList
        data={holdList}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <CheckCircleIcon size={32} color={Colors.black} />
            </View>
            <Text style={styles.emptyTitle}>Queue is Clean</Text>
            <Text style={styles.emptySub}>
              All customer bills have been settled and processed.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isHold = item.paymentStatus === 'HOLD';
          const timeStr = new Date(item.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <View style={styles.orderCard}>
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderNumber}>#{item.orderNumber}</Text>
                  <Text style={styles.orderTime}>{timeStr}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    isHold ? styles.statusPillHold : styles.statusPillPending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      isHold ? styles.statusTextHold : styles.statusTextPending,
                    ]}
                  >
                    {item.paymentStatus}
                  </Text>
                </View>
              </View>

              <View style={styles.orderSummaryRow}>
                <Text style={styles.itemCountText}>
                  {item.items?.length || 0} Products in Invoice
                </Text>
                <Text style={styles.totalAmountText}>₹{item.totalAmount.toFixed(2)}</Text>
              </View>

              {item.assignedUpi && (
                <View style={styles.targetUpiRow}>
                  <Text style={styles.targetUpiLabel}>Receiving VPA:</Text>
                  <Text style={styles.targetUpiValue}>{item.assignedUpi.upiId}</Text>
                </View>
              )}

              {/* Open QR Again CTA Button */}
              <TouchableOpacity
                style={styles.openQrBtn}
                onPress={() => onOpenQrAgain(item)}
                activeOpacity={0.85}
              >
                <QrCodeIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.openQrBtnText}>Open QR Again for Customer</Text>
              </TouchableOpacity>

              {/* Secondary Actions */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={() => onManualVerify(item.id, item.orderNumber)}
                  activeOpacity={0.8}
                >
                  <CheckIcon size={13} color={Colors.black} strokeWidth={2.5} />
                  <Text style={styles.verifyBtnText}>Manual Paid</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => onCancelOrder(item.id)}
                  activeOpacity={0.8}
                >
                  <TrashIcon size={13} color={Colors.red} />
                  <Text style={styles.cancelBtnText}>Cancel Order</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFF2',
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.black,
  },
  subheading: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 2,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.green,
  },
  liveTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  listContent: {
    padding: 14,
    gap: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'center',
    maxWidth: 240,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.2,
  },
  orderTime: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPillHold: {
    backgroundColor: '#F3E8FF',
  },
  statusPillPending: {
    backgroundColor: '#FFFBEB',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  statusTextHold: {
    color: '#7C3AED',
  },
  statusTextPending: {
    color: '#B45309',
  },
  orderSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 10,
  },
  itemCountText: {
    fontSize: 11.5,
    color: Colors.muted,
    fontWeight: '600',
  },
  totalAmountText: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.3,
  },
  targetUpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  targetUpiLabel: {
    fontSize: 11,
    color: Colors.muted,
  },
  targetUpiValue: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.black,
  },
  openQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.black,
    paddingVertical: 11,
    borderRadius: 14,
    gap: 7,
    marginBottom: 8,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 3,
  },
  openQrBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 9,
    borderRadius: 12,
    gap: 5,
  },
  verifyBtnText: {
    color: Colors.black,
    fontSize: 11.5,
    fontWeight: '700',
  },
  cancelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingVertical: 9,
    borderRadius: 12,
    gap: 5,
  },
  cancelBtnText: {
    color: '#EF4444',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
