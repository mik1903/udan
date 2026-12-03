import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  RefreshControl,
} from 'react-native';
import Svg, { Path, Line, Circle, Polyline, Rect, G } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { Order, Product, PaymentLog, BusinessSuggestion, BusinessSuggestionContext } from '../types';
import { CheckCircleIcon, QrCodeIcon, CheckIcon, TrashIcon, ChevronDownIcon, ChevronUpIcon, WhatsAppIcon, UsersIcon, PrinterIcon, ReceiptIcon, ChevronRightIcon } from './Icons';
import { sanitizeHoldNote } from '../utils/gstHelper';

// ─── Mini Icons ────────────────────────────────────────────────────────────────
function TrendUpIcon({ size = 14, color = '#10B981' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Svg>
  );
}

function TrendDownIcon({ size = 14, color = '#EF4444' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
      <Polyline points="17 18 23 18 23 12" />
    </Svg>
  );
}

function ReceiptSmallIcon({ size = 15, color = '#111827' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1Z" />
      <Line x1="8" y1="7" x2="16" y2="7" />
      <Line x1="8" y1="11" x2="16" y2="11" />
      <Line x1="8" y1="15" x2="13" y2="15" />
    </Svg>
  );
}

function BoxSmallIcon({ size = 15, color = '#111827' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <Polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <Line x1="12" y1="22.08" x2="12" y2="12" />
    </Svg>
  );
}

function CoinIcon({ size = 15, color = '#111827' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="10" />
      <Path d="M12 6v12M9 9h4.5a2.5 2.5 0 0 1 0 5H9" />
    </Svg>
  );
}

function StarIcon({ size = 14, color = '#F59E0B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </Svg>
  );
}

function AlertTriangleIcon({ size = 14, color = '#F59E0B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <Line x1="12" y1="9" x2="12" y2="13" />
      <Line x1="12" y1="17" x2="12.01" y2="17" />
    </Svg>
  );
}

function ShoppingBagSmallIcon({ size = 15, color = '#111827' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <Line x1="3" y1="6" x2="21" y2="6" />
      <Path d="M16 10a4 4 0 0 1-8 0" />
    </Svg>
  );
}

// ─── Sparkline Chart Component ────────────────────────────────────────────────
function Sparkline({
  data,
  color = Colors.green,
  width = 80,
  height = 32,
}: {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / range) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const d = 'M ' + pts.join(' L ');
  return (
    <Svg width={width} height={height}>
      <Path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// ─── Bar Chart (horizontal) ───────────────────────────────────────────────────
function HorizontalBar({
  value,
  max,
  color,
}: {
  value: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
      <View style={hbStyles.track}>
        <View style={[hbStyles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const hbStyles = StyleSheet.create({
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surfaceRaised,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
});

// ─── Types ────────────────────────────────────────────────────────────────────
interface AnalyzerViewProps {
  orders: Order[];
  products: Product[];
  paymentLogs: PaymentLog[];
  refreshing?: boolean;
  onRefresh?: () => Promise<void> | void;
  onManualVerify: (orderId: string, orderNumber: string) => void;
  onCancelOrder: (orderId: string) => void;
  onOpenQrAgain: (order: Order) => void;
  onDeleteOrder?: (orderId: string, orderNumber: string) => void;
  onOpenWhatsApp?: (order: Order) => void;
  onOpenCustomerDirectory?: () => void;
  onOpenThermalPrint?: (order: Order) => void;
  onOpenZReport?: () => void;
  onFetchBusinessSuggestions?: (context: BusinessSuggestionContext) => Promise<BusinessSuggestion[]>;
  isDarkMode?: boolean;
}

type Period = 'today' | 'week' | 'month' | 'all';

const periodLabel: Record<Period, string> = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  all: 'All Time',
};

const PERIODS: Period[] = ['today', 'week', 'month', 'all'];

function fmt(n: number): string {
  if (n === null || n === undefined || isNaN(n)) return '₹0';
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function AnalyzerView({
  orders,
  products,
  paymentLogs,
  refreshing = false,
  onRefresh,
  onManualVerify,
  onCancelOrder,
  onOpenQrAgain,
  onDeleteOrder,
  onOpenWhatsApp,
  onOpenCustomerDirectory,
  onOpenThermalPrint,
  onOpenZReport,
  onFetchBusinessSuggestions,
  isDarkMode = false,
}: AnalyzerViewProps) {
  const [period, setPeriod] = useState<Period>('today');
  const [activeSection, setActiveSection] = useState<'overview' | 'sales' | 'stock' | 'ideas' | 'queue'>('overview');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<BusinessSuggestion[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const toggleOrderExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  // ── Safe Array Fallbacks ──────────────────────────────────────────────────
  const orderList = Array.isArray(orders) ? orders : [];
  const productList = Array.isArray(products) ? products : [];

  // ── Date filter helper ─────────────────────────────────────────────────────
  const now = new Date();
  const filteredOrders = useMemo(() => {
    return orderList.filter((o) => {
      if (!o) return false;
      if (period === 'all') return true;
      const created = o.createdAt ? new Date(o.createdAt) : null;
      if (!created || isNaN(created.getTime())) return true;
      if (period === 'today') {
        return (
          created.getFullYear() === now.getFullYear() &&
          created.getMonth() === now.getMonth() &&
          created.getDate() === now.getDate()
        );
      }
      if (period === 'week') {
        const msAgo = now.getTime() - created.getTime();
        return msAgo <= 7 * 24 * 60 * 60 * 1000;
      }
      if (period === 'month') {
        return (
          created.getFullYear() === now.getFullYear() &&
          created.getMonth() === now.getMonth()
        );
      }
      return true;
    });
  }, [orderList, period]);

  const paidOrders = filteredOrders.filter((o) => o?.paymentStatus === 'PAID');
  const holdOrders = orderList.filter((o) => o?.paymentStatus === 'HOLD' || o?.paymentStatus === 'PENDING');

  // ── Revenue & profit ───────────────────────────────────────────────────────
  const totalRevenue = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const totalCOGS = paidOrders.reduce((s, o) => {
    return s + (o.items || []).reduce((is, item) => {
      const p = item?.productId ? productList.find((pr) => pr.id === item.productId) : undefined;
      return is + (p ? (p.costPrice || 0) * (item.quantity || 1) : 0);
    }, 0);
  }, 0);
  const grossProfit = totalRevenue - totalCOGS;
  const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const totalUnitsSold = paidOrders.reduce(
    (sum, o) => sum + ((o.items || []).reduce((acc, it) => acc + (it.quantity || 1), 0) || 1),
    0
  );

  const cashSales = paidOrders.reduce((s, o) => {
    if (o.paymentMode === 'CASH') return s + (o.totalAmount || 0);
    if (o.paymentMode === 'SPLIT') return s + (o.cashAmount || 0);
    return s;
  }, 0);
  const upiSales = paidOrders.reduce((s, o) => {
    if (o.paymentMode === 'UPI') return s + (o.totalAmount || 0);
    if (o.paymentMode === 'SPLIT') return s + (o.upiAmount || 0);
    return s;
  }, 0);

  // ── Best sellers ───────────────────────────────────────────────────────────
  const salesMap: Record<string, { name: string; qty: number; revenue: number }> = {};
  paidOrders.forEach((o) =>
    (o.items || []).forEach((item) => {
      const key = item.productId || `custom-${item.productName || 'Item'}`;
      if (!salesMap[key]) {
        salesMap[key] = { name: item.productName || 'Item', qty: 0, revenue: 0 };
      }
      salesMap[key].qty += (item.quantity || 1);
      salesMap[key].revenue += (item.totalPrice || 0);
    })
  );
  const bestSellers = Object.entries(salesMap)
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const ideaSuggestions = useMemo(() => {
    const suggestions: { category: string; title: string; detail: string; automation: string; impact: string; tone: 'amber' | 'green' | 'blue' }[] = [];
    const urgentStock = productList.filter((p) => p.currentStock <= p.lowStockThreshold && p.currentStock > 0)
      .sort((a, b) => a.currentStock - b.currentStock).slice(0, 3);
    const unavailable = productList.filter((p) => p.currentStock <= 0).slice(0, 2);
    if (urgentStock.length || unavailable.length) {
      const names = [...unavailable, ...urgentStock].slice(0, 3).map((p) => p.name).join(', ');
      suggestions.push({ category: 'INVENTORY', title: unavailable.length ? 'Review products that need replenishing' : 'Review low stock before the next busy day', detail: `${names}${[...unavailable, ...urgentStock].length > 3 ? ' and more' : ''} ${unavailable.length ? 'need restocking or are' : 'is'} below its reorder level.`, automation: 'AI can forecast reorder dates from sales velocity and prepare a supplier purchase list for your approval.', impact: `${unavailable.length} out · ${urgentStock.length} low`, tone: 'amber' });
    }
    const best = bestSellers[0];
    if (best) {
      const pLabel = (periodLabel[period] || 'Period').toLowerCase();
      suggestions.push({ category: 'GROW SALES', title: `Keep “${best.name}” easy to find`, detail: `It is your top seller in ${pLabel} with ${best.qty} units sold.`, automation: 'AI can spot repeat buying patterns and suggest bundles or timely restock reminders.', impact: `${best.qty} units sold`, tone: 'green' });
    }
    const slowMovers = productList.filter((p) => p.isActive && p.currentStock > 0 && !salesMap[p.id]);
    if (slowMovers.length) {
      const tiedValue = slowMovers.reduce((sum, p) => sum + p.currentStock * (p.costPrice || 0), 0);
      suggestions.push({ category: 'FREE UP CASH', title: 'Review products with no recorded sales', detail: `${slowMovers.length} stocked ${slowMovers.length === 1 ? 'product has' : 'products have'} no sales in this period, tying up about ${fmt(tiedValue)} at cost.`, automation: 'AI can detect slow movers, suggest a small promotion, and draft a customer message for you to review.', impact: `${slowMovers.length} products`, tone: 'blue' });
    }
    const thinMargin = productList.filter((p) => p.sellingPrice > 0 && p.costPrice > 0 && ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 < 15)
      .sort((a, b) => ((a.sellingPrice - a.costPrice) / a.sellingPrice) - ((b.sellingPrice - b.costPrice) / b.sellingPrice)).slice(0, 3);
    if (thinMargin.length) {
      const p = thinMargin[0];
      const margin = ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100;
      suggestions.push({ category: 'PROTECT MARGIN', title: `Check the price of “${p.name}”`, detail: `Its estimated gross margin is ${margin.toFixed(1)}%, based on the current cost and selling price.`, automation: 'AI can flag margin changes when costs move and suggest a price range before you update the catalog.', impact: `${margin.toFixed(1)}% margin`, tone: 'blue' });
    }
    if (suggestions.length === 0) {
      suggestions.push({ category: 'GET STARTED', title: 'Build a clearer picture of your business', detail: 'Record a few paid sales and add product cost prices to unlock more useful suggestions.', automation: 'As your data grows, AI can help forecast stock needs, identify slow movers, and highlight margin changes.', impact: 'More data = better ideas', tone: 'green' });
    }
    return suggestions;
  }, [productList, bestSellers, salesMap, period]);
  const maxQty = bestSellers.length > 0 ? bestSellers[0].qty : 1;

  // ── Category breakdown ────────────────────────────────────────────────────
  const catMap: Record<string, number> = {};
  paidOrders.forEach((o) =>
    (o.items || []).forEach((item) => {
      const p = item.productId ? productList.find((pr) => pr.id === item.productId) : undefined;
      const cat = p?.category || 'Quick Sale / Other';
      catMap[cat] = (catMap[cat] || 0) + (item.totalPrice || 0);
    })
  );
  const catBreakdown = Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxCatRev = catBreakdown.length > 0 ? catBreakdown[0][1] : 1;
  const catColors = [Colors.black, Colors.neonCyan, Colors.neonGreen, Colors.neonPurple];

  // ── Sparkline data (hourly buckets for today, daily for week/month) ─────────
  const sparklineData = useMemo(() => {
    if (period === 'today') {
      const buckets = new Array(24).fill(0);
      paidOrders.forEach((o) => {
        const created = o.createdAt ? new Date(o.createdAt) : null;
        if (created && !isNaN(created.getTime())) {
          const h = created.getHours();
          buckets[h] += (o.totalAmount || 0);
        }
      });
      // only show up to current hour
      return buckets.slice(0, now.getHours() + 1);
    }
    if (period === 'week') {
      const buckets = new Array(7).fill(0);
      paidOrders.forEach((o) => {
        const created = o.createdAt ? new Date(o.createdAt) : null;
        if (created && !isNaN(created.getTime())) {
          const diff = Math.floor((now.getTime() - created.getTime()) / 86400000);
          if (diff >= 0 && diff < 7) buckets[6 - diff] += (o.totalAmount || 0);
        }
      });
      return buckets;
    }
    if (period === 'month') {
      const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const buckets = new Array(days).fill(0);
      paidOrders.forEach((o) => {
        const created = o.createdAt ? new Date(o.createdAt) : null;
        if (created && !isNaN(created.getTime())) {
          const d = created.getDate() - 1;
          if (d >= 0 && d < days) buckets[d] += (o.totalAmount || 0);
        }
      });
      return buckets;
    }
    // all: last 12 months
    const buckets = new Array(12).fill(0);
    paidOrders.forEach((o) => {
      const created = o.createdAt ? new Date(o.createdAt) : null;
      if (created && !isNaN(created.getTime())) {
        const diff = (now.getMonth() - created.getMonth() + 12) % 12;
        if (diff < 12) buckets[11 - diff] += (o.totalAmount || 0);
      }
    });
    return buckets;
  }, [paidOrders, period]);

  // ── Stock health ───────────────────────────────────────────────────────────
  const outOfStock = productList.filter((p) => p.currentStock <= 0);
  const lowStock = productList.filter((p) => p.currentStock > 0 && p.currentStock <= p.lowStockThreshold);
  const healthyStock = productList.filter((p) => p.currentStock > p.lowStockThreshold);
  const totalStockValue = productList.reduce((s, p) => s + (p.costPrice || 0) * (p.currentStock || 0), 0);

  // ── Growth (compare to previous period) ───────────────────────────────────
  const prevOrders = useMemo(() => {
    return orderList.filter((o) => {
      if (!o || o.paymentStatus !== 'PAID') return false;
      const created = o.createdAt ? new Date(o.createdAt) : null;
      if (!created || isNaN(created.getTime())) return false;
      if (period === 'today') {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        return (
          created.getFullYear() === yesterday.getFullYear() &&
          created.getMonth() === yesterday.getMonth() &&
          created.getDate() === yesterday.getDate()
        );
      }
      if (period === 'week') {
        const ms = now.getTime() - created.getTime();
        return ms > 7 * 86400000 && ms <= 14 * 86400000;
      }
      if (period === 'month') {
        const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1);
        return (
          created.getFullYear() === prevMonth.getFullYear() &&
          created.getMonth() === prevMonth.getMonth()
        );
      }
      return false;
    });
  }, [orderList, period]);

  const prevRevenue = prevOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const revenueGrowth = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : null;

  const promptDeleteOrder = (orderId: string, orderNumber: string, amount: number) => {
    Alert.alert(
      `Delete Order #${orderNumber}?`,
      `Are you sure you want to delete this completed order (₹${amount.toFixed(2)})?\n\nThis will return purchased items back to your inventory stock and move the order to the Profile Recycle Bin.`,
      [
        { text: 'Keep Order', style: 'cancel' },
        {
          text: 'Delete & Return Stock',
          style: 'destructive',
          onPress: () => onDeleteOrder?.(orderId, orderNumber),
        },
      ]
    );
  };

  const renderRecentTransactions = () => (
    <View style={[styles.sectionCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
      <View style={styles.cardTitleRow}>
        <Text style={[styles.cardTitle, isDarkMode && { color: '#FFFFFF' }]}>Recent Transactions</Text>
        <Text style={[styles.cardTitleSub, isDarkMode && { color: '#94A3B8' }]}>
          {paidOrders.length} {paidOrders.length === 1 ? 'order' : 'orders'}
        </Text>
      </View>
      {paidOrders.length === 0 ? (
        <Text style={[styles.emptyText, isDarkMode && { color: '#94A3B8' }]}>No paid orders for this period.</Text>
      ) : (
        paidOrders.slice(0, 15).map((o) => {
          const isExpanded = expandedOrderId === o.id;
          return (
            <View key={o.id} style={[styles.txCard, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
              <TouchableOpacity
                style={styles.txRow}
                onPress={() => toggleOrderExpand(o.id)}
                activeOpacity={0.7}
              >
                <View style={styles.txLeft}>
                  <View style={styles.txHeaderBadgeRow}>
                    <Text style={[styles.txNumber, isDarkMode && { color: '#FFFFFF' }]}>#{o.orderNumber}</Text>
                    <View
                      style={[
                        styles.txModePill,
                        o.paymentMode === 'UPI'
                          ? styles.txModeUpi
                          : o.paymentMode === 'SPLIT'
                          ? styles.txModeSplit
                          : styles.txModeCash,
                      ]}
                    >
                      <Text
                        style={[
                          styles.txModeText,
                          o.paymentMode === 'UPI'
                            ? styles.txModeTextUpi
                            : o.paymentMode === 'SPLIT'
                            ? styles.txModeTextSplit
                            : styles.txModeTextCash,
                        ]}
                      >
                        {o.paymentMode}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.txTime, isDarkMode && { color: '#94A3B8' }]}>
                    {new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {' · '}{new Date(o.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    {o.items?.length ? ` · ${o.items.length} ${o.items.length === 1 ? 'item' : 'items'}` : ''}
                  </Text>
                </View>

                <View style={styles.txRight}>
                  <Text style={[styles.txAmount, isDarkMode && { color: '#FFFFFF' }]}>₹{o.totalAmount.toFixed(2)}</Text>
                  <View style={styles.chevronWrapper}>
                    {isExpanded ? (
                      <ChevronUpIcon size={16} color={isDarkMode ? '#FFFFFF' : Colors.textSecondary} strokeWidth={2.4} />
                    ) : (
                      <ChevronDownIcon size={16} color={isDarkMode ? '#94A3B8' : Colors.textSecondary} strokeWidth={2.4} />
                    )}
                  </View>
                </View>
              </TouchableOpacity>

              {/* Expandable Details Container */}
              {isExpanded && (
                <View style={styles.txExpandedPanel}>
                  <View style={styles.txItemsHeader}>
                    <Text style={styles.txItemsHeaderTitle}>ORDERED ITEMS ({o.items?.length || 0})</Text>
                  </View>

                  {(!o.items || o.items.length === 0) ? (
                    <Text style={styles.txNoItemsText}>No individual item records available for this order.</Text>
                  ) : (
                    o.items.map((it, idx) => (
                      <View key={it.id || idx.toString()} style={styles.txItemRow}>
                        <View style={styles.txItemInfo}>
                          <Text style={styles.txItemName} numberOfLines={1}>{it.productName}</Text>
                          <Text style={styles.txItemQty}>
                            {it.quantity} × ₹{it.unitPrice.toFixed(2)}
                            {it.taxRate ? ` · ${it.taxRate}% GST` : ''}
                          </Text>
                        </View>
                        <Text style={styles.txItemPrice}>
                          ₹{(it.totalPrice || it.quantity * it.unitPrice).toFixed(2)}
                        </Text>
                      </View>
                    ))
                  )}

                  {/* Financial Breakdown */}
                  <View style={styles.txDivider} />
                  <View style={styles.txSummaryRow}>
                    <Text style={styles.txSummaryLabel}>Subtotal</Text>
                    <Text style={styles.txSummaryVal}>₹{(o.subtotal || o.totalAmount).toFixed(2)}</Text>
                  </View>
                  {Boolean(o.taxAmount && o.taxAmount > 0) && (
                    <View style={styles.txSummaryRow}>
                      <Text style={styles.txSummaryLabel}>GST / Tax</Text>
                      <Text style={styles.txSummaryVal}>₹{o.taxAmount.toFixed(2)}</Text>
                    </View>
                  )}
                  {Boolean(o.discount && o.discount > 0) && (
                    <View style={styles.txSummaryRow}>
                      <Text style={styles.txSummaryLabel}>Discount</Text>
                      <Text style={[styles.txSummaryVal, { color: Colors.green }]}>-₹{o.discount.toFixed(2)}</Text>
                    </View>
                  )}
                  <View style={[styles.txSummaryRow, { marginTop: 4 }]}>
                    <Text style={styles.txTotalLabel}>Total Paid</Text>
                    <Text style={styles.txTotalVal}>₹{o.totalAmount.toFixed(2)}</Text>
                  </View>

                  {/* Audit & Reference Meta */}
                  <View style={styles.txMetaContainer}>
                    {o.paymentMode === 'UPI' && (
                      <View style={styles.txUpiCard}>
                        <View style={styles.txMetaRow}>
                          <Text style={styles.txUpiLabel}>UPI Transaction ID (UTR)</Text>
                          <Text style={styles.txUpiValue}>
                            {o.paymentReference || 'UTR-' + o.orderNumber}
                          </Text>
                        </View>
                        {o.assignedUpi?.upiId ? (
                          <View style={[styles.txMetaRow, { marginTop: 4 }]}>
                            <Text style={styles.txMetaLabel}>Receiver VPA:</Text>
                            <Text style={styles.txMetaValue}>{o.assignedUpi.upiId}</Text>
                          </View>
                        ) : null}
                      </View>
                    )}
                    {o.paymentMode === 'SPLIT' && (
                      <View style={styles.txUpiCard}>
                        <View style={styles.txMetaRow}>
                          <Text style={styles.txMetaLabel}>Split Settlement:</Text>
                          <Text style={[styles.txMetaValue, { fontWeight: '700', color: '#D97706' }]}>
                            Cash ₹{o.cashAmount?.toFixed(2) || '0.00'} + UPI ₹{o.upiAmount?.toFixed(2) || '0.00'}
                          </Text>
                        </View>
                        {o.assignedUpi?.upiId ? (
                          <View style={[styles.txMetaRow, { marginTop: 4 }]}>
                            <Text style={styles.txMetaLabel}>Receiver VPA:</Text>
                            <Text style={styles.txMetaValue}>{o.assignedUpi.upiId}</Text>
                          </View>
                        ) : null}
                      </View>
                    )}
                    {o.paymentMode === 'CASH' && (
                      <View style={styles.txMetaRow}>
                        <Text style={styles.txMetaLabel}>Payment Method:</Text>
                        <Text style={styles.txMetaValue}>Cash Handover</Text>
                      </View>
                    )}
                    {o.createdBy?.name ? (
                      <View style={styles.txMetaRow}>
                        <Text style={styles.txMetaLabel}>Billed by:</Text>
                        <Text style={styles.txMetaValue}>{o.createdBy.name}</Text>
                      </View>
                    ) : null}
                    <View style={styles.txMetaRow}>
                      <Text style={styles.txMetaLabel}>Status:</Text>
                      <View style={styles.paidStatusBadge}>
                        <CheckIcon size={11} color="#065F46" />
                        <Text style={styles.paidStatusText}>Settled &amp; Paid</Text>
                      </View>
                    </View>

                    {/* Order Action Buttons: WhatsApp, Thermal Print & Delete */}
                    <View style={styles.txActionFooter}>
                      <View style={styles.txActionLeftGroup}>
                        {Boolean(onOpenWhatsApp) && (
                          <TouchableOpacity
                            style={styles.txWhatsAppBtn}
                            onPress={() => onOpenWhatsApp?.(o)}
                            activeOpacity={0.75}
                          >
                            <WhatsAppIcon size={14} color="#059669" />
                            <Text style={styles.txWhatsAppBtnText}>WhatsApp</Text>
                          </TouchableOpacity>
                        )}

                        {Boolean(onOpenThermalPrint) && (
                          <TouchableOpacity
                            style={styles.txPrintBtn}
                            onPress={() => onOpenThermalPrint?.(o)}
                            activeOpacity={0.75}
                          >
                            <PrinterIcon size={14} color="#000000" />
                            <Text style={styles.txPrintBtnText}>Print Slip</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {Boolean(onDeleteOrder) && (
                        <TouchableOpacity
                          style={styles.txDeleteBtn}
                          onPress={() => promptDeleteOrder(o.id, o.orderNumber, o.totalAmount)}
                          activeOpacity={0.75}
                        >
                          <TrashIcon size={12} color="#DC2626" />
                          <Text style={styles.txDeleteBtnText}>Delete</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    {Boolean(onDeleteOrder) && (
                      <Text style={styles.txDeleteNotice}>
                        Returns stock · Can restore from Profile
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );

  const loadAiSuggestions = async () => {
    if (!onFetchBusinessSuggestions) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const soldProductIds = new Set(Object.keys(salesMap));
      const context: BusinessSuggestionContext = {
        period,
        revenue: totalRevenue,
        orderCount: paidOrders.length,
        stock: [...productList]
          .sort((a, b) => (a.currentStock - a.lowStockThreshold) - (b.currentStock - b.lowStockThreshold))
          .slice(0, 40)
          .map((p) => ({ name: p.name, stock: p.currentStock, threshold: p.lowStockThreshold, cost: p.costPrice, price: p.sellingPrice })),
        topSellers: bestSellers.map((p) => ({ name: p.name, units: p.qty, revenue: p.revenue })),
        slowMovers: productList.filter((p) => p.isActive && p.currentStock > 0 && !soldProductIds.has(p.id)).slice(0, 10)
          .map((p) => ({ name: p.name, stock: p.currentStock, cost: p.costPrice })),
        thinMargins: productList.filter((p) => p.sellingPrice > 0 && p.costPrice > 0)
          .map((p) => ({ name: p.name, margin: ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 }))
          .filter((p) => p.margin < 25).sort((a, b) => a.margin - b.margin).slice(0, 5),
      };
      const result = await onFetchBusinessSuggestions(context);
      setAiSuggestions(result);
    } catch (error: any) {
      setAiError(error?.message || 'AI suggestions are unavailable. Showing data-based ideas instead.');
      setAiSuggestions(null);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (activeSection === 'ideas') void loadAiSuggestions();
  }, [activeSection, period, orders, products]);

  return (
    <View style={[styles.root, isDarkMode && { backgroundColor: '#0B0D13' }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, isDarkMode && { backgroundColor: '#0B0D13' }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={isDarkMode ? '#FFFFFF' : Colors.black}
              colors={[isDarkMode ? '#FFFFFF' : Colors.black]}
            />
          ) : undefined
        }
      >
        {/* ── Top Header ─────────────────────────────────────────────── */}
        <View style={styles.header}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={[styles.heading, isDarkMode && { color: '#FFFFFF' }]}>Analyser</Text>
            <Text style={[styles.subheading, isDarkMode && { color: '#94A3B8' }]}>Business intelligence & insights</Text>
          </View>
          <View style={styles.headerRight}>
            {Boolean(onOpenZReport) && (
              <TouchableOpacity
                style={[styles.zReportHeaderBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                onPress={onOpenZReport}
                activeOpacity={0.8}
              >
                <ReceiptIcon size={13} color={isDarkMode ? '#FFFFFF' : '#000000'} />
                <Text style={[styles.zReportHeaderBtnText, isDarkMode && { color: '#FFFFFF' }]}>Z-Report</Text>
              </TouchableOpacity>
            )}
            {Boolean(onOpenCustomerDirectory) && (
              <TouchableOpacity
                style={[styles.customerDirectoryPill, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                onPress={onOpenCustomerDirectory}
                activeOpacity={0.8}
              >
                <UsersIcon size={13} color={isDarkMode ? '#FFFFFF' : '#000000'} />
                <Text style={[styles.customerDirectoryPillText, isDarkMode && { color: '#FFFFFF' }]}>Customers</Text>
              </TouchableOpacity>
            )}
            {holdOrders.length > 0 && (
              <View style={styles.queueBadge}>
                <View style={styles.queueDot} />
                <Text style={styles.queueBadgeText}>{holdOrders.length} Pending</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Period Selector ─────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.periodScrollWrapper}
          contentContainerStyle={styles.periodScrollContent}
        >
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[
                styles.periodPill,
                period === p && styles.periodPillActive,
                isDarkMode && (period === p
                  ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                  : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
              ]}
              onPress={() => setPeriod(p)}
              activeOpacity={0.75}
            >
              <Text style={[
                styles.periodPillText,
                period === p && styles.periodPillTextActive,
                isDarkMode && (period === p ? { color: '#0F1115' } : { color: '#94A3B8' }),
              ]}>
                {periodLabel[p]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ── Section Tabs ────────────────────────────────────────────── */}
        <View style={[styles.sectionTabRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
          {(['overview', 'sales', 'stock', 'ideas', 'queue'] as const).map((sec) => (
            <TouchableOpacity
              key={sec}
              style={[
                styles.sectionTab,
                activeSection === sec && styles.sectionTabActive,
                isDarkMode && activeSection === sec && { borderBottomColor: '#FFFFFF' },
              ]}
              onPress={() => setActiveSection(sec)}
              activeOpacity={0.75}
            >
              <Text style={[
                styles.sectionTabText,
                activeSection === sec && styles.sectionTabTextActive,
                isDarkMode && { color: activeSection === sec ? '#FFFFFF' : '#64748B' },
              ]}>
                {sec === 'overview' ? 'Overview' : sec === 'sales' ? 'Sales' : sec === 'stock' ? 'Stock' : sec === 'ideas' ? 'Ideas' : `Queue${holdOrders.length > 0 ? ` (${holdOrders.length})` : ''}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* ════════════════════ OVERVIEW ════════════════════ */}
        {activeSection === 'overview' && (
          <>
            {/* Day-End Closing Hisab (Z-Report) Banner */}
            {Boolean(onOpenZReport) && (
              <TouchableOpacity
                style={[styles.zReportBanner, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
                onPress={onOpenZReport}
                activeOpacity={0.85}
              >
                <View style={styles.zReportBannerLeft}>
                  <View style={[styles.zReportBannerIcon, isDarkMode && { backgroundColor: '#20232B' }]}>
                    <ReceiptIcon size={20} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.zReportBannerTitle, isDarkMode && { color: '#FFFFFF' }]}>Day-End Closing Hisab (Z-Report)</Text>
                      <View style={[styles.eodBadge, isDarkMode && { backgroundColor: '#20232B' }]}>
                        <Text style={[styles.eodBadgeText, isDarkMode && { color: '#34D399' }]}>DAILY HISAB</Text>
                      </View>
                    </View>
                    <Text style={[styles.zReportBannerSub, isDarkMode && { color: '#94A3B8' }]}>
                      Reconcile Cash & UPI, count drawer cash & send PDF to Owner's WhatsApp
                    </Text>
                  </View>
                </View>
                <View style={[styles.zReportBannerBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}>
                  <Text style={[styles.zReportBannerBtnText, isDarkMode && { color: '#0F1115' }]}>Close Till</Text>
                  <ChevronRightIcon size={14} color={isDarkMode ? '#0F1115' : '#FFFFFF'} />
                </View>
              </TouchableOpacity>
            )}

            {/* KPI Grid */}
            <View style={styles.kpiGrid}>
              {/* Revenue */}
              <View style={[styles.kpiCard, styles.kpiCardPrimary, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <View>
                    <Text style={styles.kpiLabelLight}>Total Revenue</Text>
                    <Text style={styles.kpiValueLight}>{fmt(totalRevenue)}</Text>
                    {revenueGrowth !== null && (
                      <View style={styles.kpiTrendRow}>
                        {revenueGrowth >= 0 ? (
                          <TrendUpIcon size={12} color="#A7F3D0" />
                        ) : (
                          <TrendDownIcon size={12} color="#FCA5A5" />
                        )}
                        <Text style={styles.kpiTrendTextLight}>
                          {revenueGrowth >= 0 ? '+' : ''}{revenueGrowth.toFixed(1)}%
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.sparklineWrap}>
                    <Sparkline data={sparklineData} color="#34D399" width={110} height={28} />
                  </View>
                </View>
              </View>

              {/* Profit */}
              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: isDarkMode ? '#20232B' : Colors.greenBg }]}>
                  <CoinIcon size={14} color={Colors.green} />
                </View>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>Gross Profit</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>{fmt(grossProfit)}</Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>{profitMargin.toFixed(1)}% margin</Text>
              </View>

              {/* Orders */}
              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: isDarkMode ? '#20232B' : '#EDE9FE' }]}>
                  <ReceiptSmallIcon size={14} color={Colors.neonPurple} />
                </View>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>Orders</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>{paidOrders.length}</Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>{filteredOrders.length} total</Text>
              </View>

              {/* Avg Order */}
              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: isDarkMode ? '#20232B' : '#F1F3F5' }]}>
                  <BoxSmallIcon size={14} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                </View>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>Avg. Bill</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>
                  {fmt(paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0)}
                </Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>per transaction</Text>
              </View>

              {/* Items Sold */}
              <View style={[styles.kpiCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: isDarkMode ? '#20232B' : '#FEF3C7' }]}>
                  <ShoppingBagSmallIcon size={14} color={Colors.amber} />
                </View>
                <Text style={[styles.kpiLabel, isDarkMode && { color: '#94A3B8' }]}>Items Sold</Text>
                <Text style={[styles.kpiValue, isDarkMode && { color: '#FFFFFF' }]}>{totalUnitsSold}</Text>
                <Text style={[styles.kpiSub, isDarkMode && { color: '#64748B' }]}>units moved</Text>
              </View>
            </View>

            {/* Payment Mode Split */}
            <View style={[styles.sectionCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <Text style={[styles.cardTitle, isDarkMode && { color: '#FFFFFF' }]}>Payment Split</Text>
              <View style={styles.paymentSplitRow}>
                <View style={styles.paymentSplitItem}>
                  <View style={[styles.payDot, { backgroundColor: isDarkMode ? '#FFFFFF' : Colors.black }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.payLabel, isDarkMode && { color: '#FFFFFF' }]}>UPI Payments</Text>
                    <Text style={[styles.payAmount, isDarkMode && { color: '#94A3B8' }]}>{fmt(upiSales)}</Text>
                  </View>
                  <Text style={[styles.payPct, isDarkMode && { color: '#94A3B8' }]}>
                    {totalRevenue > 0 ? Math.round((upiSales / totalRevenue) * 100) : 0}%
                  </Text>
                </View>
                {/* UPI bar */}
                <View style={[styles.splitBarTrack, isDarkMode && { backgroundColor: '#20232B' }]}>
                  <View
                    style={[
                      styles.splitBarFill,
                      {
                        width: `${totalRevenue > 0 ? (upiSales / totalRevenue) * 100 : 0}%`,
                        backgroundColor: isDarkMode ? '#FFFFFF' : Colors.black,
                      },
                    ]}
                  />
                </View>
                <View style={styles.paymentSplitItem}>
                  <View style={[styles.payDot, { backgroundColor: Colors.amber }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.payLabel, isDarkMode && { color: '#FFFFFF' }]}>Cash Payments</Text>
                    <Text style={[styles.payAmount, isDarkMode && { color: '#94A3B8' }]}>{fmt(cashSales)}</Text>
                  </View>
                  <Text style={[styles.payPct, isDarkMode && { color: '#94A3B8' }]}>
                    {totalRevenue > 0 ? Math.round((cashSales / totalRevenue) * 100) : 0}%
                  </Text>
                </View>
                <View style={[styles.splitBarTrack, isDarkMode && { backgroundColor: '#20232B' }]}>
                  <View
                    style={[
                      styles.splitBarFill,
                      {
                        width: `${totalRevenue > 0 ? (cashSales / totalRevenue) * 100 : 0}%`,
                        backgroundColor: Colors.amber,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* Stock Health Snapshot */}
            <View style={[styles.sectionCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <Text style={[styles.cardTitle, isDarkMode && { color: '#FFFFFF' }]}>Stock Health</Text>
              <View style={styles.stockHealthRow}>
                <View style={[styles.stockHealthPill, { backgroundColor: Colors.greenBg }]}>
                  <Text style={[styles.stockHealthCount, { color: Colors.green }]}>{healthyStock.length}</Text>
                  <Text style={[styles.stockHealthLabel, { color: Colors.greenText }]}>Healthy</Text>
                </View>
                <View style={[styles.stockHealthPill, { backgroundColor: Colors.amberBg }]}>
                  <Text style={[styles.stockHealthCount, { color: Colors.amber }]}>{lowStock.length}</Text>
                  <Text style={[styles.stockHealthLabel, { color: Colors.amberText }]}>Low Stock</Text>
                </View>
                <View style={[styles.stockHealthPill, { backgroundColor: Colors.redBg }]}>
                  <Text style={[styles.stockHealthCount, { color: Colors.red }]}>{outOfStock.length}</Text>
                  <Text style={[styles.stockHealthLabel, { color: Colors.redText }]}>Out of Stock</Text>
                </View>
              </View>
              <View style={styles.stockValueRow}>
                <Text style={styles.stockValueLabel}>Total Inventory Value</Text>
                <Text style={styles.stockValueNum}>{fmt(totalStockValue)}</Text>
              </View>
            </View>

            {/* Category Breakdown */}
            {catBreakdown.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.cardTitle}>Revenue by Category</Text>
                {catBreakdown.map(([cat, rev], idx) => (
                  <View key={cat} style={styles.catRow}>
                    <View style={[styles.catDot, { backgroundColor: catColors[idx] || Colors.muted }]} />
                    <Text style={styles.catName} numberOfLines={1}>{cat}</Text>
                    <HorizontalBar value={rev} max={maxCatRev} color={catColors[idx] || Colors.muted} />
                    <Text style={styles.catRevText}>{fmt(rev)}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Recent Transactions in Overview */}
            {renderRecentTransactions()}
          </>
        )}

        {/* ════════════════════ SALES ════════════════════ */}
        {activeSection === 'sales' && (
          <>
            {/* Revenue sparkline card */}
            <View style={[styles.sectionCard, { paddingBottom: 20 }]}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Revenue Trend</Text>
                <Text style={styles.cardTitleSub}>{periodLabel[period]}</Text>
              </View>
              <Text style={styles.bigNumber}>{fmt(totalRevenue)}</Text>
              {revenueGrowth !== null && (
                <View style={styles.growthRow}>
                  {revenueGrowth >= 0 ? (
                    <TrendUpIcon size={14} color={Colors.green} />
                  ) : (
                    <TrendDownIcon size={14} color={Colors.red} />
                  )}
                  <Text style={[styles.growthText, { color: revenueGrowth >= 0 ? Colors.green : Colors.red }]}>
                    {revenueGrowth >= 0 ? '+' : ''}{revenueGrowth.toFixed(1)}% vs previous {periodLabel[period].toLowerCase()}
                  </Text>
                </View>
              )}
              <View style={styles.fullSparkline}>
                <Sparkline
                  data={sparklineData}
                  color={Colors.black}
                  width={300}
                  height={60}
                />
              </View>
            </View>

            {/* Sales Summary */}
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Summary</Text>
              {[
                { label: 'Total Revenue', value: fmt(totalRevenue), sub: `${paidOrders.length} orders` },
                { label: 'Gross Profit', value: fmt(grossProfit), sub: `${profitMargin.toFixed(1)}% margin` },
                { label: 'UPI Collections', value: fmt(upiSales), sub: `${paidOrders.filter(o => o.paymentMode === 'UPI').length} orders` },
                { label: 'Cash Collections', value: fmt(cashSales), sub: `${paidOrders.filter(o => o.paymentMode === 'CASH').length} orders` },
                { label: 'Average Bill Size', value: fmt(paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0), sub: 'per transaction' },
                { label: 'Tax Collected', value: fmt(paidOrders.reduce((s, o) => s + o.taxAmount, 0)), sub: 'incl. in revenue' },
              ].map((row) => (
                <View key={row.label} style={styles.summaryRow}>
                  <View>
                    <Text style={styles.summaryLabel}>{row.label}</Text>
                    <Text style={styles.summarySub}>{row.sub}</Text>
                  </View>
                  <Text style={styles.summaryValue}>{row.value}</Text>
                </View>
              ))}
            </View>

            {/* Recent Paid Orders */}
            {renderRecentTransactions()}
          </>
        )}

        {/* ════════════════════ STOCK ════════════════════ */}
        {activeSection === 'stock' && (
          <>
            {/* Stock overview cards */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { borderColor: Colors.greenBg }]}>
                <Text style={styles.kpiLabel}>Healthy</Text>
                <Text style={[styles.kpiValue, { color: Colors.green }]}>{healthyStock.length}</Text>
                <Text style={styles.kpiSub}>SKUs in stock</Text>
              </View>
              <View style={[styles.kpiCard, { borderColor: Colors.amberBg }]}>
                <Text style={styles.kpiLabel}>Low Stock</Text>
                <Text style={[styles.kpiValue, { color: Colors.amber }]}>{lowStock.length}</Text>
                <Text style={styles.kpiSub}>need reorder</Text>
              </View>
              <View style={[styles.kpiCard, { borderColor: Colors.redBg }]}>
                <Text style={styles.kpiLabel}>Out of Stock</Text>
                <Text style={[styles.kpiValue, { color: Colors.red }]}>{outOfStock.length}</Text>
                <Text style={styles.kpiSub}>unavailable</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Stock Value</Text>
                <Text style={styles.kpiValue}>{fmt(totalStockValue)}</Text>
                <Text style={styles.kpiSub}>cost price</Text>
              </View>
            </View>

            {/* Low Stock Alert */}
            {(lowStock.length > 0 || outOfStock.length > 0) && (
              <View style={styles.sectionCard}>
                <View style={styles.alertHeader}>
                  <AlertTriangleIcon size={15} color={Colors.amber} />
                  <Text style={styles.cardTitle}>Needs Attention</Text>
                </View>
                {[...outOfStock, ...lowStock].slice(0, 10).map((p) => {
                  const isOut = p.currentStock <= 0;
                  return (
                    <View key={p.id} style={styles.stockAlertRow}>
                      <View
                        style={[
                          styles.stockAlertDot,
                          { backgroundColor: isOut ? Colors.red : Colors.amber },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stockAlertName} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.stockAlertSku}>{p.category} · SKU: {p.sku || '—'}</Text>
                      </View>
                      <View
                        style={[
                          styles.stockAlertBadge,
                          { backgroundColor: isOut ? Colors.redBg : Colors.amberBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stockAlertBadgeText,
                            { color: isOut ? Colors.red : Colors.amber },
                          ]}
                        >
                          {isOut ? 'Out' : `${p.currentStock} left`}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Best Sellers */}
            {bestSellers.length > 0 && (
              <View style={styles.sectionCard}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>Best Sellers</Text>
                  <StarIcon size={14} color={Colors.amber} />
                </View>
                {bestSellers.map((item, idx) => (
                  <View key={item.id} style={styles.bsRow}>
                    <Text style={styles.bsRank}>#{idx + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bsName} numberOfLines={1}>{item.name}</Text>
                      <HorizontalBar value={item.qty} max={maxQty} color={Colors.black} />
                    </View>
                    <View style={styles.bsStats}>
                      <Text style={styles.bsQty}>{item.qty} sold</Text>
                      <Text style={styles.bsRev}>{fmt(item.revenue)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Full product stock table */}
            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>All Products ({products.length})</Text>
              {products
                .slice()
                .sort((a, b) => a.currentStock - b.currentStock)
                .map((p) => {
                  const isOut = p.currentStock <= 0;
                  const isLow = !isOut && p.currentStock <= p.lowStockThreshold;
                  const statusColor = isOut ? Colors.red : isLow ? Colors.amber : Colors.green;
                  const statusBg = isOut ? Colors.redBg : isLow ? Colors.amberBg : Colors.greenBg;
                  return (
                    <View key={p.id} style={styles.stockTableRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stockTableName} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.stockTableCat}>{p.category}</Text>
                      </View>
                      <Text style={styles.stockTablePrice}>₹{p.sellingPrice}</Text>
                      <View style={[styles.stockTableBadge, { backgroundColor: statusBg }]}>
                        <Text style={[styles.stockTableBadgeText, { color: statusColor }]}>
                          {p.currentStock}
                        </Text>
                      </View>
                    </View>
                  );
                })}
            </View>
          </>
        )}

        {/* ════════════════════ BUSINESS IDEAS ════════════════════ */}
        {activeSection === 'ideas' && (
          <>
            <View style={[styles.ideasIntro, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={styles.ideasSpark}><StarIcon size={16} color="#7C3AED" /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.ideasIntroTitle, isDarkMode && { color: '#FFFFFF' }]}>Small changes, smarter business</Text>
                <Text style={[styles.ideasIntroText, isDarkMode && { color: '#94A3B8' }]}>Ideas based on your {periodLabel[period].toLowerCase()} sales and current stock. AI automations are concepts to explore.</Text>
              </View>
            </View>
            {Boolean(onFetchBusinessSuggestions) && (
              <View style={styles.aiStatusRow}>
                <Text style={[styles.aiStatusText, isDarkMode && { color: '#94A3B8' }]}>
                  {aiLoading ? 'Getting personalized suggestions…' : aiSuggestions ? 'AI suggestions · Review before acting' : aiError ? 'AI unavailable · Showing data-based ideas' : 'AI suggestions are ready'}
                </Text>
                {!aiLoading && !aiSuggestions && (
                  <TouchableOpacity onPress={() => void loadAiSuggestions()} activeOpacity={0.7}>
                    <Text style={styles.aiRetryText}>{aiError ? 'Try again' : 'Refresh'}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {(aiSuggestions || ideaSuggestions).map((idea, index) => {
              const palette = idea.tone === 'amber'
                ? { bg: '#FFFBEB', border: '#FDE68A', accent: '#B45309', badge: '#FEF3C7' }
                : idea.tone === 'green'
                  ? { bg: '#F0FDF4', border: '#BBF7D0', accent: '#15803D', badge: '#DCFCE7' }
                  : { bg: '#EFF6FF', border: '#BFDBFE', accent: '#1D4ED8', badge: '#DBEAFE' };
              return (
                <View key={`${idea.category}-${index}`} style={[styles.ideaCard, { backgroundColor: palette.bg, borderColor: palette.border }, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
                  <View style={styles.ideaTopline}>
                    <Text style={[styles.ideaCategory, { color: palette.accent }]}>{idea.category}</Text>
                    <View style={[styles.ideaImpact, { backgroundColor: isDarkMode ? '#20232B' : palette.badge }]}><Text style={[styles.ideaImpactText, { color: isDarkMode ? '#CBD5E1' : palette.accent }]}>{idea.impact}</Text></View>
                  </View>
                  <Text style={[styles.ideaTitle, isDarkMode && { color: '#FFFFFF' }]}>{idea.title}</Text>
                  <Text style={[styles.ideaDetail, isDarkMode && { color: '#94A3B8' }]}>{idea.detail}</Text>
                  <View style={[styles.automationBox, isDarkMode && { backgroundColor: '#20232B' }]}>
                    <Text style={styles.automationLabel}>✦  AI AUTOMATION IDEA</Text>
                    <Text style={[styles.automationText, isDarkMode && { color: '#CBD5E1' }]}>{idea.automation}</Text>
                  </View>
                </View>
              );
            })}
            <Text style={[styles.ideasFootnote, isDarkMode && { color: '#64748B' }]}>Suggestions use the data available in this report. Review any change before applying it.</Text>
          </>
        )}

        {/* ════════════════════ QUEUE ════════════════════ */}
        {activeSection === 'queue' && (
          <>
            <View style={styles.queueHeader}>
              <Text style={styles.queueHeaderTitle}>Hold & Pending Queue ({holdOrders.length})</Text>
              <Text style={styles.queueHeaderSub}>Live sync · Auto-clears on payment</Text>
            </View>

            {holdOrders.length === 0 ? (
              <View style={styles.emptyQueue}>
                <View style={styles.emptyQueueIcon}>
                  <CheckCircleIcon size={32} color={Colors.black} />
                </View>
                <Text style={styles.emptyQueueTitle}>Queue is Clean</Text>
                <Text style={styles.emptyQueueSub}>All customer bills have been settled and processed.</Text>
              </View>
            ) : (
              holdOrders.map((item) => {
                const isHold = item.paymentStatus === 'HOLD';
                const timeStr = new Date(item.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <View key={item.id} style={styles.orderCard}>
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
                        {item.items?.length || 0} products
                        {item.paymentMode === 'UPI' ? ' · UPI' : ' · Cash'}
                      </Text>
                      <Text style={styles.totalAmountText}>₹{item.totalAmount.toFixed(2)}</Text>
                    </View>

                    {sanitizeHoldNote(item.holdNote) ? (
                      <Text style={styles.holdNoteText}>{sanitizeHoldNote(item.holdNote)}</Text>
                    ) : null}

                    <View style={styles.orderActions}>
                      {item.paymentMode === 'UPI' && (
                        <TouchableOpacity
                          style={styles.actionBtnGhost}
                          onPress={() => onOpenQrAgain(item)}
                          activeOpacity={0.8}
                        >
                          <QrCodeIcon size={14} color={Colors.black} />
                          <Text style={styles.actionBtnGhostText}>QR</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.actionBtnPrimary}
                        onPress={() => onManualVerify(item.id, item.orderNumber)}
                        activeOpacity={0.8}
                      >
                        <CheckIcon size={13} color="#fff" />
                        <Text style={styles.actionBtnPrimaryText}>Mark Paid</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionBtnDanger}
                        onPress={() => onCancelOrder(item.id)}
                        activeOpacity={0.8}
                      >
                        <TrashIcon size={13} color={Colors.red} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    marginBottom: 8,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  queueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.amberBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  queueDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.amber,
  },
  queueBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.amberText,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customerDirectoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  customerDirectoryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000000',
  },
  zReportHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  zReportHeaderBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000000',
  },
  zReportBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  zReportBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  zReportBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zReportBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  eodBadge: {
    backgroundColor: '#F1F3F5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  eodBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
  },
  zReportBannerSub: {
    fontSize: 10.5,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 14,
  },
  zReportBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.black,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  zReportBannerBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Period pills
  periodScrollWrapper: {
    marginHorizontal: -16,
    marginBottom: 8,
  },
  periodScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 2,
  },
  periodRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 6,
    marginBottom: 8,
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 5.5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  periodPillActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  periodPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  periodPillTextActive: {
    color: '#fff',
    fontWeight: '700',
  },

  // Section tabs
  sectionTabRow: {
    flexDirection: 'row',
    marginHorizontal: -16,
    paddingHorizontal: 16,
    gap: 0,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 10,
  },
  sectionTab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  sectionTabActive: {
    borderBottomColor: Colors.black,
  },
  sectionTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  sectionTabTextActive: {
    color: Colors.black,
    fontWeight: '700',
  },
  ideasIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  ideasSpark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ideasIntroTitle: { fontSize: 14, fontWeight: '800', color: '#1F2937' },
  ideasIntroText: { fontSize: 11, lineHeight: 16, color: '#64748B', marginTop: 3 },
  ideaCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 9,
  },
  ideaTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  ideaCategory: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  ideaImpact: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  ideaImpactText: { fontSize: 9, fontWeight: '700' },
  ideaTitle: { fontSize: 14, lineHeight: 19, fontWeight: '800', color: '#1F2937' },
  ideaDetail: { fontSize: 11, lineHeight: 16, color: '#64748B', marginTop: 5 },
  automationBox: { backgroundColor: 'rgba(255,255,255,0.72)', borderRadius: 10, padding: 10, marginTop: 11 },
  automationLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5, color: '#7C3AED', marginBottom: 4 },
  automationText: { fontSize: 10.5, lineHeight: 15, color: '#475569' },
  ideasFootnote: { fontSize: 10, lineHeight: 15, color: '#94A3B8', textAlign: 'center', paddingHorizontal: 18, marginTop: 2 },
  aiStatusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 8 },
  aiStatusText: { fontSize: 10, color: '#64748B' },
  aiRetryText: { fontSize: 10, fontWeight: '700', color: '#7C3AED', padding: 4 },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 110 },

  // KPI Grid
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiCardPrimary: {
    backgroundColor: Colors.black,
    minWidth: '100%',
    borderColor: Colors.black,
    borderRadius: 14,
    padding: 14,
  },
  kpiIconBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kpiLabelLight: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  kpiValueLight: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
  },
  kpiSub: {
    fontSize: 10.5,
    color: Colors.textMuted,
    marginTop: 1,
  },
  kpiTrendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  kpiTrendTextLight: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.75)',
  },
  sparklineWrap: {
    marginTop: 6,
    opacity: 0.7,
  },

  // Section cards
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardTitleSub: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },

  // Payment split
  paymentSplitRow: { gap: 6 },
  paymentSplitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  payDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  payLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  payAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  payPct: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    width: 36,
    textAlign: 'right',
  },
  splitBarTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.surfaceRaised,
    overflow: 'hidden',
    marginBottom: 10,
  },
  splitBarFill: {
    height: 5,
    borderRadius: 3,
  },

  // Stock health
  stockHealthRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  stockHealthPill: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  stockHealthCount: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  stockHealthLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  stockValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  stockValueLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  stockValueNum: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },

  // Category breakdown
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  catName: {
    width: 72,
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  catRevText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.textPrimary,
    width: 52,
    textAlign: 'right',
  },

  // Sales section
  bigNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -1.5,
    marginBottom: 4,
  },
  growthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 14,
  },
  growthText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fullSparkline: {
    alignItems: 'center',
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  summaryLabel: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  summarySub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  txCard: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    paddingVertical: 2,
  },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  txLeft: {
    flex: 1,
    gap: 3,
  },
  txHeaderBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  txModePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  txModeUpi: {
    backgroundColor: '#EEF2FF',
  },
  txModeCash: {
    backgroundColor: '#FFFBEB',
  },
  txModeSplit: {
    backgroundColor: '#FEF3C7',
  },
  txModeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  txModeTextUpi: {
    color: '#4F46E5',
  },
  txModeTextCash: {
    color: '#D97706',
  },
  txModeTextSplit: {
    color: '#B45309',
  },
  txNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  txTime: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  txRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  chevronWrapper: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txExpandedPanel: {
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
    marginTop: 2,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  txItemsHeader: {
    marginBottom: 8,
  },
  txItemsHeaderTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  txItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  txItemInfo: {
    flex: 1,
    marginRight: 8,
  },
  txItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  txItemQty: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  txItemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  txDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
  txSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  txSummaryLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  txSummaryVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  txTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  txTotalVal: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  txMetaContainer: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 4,
  },
  txUpiCard: {
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  txUpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
  },
  txUpiValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#312E81',
    letterSpacing: 0.5,
  },
  txMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txMetaLabel: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  txMetaValue: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  paidStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  paidStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#065F46',
  },
  txNoItemsText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontStyle: 'italic',
    paddingVertical: 6,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Stock section
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  stockAlertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  stockAlertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  stockAlertName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  stockAlertSku: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  stockAlertBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stockAlertBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  bsRank: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    width: 20,
  },
  bsName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  bsStats: {
    alignItems: 'flex-end',
    gap: 2,
  },
  bsQty: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  bsRev: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  stockTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: 10,
  },
  stockTableName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  stockTableCat: {
    fontSize: 10.5,
    color: Colors.textMuted,
    marginTop: 1,
  },
  stockTablePrice: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    width: 52,
    textAlign: 'right',
  },
  stockTableBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 36,
    alignItems: 'center',
  },
  stockTableBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // Queue section
  queueHeader: {
    marginBottom: 14,
  },
  queueHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  queueHeaderSub: {
    fontSize: 11.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyQueueIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyQueueTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  emptyQueueSub: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Order cards
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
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
    color: Colors.textPrimary,
  },
  orderTime: {
    fontSize: 11.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusPillHold: {
    backgroundColor: Colors.amberBg,
  },
  statusPillPending: {
    backgroundColor: '#EDE9FE',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusTextHold: {
    color: Colors.amberText,
  },
  statusTextPending: {
    color: Colors.neonPurple,
  },
  orderSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  itemCountText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  totalAmountText: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  holdNoteText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 10,
    fontStyle: 'italic',
  },
  orderActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  actionBtnGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  actionBtnGhostText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.black,
  },
  actionBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  actionBtnDanger: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.redBg,
    backgroundColor: Colors.redBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txActionFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  txWhatsAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  txWhatsAppBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  txActionLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  txPrintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txPrintBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#000000',
  },
  txDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  txDeleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  txDeleteNotice: {
    fontSize: 11,
    color: Colors.muted,
  },
});
