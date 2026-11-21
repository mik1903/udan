import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  RefreshControl,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { Order, OrderItem } from '../types';
import {
  SearchIcon,
  CloseIcon,
  WhatsAppIcon,
  PrinterIcon,
  EyeIcon,
  CheckCircleIcon,
  ClockIcon,
  BanknoteIcon,
  QrCodeIcon,
  SplitIcon,
  FileTextIcon,
  ChevronRightIcon,
} from './Icons';
import { Colors } from '../theme/colors';

interface InvoicesViewProps {
  orders: Order[];
  organization?: any;
  onOpenWhatsAppInvoice: (order: Order) => void;
  onOpenThermalPrint: (order: Order) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

type FilterType = 'ALL' | 'PAID' | 'UPI' | 'CASH' | 'SPLIT' | 'PENDING';

export function InvoicesView({
  orders,
  organization,
  onOpenWhatsAppInvoice,
  onOpenThermalPrint,
  onRefresh,
  isRefreshing = false,
}: InvoicesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Compute KPI statistics
  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.paymentStatus === 'PAID');
    const totalRevenue = paid.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const avgBill = paid.length > 0 ? totalRevenue / paid.length : 0;

    const now = new Date();
    const todayPaid = paid.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      return (
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear()
      );
    });
    const todayRevenue = todayPaid.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    return {
      totalCount: paid.length,
      totalRevenue,
      todayCount: todayPaid.length,
      todayRevenue,
      avgBill,
    };
  }, [orders]);

  // Filter & Search Logic
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // 1. Filter Tab
      if (activeFilter === 'PAID' && o.paymentStatus !== 'PAID') return false;
      if (activeFilter === 'PENDING' && o.paymentStatus !== 'PENDING' && o.paymentStatus !== 'HOLD') return false;
      if (activeFilter === 'UPI' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'UPI')) return false;
      if (activeFilter === 'CASH' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'CASH')) return false;
      if (activeFilter === 'SPLIT' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'SPLIT')) return false;

      // 2. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const orderNum = (o.orderNumber || '').toLowerCase();
        const note = (o.holdNote || '').toLowerCase();
        const hasItem = o.items?.some((it) => (it.productName || '').toLowerCase().includes(query));
        const amountStr = (o.totalAmount || 0).toString();

        if (
          !orderNum.includes(query) &&
          !note.includes(query) &&
          !amountStr.includes(query) &&
          !hasItem
        ) {
          return false;
        }
      }

      return true;
    });
  }, [orders, activeFilter, searchQuery]);

  // Counts for filter pills
  const counts = useMemo(() => {
    const paid = orders.filter((o) => o.paymentStatus === 'PAID');
    return {
      all: orders.length,
      paid: paid.length,
      upi: paid.filter((o) => o.paymentMode === 'UPI').length,
      cash: paid.filter((o) => o.paymentMode === 'CASH').length,
      split: paid.filter((o) => o.paymentMode === 'SPLIT').length,
      pending: orders.filter((o) => o.paymentStatus === 'PENDING' || o.paymentStatus === 'HOLD').length,
    };
  }, [orders]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Recent';
    try {
      const d = new Date(isoString);
      const now = new Date();
      const isToday =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();

      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (isToday) {
        return `Today, ${timeStr}`;
      }
      const dateStr = d.toLocaleDateString([], { day: 'numeric', month: 'short' });
      return `${dateStr}, ${timeStr}`;
    } catch {
      return 'Recent';
    }
  };

  const renderInvoiceCard = ({ item }: { item: Order }) => {
    const isPaid = item.paymentStatus === 'PAID';
    const isPending = item.paymentStatus === 'PENDING' || item.paymentStatus === 'HOLD';
    const itemCount = item.items?.reduce((s, it) => s + (it.quantity || 1), 0) || 0;

    return (
      <TouchableOpacity
        style={styles.invoiceCard}
        onPress={() => setSelectedOrder(item)}
        activeOpacity={0.88}
      >
        {/* Top Header Row */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.invoiceIdWrapper}>
            <FileTextIcon size={14} color="#0F172A" strokeWidth={2.2} />
            <Text style={styles.invoiceIdText}>#{item.orderNumber}</Text>
          </View>

          <View style={styles.statusAndTimeRow}>
            <Text style={styles.timestampText}>{formatDate(item.createdAt)}</Text>
            <View
              style={[
                styles.statusBadge,
                isPaid && styles.statusBadgePaid,
                isPending && styles.statusBadgePending,
                !isPaid && !isPending && styles.statusBadgeCancelled,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  isPaid && styles.statusDotPaid,
                  isPending && styles.statusDotPending,
                  !isPaid && !isPending && styles.statusDotCancelled,
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  isPaid && styles.statusTextPaid,
                  isPending && styles.statusTextPending,
                  !isPaid && !isPending && styles.statusTextCancelled,
                ]}
              >
                {item.paymentStatus}
              </Text>
            </View>
          </View>
        </View>

        {/* Amount & Payment Mode Row */}
        <View style={styles.cardMainRow}>
          <View style={styles.amountBlock}>
            <Text style={styles.currencySymbol}>₹</Text>
            <Text style={styles.totalAmountText}>{item.totalAmount.toFixed(2)}</Text>
          </View>

          <View style={styles.paymentModePill}>
            {item.paymentMode === 'UPI' && (
              <>
                <QrCodeIcon size={12} color="#1D4ED8" strokeWidth={2.4} />
                <Text style={[styles.paymentModeText, { color: '#1D4ED8' }]}>UPI</Text>
              </>
            )}
            {item.paymentMode === 'CASH' && (
              <>
                <BanknoteIcon size={12} color="#15803D" strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: '#15803D' }]}>CASH</Text>
              </>
            )}
            {item.paymentMode === 'SPLIT' && (
              <>
                <SplitIcon size={12} color="#B45309" strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: '#B45309' }]}>SPLIT</Text>
              </>
            )}
          </View>
        </View>

        {/* Items Summary Row */}
        {item.items && item.items.length > 0 ? (
          <View style={styles.itemsSummaryRow}>
            <Text style={styles.itemsSummaryText} numberOfLines={1}>
              {item.items.map((it) => `${it.quantity}× ${it.productName}`).join('  ·  ')}
            </Text>
            <View style={styles.itemCountBadge}>
              <Text style={styles.itemCountBadgeText}>
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Customer Note if present */}
        {item.holdNote && !item.holdNote.startsWith('DELETED_BACKUP:') ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteText} numberOfLines={1}>
              Note: {item.holdNote}
            </Text>
          </View>
        ) : null}

        {/* Action Buttons Row */}
        <View style={styles.cardActionsRow}>
          <TouchableOpacity
            style={styles.actionBtnWhatsApp}
            onPress={(e) => {
              e.stopPropagation();
              onOpenWhatsAppInvoice(item);
            }}
            activeOpacity={0.8}
          >
            <WhatsAppIcon size={13} color="#15803D" strokeWidth={2.2} />
            <Text style={styles.actionBtnWhatsAppText}>WhatsApp Bill</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnPrint}
            onPress={(e) => {
              e.stopPropagation();
              onOpenThermalPrint(item);
            }}
            activeOpacity={0.8}
          >
            <PrinterIcon size={13} color="#0F172A" strokeWidth={2.2} />
            <Text style={styles.actionBtnPrintText}>Print</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnDetails}
            onPress={() => setSelectedOrder(item)}
            activeOpacity={0.8}
          >
            <EyeIcon size={13} color="#475569" strokeWidth={2.2} />
            <Text style={styles.actionBtnDetailsText}>Details</Text>
            <ChevronRightIcon size={12} color="#64748B" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header Section */}
      <View style={styles.headerArea}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={styles.headerTitle}>Invoices</Text>
            <Text style={styles.headerSub}>Store billing records & receipts</Text>
          </View>
          <View style={styles.totalBadge}>
            <Text style={styles.totalBadgeNum}>{stats.totalCount}</Text>
            <Text style={styles.totalBadgeLabel}>Total Paid</Text>
          </View>
        </View>

        {/* KPI Mini Summary Row */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TODAY'S REVENUE</Text>
            <Text style={styles.kpiValue}>₹{stats.todayRevenue.toFixed(0)}</Text>
            <Text style={styles.kpiSub}>{stats.todayCount} bills today</Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TOTAL REVENUE</Text>
            <Text style={styles.kpiValue}>₹{stats.totalRevenue.toFixed(0)}</Text>
            <Text style={styles.kpiSub}>Avg. ₹{stats.avgBill.toFixed(0)} / bill</Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <SearchIcon size={16} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search invoice #, items, notes..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <CloseIcon size={14} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'ALL' && styles.filterPillActive]}
            onPress={() => setActiveFilter('ALL')}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, activeFilter === 'ALL' && styles.filterPillTextActive]}>
              All ({counts.all})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'PAID' && styles.filterPillActive]}
            onPress={() => setActiveFilter('PAID')}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, activeFilter === 'PAID' && styles.filterPillTextActive]}>
              Paid ({counts.paid})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'UPI' && styles.filterPillActive]}
            onPress={() => setActiveFilter('UPI')}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, activeFilter === 'UPI' && styles.filterPillTextActive]}>
              UPI ({counts.upi})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'CASH' && styles.filterPillActive]}
            onPress={() => setActiveFilter('CASH')}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, activeFilter === 'CASH' && styles.filterPillTextActive]}>
              Cash ({counts.cash})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'SPLIT' && styles.filterPillActive]}
            onPress={() => setActiveFilter('SPLIT')}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, activeFilter === 'SPLIT' && styles.filterPillTextActive]}>
              Split ({counts.split})
            </Text>
          </TouchableOpacity>

          {counts.pending > 0 && (
            <TouchableOpacity
              style={[styles.filterPill, activeFilter === 'PENDING' && styles.filterPillActive]}
              onPress={() => setActiveFilter('PENDING')}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterPillText, activeFilter === 'PENDING' && styles.filterPillTextActive]}>
                Pending ({counts.pending})
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* Invoices List */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={renderInvoiceCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#0F172A" />
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <FileTextIcon size={28} color="#94A3B8" strokeWidth={1.8} />
            </View>
            <Text style={styles.emptyTitle}>No Invoices Found</Text>
            <Text style={styles.emptySub}>
              {searchQuery.trim()
                ? `No invoices match "${searchQuery}".`
                : 'Complete orders in the Bill tab to generate customer invoices.'}
            </Text>
          </View>
        }
      />

      {/* ===================== INVOICE DETAIL MODAL ===================== */}
      <Modal visible={!!selectedOrder} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalInvoiceTitle}>Invoice #{selectedOrder?.orderNumber}</Text>
                <Text style={styles.modalInvoiceDate}>{formatDate(selectedOrder?.createdAt)}</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setSelectedOrder(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={18} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* Payment Status Banner */}
              <View style={styles.modalStatusBanner}>
                <View style={styles.modalStatusLeft}>
                  <CheckCircleIcon size={18} color="#15803D" />
                  <Text style={styles.modalStatusText}>
                    {selectedOrder?.paymentStatus === 'PAID' ? 'Payment Completed' : selectedOrder?.paymentStatus}
                  </Text>
                </View>
                <Text style={styles.modalTotalAmount}>₹{selectedOrder?.totalAmount.toFixed(2)}</Text>
              </View>

              {/* Items Breakdown Table */}
              <Text style={styles.modalSectionHeading}>Purchased Items</Text>
              <View style={styles.itemsTable}>
                {selectedOrder?.items?.map((it, idx) => (
                  <View key={it.id || idx} style={styles.tableRow}>
                    <View style={styles.itemColLeft}>
                      <Text style={styles.tableItemName}>{it.productName}</Text>
                      <Text style={styles.tableItemUnit}>₹{it.unitPrice.toFixed(0)} per unit</Text>
                    </View>
                    <Text style={styles.tableQty}>×{it.quantity}</Text>
                    <Text style={styles.tableLineTotal}>₹{it.totalPrice.toFixed(2)}</Text>
                  </View>
                ))}
              </View>

              {/* Bill Totals Summary */}
              <View style={styles.modalBillSummary}>
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryVal}>₹{(selectedOrder?.subtotal || selectedOrder?.totalAmount || 0).toFixed(2)}</Text>
                </View>
                {selectedOrder?.discount ? (
                  <View style={styles.summaryLine}>
                    <Text style={[styles.summaryLabel, { color: '#15803D' }]}>Discount</Text>
                    <Text style={[styles.summaryVal, { color: '#15803D' }]}>-₹{selectedOrder.discount.toFixed(2)}</Text>
                  </View>
                ) : null}
                {selectedOrder?.taxAmount ? (
                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>GST / Tax</Text>
                    <Text style={styles.summaryVal}>₹{selectedOrder.taxAmount.toFixed(2)}</Text>
                  </View>
                ) : null}
                <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                  <Text style={styles.summaryTotalLabel}>Grand Total</Text>
                  <Text style={styles.summaryTotalVal}>₹{selectedOrder?.totalAmount.toFixed(2)}</Text>
                </View>
              </View>

              {/* Payment Details */}
              <View style={styles.paymentDetailsBox}>
                <Text style={styles.paymentDetailsLabel}>Payment Method</Text>
                <Text style={styles.paymentDetailsVal}>
                  {selectedOrder?.paymentMode}
                  {selectedOrder?.paymentReference ? ` · Ref: ${selectedOrder.paymentReference}` : ''}
                </Text>
                {selectedOrder?.holdNote && !selectedOrder.holdNote.startsWith('DELETED_BACKUP:') ? (
                  <Text style={styles.paymentNoteVal}>Note: {selectedOrder.holdNote}</Text>
                ) : null}
              </View>
            </ScrollView>

            {/* Modal Bottom Actions */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalActionWhatsApp}
                onPress={() => {
                  if (selectedOrder) {
                    setSelectedOrder(null);
                    onOpenWhatsAppInvoice(selectedOrder);
                  }
                }}
                activeOpacity={0.8}
              >
                <WhatsAppIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.modalActionWhatsAppText}>Send WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalActionPrint}
                onPress={() => {
                  if (selectedOrder) {
                    setSelectedOrder(null);
                    onOpenThermalPrint(selectedOrder);
                  }
                }}
                activeOpacity={0.8}
              >
                <PrinterIcon size={16} color="#0F172A" strokeWidth={2.4} />
                <Text style={styles.modalActionPrintText}>Print Thermal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerArea: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  totalBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
  },
  totalBadgeNum: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  totalBadgeLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  filterScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContent: {
    padding: 12,
    gap: 10,
    paddingBottom: 40,
  },
  invoiceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  invoiceIdWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  invoiceIdText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  statusAndTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timestampText: {
    fontSize: 11,
    color: '#64748B',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  statusBadgePaid: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgePending: {
    backgroundColor: '#FEF3C7',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#94A3B8',
  },
  statusDotPaid: {
    backgroundColor: '#16A34A',
  },
  statusDotPending: {
    backgroundColor: '#D97706',
  },
  statusDotCancelled: {
    backgroundColor: '#DC2626',
  },
  statusText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  statusTextPaid: {
    color: '#15803D',
  },
  statusTextPending: {
    color: '#B45309',
  },
  statusTextCancelled: {
    color: '#B91C1C',
  },
  cardMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  amountBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  currencySymbol: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  totalAmountText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  paymentModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  paymentModeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  itemsSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
  },
  itemsSummaryText: {
    flex: 1,
    fontSize: 11,
    color: '#475569',
    fontWeight: '500',
    marginRight: 6,
  },
  itemCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itemCountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  noteBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noteText: {
    fontSize: 10.5,
    color: '#92400E',
    fontWeight: '500',
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionBtnWhatsApp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  actionBtnWhatsAppText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  actionBtnPrint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  actionBtnPrintText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionBtnDetails: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    paddingVertical: 6,
  },
  actionBtnDetailsText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 260,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalInvoiceTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalInvoiceDate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  modalStatusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  modalStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803D',
  },
  modalTotalAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  itemsTable: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: 14,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  itemColLeft: {
    flex: 1,
  },
  tableItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  tableItemUnit: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  tableQty: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    width: 40,
    textAlign: 'center',
  },
  tableLineTotal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    width: 65,
    textAlign: 'right',
  },
  modalBillSummary: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    gap: 6,
    marginBottom: 14,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  summaryVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  summaryTotalLine: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    marginTop: 4,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  summaryTotalVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  paymentDetailsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 16,
  },
  paymentDetailsLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 2,
  },
  paymentDetailsVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  paymentNoteVal: {
    fontSize: 11.5,
    color: '#B45309',
    marginTop: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalActionWhatsApp: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#15803D',
    height: 42,
    borderRadius: 10,
  },
  modalActionWhatsAppText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalActionPrint: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalActionPrintText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
});
