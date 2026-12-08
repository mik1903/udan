import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import Svg, { Path, Line, Circle, Polyline } from 'react-native-svg';
import {
  getThemeColors,
  Radius,
  TabularNumsStyle,
  ThemeColors,
  WebInteractiveStyle,
} from '../theme/colors';
import { Order, Product, PaymentLog, BusinessSuggestion, BusinessSuggestionContext } from '../types';
import {
  CheckCircleIcon,
  QrCodeIcon,
  CheckIcon,
  TrashIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  WhatsAppIcon,
  UsersIcon,
  PrinterIcon,
  ReceiptIcon,
  ChevronRightIcon,
} from './Icons';
import { sanitizeHoldNote } from '../utils/gstHelper';
import { confirmPlatformAction } from '../utils/platformAlert';
import { useResponsive } from '../hooks/useResponsive';
import { EmptyState, FadeInSlide } from './ui/DesignSystem';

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

function Sparkline({
  data,
  color = '#10B981',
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

function HorizontalBar({
  value,
  max,
  color,
  trackColor,
}: {
  value: number;
  max: number;
  color: string;
  trackColor: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
      <View style={[hbStyles.track, { backgroundColor: trackColor }]}>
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
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
});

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

export function AnalyzerView({
  orders,
  products,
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
  const theme = getThemeColors(isDarkMode);
  const { width, isDesktop, isTablet } = useResponsive();
  const isWide = isDesktop || isTablet;
  const styles = useMemo(() => createStyles(theme, isDarkMode, width >= 880), [theme, isDarkMode, width]);

  const [period, setPeriod] = useState<Period>('today');
  const [activeSection, setActiveSection] = useState<'overview' | 'sales' | 'stock' | 'ideas' | 'queue'>('overview');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<BusinessSuggestion[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const toggleOrderExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const orderList = Array.isArray(orders) ? orders : [];
  const productList = Array.isArray(products) ? products : [];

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

  const salesMap: Record<string, { name: string; qty: number; revenue: number }> = {};
  paidOrders.forEach((o) =>
    (o.items || []).forEach((item) => {
      const key = item.productId || `custom-${item.productName || 'Item'}`;
      if (!salesMap[key]) {
        salesMap[key] = { name: item.productName || 'Item', qty: 0, revenue: 0 };
      }
      salesMap[key].qty += item.quantity || 1;
      salesMap[key].revenue += item.totalPrice || 0;
    })
  );
  const bestSellers = Object.entries(salesMap)
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const ideaSuggestions = useMemo(() => {
    const suggestions: { category: string; title: string; detail: string; automation: string; impact: string; tone: 'amber' | 'green' | 'blue' }[] = [];
    const urgentStock = productList
      .filter((p) => p.currentStock <= p.lowStockThreshold && p.currentStock > 0)
      .sort((a, b) => a.currentStock - b.currentStock)
      .slice(0, 3);
    const unavailable = productList.filter((p) => p.currentStock <= 0).slice(0, 2);
    if (urgentStock.length || unavailable.length) {
      const names = [...unavailable, ...urgentStock].slice(0, 3).map((p) => p.name).join(', ');
      suggestions.push({
        category: 'INVENTORY',
        title: unavailable.length ? 'Review products that need replenishing' : 'Review low stock before the next busy day',
        detail: `${names}${[...unavailable, ...urgentStock].length > 3 ? ' and more' : ''} ${unavailable.length ? 'need restocking or are' : 'is'} below its reorder level.`,
        automation: 'AI can forecast reorder dates from sales velocity and prepare a supplier purchase list for your approval.',
        impact: `${unavailable.length} out · ${urgentStock.length} low`,
        tone: 'amber',
      });
    }
    const best = bestSellers[0];
    if (best) {
      const pLabel = (periodLabel[period] || 'Period').toLowerCase();
      suggestions.push({
        category: 'GROW SALES',
        title: `Keep “${best.name}” easy to find`,
        detail: `It is your top seller in ${pLabel} with ${best.qty} units sold.`,
        automation: 'AI can spot repeat buying patterns and suggest bundles or timely restock reminders.',
        impact: `${best.qty} units sold`,
        tone: 'green',
      });
    }
    const slowMovers = productList.filter((p) => p.isActive && p.currentStock > 0 && !salesMap[p.id]);
    if (slowMovers.length) {
      const tiedValue = slowMovers.reduce((sum, p) => sum + p.currentStock * (p.costPrice || 0), 0);
      suggestions.push({
        category: 'FREE UP CASH',
        title: 'Review products with no recorded sales',
        detail: `${slowMovers.length} stocked ${slowMovers.length === 1 ? 'product has' : 'products have'} no sales in this period, tying up about ${fmt(tiedValue)} at cost.`,
        automation: 'AI can detect slow movers, suggest a small promotion, and draft a customer message for you to review.',
        impact: `${slowMovers.length} products`,
        tone: 'blue',
      });
    }
    const thinMargin = productList
      .filter((p) => p.sellingPrice > 0 && p.costPrice > 0 && ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 < 15)
      .sort((a, b) => (a.sellingPrice - a.costPrice) / a.sellingPrice - (b.sellingPrice - b.costPrice) / b.sellingPrice)
      .slice(0, 3);
    if (thinMargin.length) {
      const p = thinMargin[0];
      const margin = ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100;
      suggestions.push({
        category: 'PROTECT MARGIN',
        title: `Check the price of “${p.name}”`,
        detail: `Its estimated gross margin is ${margin.toFixed(1)}%, based on the current cost and selling price.`,
        automation: 'AI can flag margin changes when costs move and suggest a price range before you update the catalog.',
        impact: `${margin.toFixed(1)}% margin`,
        tone: 'blue',
      });
    }
    if (suggestions.length === 0) {
      suggestions.push({
        category: 'GET STARTED',
        title: 'Build a clearer picture of your business',
        detail: 'Record a few paid sales and add product cost prices to unlock more useful suggestions.',
        automation: 'As your data grows, AI can help forecast stock needs, identify slow movers, and highlight margin changes.',
        impact: 'More data = better ideas',
        tone: 'green',
      });
    }
    return suggestions;
  }, [productList, bestSellers, salesMap, period]);

  const maxQty = bestSellers.length > 0 ? bestSellers[0].qty : 1;

  const catMap: Record<string, number> = {};
  paidOrders.forEach((o) =>
    (o.items || []).forEach((item) => {
      const p = item.productId ? productList.find((pr) => pr.id === item.productId) : undefined;
      const cat = p?.category || 'Quick Sale / Other';
      catMap[cat] = (catMap[cat] || 0) + (item.totalPrice || 0);
    })
  );
  const catBreakdown = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const maxCatRev = catBreakdown.length > 0 ? catBreakdown[0][1] : 1;
  const catColors = [theme.primary, theme.neonCyan, theme.green, theme.neonPurple];

  const sparklineData = useMemo(() => {
    if (period === 'today') {
      const buckets = new Array(24).fill(0);
      paidOrders.forEach((o) => {
        const created = o.createdAt ? new Date(o.createdAt) : null;
        if (created && !isNaN(created.getTime())) {
          buckets[created.getHours()] += o.totalAmount || 0;
        }
      });
      return buckets.slice(0, now.getHours() + 1);
    }
    if (period === 'week') {
      const buckets = new Array(7).fill(0);
      paidOrders.forEach((o) => {
        const created = o.createdAt ? new Date(o.createdAt) : null;
        if (created && !isNaN(created.getTime())) {
          const diff = Math.floor((now.getTime() - created.getTime()) / 86400000);
          if (diff >= 0 && diff < 7) buckets[6 - diff] += o.totalAmount || 0;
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
          if (d >= 0 && d < days) buckets[d] += o.totalAmount || 0;
        }
      });
      return buckets;
    }
    const buckets = new Array(12).fill(0);
    paidOrders.forEach((o) => {
      const created = o.createdAt ? new Date(o.createdAt) : null;
      if (created && !isNaN(created.getTime())) {
        const diff = (now.getMonth() - created.getMonth() + 12) % 12;
        if (diff < 12) buckets[11 - diff] += o.totalAmount || 0;
      }
    });
    return buckets;
  }, [paidOrders, period]);

  const outOfStock = productList.filter((p) => p.currentStock <= 0);
  const lowStock = productList.filter((p) => p.currentStock > 0 && p.currentStock <= p.lowStockThreshold);
  const healthyStock = productList.filter((p) => p.currentStock > p.lowStockThreshold);
  const totalStockValue = productList.reduce((s, p) => s + (p.costPrice || 0) * (p.currentStock || 0), 0);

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
    confirmPlatformAction({
      title: `Delete Order #${orderNumber}?`,
      message: `Are you sure you want to delete this completed order (₹${amount.toFixed(2)})?\n\nThis will return purchased items back to your inventory stock and move the order to the Profile Recycle Bin.`,
      confirmText: 'Delete & Return Stock',
      cancelText: 'Keep Order',
      destructive: true,
      onConfirm: () => onDeleteOrder?.(orderId, orderNumber),
    });
  };

  const renderRecentTransactions = () => (
    <View style={styles.sectionCard}>
      <View style={styles.cardTitleRow}>
        <Text style={styles.cardTitle}>Recent Transactions</Text>
        <Text style={styles.cardTitleSub}>
          {paidOrders.length} {paidOrders.length === 1 ? 'order' : 'orders'}
        </Text>
      </View>
      {paidOrders.length === 0 ? (
        <Text style={styles.emptyText}>No paid orders for this period.</Text>
      ) : (
        paidOrders.slice(0, 15).map((o) => {
          const isExpanded = expandedOrderId === o.id;
          return (
            <View key={o.id} style={styles.txCard}>
              <TouchableOpacity
                style={[styles.txRow, WebInteractiveStyle]}
                onPress={() => toggleOrderExpand(o.id)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
              >
                <View style={styles.txLeft}>
                  <View style={styles.txHeaderBadgeRow}>
                    <Text style={[styles.txNumber, TabularNumsStyle]}>#{o.orderNumber}</Text>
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
                  <Text style={styles.txTime}>
                    {new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {' · '}
                    {new Date(o.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    {o.items?.length ? ` · ${o.items.length} ${o.items.length === 1 ? 'item' : 'items'}` : ''}
                  </Text>
                </View>

                <View style={styles.txRight}>
                  <Text style={[styles.txAmount, TabularNumsStyle]}>₹{o.totalAmount.toFixed(2)}</Text>
                  <View style={styles.chevronWrapper}>
                    {isExpanded ? (
                      <ChevronUpIcon size={16} color={theme.textPrimary} strokeWidth={2.4} />
                    ) : (
                      <ChevronDownIcon size={16} color={theme.textMuted} strokeWidth={2.4} />
                    )}
                  </View>
                </View>
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.txExpandedPanel}>
                  <View style={styles.txItemsHeader}>
                    <Text style={styles.txItemsHeaderTitle}>ORDERED ITEMS ({o.items?.length || 0})</Text>
                  </View>

                  {!o.items || o.items.length === 0 ? (
                    <Text style={styles.txNoItemsText}>No individual item records available for this order.</Text>
                  ) : (
                    o.items.map((it, idx) => (
                      <View key={it.id || idx.toString()} style={styles.txItemRow}>
                        <View style={styles.txItemInfo}>
                          <Text style={styles.txItemName} numberOfLines={1}>{it.productName}</Text>
                          <Text style={[styles.txItemQty, TabularNumsStyle]}>
                            {it.quantity} × ₹{it.unitPrice.toFixed(2)}
                            {it.taxRate ? ` · ${it.taxRate}% GST` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.txItemPrice, TabularNumsStyle]}>
                          ₹{(it.totalPrice || it.quantity * it.unitPrice).toFixed(2)}
                        </Text>
                      </View>
                    ))
                  )}

                  <View style={styles.txDivider} />
                  <View style={styles.txSummaryRow}>
                    <Text style={styles.txSummaryLabel}>Subtotal</Text>
                    <Text style={[styles.txSummaryVal, TabularNumsStyle]}>
                      ₹{(o.subtotal || o.totalAmount).toFixed(2)}
                    </Text>
                  </View>
                  {Boolean(o.taxAmount && o.taxAmount > 0) && (
                    <View style={styles.txSummaryRow}>
                      <Text style={styles.txSummaryLabel}>GST / Tax</Text>
                      <Text style={[styles.txSummaryVal, TabularNumsStyle]}>₹{o.taxAmount.toFixed(2)}</Text>
                    </View>
                  )}
                  {Boolean(o.discount && o.discount > 0) && (
                    <View style={styles.txSummaryRow}>
                      <Text style={styles.txSummaryLabel}>Discount</Text>
                      <Text style={[styles.txSummaryVal, { color: theme.green }, TabularNumsStyle]}>
                        -₹{o.discount.toFixed(2)}
                      </Text>
                    </View>
                  )}
                  <View style={[styles.txSummaryRow, { marginTop: 4 }]}>
                    <Text style={styles.txTotalLabel}>Total Paid</Text>
                    <Text style={[styles.txTotalVal, TabularNumsStyle]}>₹{o.totalAmount.toFixed(2)}</Text>
                  </View>

                  <View style={styles.txMetaContainer}>
                    {o.paymentMode === 'UPI' && (
                      <View style={styles.txUpiCard}>
                        <View style={styles.txMetaRow}>
                          <Text style={styles.txUpiLabel}>UPI Transaction ID (UTR)</Text>
                          <Text style={[styles.txUpiValue, TabularNumsStyle]}>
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
                          <Text style={[styles.txMetaValue, { fontWeight: '700', color: theme.amberText }, TabularNumsStyle]}>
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
                        <CheckIcon size={11} color={theme.greenText} />
                        <Text style={styles.paidStatusText}>Settled &amp; Paid</Text>
                      </View>
                    </View>

                    <View style={styles.txActionFooter}>
                      <View style={styles.txActionLeftGroup}>
                        {Boolean(onOpenWhatsApp) && (
                          <TouchableOpacity
                            style={[styles.txWhatsAppBtn, WebInteractiveStyle]}
                            onPress={() => onOpenWhatsApp?.(o)}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                          >
                            <WhatsAppIcon size={14} color={theme.greenText} />
                            <Text style={styles.txWhatsAppBtnText}>WhatsApp</Text>
                          </TouchableOpacity>
                        )}

                        {Boolean(onOpenThermalPrint) && (
                          <TouchableOpacity
                            style={[styles.txPrintBtn, WebInteractiveStyle]}
                            onPress={() => onOpenThermalPrint?.(o)}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                          >
                            <PrinterIcon size={14} color={theme.textPrimary} />
                            <Text style={styles.txPrintBtnText}>Print Slip</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {Boolean(onDeleteOrder) && (
                        <TouchableOpacity
                          style={[styles.txDeleteBtn, WebInteractiveStyle]}
                          onPress={() => promptDeleteOrder(o.id, o.orderNumber, o.totalAmount)}
                          activeOpacity={0.75}
                          accessibilityRole="button"
                        >
                          <TrashIcon size={12} color={theme.redText} />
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
          .sort((a, b) => a.currentStock - a.lowStockThreshold - (b.currentStock - b.lowStockThreshold))
          .slice(0, 40)
          .map((p) => ({ name: p.name, stock: p.currentStock, threshold: p.lowStockThreshold, cost: p.costPrice, price: p.sellingPrice })),
        topSellers: bestSellers.map((p) => ({ name: p.name, units: p.qty, revenue: p.revenue })),
        slowMovers: productList
          .filter((p) => p.isActive && p.currentStock > 0 && !soldProductIds.has(p.id))
          .slice(0, 10)
          .map((p) => ({ name: p.name, stock: p.currentStock, cost: p.costPrice })),
        thinMargins: productList
          .filter((p) => p.sellingPrice > 0 && p.costPrice > 0)
          .map((p) => ({ name: p.name, margin: ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 }))
          .filter((p) => p.margin < 25)
          .sort((a, b) => a.margin - b.margin)
          .slice(0, 5),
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
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, isWide && styles.scrollContentWide]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          ) : undefined
        }
      >
        <FadeInSlide offset={6}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.heading}>Analyser</Text>
              <Text style={styles.subheading}>Business intelligence, margins &amp; reconciliation</Text>
            </View>
            <View style={styles.headerRight}>
              {Boolean(onOpenZReport) && (
                <TouchableOpacity
                  style={[styles.headerPillBtn, WebInteractiveStyle]}
                  onPress={onOpenZReport}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <ReceiptIcon size={13} color={theme.textPrimary} />
                  <Text style={styles.headerPillBtnText}>Z-Report</Text>
                </TouchableOpacity>
              )}
              {Boolean(onOpenCustomerDirectory) && (
                <TouchableOpacity
                  style={[styles.headerPillBtn, WebInteractiveStyle]}
                  onPress={onOpenCustomerDirectory}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <UsersIcon size={13} color={theme.textPrimary} />
                  <Text style={styles.headerPillBtnText}>Customers</Text>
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

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.periodScrollWrapper}
            contentContainerStyle={styles.periodScrollContent}
          >
            {PERIODS.map((p) => {
              const active = period === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.periodPill, active && styles.periodPillActive, WebInteractiveStyle]}
                  onPress={() => setPeriod(p)}
                  activeOpacity={0.75}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.periodPillText, active && styles.periodPillTextActive]}>
                    {periodLabel[p]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.sectionTabRow} accessibilityRole="tablist">
            {(['overview', 'sales', 'stock', 'ideas', 'queue'] as const).map((sec) => {
              const active = activeSection === sec;
              return (
                <TouchableOpacity
                  key={sec}
                  style={[styles.sectionTab, active && styles.sectionTabActive, WebInteractiveStyle]}
                  onPress={() => setActiveSection(sec)}
                  activeOpacity={0.75}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.sectionTabText, active && styles.sectionTabTextActive]}>
                    {sec === 'overview'
                      ? 'Overview'
                      : sec === 'sales'
                      ? 'Sales'
                      : sec === 'stock'
                      ? 'Stock'
                      : sec === 'ideas'
                      ? 'Ideas'
                      : `Queue${holdOrders.length > 0 ? ` (${holdOrders.length})` : ''}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </FadeInSlide>

        {activeSection === 'overview' && (
          <>
            {Boolean(onOpenZReport) && (
              <TouchableOpacity
                style={[styles.zReportBanner, WebInteractiveStyle]}
                onPress={onOpenZReport}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <View style={styles.zReportBannerLeft}>
                  <View style={styles.zReportBannerIcon}>
                    <ReceiptIcon size={20} color={theme.textPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.zReportBannerTitle}>Day-End Closing Hisab (Z-Report)</Text>
                      <View style={styles.eodBadge}>
                        <Text style={styles.eodBadgeText}>DAILY HISAB</Text>
                      </View>
                    </View>
                    <Text style={styles.zReportBannerSub}>
                      Reconcile Cash &amp; UPI, count drawer cash &amp; send PDF to Owner's WhatsApp
                    </Text>
                  </View>
                </View>
                <View style={styles.zReportBannerBtn}>
                  <Text style={styles.zReportBannerBtnText}>Close Till</Text>
                  <ChevronRightIcon size={14} color={theme.primaryText} />
                </View>
              </TouchableOpacity>
            )}

            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, styles.kpiCardPrimary]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <View>
                    <Text style={styles.kpiLabelLight}>Total Revenue</Text>
                    <Text style={[styles.kpiValueLight, TabularNumsStyle]}>{fmt(totalRevenue)}</Text>
                    {revenueGrowth !== null && (
                      <View style={styles.kpiTrendRow}>
                        {revenueGrowth >= 0 ? (
                          <TrendUpIcon size={12} color="#34D399" />
                        ) : (
                          <TrendDownIcon size={12} color="#F87171" />
                        )}
                        <Text style={[styles.kpiTrendTextLight, TabularNumsStyle]}>
                          {revenueGrowth >= 0 ? '+' : ''}
                          {revenueGrowth.toFixed(1)}%
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.sparklineWrap}>
                    <Sparkline data={sparklineData} color="#34D399" width={110} height={28} />
                  </View>
                </View>
              </View>

              <View style={styles.kpiCard}>
                <View style={[styles.kpiIconBox, { backgroundColor: theme.greenBg }]}>
                  <CoinIcon size={14} color={theme.green} />
                </View>
                <Text style={styles.kpiLabel}>Gross Profit</Text>
                <Text style={[styles.kpiValue, TabularNumsStyle]}>{fmt(grossProfit)}</Text>
                <Text style={[styles.kpiSub, TabularNumsStyle]}>{profitMargin.toFixed(1)}% margin</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={[styles.kpiIconBox, { backgroundColor: theme.blueBg }]}>
                  <ReceiptSmallIcon size={14} color={theme.blueText} />
                </View>
                <Text style={styles.kpiLabel}>Orders</Text>
                <Text style={[styles.kpiValue, TabularNumsStyle]}>{paidOrders.length}</Text>
                <Text style={[styles.kpiSub, TabularNumsStyle]}>{filteredOrders.length} total</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={[styles.kpiIconBox, { backgroundColor: theme.surfaceRaised }]}>
                  <BoxSmallIcon size={14} color={theme.textPrimary} />
                </View>
                <Text style={styles.kpiLabel}>Avg. Bill</Text>
                <Text style={[styles.kpiValue, TabularNumsStyle]}>
                  {fmt(paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0)}
                </Text>
                <Text style={styles.kpiSub}>per transaction</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={[styles.kpiIconBox, { backgroundColor: theme.amberBg }]}>
                  <ShoppingBagSmallIcon size={14} color={theme.amber} />
                </View>
                <Text style={styles.kpiLabel}>Items Sold</Text>
                <Text style={[styles.kpiValue, TabularNumsStyle]}>{totalUnitsSold}</Text>
                <Text style={styles.kpiSub}>units moved</Text>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Payment Split</Text>
              <View style={styles.paymentSplitRow}>
                <View style={styles.paymentSplitItem}>
                  <View style={[styles.payDot, { backgroundColor: theme.primary }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payLabel}>UPI Payments</Text>
                    <Text style={[styles.payAmount, TabularNumsStyle]}>{fmt(upiSales)}</Text>
                  </View>
                  <Text style={[styles.payPct, TabularNumsStyle]}>
                    {totalRevenue > 0 ? Math.round((upiSales / totalRevenue) * 100) : 0}%
                  </Text>
                </View>
                <View style={styles.splitBarTrack}>
                  <View
                    style={[
                      styles.splitBarFill,
                      {
                        width: `${totalRevenue > 0 ? (upiSales / totalRevenue) * 100 : 0}%`,
                        backgroundColor: theme.primary,
                      },
                    ]}
                  />
                </View>
                <View style={styles.paymentSplitItem}>
                  <View style={[styles.payDot, { backgroundColor: theme.amber }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payLabel}>Cash Payments</Text>
                    <Text style={[styles.payAmount, TabularNumsStyle]}>{fmt(cashSales)}</Text>
                  </View>
                  <Text style={[styles.payPct, TabularNumsStyle]}>
                    {totalRevenue > 0 ? Math.round((cashSales / totalRevenue) * 100) : 0}%
                  </Text>
                </View>
                <View style={styles.splitBarTrack}>
                  <View
                    style={[
                      styles.splitBarFill,
                      {
                        width: `${totalRevenue > 0 ? (cashSales / totalRevenue) * 100 : 0}%`,
                        backgroundColor: theme.amber,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Stock Health</Text>
              <View style={styles.stockHealthRow}>
                <View style={[styles.stockHealthPill, { backgroundColor: theme.greenBg }]}>
                  <Text style={[styles.stockHealthCount, { color: theme.green }, TabularNumsStyle]}>
                    {healthyStock.length}
                  </Text>
                  <Text style={[styles.stockHealthLabel, { color: theme.greenText }]}>Healthy</Text>
                </View>
                <View style={[styles.stockHealthPill, { backgroundColor: theme.amberBg }]}>
                  <Text style={[styles.stockHealthCount, { color: theme.amber }, TabularNumsStyle]}>
                    {lowStock.length}
                  </Text>
                  <Text style={[styles.stockHealthLabel, { color: theme.amberText }]}>Low Stock</Text>
                </View>
                <View style={[styles.stockHealthPill, { backgroundColor: theme.redBg }]}>
                  <Text style={[styles.stockHealthCount, { color: theme.red }, TabularNumsStyle]}>
                    {outOfStock.length}
                  </Text>
                  <Text style={[styles.stockHealthLabel, { color: theme.redText }]}>Out of Stock</Text>
                </View>
              </View>
              <View style={styles.stockValueRow}>
                <Text style={styles.stockValueLabel}>Total Inventory Value</Text>
                <Text style={[styles.stockValueNum, TabularNumsStyle]}>{fmt(totalStockValue)}</Text>
              </View>
            </View>

            {catBreakdown.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.cardTitle}>Revenue by Category</Text>
                {catBreakdown.map(([cat, rev], idx) => (
                  <View key={cat} style={styles.catRow}>
                    <View style={[styles.catDot, { backgroundColor: catColors[idx] || theme.textMuted }]} />
                    <Text style={styles.catName} numberOfLines={1}>{cat}</Text>
                    <HorizontalBar
                      value={rev}
                      max={maxCatRev}
                      color={catColors[idx] || theme.textMuted}
                      trackColor={theme.surfaceRaised}
                    />
                    <Text style={[styles.catRevText, TabularNumsStyle]}>{fmt(rev)}</Text>
                  </View>
                ))}
              </View>
            )}

            {renderRecentTransactions()}
          </>
        )}

        {activeSection === 'sales' && (
          <>
            <View style={[styles.sectionCard, { paddingBottom: 20 }]}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Revenue Trend</Text>
                <Text style={styles.cardTitleSub}>{periodLabel[period]}</Text>
              </View>
              <Text style={[styles.bigNumber, TabularNumsStyle]}>{fmt(totalRevenue)}</Text>
              {revenueGrowth !== null && (
                <View style={styles.growthRow}>
                  {revenueGrowth >= 0 ? (
                    <TrendUpIcon size={14} color={theme.green} />
                  ) : (
                    <TrendDownIcon size={14} color={theme.red} />
                  )}
                  <Text style={[styles.growthText, { color: revenueGrowth >= 0 ? theme.green : theme.red }, TabularNumsStyle]}>
                    {revenueGrowth >= 0 ? '+' : ''}
                    {revenueGrowth.toFixed(1)}% vs previous {periodLabel[period].toLowerCase()}
                  </Text>
                </View>
              )}
              <View style={styles.fullSparkline}>
                <Sparkline data={sparklineData} color={theme.green} width={300} height={60} />
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>Summary</Text>
              {[
                { label: 'Total Revenue', value: fmt(totalRevenue), sub: `${paidOrders.length} orders` },
                { label: 'Gross Profit', value: fmt(grossProfit), sub: `${profitMargin.toFixed(1)}% margin` },
                { label: 'UPI Collections', value: fmt(upiSales), sub: `${paidOrders.filter((o) => o.paymentMode === 'UPI').length} orders` },
                { label: 'Cash Collections', value: fmt(cashSales), sub: `${paidOrders.filter((o) => o.paymentMode === 'CASH').length} orders` },
                { label: 'Average Bill Size', value: fmt(paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0), sub: 'per transaction' },
                { label: 'Tax Collected', value: fmt(paidOrders.reduce((s, o) => s + o.taxAmount, 0)), sub: 'incl. in revenue' },
              ].map((row) => (
                <View key={row.label} style={styles.summaryRow}>
                  <View>
                    <Text style={styles.summaryLabel}>{row.label}</Text>
                    <Text style={styles.summarySub}>{row.sub}</Text>
                  </View>
                  <Text style={[styles.summaryValue, TabularNumsStyle]}>{row.value}</Text>
                </View>
              ))}
            </View>

            {renderRecentTransactions()}
          </>
        )}

        {activeSection === 'stock' && (
          <>
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { borderColor: theme.greenBorder }]}>
                <Text style={styles.kpiLabel}>Healthy</Text>
                <Text style={[styles.kpiValue, { color: theme.green }, TabularNumsStyle]}>{healthyStock.length}</Text>
                <Text style={styles.kpiSub}>SKUs in stock</Text>
              </View>
              <View style={[styles.kpiCard, { borderColor: theme.amberBorder }]}>
                <Text style={styles.kpiLabel}>Low Stock</Text>
                <Text style={[styles.kpiValue, { color: theme.amber }, TabularNumsStyle]}>{lowStock.length}</Text>
                <Text style={styles.kpiSub}>need reorder</Text>
              </View>
              <View style={[styles.kpiCard, { borderColor: theme.redBorder }]}>
                <Text style={styles.kpiLabel}>Out of Stock</Text>
                <Text style={[styles.kpiValue, { color: theme.red }, TabularNumsStyle]}>{outOfStock.length}</Text>
                <Text style={styles.kpiSub}>unavailable</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Stock Value</Text>
                <Text style={[styles.kpiValue, TabularNumsStyle]}>{fmt(totalStockValue)}</Text>
                <Text style={styles.kpiSub}>cost price</Text>
              </View>
            </View>

            {(lowStock.length > 0 || outOfStock.length > 0) && (
              <View style={styles.sectionCard}>
                <View style={styles.alertHeader}>
                  <AlertTriangleIcon size={15} color={theme.amber} />
                  <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Needs Attention</Text>
                </View>
                {[...outOfStock, ...lowStock].slice(0, 10).map((p) => {
                  const isOut = p.currentStock <= 0;
                  return (
                    <View key={p.id} style={styles.stockAlertRow}>
                      <View
                        style={[
                          styles.stockAlertDot,
                          { backgroundColor: isOut ? theme.red : theme.amber },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stockAlertName} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.stockAlertSku}>{p.category} · SKU: {p.sku || '—'}</Text>
                      </View>
                      <View
                        style={[
                          styles.stockAlertBadge,
                          { backgroundColor: isOut ? theme.redBg : theme.amberBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stockAlertBadgeText,
                            { color: isOut ? theme.redText : theme.amberText },
                            TabularNumsStyle,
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

            {bestSellers.length > 0 && (
              <View style={styles.sectionCard}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle}>Best Sellers</Text>
                  <StarIcon size={14} color={theme.amber} />
                </View>
                {bestSellers.map((item, idx) => (
                  <View key={item.id} style={styles.bsRow}>
                    <Text style={[styles.bsRank, TabularNumsStyle]}>#{idx + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bsName} numberOfLines={1}>{item.name}</Text>
                      <HorizontalBar
                        value={item.qty}
                        max={maxQty}
                        color={theme.primary}
                        trackColor={theme.surfaceRaised}
                      />
                    </View>
                    <View style={styles.bsStats}>
                      <Text style={[styles.bsQty, TabularNumsStyle]}>{item.qty} sold</Text>
                      <Text style={[styles.bsRev, TabularNumsStyle]}>{fmt(item.revenue)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.cardTitle}>All Products ({products.length})</Text>
              {products
                .slice()
                .sort((a, b) => a.currentStock - b.currentStock)
                .map((p) => {
                  const isOut = p.currentStock <= 0;
                  const isLow = !isOut && p.currentStock <= p.lowStockThreshold;
                  const statusColor = isOut ? theme.redText : isLow ? theme.amberText : theme.greenText;
                  const statusBg = isOut ? theme.redBg : isLow ? theme.amberBg : theme.greenBg;
                  return (
                    <View key={p.id} style={styles.stockTableRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stockTableName} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.stockTableCat}>{p.category}</Text>
                      </View>
                      <Text style={[styles.stockTablePrice, TabularNumsStyle]}>₹{p.sellingPrice}</Text>
                      <View style={[styles.stockTableBadge, { backgroundColor: statusBg }]}>
                        <Text style={[styles.stockTableBadgeText, { color: statusColor }, TabularNumsStyle]}>
                          {p.currentStock}
                        </Text>
                      </View>
                    </View>
                  );
                })}
            </View>
          </>
        )}

        {activeSection === 'ideas' && (
          <>
            <View style={styles.ideasIntro}>
              <View style={styles.ideasSpark}>
                <StarIcon size={16} color={theme.neonPurple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.ideasIntroTitle}>Small changes, smarter business</Text>
                <Text style={styles.ideasIntroText}>
                  Ideas based on your {periodLabel[period].toLowerCase()} sales and current stock.
                </Text>
              </View>
            </View>
            {Boolean(onFetchBusinessSuggestions) && (
              <View style={styles.aiStatusRow}>
                <Text style={styles.aiStatusText}>
                  {aiLoading
                    ? 'Getting personalized suggestions…'
                    : aiSuggestions
                    ? 'AI suggestions · Review before acting'
                    : aiError
                    ? 'AI unavailable · Showing data-based ideas'
                    : 'AI suggestions are ready'}
                </Text>
                {!aiLoading && !aiSuggestions && (
                  <TouchableOpacity onPress={() => void loadAiSuggestions()} activeOpacity={0.7}>
                    <Text style={styles.aiRetryText}>{aiError ? 'Try again' : 'Refresh'}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {(aiSuggestions || ideaSuggestions).map((idea, index) => {
              const palette =
                idea.tone === 'amber'
                  ? { bg: theme.amberBg, border: theme.amberBorder, accent: theme.amberText }
                  : idea.tone === 'green'
                  ? { bg: theme.greenBg, border: theme.greenBorder, accent: theme.greenText }
                  : { bg: theme.blueBg, border: theme.blueBorder, accent: theme.blueText };
              return (
                <View
                  key={`${idea.category}-${index}`}
                  style={[
                    styles.ideaCard,
                    {
                      backgroundColor: isDarkMode ? theme.surface : palette.bg,
                      borderColor: isDarkMode ? theme.border : palette.border,
                    },
                  ]}
                >
                  <View style={styles.ideaTopline}>
                    <Text style={[styles.ideaCategory, { color: palette.accent }]}>{idea.category}</Text>
                    <View style={[styles.ideaImpact, { backgroundColor: isDarkMode ? theme.surfaceRaised : theme.surface }]}>
                      <Text style={[styles.ideaImpactText, { color: palette.accent }]}>{idea.impact}</Text>
                    </View>
                  </View>
                  <Text style={styles.ideaTitle}>{idea.title}</Text>
                  <Text style={styles.ideaDetail}>{idea.detail}</Text>
                  <View style={styles.automationBox}>
                    <Text style={styles.automationLabel}>✦  AI AUTOMATION IDEA</Text>
                    <Text style={styles.automationText}>{idea.automation}</Text>
                  </View>
                </View>
              );
            })}
            <Text style={styles.ideasFootnote}>
              Suggestions use the data available in this report. Review any change before applying it.
            </Text>
          </>
        )}

        {activeSection === 'queue' && (
          <>
            <View style={styles.queueHeader}>
              <Text style={styles.queueHeaderTitle}>Hold &amp; Pending Queue ({holdOrders.length})</Text>
              <Text style={styles.queueHeaderSub}>Live sync · Auto-clears on payment</Text>
            </View>

            {holdOrders.length === 0 ? (
              <EmptyState
                isDarkMode={isDarkMode}
                icon={<CheckCircleIcon size={28} color={theme.green} />}
                title="Queue is clean"
                subtitle="All held and pending customer bills have been settled and processed."
              />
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
                        <Text style={[styles.orderNumber, TabularNumsStyle]}>#{item.orderNumber}</Text>
                        <Text style={styles.orderTime}>{timeStr}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: isHold ? theme.amberBg : theme.blueBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: isHold ? theme.amberText : theme.blueText },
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
                      <Text style={[styles.totalAmountText, TabularNumsStyle]}>₹{item.totalAmount.toFixed(2)}</Text>
                    </View>

                    {sanitizeHoldNote(item.holdNote) ? (
                      <Text style={styles.holdNoteText}>{sanitizeHoldNote(item.holdNote)}</Text>
                    ) : null}

                    <View style={styles.orderActions}>
                      {item.paymentMode === 'UPI' && (
                        <TouchableOpacity
                          style={[styles.actionBtnGhost, WebInteractiveStyle]}
                          onPress={() => onOpenQrAgain(item)}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                        >
                          <QrCodeIcon size={14} color={theme.textPrimary} />
                          <Text style={styles.actionBtnGhostText}>QR</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.actionBtnPrimary, WebInteractiveStyle]}
                        onPress={() => onManualVerify(item.id, item.orderNumber)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                      >
                        <CheckIcon size={13} color={theme.primaryText} />
                        <Text style={styles.actionBtnPrimaryText}>Mark Paid</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtnDanger, WebInteractiveStyle]}
                        onPress={() => onCancelOrder(item.id)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={`Cancel order ${item.orderNumber}`}
                      >
                        <TrashIcon size={13} color={theme.redText} />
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

function createStyles(theme: ThemeColors, isDark: boolean, isMultiCol: boolean) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.background,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 110,
    },
    scrollContentWide: {
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 48,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      marginBottom: 10,
    },
    heading: {
      fontSize: 24,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.6,
    },
    subheading: {
      fontSize: 12.5,
      color: theme.textMuted,
      marginTop: 2,
    },
    queueBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.amberBg,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: Radius.pill,
      borderWidth: 1,
      borderColor: theme.amberBorder,
    },
    queueDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.amber,
    },
    queueBadgeText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: theme.amberText,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    headerPillBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.surface,
      paddingHorizontal: 10,
      height: 32,
      borderRadius: Radius.sm + 2,
      borderWidth: 1,
      borderColor: theme.border,
    },
    headerPillBtnText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    zReportBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.surface,
      borderRadius: Radius.lg,
      padding: 13,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    zReportBannerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      marginRight: 10,
    },
    zReportBannerIcon: {
      width: 38,
      height: 38,
      borderRadius: Radius.md,
      backgroundColor: theme.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    zReportBannerTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    eodBadge: {
      backgroundColor: theme.greenBg,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    eodBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: theme.greenText,
      letterSpacing: 0.5,
    },
    zReportBannerSub: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
      lineHeight: 15,
    },
    zReportBannerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primary,
      paddingHorizontal: 11,
      height: 34,
      borderRadius: Radius.sm + 2,
    },
    zReportBannerBtnText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: theme.primaryText,
    },
    periodScrollWrapper: {
      marginHorizontal: -16,
      marginBottom: 10,
    },
    periodScrollContent: {
      flexDirection: 'row',
      gap: 6,
      paddingHorizontal: 16,
      paddingBottom: 2,
    },
    periodPill: {
      paddingHorizontal: 13,
      paddingVertical: 6.5,
      borderRadius: Radius.pill,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    periodPillActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    periodPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    periodPillTextActive: {
      color: theme.primaryText,
      fontWeight: '700',
    },
    sectionTabRow: {
      flexDirection: 'row',
      marginHorizontal: -16,
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      marginBottom: 12,
    },
    sectionTab: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
      marginBottom: -1,
    },
    sectionTabActive: {
      borderBottomColor: theme.primary,
    },
    sectionTabText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: theme.textMuted,
    },
    sectionTabTextActive: {
      color: theme.textPrimary,
      fontWeight: '700',
    },
    ideasIntro: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: Radius.lg,
      padding: 14,
      marginBottom: 10,
    },
    ideasSpark: {
      width: 36,
      height: 36,
      borderRadius: Radius.md,
      backgroundColor: isDark ? theme.surfaceRaised : '#F5F3FF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ideasIntroTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
    ideasIntroText: { fontSize: 11.5, lineHeight: 16, color: theme.textMuted, marginTop: 2 },
    ideaCard: {
      borderWidth: 1,
      borderRadius: Radius.lg,
      padding: 14,
      marginBottom: 10,
    },
    ideaTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    ideaCategory: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.8 },
    ideaImpact: { borderRadius: Radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
    ideaImpactText: { fontSize: 10, fontWeight: '700' },
    ideaTitle: { fontSize: 14.5, lineHeight: 20, fontWeight: '800', color: theme.textPrimary },
    ideaDetail: { fontSize: 12, lineHeight: 17, color: theme.textSecondary, marginTop: 4 },
    automationBox: {
      backgroundColor: isDark ? theme.surfaceRaised : 'rgba(255,255,255,0.8)',
      borderRadius: Radius.md,
      padding: 10,
      marginTop: 10,
    },
    automationLabel: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5, color: theme.neonPurple, marginBottom: 4 },
    automationText: { fontSize: 11.5, lineHeight: 16, color: theme.textSecondary },
    ideasFootnote: { fontSize: 11, lineHeight: 16, color: theme.textMuted, textAlign: 'center', paddingHorizontal: 18, marginTop: 4 },
    aiStatusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 8 },
    aiStatusText: { fontSize: 11, color: theme.textMuted },
    aiRetryText: { fontSize: 11, fontWeight: '700', color: theme.neonPurple, padding: 4 },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 12,
    },
    kpiCard: {
      flex: 1,
      minWidth: isMultiCol ? '22%' : '47%',
      backgroundColor: theme.surface,
      borderRadius: Radius.lg,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
    },
    kpiCardPrimary: {
      backgroundColor: isDark ? theme.surface : '#111318',
      minWidth: '100%',
      borderColor: isDark ? theme.border : '#111318',
      padding: 16,
    },
    kpiIconBox: {
      width: 28,
      height: 28,
      borderRadius: Radius.sm,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    kpiLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.textMuted,
      marginBottom: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    kpiLabelLight: {
      fontSize: 10,
      fontWeight: '700',
      color: 'rgba(255,255,255,0.65)',
      marginBottom: 3,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    kpiValue: {
      fontSize: 19,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.4,
    },
    kpiValueLight: {
      fontSize: 28,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: -0.6,
    },
    kpiSub: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
    },
    kpiTrendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
    },
    kpiTrendTextLight: {
      fontSize: 11.5,
      fontWeight: '700',
      color: 'rgba(255,255,255,0.8)',
    },
    sparklineWrap: {
      marginTop: 6,
      opacity: 0.85,
    },
    sectionCard: {
      backgroundColor: theme.surface,
      borderRadius: Radius.lg,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 12,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
      marginBottom: 10,
    },
    cardTitleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    cardTitleSub: {
      fontSize: 11.5,
      color: theme.textMuted,
      fontWeight: '600',
    },
    paymentSplitRow: { gap: 6 },
    paymentSplitItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 4,
    },
    payDot: { width: 8, height: 8, borderRadius: 4 },
    payLabel: { fontSize: 12.5, color: theme.textSecondary, fontWeight: '500' },
    payAmount: { fontSize: 13.5, fontWeight: '700', color: theme.textPrimary },
    payPct: { fontSize: 12, fontWeight: '700', color: theme.textMuted, width: 38, textAlign: 'right' },
    splitBarTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: theme.surfaceRaised,
      overflow: 'hidden',
      marginBottom: 10,
    },
    splitBarFill: { height: 5, borderRadius: 3 },
    stockHealthRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    stockHealthPill: {
      flex: 1,
      borderRadius: Radius.md,
      padding: 12,
      alignItems: 'center',
    },
    stockHealthCount: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    stockHealthLabel: { fontSize: 10, fontWeight: '700', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.3 },
    stockValueRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.borderLight,
    },
    stockValueLabel: { fontSize: 12.5, color: theme.textSecondary, fontWeight: '500' },
    stockValueNum: { fontSize: 14.5, fontWeight: '800', color: theme.textPrimary },
    catRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10,
    },
    catDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
    catName: { width: 84, fontSize: 12, color: theme.textSecondary, fontWeight: '500' },
    catRevText: { fontSize: 12, fontWeight: '700', color: theme.textPrimary, width: 56, textAlign: 'right' },
    bigNumber: {
      fontSize: 34,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -1.2,
      marginBottom: 4,
    },
    growthRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 14 },
    growthText: { fontSize: 12, fontWeight: '600' },
    fullSparkline: { alignItems: 'center', marginTop: 4 },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
    },
    summaryLabel: { fontSize: 13, color: theme.textPrimary, fontWeight: '600' },
    summarySub: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
    summaryValue: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
    txCard: {
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
      paddingVertical: 2,
    },
    txRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
    },
    txLeft: { flex: 1, gap: 3 },
    txHeaderBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    txModePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
    txModeUpi: { backgroundColor: theme.blueBg },
    txModeCash: { backgroundColor: theme.greenBg },
    txModeSplit: { backgroundColor: theme.amberBg },
    txModeText: { fontSize: 10, fontWeight: '700' },
    txModeTextUpi: { color: theme.blueText },
    txModeTextCash: { color: theme.greenText },
    txModeTextSplit: { color: theme.amberText },
    txNumber: { fontSize: 13.5, fontWeight: '700', color: theme.textPrimary },
    txTime: { fontSize: 11, color: theme.textMuted },
    txRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    txAmount: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
    chevronWrapper: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    txExpandedPanel: {
      backgroundColor: theme.surfaceRaised,
      borderRadius: Radius.md,
      padding: 12,
      marginTop: 2,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    txItemsHeader: { marginBottom: 8 },
    txItemsHeaderTitle: { fontSize: 10.5, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 },
    txItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
    },
    txItemInfo: { flex: 1, marginRight: 8 },
    txItemName: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },
    txItemQty: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
    txItemPrice: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
    txDivider: { height: 1, backgroundColor: theme.border, marginVertical: 8 },
    txSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
    txSummaryLabel: { fontSize: 12, color: theme.textMuted },
    txSummaryVal: { fontSize: 12, fontWeight: '600', color: theme.textPrimary },
    txTotalLabel: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
    txTotalVal: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
    txMetaContainer: {
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      gap: 5,
    },
    txUpiCard: {
      backgroundColor: theme.blueBg,
      borderRadius: Radius.sm,
      padding: 8,
      marginBottom: 4,
      borderWidth: 1,
      borderColor: theme.blueBorder,
    },
    txUpiLabel: { fontSize: 11, fontWeight: '700', color: theme.blueText },
    txUpiValue: { fontSize: 12, fontWeight: '800', color: theme.textPrimary, letterSpacing: 0.4 },
    txMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    txMetaLabel: { fontSize: 11, color: theme.textMuted },
    txMetaValue: { fontSize: 11.5, fontWeight: '600', color: theme.textSecondary },
    paidStatusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.greenBg,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 5,
    },
    paidStatusText: { fontSize: 10.5, fontWeight: '700', color: theme.greenText },
    txNoItemsText: { fontSize: 12, color: theme.textMuted, fontStyle: 'italic', paddingVertical: 6 },
    emptyText: { fontSize: 13, color: theme.textMuted, textAlign: 'center', paddingVertical: 20 },
    alertHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
    stockAlertRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
    },
    stockAlertDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
    stockAlertName: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },
    stockAlertSku: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
    stockAlertBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
    stockAlertBadgeText: { fontSize: 11, fontWeight: '700' },
    bsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
    },
    bsRank: { fontSize: 11, fontWeight: '700', color: theme.textMuted, width: 22 },
    bsName: { fontSize: 12.5, fontWeight: '600', color: theme.textPrimary, marginBottom: 4 },
    bsStats: { alignItems: 'flex-end', gap: 2 },
    bsQty: { fontSize: 11, fontWeight: '700', color: theme.textPrimary },
    bsRev: { fontSize: 11, color: theme.textMuted },
    stockTableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
      gap: 10,
    },
    stockTableName: { fontSize: 12.5, fontWeight: '600', color: theme.textPrimary },
    stockTableCat: { fontSize: 10.5, color: theme.textMuted, marginTop: 1 },
    stockTablePrice: { fontSize: 12, fontWeight: '600', color: theme.textSecondary, width: 56, textAlign: 'right' },
    stockTableBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: Radius.sm,
      minWidth: 38,
      alignItems: 'center',
    },
    stockTableBadgeText: { fontSize: 12, fontWeight: '800' },
    queueHeader: { marginBottom: 12 },
    queueHeaderTitle: { fontSize: 15.5, fontWeight: '700', color: theme.textPrimary },
    queueHeaderSub: { fontSize: 11.5, color: theme.textMuted, marginTop: 2 },
    orderCard: {
      backgroundColor: theme.surface,
      borderRadius: Radius.lg,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    orderCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 10,
    },
    orderNumber: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
    orderTime: { fontSize: 11.5, color: theme.textMuted, marginTop: 2 },
    statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
    statusPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
    orderSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    itemCountText: { fontSize: 12, color: theme.textMuted, fontWeight: '500' },
    totalAmountText: { fontSize: 17, fontWeight: '800', color: theme.textPrimary },
    holdNoteText: { fontSize: 11.5, color: theme.textMuted, marginBottom: 10, fontStyle: 'italic' },
    orderActions: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.borderLight,
    },
    actionBtnGhost: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      height: 36,
      borderRadius: Radius.sm + 2,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surfaceRaised,
    },
    actionBtnGhostText: { fontSize: 12, fontWeight: '700', color: theme.textPrimary },
    actionBtnPrimary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      height: 36,
      borderRadius: Radius.sm + 2,
      backgroundColor: theme.primary,
    },
    actionBtnPrimaryText: { fontSize: 12, fontWeight: '700', color: theme.primaryText },
    actionBtnDanger: {
      paddingHorizontal: 12,
      height: 36,
      borderRadius: Radius.sm + 2,
      borderWidth: 1,
      borderColor: theme.redBorder,
      backgroundColor: theme.redBg,
      justifyContent: 'center',
      alignItems: 'center',
    },
    txActionFooter: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    txWhatsAppBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: Radius.sm,
      backgroundColor: theme.greenBg,
      borderWidth: 1,
      borderColor: theme.greenBorder,
    },
    txWhatsAppBtnText: { fontSize: 12, fontWeight: '700', color: theme.greenText },
    txActionLeftGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    txPrintBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 32,
      paddingHorizontal: 10,
      borderRadius: Radius.sm,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    txPrintBtnText: { fontSize: 12, fontWeight: '700', color: theme.textPrimary },
    txDeleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: Radius.sm,
      backgroundColor: theme.redBg,
      borderWidth: 1,
      borderColor: theme.redBorder,
    },
    txDeleteBtnText: { fontSize: 12, fontWeight: '700', color: theme.redText },
    txDeleteNotice: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  });
}
