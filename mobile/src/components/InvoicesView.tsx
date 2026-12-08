import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { Order } from '../types';
import {
  WhatsAppIcon,
  PrinterIcon,
  EyeIcon,
  TrashIcon,
  CheckCircleIcon,
  ClockIcon,
  BanknoteIcon,
  QrCodeIcon,
  SplitIcon,
  FileTextIcon,
  ChevronRightIcon,
  CloseIcon,
} from './Icons';
import {
  getThemeColors,
  Radius,
  TabularNumsStyle,
  WebInteractiveStyle,
} from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';
import { sanitizeHoldNote } from '../utils/gstHelper';
import { confirmPlatformAction } from '../utils/platformAlert';
import { useResponsive } from '../hooks/useResponsive';
import {
  EmptyState,
  FadeInSlide,
  SearchField,
  StatusBadge,
} from './ui/DesignSystem';

interface InvoicesViewProps {
  orders: Order[];
  organization?: any;
  isOwner?: boolean;
  onDeleteOrder?: (orderId: string, orderNumber: string) => void | Promise<void>;
  onOpenWhatsAppInvoice: (order: Order) => void;
  onOpenThermalPrint: (order: Order) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  isDarkMode?: boolean;
}

type FilterType = 'ALL' | 'PAID' | 'UPI' | 'CASH' | 'SPLIT' | 'PENDING' | 'CANCELLED';

export function InvoicesView({
  orders,
  isOwner = false,
  onDeleteOrder,
  onOpenWhatsAppInvoice,
  onOpenThermalPrint,
  onRefresh,
  isRefreshing = false,
  isDarkMode = false,
}: InvoicesViewProps) {
  const theme = getThemeColors(isDarkMode);
  const { width, isDesktop, isTablet } = useResponsive();
  const numColumns = width >= 880 ? 2 : 1;
  const isWide = isDesktop || isTablet;

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus !== 'DELETED'),
    [orders],
  );

  const stats = useMemo(() => {
    const paid = activeOrders.filter((o) => o.paymentStatus === 'PAID');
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
  }, [activeOrders]);

  const filteredOrders = useMemo(() => {
    return activeOrders.filter((o) => {
      if (activeFilter === 'PAID' && o.paymentStatus !== 'PAID') return false;
      if (activeFilter === 'PENDING' && o.paymentStatus !== 'PENDING' && o.paymentStatus !== 'HOLD') return false;
      if (activeFilter === 'CANCELLED' && o.paymentStatus !== 'CANCELLED') return false;
      if (activeFilter === 'UPI' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'UPI')) return false;
      if (activeFilter === 'CASH' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'CASH')) return false;
      if (activeFilter === 'SPLIT' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'SPLIT')) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const orderNum = (o.orderNumber || '').toLowerCase();
        const note = (sanitizeHoldNote(o.holdNote) || '').toLowerCase();
        const hasItem = o.items?.some((it) => (it.productName || '').toLowerCase().includes(query));
        const amountStr = (o.totalAmount || 0).toString();
        if (!orderNum.includes(query) && !note.includes(query) && !amountStr.includes(query) && !hasItem) {
          return false;
        }
      }
      return true;
    });
  }, [activeOrders, activeFilter, searchQuery]);

  const counts = useMemo(() => {
    const paid = activeOrders.filter((o) => o.paymentStatus === 'PAID');
    return {
      all: activeOrders.length,
      paid: paid.length,
      upi: paid.filter((o) => o.paymentMode === 'UPI').length,
      cash: paid.filter((o) => o.paymentMode === 'CASH').length,
      split: paid.filter((o) => o.paymentMode === 'SPLIT').length,
      pending: activeOrders.filter((o) => o.paymentStatus === 'PENDING' || o.paymentStatus === 'HOLD').length,
      cancelled: activeOrders.filter((o) => o.paymentStatus === 'CANCELLED').length,
    };
  }, [activeOrders]);

  const filterTabs: Array<{ key: FilterType; label: string; count: number; show?: boolean }> = [
    { key: 'ALL', label: 'All', count: counts.all, show: true },
    { key: 'PAID', label: 'Paid', count: counts.paid, show: true },
    { key: 'UPI', label: 'UPI', count: counts.upi, show: true },
    { key: 'CASH', label: 'Cash', count: counts.cash, show: true },
    { key: 'SPLIT', label: 'Split', count: counts.split, show: true },
    { key: 'PENDING', label: 'Pending', count: counts.pending, show: counts.pending > 0 },
    { key: 'CANCELLED', label: 'Cancelled', count: counts.cancelled, show: counts.cancelled > 0 },
  ];

  const confirmDeleteOrder = (order: Order) => {
    if (!isOwner || !onDeleteOrder) return;
    if (order.paymentStatus !== 'CANCELLED' && order.paymentStatus !== 'PAID') return;
    const isPaid = order.paymentStatus === 'PAID';
    confirmPlatformAction({
      title: isPaid ? 'Delete Paid Invoice' : 'Delete Cancelled Invoice',
      message: isPaid
        ? `Remove paid invoice #${order.orderNumber} (₹${order.totalAmount.toFixed(2)}) and restore its sold items back to stock? You can restore it anytime from Profile.`
        : `Remove cancelled invoice #${order.orderNumber} from active invoices? You can restore it anytime from Profile.`,
      confirmText: isPaid ? 'Delete & Restore Stock' : 'Delete',
      destructive: true,
      onConfirm: () => {
        if (selectedOrder?.id === order.id) {
          setSelectedOrder(null);
        }
        return onDeleteOrder(order.id, order.orderNumber);
      },
    });
  };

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
      if (isToday) return `Today, ${timeStr}`;
      const dateStr = d.toLocaleDateString([], { day: 'numeric', month: 'short' });
      return `${dateStr}, ${timeStr}`;
    } catch {
      return 'Recent';
    }
  };

  const renderInvoiceCard = ({ item }: { item: Order }) => {
    const isPaid = item.paymentStatus === 'PAID';
    const isPending = item.paymentStatus === 'PENDING' || item.paymentStatus === 'HOLD';
    const itemCount = item.items?.length || 0;
    const statusTone = isPaid ? 'success' : isPending ? 'warning' : 'danger';

    return (
      <TouchableOpacity
        style={[
          styles.invoiceCard,
          numColumns === 2 && styles.invoiceCardHalf,
          { backgroundColor: theme.surface, borderColor: theme.border },
          WebInteractiveStyle,
        ]}
        onPress={() => setSelectedOrder(item)}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={`Invoice ${item.orderNumber}, ₹${item.totalAmount.toFixed(2)}`}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.invoiceIdWrapper}>
            <FileTextIcon size={14} color={theme.textPrimary} strokeWidth={2.2} />
            <Text style={[styles.invoiceIdText, { color: theme.textPrimary }, TabularNumsStyle]}>
              #{item.orderNumber}
            </Text>
          </View>

          <View style={styles.statusAndTimeRow}>
            <Text style={[styles.timestampText, { color: theme.textMuted }]}>
              {formatDate(item.createdAt)}
            </Text>
            <StatusBadge label={item.paymentStatus} tone={statusTone} dot isDarkMode={isDarkMode} />
          </View>
        </View>

        <View style={styles.cardMainRow}>
          <View style={styles.amountBlock}>
            <Text style={[styles.currencySymbol, { color: theme.textPrimary }]}>₹</Text>
            <Text style={[styles.totalAmountText, { color: theme.textPrimary }, TabularNumsStyle]}>
              {item.totalAmount.toFixed(2)}
            </Text>
          </View>

          <View
            style={[
              styles.paymentModePill,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
            ]}
          >
            {item.paymentMode === 'UPI' && (
              <>
                <QrCodeIcon size={12} color={theme.textPrimary} strokeWidth={2.3} />
                <Text style={[styles.paymentModeText, { color: theme.textPrimary }]}>UPI</Text>
              </>
            )}
            {item.paymentMode === 'CASH' && (
              <>
                <BanknoteIcon size={12} color={theme.greenText} strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: theme.greenText }]}>CASH</Text>
              </>
            )}
            {item.paymentMode === 'SPLIT' && (
              <>
                <SplitIcon size={12} color={theme.amberText} strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: theme.amberText }]}>SPLIT</Text>
              </>
            )}
          </View>
        </View>

        <View style={[styles.itemsSummaryRow, { backgroundColor: theme.surfaceRaised }]}>
          <Text style={[styles.itemsSummaryText, { color: theme.textSecondary }]} numberOfLines={1}>
            {item.items && item.items.length > 0
              ? item.items
                  .map((it) => `${it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `${it.quantity}×`} ${it.productName}`)
                  .join('  ·  ')
              : sanitizeHoldNote(item.holdNote) || '1× Quick Sale'}
          </Text>
          <View style={[styles.itemCountBadge, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.itemCountBadgeText, { color: theme.textPrimary }]}>
              {item.items && item.items.length > 0
                ? `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`
                : '1 item'}
            </Text>
          </View>
        </View>

        {sanitizeHoldNote(item.holdNote) ? (
          <View style={[styles.noteBox, { backgroundColor: theme.amberBg, borderColor: theme.amberBorder }]}>
            <Text style={[styles.noteText, { color: theme.amberText }]} numberOfLines={1}>
              Note: {sanitizeHoldNote(item.holdNote)}
            </Text>
          </View>
        ) : null}

        <View style={[styles.cardActionsRow, { borderTopColor: theme.borderLight }]}>
          <TouchableOpacity
            style={[
              styles.actionBtnWhatsApp,
              { backgroundColor: theme.greenBg, borderColor: theme.greenBorder },
              WebInteractiveStyle,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              onOpenWhatsAppInvoice(item);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Send WhatsApp bill for invoice ${item.orderNumber}`}
          >
            <WhatsAppIcon size={13} color={theme.greenText} strokeWidth={2.2} />
            <Text style={[styles.actionBtnWhatsAppText, { color: theme.greenText }]}>WhatsApp Bill</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtnIcon,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
              WebInteractiveStyle,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              onOpenThermalPrint(item);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Print invoice"
          >
            <PrinterIcon size={14} color={theme.textPrimary} strokeWidth={2.2} />
          </TouchableOpacity>

          {isOwner && (item.paymentStatus === 'CANCELLED' || item.paymentStatus === 'PAID') && onDeleteOrder && (
            <TouchableOpacity
              style={[
                styles.actionBtnIcon,
                { backgroundColor: theme.redBg, borderColor: theme.redBorder },
                WebInteractiveStyle,
              ]}
              onPress={(e) => {
                e.stopPropagation();
                confirmDeleteOrder(item);
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={item.paymentStatus === 'PAID' ? 'Delete paid invoice' : 'Delete cancelled invoice'}
            >
              <TrashIcon size={14} color={theme.redText} strokeWidth={2.2} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionBtnDetails, WebInteractiveStyle]}
            onPress={() => setSelectedOrder(item)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="View invoice details"
          >
            <EyeIcon size={13} color={theme.textMuted} strokeWidth={2.2} />
            <Text style={[styles.actionBtnDetailsText, { color: theme.textMuted }]}>Details</Text>
            <ChevronRightIcon size={12} color={theme.textSubtle} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        key={`inv-list-${numColumns}`}
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        columnWrapperStyle={numColumns === 2 ? styles.gridRow : undefined}
        renderItem={renderInvoiceCard}
        contentContainerStyle={[
          styles.listContent,
          isWide && styles.listContentWide,
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <FadeInSlide offset={6} style={styles.headerComponentContainer}>
            <View style={styles.headerTitleRow}>
              <View>
                <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Invoices</Text>
                <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                  Store billing records, GST receipts & WhatsApp shares
                </Text>
              </View>
              <View
                style={[
                  styles.totalBadge,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.totalBadgeNum, { color: theme.textPrimary }, TabularNumsStyle]}>
                  {stats.totalCount}
                </Text>
                <Text style={[styles.totalBadgeLabel, { color: theme.textMuted }]}>Total Paid</Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>TODAY'S REVENUE</Text>
                <Text style={[styles.kpiValue, { color: theme.textPrimary }, TabularNumsStyle]}>
                  ₹{stats.todayRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </Text>
                <Text style={[styles.kpiSub, { color: theme.textSubtle }]}>
                  {stats.todayCount} {stats.todayCount === 1 ? 'bill' : 'bills'} today
                </Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>TOTAL REVENUE</Text>
                <Text style={[styles.kpiValue, { color: theme.textPrimary }, TabularNumsStyle]}>
                  ₹{stats.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </Text>
                <Text style={[styles.kpiSub, { color: theme.textSubtle }, TabularNumsStyle]}>
                  Avg. ₹{stats.avgBill.toFixed(0)} / bill
                </Text>
              </View>
            </View>

            <SearchField
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search invoice #, items, amount, or notes..."
              isDarkMode={isDarkMode}
              returnKeyType="search"
              style={{ marginBottom: 10 }}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScrollWrapper}
              contentContainerStyle={styles.filterScroll}
            >
              {filterTabs
                .filter((t) => t.show)
                .map((tab) => {
                  const isActive = activeFilter === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: isActive ? theme.primary : theme.surface,
                          borderColor: isActive ? theme.primary : theme.border,
                        },
                        WebInteractiveStyle,
                      ]}
                      onPress={() => setActiveFilter(tab.key)}
                      activeOpacity={0.8}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          { color: isActive ? theme.primaryText : theme.textSecondary },
                          isActive && { fontWeight: '700' },
                        ]}
                      >
                        {tab.label} ({tab.count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </FadeInSlide>
        }
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
            />
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            isDarkMode={isDarkMode}
            icon={<FileTextIcon size={26} color={theme.textMuted} strokeWidth={1.8} />}
            title="No invoices found"
            subtitle={
              searchQuery.trim()
                ? `No invoices match "${searchQuery}". Try searching by invoice number or item name.`
                : 'Complete orders in the Bill tab to generate customer invoices and receipts.'
            }
            actionLabel={searchQuery.trim() || activeFilter !== 'ALL' ? 'Clear Filters' : undefined}
            onAction={
              searchQuery.trim() || activeFilter !== 'ALL'
                ? () => {
                    setSearchQuery('');
                    setActiveFilter('ALL');
                  }
                : undefined
            }
          />
        }
      />

      {/* Invoice Detail Modal */}
      <Modal
        visible={!!selectedOrder}
        animationType={isWide ? 'fade' : 'slide'}
        transparent
        onRequestClose={() => setSelectedOrder(null)}
      >
        <View style={[styles.modalBackdrop, isWide && styles.modalBackdropCentered]}>
          <View
            style={[
              styles.modalCard,
              isWide && styles.modalCardCentered,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderLight }]}>
              <View>
                <Text style={[styles.modalInvoiceTitle, { color: theme.textPrimary }, TabularNumsStyle]}>
                  Invoice #{selectedOrder?.orderNumber}
                </Text>
                <Text style={[styles.modalInvoiceDate, { color: theme.textMuted }]}>
                  {formatDate(selectedOrder?.createdAt)}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.modalCloseBtn,
                  { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  WebInteractiveStyle,
                ]}
                onPress={() => setSelectedOrder(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close invoice details"
              >
                <CloseIcon size={18} color={theme.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <View
                style={[
                  styles.modalStatusBanner,
                  { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                ]}
              >
                <View style={styles.modalStatusLeft}>
                  {selectedOrder?.paymentStatus === 'PAID' ? (
                    <CheckCircleIcon size={18} color={theme.green} />
                  ) : (
                    <ClockIcon
                      size={18}
                      color={selectedOrder?.paymentStatus === 'CANCELLED' ? theme.red : theme.amber}
                    />
                  )}
                  <Text
                    style={[
                      styles.modalStatusText,
                      {
                        color:
                          selectedOrder?.paymentStatus === 'PAID'
                            ? theme.greenText
                            : selectedOrder?.paymentStatus === 'CANCELLED'
                            ? theme.redText
                            : theme.amberText,
                      },
                    ]}
                  >
                    {selectedOrder?.paymentStatus === 'PAID'
                      ? 'Payment Completed'
                      : selectedOrder?.paymentStatus}
                  </Text>
                </View>
                <Text style={[styles.modalTotalAmount, { color: theme.textPrimary }, TabularNumsStyle]}>
                  ₹{selectedOrder?.totalAmount.toFixed(2)}
                </Text>
              </View>

              <Text style={[styles.modalSectionHeading, { color: theme.textMuted }]}>
                Purchased Items
              </Text>
              <View
                style={[
                  styles.itemsTable,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                {selectedOrder?.items && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((it, idx) => (
                    <View
                      key={it.id || idx}
                      style={[styles.tableRow, { borderBottomColor: theme.borderLight }]}
                    >
                      <View style={styles.itemColLeft}>
                        <Text style={[styles.tableItemName, { color: theme.textPrimary }]}>
                          {it.productName}
                        </Text>
                        <Text style={[styles.tableItemUnit, { color: theme.textMuted }, TabularNumsStyle]}>
                          ₹{it.unitPrice.toFixed(0)} per unit
                        </Text>
                      </View>
                      <Text style={[styles.tableQty, { color: theme.textSecondary }, TabularNumsStyle]}>
                        {it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `×${it.quantity}`}
                      </Text>
                      <Text style={[styles.tableLineTotal, { color: theme.textPrimary }, TabularNumsStyle]}>
                        ₹{it.totalPrice.toFixed(2)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View style={[styles.tableRow, { borderBottomColor: theme.borderLight }]}>
                    <View style={styles.itemColLeft}>
                      <Text style={[styles.tableItemName, { color: theme.textPrimary }]}>
                        {sanitizeHoldNote(selectedOrder?.holdNote) || 'Quick Sale / Standard Bill'}
                      </Text>
                      <Text style={[styles.tableItemUnit, { color: theme.textMuted }]}>
                        Over-the-counter transaction
                      </Text>
                    </View>
                    <Text style={[styles.tableQty, { color: theme.textSecondary }]}>×1</Text>
                    <Text style={[styles.tableLineTotal, { color: theme.textPrimary }, TabularNumsStyle]}>
                      ₹{selectedOrder?.totalAmount.toFixed(2)}
                    </Text>
                  </View>
                )}
              </View>

              <View style={[styles.modalBillSummary, { backgroundColor: theme.surfaceRaised }]}>
                <View style={styles.summaryLine}>
                  <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>Taxable Amount</Text>
                  <Text style={[styles.summaryVal, { color: theme.textPrimary }, TabularNumsStyle]}>
                    ₹{(selectedOrder?.taxableSubtotal || selectedOrder?.subtotal || selectedOrder?.totalAmount || 0).toFixed(2)}
                  </Text>
                </View>
                {selectedOrder?.discount ? (
                  <View style={styles.summaryLine}>
                    <Text style={[styles.summaryLabel, { color: theme.green }]}>Discount</Text>
                    <Text style={[styles.summaryVal, { color: theme.green }, TabularNumsStyle]}>
                      -₹{selectedOrder.discount.toFixed(2)}
                    </Text>
                  </View>
                ) : null}
                {selectedOrder?.taxAmount ? (
                  <>
                    {selectedOrder.isInterState || (selectedOrder.igstAmount && selectedOrder.igstAmount > 0) ? (
                      <View style={styles.summaryLine}>
                        <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>
                          Integrated GST (IGST)
                        </Text>
                        <Text style={[styles.summaryVal, { color: theme.textPrimary }, TabularNumsStyle]}>
                          ₹{(selectedOrder.igstAmount || selectedOrder.taxAmount).toFixed(2)}
                        </Text>
                      </View>
                    ) : (
                      <>
                        <View style={styles.summaryLine}>
                          <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>
                            Central GST (CGST)
                          </Text>
                          <Text style={[styles.summaryVal, { color: theme.textPrimary }, TabularNumsStyle]}>
                            ₹{(selectedOrder.cgstAmount !== undefined ? selectedOrder.cgstAmount : selectedOrder.taxAmount / 2).toFixed(2)}
                          </Text>
                        </View>
                        <View style={styles.summaryLine}>
                          <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>
                            State GST (SGST)
                          </Text>
                          <Text style={[styles.summaryVal, { color: theme.textPrimary }, TabularNumsStyle]}>
                            ₹{(selectedOrder.sgstAmount !== undefined ? selectedOrder.sgstAmount : selectedOrder.taxAmount / 2).toFixed(2)}
                          </Text>
                        </View>
                      </>
                    )}
                    <View style={[styles.summaryLine, { marginTop: 2 }]}>
                      <Text style={[styles.summaryLabel, { fontWeight: '700', color: theme.textPrimary }]}>
                        Total GST
                      </Text>
                      <Text style={[styles.summaryVal, { fontWeight: '700', color: theme.textPrimary }, TabularNumsStyle]}>
                        ₹{selectedOrder.taxAmount.toFixed(2)}
                      </Text>
                    </View>
                  </>
                ) : null}
                <View style={[styles.summaryLine, styles.summaryTotalLine, { borderTopColor: theme.border }]}>
                  <Text style={[styles.summaryTotalLabel, { color: theme.textPrimary }]}>Grand Total</Text>
                  <Text style={[styles.summaryTotalVal, { color: theme.textPrimary }, TabularNumsStyle]}>
                    ₹{selectedOrder?.totalAmount.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.paymentDetailsBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.paymentDetailsLabel, { color: theme.textMuted }]}>Payment Method</Text>
                <Text style={[styles.paymentDetailsVal, { color: theme.textPrimary }]}>
                  {selectedOrder?.paymentMode}
                  {selectedOrder?.paymentReference ? ` · Ref: ${selectedOrder.paymentReference}` : ''}
                </Text>
                {(() => {
                  const cleanNote = sanitizeHoldNote(selectedOrder?.holdNote);
                  return cleanNote ? (
                    <Text style={[styles.paymentNoteVal, { color: theme.amberText }]}>Note: {cleanNote}</Text>
                  ) : null;
                })()}
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: theme.borderLight }]}>
              <TouchableOpacity
                style={[styles.modalActionWhatsApp, WebInteractiveStyle]}
                onPress={() => {
                  if (selectedOrder) {
                    setSelectedOrder(null);
                    onOpenWhatsAppInvoice(selectedOrder);
                  }
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Send invoice on WhatsApp"
              >
                <WhatsAppIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.modalActionWhatsAppText}>Send WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalActionPrint,
                  { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  WebInteractiveStyle,
                ]}
                onPress={() => {
                  if (selectedOrder) {
                    setSelectedOrder(null);
                    onOpenThermalPrint(selectedOrder);
                  }
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Print thermal receipt"
              >
                <PrinterIcon size={16} color={theme.textPrimary} strokeWidth={2.3} />
                <Text style={[styles.modalActionPrintText, { color: theme.textPrimary }]}>Print Thermal</Text>
              </TouchableOpacity>

              {isOwner &&
                (selectedOrder?.paymentStatus === 'CANCELLED' || selectedOrder?.paymentStatus === 'PAID') &&
                onDeleteOrder && (
                  <TouchableOpacity
                    style={[
                      styles.modalActionDelete,
                      { backgroundColor: theme.redBg, borderColor: theme.redBorder },
                      WebInteractiveStyle,
                    ]}
                    onPress={() => {
                      if (selectedOrder) {
                        confirmDeleteOrder(selectedOrder);
                      }
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Delete invoice"
                  >
                    <TrashIcon size={16} color={theme.redText} strokeWidth={2.3} />
                  </TouchableOpacity>
                )}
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
  },
  headerComponentContainer: {
    paddingTop: 4,
    marginBottom: 4,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingTop: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  headerSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  totalBadge: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  totalBadgeNum: {
    fontSize: 16,
    fontWeight: '800',
  },
  totalBadgeLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: -0.4,
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  filterScrollWrapper: {
    marginHorizontal: -16,
    marginBottom: 4,
  },
  filterScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 10,
    paddingBottom: 110,
  },
  listContentWide: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 48,
  },
  gridRow: {
    justifyContent: 'space-between',
    gap: 12,
  },
  invoiceCard: {
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1,
  },
  invoiceCardHalf: {
    width: '49%',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  invoiceIdWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  invoiceIdText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statusAndTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timestampText: {
    fontSize: 11,
    fontWeight: '500',
  },
  cardMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  amountBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  currencySymbol: {
    fontSize: 15,
    fontWeight: '700',
  },
  totalAmountText: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  paymentModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  paymentModeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  itemsSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: Radius.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  itemsSummaryText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
    marginRight: 8,
  },
  itemCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  itemCountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  noteBox: {
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 10,
    borderWidth: 1,
  },
  noteText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  actionBtnWhatsApp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 11,
    height: 32,
    borderRadius: Radius.sm,
  },
  actionBtnWhatsAppText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  actionBtnIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.sm,
  },
  actionBtnDetails: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingVertical: 6,
    paddingLeft: 8,
  },
  actionBtnDetailsText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 11, 16, 0.6)',
    justifyContent: 'flex-end',
  },
  modalBackdropCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    maxHeight: Platform.OS === 'android' ? '84%' : '88%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  modalCardCentered: {
    width: '100%',
    maxWidth: 560,
    borderRadius: Radius.xl,
    borderWidth: 1,
    maxHeight: '86%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  modalInvoiceTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalInvoiceDate: {
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  modalStatusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  modalStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalStatusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalTotalAmount: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalSectionHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  itemsTable: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 14,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  itemColLeft: {
    flex: 1,
    paddingRight: 8,
  },
  tableItemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  tableItemUnit: {
    fontSize: 11,
    marginTop: 2,
  },
  tableQty: {
    fontSize: 12.5,
    fontWeight: '700',
    width: 48,
    textAlign: 'center',
  },
  tableLineTotal: {
    fontSize: 13,
    fontWeight: '700',
    width: 72,
    textAlign: 'right',
  },
  modalBillSummary: {
    borderRadius: Radius.md,
    padding: 14,
    gap: 7,
    marginBottom: 14,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12.5,
  },
  summaryVal: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  summaryTotalLine: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  summaryTotalVal: {
    fontSize: 17,
    fontWeight: '800',
  },
  paymentDetailsBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  paymentDetailsLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 3,
  },
  paymentDetailsVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  paymentNoteVal: {
    fontSize: 11.5,
    marginTop: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  modalActionWhatsApp: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    height: 44,
    borderRadius: Radius.md,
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
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  modalActionPrintText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalActionDelete: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
