import React, { useMemo, useState } from 'react';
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
import {
  PlusIcon,
  ShoppingBagIcon,
  EditIcon,
  TrashIcon,
  ShareIcon,
} from './Icons';
import { StoreHeroCard } from './StoreHeroCard';
import { HomeCardConfig, Product } from '../types';
import {
  getThemeColors,
  Radius,
  TabularNumsStyle,
  WebInteractiveStyle,
} from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';
import { HomeCardService } from '../services/homeCardService';
import { useResponsive } from '../hooks/useResponsive';
import {
  EmptyState,
  FadeInSlide,
  SearchField,
  StatusBadge,
} from './ui/DesignSystem';

interface InventoryViewProps {
  products: Product[];
  organization?: any;
  holdOrdersCount?: number;
  isAdmin?: boolean;
  refreshing?: boolean;
  cardConfig?: HomeCardConfig;
  onRefresh?: () => Promise<void> | void;
  onOpenNewProduct: () => void;
  onOpenRestock: (product: Product) => void;
  onOpenEditStock: (product: Product) => void;
  onDeleteProduct?: (product: Product) => void;
  canManageCard?: boolean;
  onCustomizeCard?: () => void;
  onShareCard?: () => void;
  onGoToPos?: () => void;
  onGoToReports?: () => void;
  onGoToProfile?: () => void;
  isDarkMode?: boolean;
}

type StockFilter = 'ALL' | 'LOW' | 'OUT';

export function InventoryView({
  products,
  organization,
  isAdmin = true,
  refreshing = false,
  cardConfig,
  onRefresh,
  onOpenNewProduct,
  onOpenRestock,
  onOpenEditStock,
  onDeleteProduct,
  canManageCard = false,
  onCustomizeCard,
  onShareCard,
  isDarkMode = false,
}: InventoryViewProps) {
  const theme = getThemeColors(isDarkMode);
  const { width, isDesktop, isTablet } = useResponsive();
  const numColumns = width >= 880 ? 2 : 1;

  const [selectedCat, setSelectedCat] = useState('Overview');
  const [stockFilter, setStockFilter] = useState<StockFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [localCardConfig, setLocalCardConfig] = useState<HomeCardConfig>(() =>
    cardConfig || HomeCardService.getCachedConfig()
  );
  const listRef = React.useRef<FlatList>(null);

  React.useEffect(() => {
    if (cardConfig) {
      setLocalCardConfig(cardConfig);
    }
  }, [cardConfig]);

  React.useEffect(() => {
    const unsub = HomeCardService.subscribe(() => {
      setLocalCardConfig(HomeCardService.getCachedConfig());
    });
    return unsub;
  }, []);

  const activeCardConfig = cardConfig || localCardConfig;
  const resolvedCard = HomeCardService.resolveCardFields(activeCardConfig, organization);
  const cardMonogram =
    resolvedCard.businessName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'UD';

  React.useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const rawCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category || 'General'))),
    [products]
  );
  const categories = useMemo(() => ['Overview', ...rawCategories], [rawCategories]);

  const metrics = useMemo(() => {
    let totalValue = 0;
    let lowCount = 0;
    let outCount = 0;
    let healthyCount = 0;
    for (const p of products) {
      totalValue += (p.costPrice || 0) * (p.currentStock || 0);
      if (p.currentStock <= 0) {
        outCount += 1;
      } else if (p.currentStock <= p.lowStockThreshold) {
        lowCount += 1;
      } else {
        healthyCount += 1;
      }
    }
    return { totalValue, lowCount, outCount, healthyCount };
  }, [products]);

  const sorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (selectedCat !== 'Overview' && (p.category || 'General') !== selectedCat) {
        return false;
      }
      if (stockFilter === 'OUT' && p.currentStock > 0) return false;
      if (stockFilter === 'LOW' && (p.currentStock <= 0 || p.currentStock > p.lowStockThreshold)) {
        return false;
      }
      if (q) {
        const nameMatch = (p.name || '').toLowerCase().includes(q);
        const skuMatch = (p.sku || '').toLowerCase().includes(q);
        const catMatch = (p.category || '').toLowerCase().includes(q);
        if (!nameMatch && !skuMatch && !catMatch) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const aNeedsAttention = a.currentStock <= a.lowStockThreshold ? 0 : 1;
      const bNeedsAttention = b.currentStock <= b.lowStockThreshold ? 0 : 1;
      if (aNeedsAttention !== bNeedsAttention) return aNeedsAttention - bNeedsAttention;
      return a.currentStock - b.currentStock;
    });
  }, [products, selectedCat, stockFilter, searchQuery]);

  const cardEditAction = canManageCard ? onCustomizeCard : undefined;

  const renderHeroCard = () => (
    <View style={numColumns === 2 ? styles.heroPanelDesktop : undefined}>
      <StoreHeroCard
        config={activeCardConfig}
        organization={organization}
        totalStockValue={metrics.totalValue}
        productCount={products.length}
        compactHome
        onPress={cardEditAction}
      />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        ref={listRef}
        key={`inv-cols-${numColumns}`}
        data={sorted}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        columnWrapperStyle={numColumns === 2 ? styles.gridRow : undefined}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          (isDesktop || isTablet) && styles.listContentWide,
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          ) : undefined
        }
        ListHeaderComponent={
          <FadeInSlide offset={6} style={styles.headerComponentContainer}>
            {/* Screen Title */}
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Inventory</Text>
              </View>
              {canManageCard && (onCustomizeCard || onShareCard) && (
                <View style={styles.cardActionBar}>
                  {onCustomizeCard && (
                    <TouchableOpacity
                      style={[
                        styles.cardActionBtn,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        WebInteractiveStyle,
                      ]}
                      onPress={onCustomizeCard}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Customize Card"
                    >
                      <EditIcon size={11} color={theme.textPrimary} />
                      <Text style={[styles.cardActionBtnText, { color: theme.textPrimary }]}>
                        Edit Card
                      </Text>
                    </TouchableOpacity>
                  )}
                  {onShareCard && (
                    <TouchableOpacity
                      style={[
                        styles.cardActionBtn,
                        { backgroundColor: theme.greenBg, borderColor: theme.greenBorder },
                        WebInteractiveStyle,
                      ]}
                      onPress={onShareCard}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Share Card with Clients"
                    >
                      <ShareIcon size={11} color={theme.greenText} />
                      <Text style={[styles.cardActionBtnText, { color: theme.greenText }]}>
                        Share
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Hero Card */}
            {renderHeroCard()}

            {/* Search & Category Filter Pills */}
            <View style={styles.searchSectionWrap}>
              <SearchField
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search stock by name, SKU, or category..."
                isDarkMode={isDarkMode}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.stockFilterRow}
              >
                {categories.map((cat) => {
                  const isActive = selectedCat === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catPill,
                        {
                          backgroundColor: isActive ? theme.primary : theme.surface,
                          borderColor: isActive ? theme.primary : theme.border,
                        },
                        WebInteractiveStyle,
                      ]}
                      onPress={() => setSelectedCat(cat)}
                      activeOpacity={0.8}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Text
                        style={[
                          styles.catPillText,
                          { color: isActive ? theme.primaryText : theme.textSecondary },
                          isActive && { fontWeight: '700' },
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: theme.textPrimary }]}>
                Stock Items
                <Text style={{ color: theme.textMuted, fontWeight: '600', fontSize: 13 }}>
                  {' '}({sorted.length})
                </Text>
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {stockFilter !== 'ALL' && (
                  <TouchableOpacity
                    onPress={() => setStockFilter('ALL')}
                    style={[styles.clearFilterBtn, WebInteractiveStyle]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.clearFilterText, { color: theme.blueText }]}>
                      Show all
                    </Text>
                  </TouchableOpacity>
                )}
                {isAdmin && (
                  <TouchableOpacity
                    style={[
                      styles.addProductTopBtn,
                      { backgroundColor: theme.primary },
                      WebInteractiveStyle,
                    ]}
                    onPress={onOpenNewProduct}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Add Product"
                  >
                    <PlusIcon size={12} color={theme.primaryText} strokeWidth={2.6} />
                    <Text style={[styles.addProductTopText, { color: theme.primaryText }]}>
                      Add Product
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </FadeInSlide>
        }
        renderItem={({ item }) => {
          const isOut = item.currentStock <= 0;
          const isLow = item.currentStock <= item.lowStockThreshold && !isOut;

          const words = item.name.trim().split(/\s+/);
          const monogram =
            words.length >= 2
              ? (words[0][0] + words[1][0]).toUpperCase()
              : item.name.slice(0, 2).toUpperCase();

          const baselineStock = Math.max(item.maxStock || 0, item.currentStock, 1);
          const percent = item.currentStock <= 0
            ? 0
            : Math.min(100, Math.max(4, Math.round((item.currentStock / baselineStock) * 100)));

          const meterColor = isOut ? theme.red : isLow ? theme.amber : theme.green;
          const stockRatioColor = isOut ? theme.redText : isLow ? theme.amberText : theme.textMuted;
          const currentLabel = isOut
            ? '0'
            : Number.isInteger(item.currentStock)
              ? String(item.currentStock)
              : item.currentStock.toFixed(1);
          const baselineLabel = Number.isInteger(baselineStock)
            ? String(baselineStock)
            : baselineStock.toFixed(1);

          return (
            <View
              style={[
                styles.prodCard,
                numColumns === 2 && styles.prodCardHalf,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.prodTopRow}>
                {item.imageUrl ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={[
                      styles.inventoryProductImage,
                      { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                    ]}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.monogram,
                      { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.monogramText, { color: theme.textPrimary }]}>{monogram}</Text>
                  </View>
                )}

                <View style={styles.prodDetails}>
                  <Text style={[styles.prodName, { color: theme.textPrimary }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.prodMeta, { color: theme.textMuted }]} numberOfLines={1}>
                    {item.sku ? `${item.sku} · ` : ''}
                    {item.category || 'General'}
                  </Text>
                </View>

                {isAdmin && (
                  <View style={styles.cardBtnGroup}>
                    <TouchableOpacity
                      style={[
                        styles.editStockBtn,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        WebInteractiveStyle,
                      ]}
                      onPress={() => onOpenEditStock(item)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${item.name}`}
                    >
                      <EditIcon size={12} color={theme.textPrimary} />
                      <Text style={[styles.editStockBtnText, { color: theme.textPrimary }]}>Edit</Text>
                    </TouchableOpacity>

                    {onDeleteProduct && (
                      <TouchableOpacity
                        style={[
                          styles.deleteProdBtn,
                          { backgroundColor: theme.redBg, borderColor: theme.redBorder },
                          WebInteractiveStyle,
                        ]}
                        onPress={() => onDeleteProduct(item)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${item.name}`}
                      >
                        <TrashIcon size={13} color={theme.redText} />
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

              <View style={styles.meterLabelRow}>
                <Text style={[styles.meterRatioText, { color: stockRatioColor }, TabularNumsStyle]}>
                  {currentLabel}/{baselineLabel}
                </Text>
              </View>

              <View style={[styles.meterTrack, { backgroundColor: theme.surfaceRaised }]}>
                <View
                  style={[
                    styles.meterFill,
                    { width: isOut ? '0%' : `${percent}%`, backgroundColor: meterColor },
                  ]}
                />
              </View>

              <View style={styles.prodFooter}>
                <View style={styles.priceCol}>
                  <Text style={[styles.priceMainText, { color: theme.textPrimary }, TabularNumsStyle]}>
                    ₹{item.sellingPrice.toFixed(0)}
                    {item.unit ? (
                      <Text style={{ fontSize: 11, fontWeight: '500', color: theme.textMuted }}>
                        {' '}/ {item.unit.toLowerCase()}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={[styles.costSubText, { color: theme.textMuted }, TabularNumsStyle]}>
                    Cost ₹{item.costPrice.toFixed(0)}
                    {item.sellingPrice > 0 && item.costPrice > 0
                      ? ` · ${Math.round(((item.sellingPrice - item.costPrice) / item.sellingPrice) * 100)}% margin`
                      : ''}
                  </Text>
                </View>

                {isAdmin ? (
                  <TouchableOpacity
                    style={[
                      styles.restockBtn,
                      { backgroundColor: theme.primary },
                      WebInteractiveStyle,
                    ]}
                    onPress={() => onOpenRestock(item)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`Restock ${item.name}`}
                  >
                    <Text style={[styles.restockBtnText, { color: theme.primaryText }]}>+ Restock</Text>
                  </TouchableOpacity>
                ) : (
                  <StatusBadge label="In Stock" tone="neutral" isDarkMode={isDarkMode} />
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            isDarkMode={isDarkMode}
            icon={<ShoppingBagIcon size={28} color={theme.textMuted} />}
            title={products.length === 0 ? 'No products in inventory' : 'No matching items'}
            subtitle={
              products.length === 0
                ? 'Your catalog starts clean. Add your first product to track live stock and start billing.'
                : 'No products match the selected category, stock filter, or search query.'
            }
            actionLabel={
              products.length === 0 && isAdmin
                ? 'Add First Product'
                : stockFilter !== 'ALL' || searchQuery
                ? 'Reset Filters'
                : undefined
            }
            onAction={
              products.length === 0 && isAdmin
                ? onOpenNewProduct
                : stockFilter !== 'ALL' || searchQuery
                ? () => {
                    setStockFilter('ALL');
                    setSearchQuery('');
                    setSelectedCat('Overview');
                  }
                : undefined
            }
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 110,
    gap: 10,
  },
  listContentWide: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 48,
  },
  gridRow: {
    justifyContent: 'space-between',
    gap: 12,
  },
  headerComponentContainer: {
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  screenSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  addProductTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 25,
    paddingHorizontal: 8,
    borderRadius: Radius.pill,
  },
  addProductTopText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  categoryScrollView: {
    marginHorizontal: -16,
    marginBottom: 12,
  },
  categoryScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 2,
  },
  catPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  heroPanelDesktop: {
    maxWidth: 580,
  },
  heroCard: {
    borderRadius: Radius.lg,
    padding: 16,
    minHeight: 132,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  cardBrandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  cardOrgThumb: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
  },
  cardMonogramBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMonogramText: {
    fontSize: 10,
    fontWeight: '800',
  },
  cardLogoPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: '75%',
  },
  cardLogoText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  cardVirtualTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cardVirtualText: {
    fontSize: 10,
    fontWeight: '700',
  },
  heroBalanceBox: {
    marginTop: 12,
    paddingRight: 36,
    zIndex: 2,
  },
  heroBusinessTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  cardMetaStrip: {
    marginTop: 8,
    gap: 2,
  },
  cardMetaLine: {
    fontSize: 11,
    fontWeight: '500',
  },
  cardFooterLine: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  cardActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  cardActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroCurrencySymbol: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  heroAmountInteger: {
    fontSize: 28,
    fontWeight: '800',
  },
  heroAmountDecimals: {
    fontSize: 16,
    fontWeight: '600',
  },
  heroSubLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  neonArcContainer: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    zIndex: 1,
  },
  stockFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  stockFilterChip: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  stockFilterChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  searchSectionWrap: {
    marginTop: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 4,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  clearFilterBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  prodCard: {
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1,
  },
  prodCardHalf: {
    width: '49%',
  },
  prodTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monogram: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
  },
  inventoryProductImage: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    marginRight: 10,
    borderWidth: 1,
  },
  monogramText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  prodDetails: {
    flex: 1,
    paddingRight: 8,
  },
  prodName: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  prodMeta: {
    fontSize: 11,
    fontWeight: '500',
  },
  meterLabelRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
    marginBottom: 4,
  },
  meterRatioText: {
    fontSize: 11,
    fontWeight: '700',
  },
  meterTrack: {
    height: 3,
    borderRadius: 2,
    marginBottom: 10,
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
    gap: 8,
  },
  priceCol: {
    justifyContent: 'center',
  },
  priceMainText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  costSubText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  cardBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editStockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: Radius.sm + 1,
    gap: 4,
  },
  editStockBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  restockBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: Radius.sm + 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  restockBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  deleteProdBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm + 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
