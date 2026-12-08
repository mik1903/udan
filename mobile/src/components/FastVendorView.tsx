import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { Product, CartItem } from '../types';
import {
  SearchIcon,
  CartIcon,
  PlusIcon,
  MinusIcon,
  TrashIcon,
  CheckCircleIcon,
  QrCodeIcon,
  WhatsAppIcon,
  CloseIcon,
} from './Icons';
import { getThemeColors, Radius, TabularNumsStyle, WebInteractiveStyle } from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';
import { useResponsive } from '../hooks/useResponsive';
import { SearchField } from './ui/DesignSystem';

interface FastVendorViewProps {
  products: Product[];
  cart: CartItem[];
  isDarkMode?: boolean;
  onAddToCart: (product: Product) => void;
  onRemoveFromCart: (productId: string) => void;
  onOpenManualQuantity?: (product: Product) => void;
  onQuickCashCheckout: (customerPhone?: string) => void;
  onQuickUpiCheckout: (customerPhone?: string) => void;
  onAddCustomAmountItem: (amount: number, name?: string) => void;
  onClearCart: () => void;
  onOpenStandardCart: () => void;
  isProcessing?: boolean;
}

export function FastVendorView({
  products,
  cart,
  isDarkMode = false,
  onAddToCart,
  onRemoveFromCart,
  onOpenManualQuantity,
  onQuickCashCheckout,
  onQuickUpiCheckout,
  onAddCustomAmountItem,
  onClearCart,
  onOpenStandardCart,
  isProcessing = false,
}: FastVendorViewProps) {
  const theme = getThemeColors(isDarkMode);
  const { width } = useResponsive();
  const fastCols = width >= 1100 ? 5 : width >= 760 ? 4 : 3;

  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [customerPhone, setCustomerPhone] = useState<string>('');

  // Filter products by search and category
  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category || 'General')))];

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = selectedCategory === 'All' || (p.category || 'General') === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Calculate cart totals
  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const grandTotal = cart.reduce((sum, item) => {
    const rate = item.customPrice !== undefined ? item.customPrice : item.product.sellingPrice;
    return sum + rate * item.quantity;
  }, 0);

  const quickAmounts = [10, 20, 50, 100, 200, 500];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Top Bar: Search & Category Filter */}
      <View style={styles.topSection}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Fast search items..."
          isDarkMode={isDarkMode}
          style={{ marginBottom: 8 }}
        />

        {/* Quick Loose Rupees Add Strip */}
        <View style={styles.quickRupeesRow}>
          <Text style={[styles.quickRupeesLabel, { color: theme.textMuted }]}>+ QUICK ₹:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rupeeChips}>
            {quickAmounts.map((amt) => (
              <TouchableOpacity
                key={amt}
                style={[
                  styles.rupeeChip,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  WebInteractiveStyle,
                ]}
                onPress={() => onAddCustomAmountItem(amt, `Item ₹${amt}`)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Quick add ₹${amt}`}
              >
                <Text style={[styles.rupeeChipText, { color: theme.textPrimary }, TabularNumsStyle]}>
                  +₹{amt}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Categories Bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesRow}>
          {categories.slice(0, 8).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  WebInteractiveStyle,
                ]}
                onPress={() => setSelectedCategory(cat)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    { color: active ? theme.primaryText : theme.textSecondary },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Touch-Friendly Grid of Fast Products */}
      <FlatList
        key={`fast-cols-${fastCols}`}
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        numColumns={fastCols}
        contentContainerStyle={styles.gridContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const cartItem = cart.find((c) => c.product.id === item.id);
          const inCartQty = cartItem ? cartItem.quantity : 0;
          const isOut = item.currentStock <= 0;

          return (
            <TouchableOpacity
              style={[
                styles.tile,
                isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                inCartQty > 0 && styles.tileInCart,
                inCartQty > 0 && isDarkMode && { borderColor: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.10)' },
                isOut && { opacity: 0.5 },
              ]}
              onPress={() => {
                if (isOut) return;
                onAddToCart(item);
              }}
              onLongPress={() => {
                if (onOpenManualQuantity) {
                  onOpenManualQuantity(item);
                }
              }}
              activeOpacity={0.75}
            >
              {inCartQty > 0 && (
                <View style={styles.inCartBadge}>
                  <Text style={styles.inCartBadgeText}>{formatQuantityWithUnit(inCartQty, item.unit)}</Text>
                </View>
              )}

              <Text
                style={[styles.tileName, isDarkMode && { color: '#FFFFFF' }]}
                numberOfLines={2}
              >
                {item.name}
              </Text>

              <View style={styles.tileBottom}>
                <Text style={[styles.tilePrice, isDarkMode && { color: '#FFFFFF' }]}>
                  ₹{item.sellingPrice.toFixed(0)}
                  <Text style={{ fontSize: 9.5, fontWeight: '500', color: isDarkMode ? '#64748B' : '#94A3B8' }}>
                    /{item.unit.toLowerCase()}
                  </Text>
                </Text>

                <View
                  style={[
                    styles.tileStockPill,
                    { backgroundColor: isOut ? '#FEE2E2' : '#F1F5F9' },
                    isDarkMode && { backgroundColor: isOut ? 'rgba(239, 68, 68, 0.18)' : '#20232B' },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileStockText,
                      { color: isOut ? '#DC2626' : '#64748B' },
                      isDarkMode && { color: isOut ? '#F87171' : '#94A3B8' },
                    ]}
                  >
                    {isOut ? 'Out' : `${item.currentStock}`}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Persistent Fast Billing Bottom Strip */}
      <View
        style={[
          styles.speedCartBar,
          isDarkMode && { backgroundColor: '#12141A', borderTopColor: '#20232B' },
        ]}
      >
        {/* Cart items preview horizontal strip */}
        {cart.length > 0 ? (
          <View style={styles.cartItemsScrollRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cartItemsScroll}>
              {cart.map((it) => (
                <View
                  key={it.product.id}
                  style={[styles.miniCartItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                >
                  <Text style={[styles.miniItemName, isDarkMode && { color: '#FFFFFF' }]} numberOfLines={1}>
                    {it.product.name}
                  </Text>
                  <View style={styles.miniItemStepper}>
                    <TouchableOpacity
                      onPress={() => onRemoveFromCart(it.product.id)}
                      style={styles.miniBtn}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                    >
                      <MinusIcon size={10} color={isDarkMode ? '#FFFFFF' : '#0F1115'} />
                    </TouchableOpacity>
                    <Text style={[styles.miniQtyText, isDarkMode && { color: '#10B981' }]}>
                      {formatQuantityWithUnit(it.quantity, it.product.unit)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => onAddToCart(it.product)}
                      style={styles.miniBtn}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                    >
                      <PlusIcon size={10} color={isDarkMode ? '#FFFFFF' : '#0F1115'} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={onClearCart} style={styles.trashCartBtn}>
              <TrashIcon size={14} color="#EF4444" />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Optional Customer Mobile for Auto WhatsApp Invoice */}
        {cart.length > 0 && (
          <View
            style={[
              styles.fastPhoneRow,
              isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
            ]}
          >
            <WhatsAppIcon size={14} color="#2563EB" />
            <Text style={[styles.fastPhonePrefix, isDarkMode && { color: '#94A3B8' }]}>+91</Text>
            <TextInput
              style={[styles.fastPhoneInput, isDarkMode && { color: '#FFFFFF' }]}
              placeholder="Customer mobile for auto SMS bill (optional)"
              placeholderTextColor={isDarkMode ? '#64748B' : '#94A3B8'}
              keyboardType="phone-pad"
              maxLength={13}
              value={customerPhone}
              onChangeText={(txt) => setCustomerPhone(txt.replace(/\D/g, ''))}
            />
            {customerPhone.length >= 10 && (
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#10B981', marginRight: 6 }}>
                ⚡ Auto
              </Text>
            )}
            {customerPhone.length > 0 && (
              <TouchableOpacity onPress={() => setCustomerPhone('')}>
                <CloseIcon size={13} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Total & Quick Action Buttons */}
        <View style={styles.checkoutActionsRow}>
          <TouchableOpacity
            style={styles.totalBlock}
            onPress={onOpenStandardCart}
            activeOpacity={0.8}
          >
            <Text style={[styles.totalCountLabel, isDarkMode && { color: '#94A3B8' }]}>
              {totalItemsCount} ITEM{totalItemsCount === 1 ? '' : 'S'} • VIEW CART ↗
            </Text>
            <Text style={[styles.grandTotalText, isDarkMode && { color: '#FFFFFF' }]}>
              ₹{grandTotal.toFixed(2)}
            </Text>
          </TouchableOpacity>

          <View style={styles.buttonGroup}>
            {/* 1-Tap UPI QR */}
            <TouchableOpacity
              style={[
                styles.upiSpeedBtn,
                isDarkMode && { backgroundColor: '#FFFFFF' },
                (cart.length === 0 || isProcessing) && styles.disabledBtn,
              ]}
              onPress={() => {
                const ph = customerPhone.trim() || undefined;
                onQuickUpiCheckout(ph);
                setCustomerPhone('');
              }}
              disabled={cart.length === 0 || isProcessing}
              activeOpacity={0.85}
            >
              <QrCodeIcon size={16} color={isDarkMode ? '#0F1115' : '#FFFFFF'} />
              <Text style={[styles.upiSpeedText, isDarkMode && { color: '#0F1115' }]}>UPI QR</Text>
            </TouchableOpacity>

            {/* 1-Tap Exact Cash Checkout */}
            <TouchableOpacity
              style={[
                styles.cashSpeedBtn,
                (cart.length === 0 || isProcessing) && styles.disabledBtn,
              ]}
              onPress={() => {
                const ph = customerPhone.trim() || undefined;
                onQuickCashCheckout(ph);
                setCustomerPhone('');
              }}
              disabled={cart.length === 0 || isProcessing}
              activeOpacity={0.85}
            >
              <CheckCircleIcon size={16} color="#FFFFFF" />
              <Text style={styles.cashSpeedText}>
                {isProcessing ? 'Saving...' : 'Cash Bill'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topSection: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    marginLeft: 8,
  },
  quickRupeesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  quickRupeesLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    marginRight: 6,
    letterSpacing: 0.5,
  },
  rupeeChips: {
    flexDirection: 'row',
    gap: 6,
  },
  rupeeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rupeeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoriesRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 4,
  },
  categoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  categoryChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  gridContent: {
    paddingHorizontal: 8,
    paddingBottom: 160,
  },
  tile: {
    flex: 1 / 3,
    margin: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 8,
    minHeight: 88,
    justifyContent: 'space-between',
    position: 'relative',
  },
  tileInCart: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  inCartBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    zIndex: 10,
  },
  inCartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tileName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 16,
  },
  tileBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  tilePrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F1115',
  },
  tileStockPill: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  tileStockText: {
    fontSize: 9,
    fontWeight: '700',
  },
  speedCartBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1.5,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 8,
  },
  cartItemsScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cartItemsScroll: {
    flexDirection: 'row',
    gap: 6,
  },
  miniCartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  miniItemName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 90,
    marginRight: 6,
  },
  miniItemStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniBtn: {
    padding: 2,
  },
  miniQtyText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10B981',
  },
  trashCartBtn: {
    padding: 6,
    marginLeft: 4,
  },
  checkoutActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalBlock: {
    flex: 1,
  },
  totalCountLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  grandTotalText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  upiSpeedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F1115',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  upiSpeedText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cashSpeedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  cashSpeedText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  fastPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
    marginBottom: 10,
  },
  fastPhonePrefix: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginLeft: 6,
    marginRight: 6,
  },
  fastPhoneInput: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
    paddingVertical: 0,
  },
});
