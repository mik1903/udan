import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Image,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Product } from '../types';
import {
  PlusIcon,
  ShoppingBagIcon,
  EditIcon,
  TrashIcon,
  EyeIcon,
  SettingsIcon,
  ClockIcon,
  RefreshIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';

interface InventoryViewProps {
  products: Product[];
  organization?: any;
  holdOrdersCount?: number;
  isAdmin?: boolean;
  refreshing?: boolean;
  onRefresh?: () => Promise<void> | void;
  onOpenNewProduct: () => void;
  onOpenRestock: (product: Product) => void;
  onOpenEditStock: (product: Product) => void;
  onDeleteProduct?: (product: Product) => void;
  onGoToPos?: () => void;
  onGoToReports?: () => void;
  onGoToProfile?: () => void;
  isDarkMode?: boolean;
}

export function InventoryView({
  products,
  organization,
  holdOrdersCount = 0,
  isAdmin = true,
  refreshing = false,
  onRefresh,
  onOpenNewProduct,
  onOpenRestock,
  onOpenEditStock,
  onDeleteProduct,
  onGoToPos,
  onGoToReports,
  onGoToProfile,
  isDarkMode = false,
}: InventoryViewProps) {
  const [selectedCat, setSelectedCat] = useState('Overview');
  const orgName = organization?.name?.trim() || 'UDAN';
  const listRef = React.useRef<FlatList>(null);

  React.useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  // Categories list
  const rawCategories = Array.from(new Set(products.map((p) => p.category || 'General')));
  const categories = ['Overview', ...rawCategories];

  const filtered = products.filter((p) => {
    if (selectedCat === 'Overview') return true;
    return p.category === selectedCat;
  });

  // Sort so items needing attention (low stock or out) are at top
  const sorted = [...filtered].sort((a, b) => {
    const aNeedsAttention = a.currentStock <= a.lowStockThreshold ? 0 : 1;
    const bNeedsAttention = b.currentStock <= b.lowStockThreshold ? 0 : 1;
    if (aNeedsAttention !== bNeedsAttention) return aNeedsAttention - bNeedsAttention;
    return a.currentStock - b.currentStock;
  });

  const totalStockValue = products.reduce(
    (sum, p) => sum + p.costPrice * p.currentStock,
    0
  );

  return (
    <View style={[styles.container, isDarkMode && { backgroundColor: '#0B0D13' }]}>
      <FlatList
        ref={listRef}
        data={sorted}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.black}
              colors={[Colors.black]}
            />
          ) : undefined
        }
        ListHeaderComponent={
          <View style={styles.headerComponentContainer}>
            {/* Screen Title */}
            <View style={styles.titleRow}>
              <Text style={[styles.screenTitle, isDarkMode && { color: '#FFFFFF' }]}>Inventory</Text>
            </View>

            {/* Segmented Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScrollContent}
              style={styles.categoryScrollView}
            >
              {categories.map((cat) => {
                const isActive = selectedCat === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.catPill,
                      isActive && styles.catPillActive,
                      isDarkMode && (isActive
                        ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                        : { backgroundColor: '#16181F', borderColor: '#2A2E39' }),
                    ]}
                    onPress={() => setSelectedCat(cat)}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.catPillText,
                      isActive && styles.catPillTextActive,
                      isDarkMode && (isActive ? { color: '#0F1115' } : { color: '#FFFFFF' }),
                    ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Signature Hero Udan Live Stock Valuation Card */}
            <View style={[styles.heroCard, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2A2E39' }]}>
              <View style={styles.heroTopRow}>
                <View style={styles.cardLogoPill}>
                  <Text style={styles.cardLogoText} numberOfLines={1} ellipsizeMode="tail">
                    {orgName}
                  </Text>
                </View>

                <View style={styles.cardVirtualTag}>
                  <Text style={styles.cardVirtualText}>LIVE STOCK</Text>
                </View>
              </View>

              <View style={styles.heroBalanceBox}>
                <Text style={styles.heroCurrencySymbol}>
                  ₹
                  <Text style={styles.heroAmountInteger}>
                    {Math.floor(totalStockValue).toLocaleString('en-IN')}
                  </Text>
                  <Text style={styles.heroAmountDecimals}>.00</Text>
                </Text>
                <Text style={styles.heroSubLabel}>Total inventory valuation</Text>
              </View>

              {/* Glowing Neon Rainbow Arc in Bottom-Right */}
              <View style={styles.neonArcContainer} pointerEvents="none">
                <Svg width={110} height={75} viewBox="0 0 130 95">
                  <Defs>
                    <LinearGradient id="miloArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <Stop offset="0%" stopColor="#7C3AED" />
                      <Stop offset="30%" stopColor="#2563EB" />
                      <Stop offset="55%" stopColor="#06B6D4" />
                      <Stop offset="75%" stopColor="#10B981" />
                      <Stop offset="100%" stopColor="#FACC15" />
                    </LinearGradient>
                  </Defs>
                  <Path
                    d="M 125 90 A 62 62 0 0 0 10 90"
                    fill="none"
                    stroke="url(#miloArcGrad)"
                    strokeWidth={13}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>

            {/* Section Header: Stock Items */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, isDarkMode && { color: '#FFFFFF' }]}>Stock Items</Text>
              {isAdmin && (
                <TouchableOpacity
                  style={[styles.newProdInlineBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
                  onPress={onOpenNewProduct}
                  activeOpacity={0.8}
                >
                  <PlusIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.textPrimary} strokeWidth={2.6} />
                  <Text style={[styles.newProdInlineText, isDarkMode && { color: '#FFFFFF' }]}>Add Product</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const isOut = item.currentStock <= 0;
          const isLow = item.currentStock <= item.lowStockThreshold && !isOut;

          // 2-letter monogram
          const words = item.name.trim().split(/\s+/);
          const monogram =
            words.length >= 2
              ? (words[0][0] + words[1][0]).toUpperCase()
              : item.name.slice(0, 2).toUpperCase();

          // Baseline capacity for progress bar (uses maxStock high-water mark)
          const baselineStock = Math.max(item.maxStock || 0, item.currentStock, 1);
          const percent = item.currentStock <= 0
            ? 0
            : Math.min(100, Math.max(4, Math.round((item.currentStock / baselineStock) * 100)));

          return (
            <View style={[styles.prodCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={styles.prodTopRow}>
                {/* Monogram squircle avatar or Product Image */}
                {item.imageUrl ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={[styles.inventoryProductImage, isDarkMode && { borderColor: '#2E3544' }]}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.monogram, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
                    <Text style={[styles.monogramText, isDarkMode && { color: '#FFFFFF' }]}>{monogram}</Text>
                  </View>
                )}

                <View style={styles.prodDetails}>
                  <Text style={[styles.prodName, isDarkMode && { color: '#FFFFFF' }]}>{item.name}</Text>
                  <Text style={[styles.prodMeta, isDarkMode && { color: '#94A3B8' }]}>
                    {item.sku ? item.sku : item.category || 'General Product'}
                  </Text>
                </View>

                {/* Status Pill Badge */}
                <View
                  style={[
                    styles.stockTag,
                    isOut ? styles.stockTagOut : isLow ? styles.stockTagLow : styles.stockTagOk,
                    isDarkMode && (
                      isOut ? { backgroundColor: 'rgba(239, 68, 68, 0.2)' }
                      : isLow ? { backgroundColor: 'rgba(245, 158, 11, 0.2)' }
                      : { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                    ),
                  ]}
                >
                  <Text
                    style={[
                      styles.stockTagText,
                      isOut ? styles.textOut : isLow ? styles.textLow : styles.textOk,
                      isDarkMode && (
                        isOut ? { color: '#F87171' }
                        : isLow ? { color: '#FBBF24' }
                        : { color: '#34D399' }
                      ),
                    ]}
                  >
                    {isOut ? 'Out' : `${formatQuantityWithUnit(item.currentStock, item.unit)} left`}
                  </Text>
                </View>
              </View>

              {/* Progress Line Track */}
              <View style={[styles.meterTrack, isDarkMode && { backgroundColor: '#2E3544' }]}>
                <View
                  style={[
                    styles.meterFill,
                    { width: isOut ? '0%' : `${percent}%` },
                    isOut
                      ? { backgroundColor: Colors.red }
                      : isLow
                      ? { backgroundColor: Colors.amber }
                      : { backgroundColor: Colors.green },
                  ]}
                />
              </View>

              <View style={styles.prodFooter}>
                <View style={styles.priceCol}>
                  <Text style={[styles.priceMainText, isDarkMode && { color: '#FFFFFF' }]}>
                    ₹{item.sellingPrice.toFixed(0)}
                    {item.unit ? <Text style={{ fontSize: 11, fontWeight: '500', color: isDarkMode ? '#94A3B8' : '#64748B' }}> / {item.unit.toLowerCase()}</Text> : null}
                  </Text>
                  <Text style={[styles.costSubText, isDarkMode && { color: '#94A3B8' }]}>Cost ₹{item.costPrice.toFixed(0)}</Text>
                </View>

                {isAdmin ? (
                  <View style={styles.cardBtnGroup}>
                    <TouchableOpacity
                      style={[styles.editStockBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                      onPress={() => onOpenEditStock(item)}
                      activeOpacity={0.8}
                    >
                      <EditIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.textPrimary} />
                      <Text style={[styles.editStockBtnText, isDarkMode && { color: '#FFFFFF' }]}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.restockBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                      onPress={() => onOpenRestock(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.restockBtnText, isDarkMode && { color: '#0F1115' }]}>+ Restock</Text>
                    </TouchableOpacity>

                    {onDeleteProduct && (
                      <TouchableOpacity
                        style={[styles.deleteProdBtn, isDarkMode && { backgroundColor: 'rgba(239, 68, 68, 0.2)' }]}
                        onPress={() => onDeleteProduct(item)}
                        activeOpacity={0.8}
                      >
                        <TrashIcon size={13} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                ) : (
                  <View style={styles.cashierBadge}>
                    <Text style={styles.cashierBadgeText}>In Stock</Text>
                  </View>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyStateCard}>
            <View style={styles.emptyIconCircle}>
              <ShoppingBagIcon size={32} color={Colors.muted} />
            </View>
            <Text style={styles.emptyStateTitle}>No Products in Inventory</Text>
            <Text style={styles.emptyStateSubtitle}>
              Your catalog is clean with zero mock items. Tap "+ Add Product" to add your real products.
            </Text>
            {isAdmin && onOpenNewProduct && (
              <TouchableOpacity
                style={styles.emptyStateBtn}
                onPress={onOpenNewProduct}
                activeOpacity={0.8}
              >
                <PlusIcon size={14} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.emptyStateBtnText}>Add Product</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 110,
    gap: 10,
  },
  headerComponentContainer: {
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingTop: 2,
  },
  refreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  refreshPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  categoryScrollView: {
    marginHorizontal: -16,
    marginBottom: 10,
  },
  categoryScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 2,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  catPillActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  catPillTextActive: {
    color: Colors.white,
    fontWeight: '700',
  },

  // Milo Hero Virtual Card
  heroCard: {
    backgroundColor: '#16181F',
    borderRadius: 16,
    padding: 14,
    height: 120,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 2,
  },
  cardLogoPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    maxWidth: '68%',
  },
  cardLogoText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardVirtualTag: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardVirtualText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 10,
    fontWeight: '600',
  },
  heroBalanceBox: {
    zIndex: 2,
  },
  heroCurrencySymbol: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroAmountInteger: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroAmountDecimals: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  heroSubLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
    marginTop: 2,
  },
  neonArcContainer: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    zIndex: 1,
  },

  // Pagination Dots
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 18,
  },
  pageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },
  pageDotActive: {
    backgroundColor: Colors.black,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },

  // 3 Circular Action Buttons (Milo Screen 3)
  actionCirclesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  actionCircleItem: {
    alignItems: 'center',
    gap: 6,
  },
  actionCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  actionCircleLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },

  // Direct Deposit Style Card
  directDepositCard: {
    marginBottom: 20,
  },
  directDepositHeader: {
    marginBottom: 10,
  },
  directDepositHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  directDepositBody: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  directDepositTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  directDepositIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  directDepositTextGroup: {
    flex: 1,
  },
  directDepositTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  directDepositSub: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  directDepositBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 20,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  directDepositBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.textPrimary,
  },

  // Needs Attention Section
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  newProdInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4.5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  newProdInlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },

  // Product Item Cards
  prodCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  prodTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monogram: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inventoryProductImage: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.surfaceRaised,
    marginRight: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  monogramText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  prodDetails: {
    flex: 1,
    paddingRight: 8,
  },
  prodName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 1,
  },
  prodMeta: {
    fontSize: 10.5,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  stockTag: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  stockTagOk: {
    backgroundColor: Colors.greenBg,
  },
  stockTagLow: {
    backgroundColor: Colors.amberBg,
  },
  stockTagOut: {
    backgroundColor: Colors.redBg,
  },
  stockTagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  textOk: {
    color: Colors.greenText,
  },
  textLow: {
    color: Colors.amberText,
  },
  textOut: {
    color: Colors.redText,
  },
  meterTrack: {
    height: 3,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: 2,
    marginVertical: 7,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 2,
  },
  prodFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceCol: {
    justifyContent: 'center',
  },
  priceMainText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  costSubText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cardBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  editStockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    gap: 4,
  },
  editStockBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  restockBtn: {
    backgroundColor: Colors.black,
    paddingVertical: 5.5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  restockBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  deleteProdBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: Colors.redBg,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierBadge: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  cashierBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: Colors.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  emptyStateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.black,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyStateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
