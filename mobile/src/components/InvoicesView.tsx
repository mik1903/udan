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
  Alert,
} from 'react-native';
import { Order, OrderItem } from '../types';
import {
  SearchIcon,
  CloseIcon,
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
} from './Icons';
import { Colors } from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';
import { sanitizeHoldNote } from '../utils/gstHelper';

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
  organization,
  isOwner = false,
  onDeleteOrder,
  onOpenWhatsAppInvoice,
  onOpenThermalPrint,
  onRefresh,
  isRefreshing = false,
  isDarkMode = false,
}: InvoicesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Exclude soft-deleted orders so deleted invoices disappear from Invoices & move to Profile Recycle Bin
  const activeOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus !== 'DELETED'),
    [orders],
  );

  // Compute KPI statistics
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

  // Filter & Search Logic
  const filteredOrders = useMemo(() => {
    return activeOrders.filter((o) => {
      // 1. Filter Tab
      if (activeFilter === 'PAID' && o.paymentStatus !== 'PAID') return false;
      if (activeFilter === 'PENDING' && o.paymentStatus !== 'PENDING' && o.paymentStatus !== 'HOLD') return false;
      if (activeFilter === 'CANCELLED' && o.paymentStatus !== 'CANCELLED') return false;
      if (activeFilter === 'UPI' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'UPI')) return false;
      if (activeFilter === 'CASH' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'CASH')) return false;
      if (activeFilter === 'SPLIT' && (o.paymentStatus !== 'PAID' || o.paymentMode !== 'SPLIT')) return false;

      // 2. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const orderNum = (o.orderNumber || '').toLowerCase();
        const note = (sanitizeHoldNote(o.holdNote) || '').toLowerCase();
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
  }, [activeOrders, activeFilter, searchQuery]);

  // Counts for filter pills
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

  const confirmDeleteCancelledOrder = (order: Order) => {
    if (!isOwner || !onDeleteOrder || order.paymentStatus !== 'CANCELLED') return;
    Alert.alert(
      'Delete Cancelled Invoice',
      `Remove cancelled invoice #${order.orderNumber} from active invoices? You can restore it anytime from Profile.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (selectedOrder?.id === order.id) {
              setSelectedOrder(null);
            }
            void onDeleteOrder(order.id, order.orderNumber);
          },
        },
      ],
    );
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
    const itemCount = item.items?.length || 0;

    return (
      <TouchableOpacity
        style={[styles.invoiceCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
        onPress={() => setSelectedOrder(item)}
        activeOpacity={0.88}
      >
        {/* Top Header Row */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.invoiceIdWrapper}>
            <FileTextIcon size={14} color={isDarkMode ? '#FFFFFF' : '#000000'} strokeWidth={2.2} />
            <Text style={[styles.invoiceIdText, isDarkMode && { color: '#FFFFFF' }]}>#{item.orderNumber}</Text>
          </View>

          <View style={styles.statusAndTimeRow}>
            <Text style={[styles.timestampText, isDarkMode && { color: '#94A3B8' }]}>{formatDate(item.createdAt)}</Text>
            <View
              style={[
                styles.statusBadge,
                isPaid && (isDarkMode ? { backgroundColor: 'rgba(16, 185, 129, 0.15)' } : styles.statusBadgePaid),
                isPending && (isDarkMode ? { backgroundColor: 'rgba(245, 158, 11, 0.15)' } : styles.statusBadgePending),
                !isPaid && !isPending && (isDarkMode ? { backgroundColor: 'rgba(239, 68, 68, 0.15)' } : styles.statusBadgeCancelled),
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
                  isPaid && (isDarkMode ? { color: '#34D399' } : styles.statusTextPaid),
                  isPending && (isDarkMode ? { color: '#FBBF24' } : styles.statusTextPending),
                  !isPaid && !isPending && (isDarkMode ? { color: '#F87171' } : styles.statusTextCancelled),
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
            <Text style={[styles.currencySymbol, isDarkMode && { color: '#FFFFFF' }]}>₹</Text>
            <Text style={[styles.totalAmountText, isDarkMode && { color: '#FFFFFF' }]}>{item.totalAmount.toFixed(2)}</Text>
          </View>

          <View style={[styles.paymentModePill, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}>
            {item.paymentMode === 'UPI' && (
              <>
                <QrCodeIcon size={12} color={isDarkMode ? '#FFFFFF' : '#111827'} strokeWidth={2.4} />
                <Text style={[styles.paymentModeText, { color: isDarkMode ? '#FFFFFF' : '#111827' }]}>UPI</Text>
              </>
            )}
            {item.paymentMode === 'CASH' && (
              <>
                <BanknoteIcon size={12} color={isDarkMode ? '#34D399' : '#065F46'} strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: isDarkMode ? '#34D399' : '#065F46' }]}>CASH</Text>
              </>
            )}
            {item.paymentMode === 'SPLIT' && (
              <>
                <SplitIcon size={12} color={isDarkMode ? '#FBBF24' : '#92400E'} strokeWidth={2.2} />
                <Text style={[styles.paymentModeText, { color: isDarkMode ? '#FBBF24' : '#92400E' }]}>SPLIT</Text>
              </>
            )}
          </View>
        </View>

        {/* Items Summary Row */}
        {item.items && item.items.length > 0 ? (
          <View style={[styles.itemsSummaryRow, isDarkMode && { backgroundColor: '#20232B' }]}>
            <Text style={[styles.itemsSummaryText, isDarkMode && { color: '#94A3B8' }]} numberOfLines={1}>
              {item.items.map((it) => `${it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `${it.quantity}×`} ${it.productName}`).join('  ·  ')}
            </Text>
            <View style={[styles.itemCountBadge, isDarkMode && { backgroundColor: '#2A2E39' }]}>
              <Text style={[styles.itemCountBadgeText, isDarkMode && { color: '#FFFFFF' }]}>
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={[styles.itemsSummaryRow, isDarkMode && { backgroundColor: '#20232B' }]}>
            <Text style={[styles.itemsSummaryText, isDarkMode && { color: '#94A3B8' }]} numberOfLines={1}>
              {sanitizeHoldNote(item.holdNote) || '1× Quick Sale'}
            </Text>
            <View style={[styles.itemCountBadge, isDarkMode && { backgroundColor: '#2A2E39' }]}>
              <Text style={[styles.itemCountBadgeText, isDarkMode && { color: '#FFFFFF' }]}>
                1 item
              </Text>
            </View>
          </View>
        )}

        {/* Customer Note if present */}
        {sanitizeHoldNote(item.holdNote) ? (
          <View style={[styles.noteBox, isDarkMode && { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
            <Text style={[styles.noteText, isDarkMode && { color: '#FBBF24' }]} numberOfLines={1}>
              Note: {sanitizeHoldNote(item.holdNote)}
            </Text>
          </View>
        ) : null}

        {/* Action Buttons Row */}
        <View style={[styles.cardActionsRow, isDarkMode && { borderTopColor: '#20232B' }]}>
          <TouchableOpacity
            style={[
              styles.actionBtnWhatsApp,
              isDarkMode && { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.30)' },
            ]}
            onPress={(e) => {
              e.stopPropagation();
              onOpenWhatsAppInvoice(item);
            }}
            activeOpacity={0.8}
          >
            <WhatsAppIcon size={13} color={isDarkMode ? '#34D399' : '#065F46'} strokeWidth={2.2} />
            <Text style={[styles.actionBtnWhatsAppText, isDarkMode && { color: '#34D399' }]}>WhatsApp Bill</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtnPrint, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
            onPress={(e) => {
              e.stopPropagation();
              onOpenThermalPrint(item);
            }}
            activeOpacity={0.8}
            accessibilityLabel="Print invoice"
          >
            <PrinterIcon size={14} color={isDarkMode ? '#FFFFFF' : '#111827'} strokeWidth={2.2} />
          </TouchableOpacity>

          {isOwner && item.paymentStatus === 'CANCELLED' && onDeleteOrder && (
            <TouchableOpacity
              style={[
                styles.actionBtnDelete,
                isDarkMode && { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(248, 113, 113, 0.30)' },
              ]}
              onPress={(e) => {
                e.stopPropagation();
                confirmDeleteCancelledOrder(item);
              }}
              activeOpacity={0.8}
              accessibilityLabel="Delete cancelled invoice"
            >
              <TrashIcon size={14} color={isDarkMode ? '#F87171' : '#991B1B'} strokeWidth={2.2} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.actionBtnDetails}
            onPress={() => setSelectedOrder(item)}
            activeOpacity={0.8}
          >
            <EyeIcon size={13} color={isDarkMode ? '#94A3B8' : '#475569'} strokeWidth={2.2} />
            <Text style={[styles.actionBtnDetailsText, isDarkMode && { color: '#94A3B8' }]}>Details</Text>
            <ChevronRightIcon size={12} color={isDarkMode ? '#64748B' : '#64748B'} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, isDarkMode && { backgroundColor: '#0B0D13' }]}>
      {/* Invoices List with Integrated Scrolling Header */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={renderInvoiceCard}
        contentContainerStyle={[styles.listContent, isDarkMode && { backgroundColor: '#0B0D13' }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerComponentContainer}>
            {/* Top Header Section */}
            <View style={styles.headerTitleRow}>
              <View>
                <Text style={[styles.headerTitle, isDarkMode && { color: '#FFFFFF' }]}>Invoices</Text>
                <Text style={[styles.headerSub, isDarkMode && { color: '#94A3B8' }]}>Store billing records & receipts</Text>
              </View>
              <View style={[styles.totalBadge, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39', borderWidth: 1 }]}>
                <Text style={[styles.totalBadgeNum, isDarkMode && { color: '#FFFFFF' }]}>{stats.totalCount}</Text>
                <Text style={[styles.totalBadgeLabel, isDarkMode && { color: '#94A3B8' }]}>Total Paid</Text>
              </View>
            </View>

            {/* KPI Mini Summary Row */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>TODAY'S REVENUE</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>₹{stats.todayRevenue.toFixed(0)}</Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>{stats.todayCount} bills today</Text>
              </View>

              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>TOTAL REVENUE</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>₹{stats.totalRevenue.toFixed(0)}</Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>Avg. ₹{stats.avgBill.toFixed(0)} / bill</Text>
              </View>
            </View>

            {/* Search Bar */}
            <View style={[styles.searchBar, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <SearchIcon size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <TextInput
                style={[styles.searchInput, isDarkMode && { color: '#FFFFFF' }]}
                placeholder="Search invoice #, items, notes..."
                placeholderTextColor={isDarkMode ? '#64748B' : '#94A3B8'}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <CloseIcon size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                </TouchableOpacity>
              )}
            </View>

            {/* Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScrollWrapper}
              contentContainerStyle={styles.filterScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filterPill,
                  activeFilter === 'ALL' && styles.filterPillActive,
                  isDarkMode && (activeFilter === 'ALL'
                    ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                    : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                ]}
                onPress={() => setActiveFilter('ALL')}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterPillText,
                  activeFilter === 'ALL' && styles.filterPillTextActive,
                  isDarkMode && (activeFilter === 'ALL' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                ]}>
                  All ({counts.all})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterPill,
                  activeFilter === 'PAID' && styles.filterPillActive,
                  isDarkMode && (activeFilter === 'PAID'
                    ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                    : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                ]}
                onPress={() => setActiveFilter('PAID')}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterPillText,
                  activeFilter === 'PAID' && styles.filterPillTextActive,
                  isDarkMode && (activeFilter === 'PAID' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                ]}>
                  Paid ({counts.paid})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterPill,
                  activeFilter === 'UPI' && styles.filterPillActive,
                  isDarkMode && (activeFilter === 'UPI'
                    ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                    : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                ]}
                onPress={() => setActiveFilter('UPI')}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterPillText,
                  activeFilter === 'UPI' && styles.filterPillTextActive,
                  isDarkMode && (activeFilter === 'UPI' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                ]}>
                  UPI ({counts.upi})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterPill,
                  activeFilter === 'CASH' && styles.filterPillActive,
                  isDarkMode && (activeFilter === 'CASH'
                    ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                    : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                ]}
                onPress={() => setActiveFilter('CASH')}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterPillText,
                  activeFilter === 'CASH' && styles.filterPillTextActive,
                  isDarkMode && (activeFilter === 'CASH' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                ]}>
                  Cash ({counts.cash})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterPill,
                  activeFilter === 'SPLIT' && styles.filterPillActive,
                  isDarkMode && (activeFilter === 'SPLIT'
                    ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                    : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                ]}
                onPress={() => setActiveFilter('SPLIT')}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterPillText,
                  activeFilter === 'SPLIT' && styles.filterPillTextActive,
                  isDarkMode && (activeFilter === 'SPLIT' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                ]}>
                  Split ({counts.split})
                </Text>
              </TouchableOpacity>

              {counts.pending > 0 && (
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    activeFilter === 'PENDING' && styles.filterPillActive,
                    isDarkMode && (activeFilter === 'PENDING'
                      ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                      : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                  ]}
                  onPress={() => setActiveFilter('PENDING')}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.filterPillText,
                    activeFilter === 'PENDING' && styles.filterPillTextActive,
                    isDarkMode && (activeFilter === 'PENDING' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                  ]}>
                    Pending ({counts.pending})
                  </Text>
                </TouchableOpacity>
              )}

              {counts.cancelled > 0 && (
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    activeFilter === 'CANCELLED' && styles.filterPillActive,
                    isDarkMode && (activeFilter === 'CANCELLED'
                      ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                      : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                  ]}
                  onPress={() => setActiveFilter('CANCELLED')}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.filterPillText,
                    activeFilter === 'CANCELLED' && styles.filterPillTextActive,
                    isDarkMode && (activeFilter === 'CANCELLED' ? { color: '#0F1115' } : { color: '#94A3B8' }),
                  ]}>
                    Cancelled ({counts.cancelled})
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        }
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={isDarkMode ? '#FFFFFF' : '#000000'} />
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, isDarkMode && { backgroundColor: '#1E212B' }]}>
              <FileTextIcon size={28} color={isDarkMode ? '#64748B' : '#94A3B8'} strokeWidth={1.8} />
            </View>
            <Text style={[styles.emptyTitle, isDarkMode && { color: '#FFFFFF' }]}>No Invoices Found</Text>
            <Text style={[styles.emptySub, isDarkMode && { color: '#94A3B8' }]}>
              {searchQuery.trim()
                ? `No invoices match "${searchQuery}".`
                : 'Complete orders in the Bill tab to generate customer invoices.'}
            </Text>
          </View>
        }
      />

      {/* ===================== INVOICE DETAIL MODAL ===================== */}
      <Modal visible={!!selectedOrder} animationType="slide" transparent onRequestClose={() => setSelectedOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, isDarkMode && { backgroundColor: '#16181F', borderTopWidth: 1, borderColor: '#2A2E39' }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
              <View>
                <Text style={[styles.modalInvoiceTitle, isDarkMode && { color: '#FFFFFF' }]}>Invoice #{selectedOrder?.orderNumber}</Text>
                <Text style={[styles.modalInvoiceDate, isDarkMode && { color: '#94A3B8' }]}>{formatDate(selectedOrder?.createdAt)}</Text>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, isDarkMode && { backgroundColor: '#20232B', borderWidth: 1, borderColor: '#2A2E39' }]}
                onPress={() => setSelectedOrder(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={18} color={isDarkMode ? '#FFFFFF' : '#111827'} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* Payment Status Banner */}
              <View style={[styles.modalStatusBanner, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}>
                <View style={styles.modalStatusLeft}>
                  {selectedOrder?.paymentStatus === 'PAID' ? (
                    <CheckCircleIcon size={18} color="#10B981" />
                  ) : (
                    <ClockIcon
                      size={18}
                      color={selectedOrder?.paymentStatus === 'CANCELLED' ? '#EF4444' : '#F59E0B'}
                    />
                  )}
                  <Text
                    style={[
                      styles.modalStatusText,
                      selectedOrder?.paymentStatus === 'PAID'
                        ? isDarkMode && { color: '#34D399' }
                        : selectedOrder?.paymentStatus === 'CANCELLED'
                        ? { color: isDarkMode ? '#F87171' : '#991B1B' }
                        : { color: isDarkMode ? '#FBBF24' : '#92400E' },
                    ]}
                  >
                    {selectedOrder?.paymentStatus === 'PAID' ? 'Payment Completed' : selectedOrder?.paymentStatus}
                  </Text>
                </View>
                <Text style={[styles.modalTotalAmount, isDarkMode && { color: '#FFFFFF' }]}>₹{selectedOrder?.totalAmount.toFixed(2)}</Text>
              </View>

              {/* Items Breakdown Table */}
              <Text style={[styles.modalSectionHeading, isDarkMode && { color: '#94A3B8' }]}>Purchased Items</Text>
              <View style={[styles.itemsTable, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2A2E39' }]}>
                {selectedOrder?.items && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((it, idx) => (
                    <View key={it.id || idx} style={[styles.tableRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                      <View style={styles.itemColLeft}>
                        <Text style={[styles.tableItemName, isDarkMode && { color: '#FFFFFF' }]}>{it.productName}</Text>
                        <Text style={[styles.tableItemUnit, isDarkMode && { color: '#94A3B8' }]}>₹{it.unitPrice.toFixed(0)} per unit</Text>
                      </View>
                      <Text style={[styles.tableQty, isDarkMode && { color: '#94A3B8' }]}>
                        {it.quantity < 1 ? formatQuantityWithUnit(it.quantity, 'KG') : `×${it.quantity}`}
                      </Text>
                      <Text style={[styles.tableLineTotal, isDarkMode && { color: '#FFFFFF' }]}>₹{it.totalPrice.toFixed(2)}</Text>
                    </View>
                  ))
                ) : (
                  <View style={[styles.tableRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                    <View style={styles.itemColLeft}>
                      <Text style={[styles.tableItemName, isDarkMode && { color: '#FFFFFF' }]}>
                        {sanitizeHoldNote(selectedOrder?.holdNote) || 'Quick Sale / Standard Bill'}
                      </Text>
                      <Text style={[styles.tableItemUnit, isDarkMode && { color: '#94A3B8' }]}>Over-the-counter transaction</Text>
                    </View>
                    <Text style={[styles.tableQty, isDarkMode && { color: '#94A3B8' }]}>×1</Text>
                    <Text style={[styles.tableLineTotal, isDarkMode && { color: '#FFFFFF' }]}>₹{selectedOrder?.totalAmount.toFixed(2)}</Text>
                  </View>
                )}
              </View>

              {/* Bill Totals Summary */}
              <View style={[styles.modalBillSummary, isDarkMode && { backgroundColor: '#20232B' }]}>
                <View style={styles.summaryLine}>
                  <Text style={[styles.summaryLabel, isDarkMode && { color: '#94A3B8' }]}>Taxable Amount</Text>
                  <Text style={[styles.summaryVal, isDarkMode && { color: '#FFFFFF' }]}>₹{(selectedOrder?.taxableSubtotal || selectedOrder?.subtotal || selectedOrder?.totalAmount || 0).toFixed(2)}</Text>
                </View>
                {selectedOrder?.discount ? (
                  <View style={styles.summaryLine}>
                    <Text style={[styles.summaryLabel, { color: '#10B981' }]}>Discount</Text>
                    <Text style={[styles.summaryVal, { color: '#10B981' }]}>-₹{selectedOrder.discount.toFixed(2)}</Text>
                  </View>
                ) : null}
                {selectedOrder?.taxAmount ? (
                  <>
                    {selectedOrder.isInterState || (selectedOrder.igstAmount && selectedOrder.igstAmount > 0) ? (
                      <View style={styles.summaryLine}>
                        <Text style={[styles.summaryLabel, isDarkMode && { color: '#94A3B8' }]}>Integrated GST (IGST)</Text>
                        <Text style={[styles.summaryVal, isDarkMode && { color: '#FFFFFF' }]}>
                          ₹{(selectedOrder.igstAmount || selectedOrder.taxAmount).toFixed(2)}
                        </Text>
                      </View>
                    ) : (
                      <>
                        <View style={styles.summaryLine}>
                          <Text style={[styles.summaryLabel, isDarkMode && { color: '#94A3B8' }]}>Central GST (CGST)</Text>
                          <Text style={[styles.summaryVal, isDarkMode && { color: '#FFFFFF' }]}>
                            ₹{(selectedOrder.cgstAmount !== undefined ? selectedOrder.cgstAmount : selectedOrder.taxAmount / 2).toFixed(2)}
                          </Text>
                        </View>
                        <View style={styles.summaryLine}>
                          <Text style={[styles.summaryLabel, isDarkMode && { color: '#94A3B8' }]}>State GST (SGST)</Text>
                          <Text style={[styles.summaryVal, isDarkMode && { color: '#FFFFFF' }]}>
                            ₹{(selectedOrder.sgstAmount !== undefined ? selectedOrder.sgstAmount : selectedOrder.taxAmount / 2).toFixed(2)}
                          </Text>
                        </View>
                      </>
                    )}
                    <View style={[styles.summaryLine, { marginTop: 2 }]}>
                      <Text style={[styles.summaryLabel, { fontWeight: '700' }, isDarkMode && { color: '#FFFFFF' }]}>Total GST</Text>
                      <Text style={[styles.summaryVal, { fontWeight: '700' }, isDarkMode && { color: '#FFFFFF' }]}>₹{selectedOrder.taxAmount.toFixed(2)}</Text>
                    </View>
                    {selectedOrder.gstSlabSummaries && selectedOrder.gstSlabSummaries.length > 1 && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 }}>
                        {selectedOrder.gstSlabSummaries.map((slab) => (
                          <View key={slab.taxRate} style={{ backgroundColor: isDarkMode ? '#16181F' : '#F1F3F5', borderWidth: 1, borderColor: isDarkMode ? '#2A2E39' : '#E5E7EB', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10, color: isDarkMode ? '#94A3B8' : '#4B5563', fontWeight: '600' }}>
                              {slab.taxRate}% Slab: Tax ₹{slab.totalTax.toFixed(2)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </>
                ) : null}
                <View style={[styles.summaryLine, styles.summaryTotalLine, isDarkMode && { borderTopColor: '#2A2E39' }]}>
                  <Text style={[styles.summaryTotalLabel, isDarkMode && { color: '#FFFFFF' }]}>Grand Total</Text>
                  <Text style={[styles.summaryTotalVal, isDarkMode && { color: '#FFFFFF' }]}>₹{selectedOrder?.totalAmount.toFixed(2)}</Text>
                </View>
              </View>

              {/* Payment Details */}
              <View style={[styles.paymentDetailsBox, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2A2E39' }]}>
                <Text style={[styles.paymentDetailsLabel, isDarkMode && { color: '#94A3B8' }]}>Payment Method</Text>
                <Text style={[styles.paymentDetailsVal, isDarkMode && { color: '#FFFFFF' }]}>
                  {selectedOrder?.paymentMode}
                  {selectedOrder?.paymentReference ? ` · Ref: ${selectedOrder.paymentReference}` : ''}
                </Text>
                {(() => {
                  const cleanNote = sanitizeHoldNote(selectedOrder?.holdNote);
                  return cleanNote ? (
                    <Text style={[styles.paymentNoteVal, isDarkMode && { color: '#FBBF24' }]}>Note: {cleanNote}</Text>
                  ) : null;
                })()}
              </View>
            </ScrollView>

            {/* Modal Bottom Actions */}
            <View style={[styles.modalFooter, isDarkMode && { borderTopColor: '#20232B' }]}>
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
                style={[styles.modalActionPrint, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => {
                  if (selectedOrder) {
                    setSelectedOrder(null);
                    onOpenThermalPrint(selectedOrder);
                  }
                }}
                activeOpacity={0.8}
              >
                <PrinterIcon size={16} color={isDarkMode ? '#FFFFFF' : '#111827'} strokeWidth={2.4} />
                <Text style={[styles.modalActionPrintText, isDarkMode && { color: '#FFFFFF' }]}>Print Thermal</Text>
              </TouchableOpacity>

              {isOwner && selectedOrder?.paymentStatus === 'CANCELLED' && onDeleteOrder && (
                <TouchableOpacity
                  style={[
                    styles.modalActionDelete,
                    isDarkMode && { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(248, 113, 113, 0.30)' },
                  ]}
                  onPress={() => {
                    if (selectedOrder) {
                      confirmDeleteCancelledOrder(selectedOrder);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <TrashIcon size={16} color={isDarkMode ? '#F87171' : '#991B1B'} strokeWidth={2.4} />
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
    backgroundColor: '#F8F9FA',
  },
  headerComponentContainer: {
    paddingTop: 4,
    marginBottom: 4,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingTop: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  totalBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
  },
  totalBadgeNum: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  totalBadgeLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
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
    color: '#000000',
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
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#000000',
    paddingVertical: 0,
  },
  filterScrollWrapper: {
    marginHorizontal: -16,
    marginBottom: 4,
  },
  filterScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterPillActive: {
    backgroundColor: '#000000',
    borderColor: '#000000',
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
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 12,
    paddingBottom: 110,
  },
  invoiceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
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
    gap: 5,
  },
  invoiceIdText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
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
    backgroundColor: '#F1F3F5',
  },
  statusBadgePaid: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgePending: {
    backgroundColor: '#FFFBEB',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEF2F2',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#94A3B8',
  },
  statusDotPaid: {
    backgroundColor: '#10B981',
  },
  statusDotPending: {
    backgroundColor: '#F59E0B',
  },
  statusDotCancelled: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#4B5563',
    textTransform: 'uppercase',
  },
  statusTextPaid: {
    color: '#065F46',
  },
  statusTextPending: {
    color: '#92400E',
  },
  statusTextCancelled: {
    color: '#991B1B',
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
    gap: 3,
  },
  currencySymbol: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000000',
  },
  totalAmountText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: -0.5,
  },
  paymentModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  paymentModeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  itemsSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  itemsSummaryText: {
    flex: 1,
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '500',
    marginRight: 6,
  },
  itemCountBadge: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itemCountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#111827',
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
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  actionBtnWhatsApp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 7,
  },
  actionBtnWhatsAppText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  actionBtnPrint: {
    width: 32,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 7,
  },
  actionBtnDelete: {
    width: 32,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 7,
  },
  actionBtnDetails: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    paddingVertical: 6,
    paddingLeft: 6,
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
    color: '#000000',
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
    maxHeight: Platform.OS === 'android' ? '82%' : '88%',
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
    color: '#000000',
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
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    color: '#065F46',
  },
  modalTotalAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: '#000000',
  },
  modalSectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  itemsTable: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    borderBottomColor: '#F3F4F6',
  },
  itemColLeft: {
    flex: 1,
  },
  tableItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#000000',
  },
  tableItemUnit: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  tableQty: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    width: 40,
    textAlign: 'center',
  },
  tableLineTotal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#000000',
    width: 65,
    textAlign: 'right',
  },
  modalBillSummary: {
    backgroundColor: '#F8F9FA',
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
    color: '#000000',
  },
  summaryTotalLine: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 8,
    marginTop: 4,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
  },
  summaryTotalVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  paymentDetailsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    color: '#000000',
  },
  paymentNoteVal: {
    fontSize: 11.5,
    color: '#92400E',
    marginTop: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  modalActionWhatsApp: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10B981',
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
    backgroundColor: '#F1F3F5',
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  modalActionPrintText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  modalActionDelete: {
    width: 44,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
