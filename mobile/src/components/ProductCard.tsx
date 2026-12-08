import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, Image, Platform } from 'react-native';
import { Product } from '../types';
import { PlusIcon, MinusIcon } from './Icons';
import {
  getThemeColors,
  Radius,
  TabularNumsStyle,
  WebInteractiveStyle,
} from '../theme/colors';
import { isWeighedOrMeasured, formatQuantityWithUnit } from '../utils/unitHelper';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onRemoveFromCart: (productId: string) => void;
  onUpdateQuantity?: (product: Product, quantity: number) => void;
  onOpenManualQuantity?: (product: Product) => void;
  isDarkMode?: boolean;
  viewMode?: 'grid' | 'list';
}

export function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
  onRemoveFromCart,
  onUpdateQuantity,
  onOpenManualQuantity,
  isDarkMode = false,
  viewMode = 'grid',
}: ProductCardProps) {
  const theme = getThemeColors(isDarkMode);
  const [localText, setLocalText] = useState<string | null>(null);

  useEffect(() => {
    setLocalText(null);
  }, [quantityInCart]);

  const isWeighed = isWeighedOrMeasured(product.unit);
  const availableStock = Math.max(0, product.currentStock - quantityInCart);
  const isOut = availableStock <= 0;
  const isLow = availableStock <= product.lowStockThreshold && !isOut;
  const inCart = quantityInCart > 0;

  const words = product.name.trim().split(/\s+/);
  const monogram =
    words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : product.name.slice(0, 2).toUpperCase();

  const baselineStock = Math.max(product.maxStock || 0, product.currentStock, 1);
  const stockPercent = Math.min(
    100,
    Math.max(isOut ? 0 : 4, Math.round((availableStock / baselineStock) * 100))
  );

  const pillColors = isOut
    ? { bg: theme.redBg, text: theme.redText, bar: theme.red }
    : isLow
    ? { bg: theme.amberBg, text: theme.amberText, bar: theme.amber }
    : { bg: theme.greenBg, text: theme.greenText, bar: theme.green };

  const handleCardPress = () => {
    if (onOpenManualQuantity) {
      onOpenManualQuantity(product);
    } else {
      onAddToCart(product);
    }
  };

  const renderCartAction = () => {
    if (isOut) {
      return (
        <View style={[styles.soldOutBadge, { backgroundColor: theme.surfaceRaised }]}>
          <Text style={[styles.soldOutText, { color: theme.textMuted }]}>Out</Text>
        </View>
      );
    }

    if (inCart) {
      return (
        <View
          style={[
            styles.activeStepper,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.primary },
          ]}
        >
          <TouchableOpacity
            style={[styles.stepBtn, WebInteractiveStyle]}
            onPress={() => onRemoveFromCart(product.id)}
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${product.name} quantity`}
          >
            <MinusIcon size={12} color={theme.textPrimary} />
          </TouchableOpacity>

          {isWeighed ? (
            <TouchableOpacity
              style={[
                styles.stepQtyBadge,
                { backgroundColor: theme.surface, borderColor: theme.border },
                WebInteractiveStyle,
              ]}
              onPress={() => onOpenManualQuantity?.(product)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Set ${product.name} weight or quantity`}
            >
              <Text style={[styles.stepQtyBadgeText, { color: theme.textPrimary }, TabularNumsStyle]}>
                {formatQuantityWithUnit(quantityInCart, product.unit)}
              </Text>
            </TouchableOpacity>
          ) : (
            <TextInput
              style={[
                styles.stepQtyInput,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
                TabularNumsStyle,
                Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
              ]}
              keyboardType="number-pad"
              value={localText !== null ? localText : String(quantityInCart)}
              onChangeText={(text) => {
                const numeric = text.replace(/[^0-9]/g, '');
                setLocalText(numeric);
                if (numeric !== '') {
                  const val = parseInt(numeric, 10);
                  if (!isNaN(val) && val > 0) {
                    onUpdateQuantity?.(product, Math.min(product.currentStock, val));
                  }
                }
              }}
              onBlur={() => {
                if (localText !== null) {
                  const val = parseInt(localText, 10);
                  if (isNaN(val) || val <= 0) {
                    onRemoveFromCart(product.id);
                  } else {
                    onUpdateQuantity?.(product, Math.min(product.currentStock, val));
                  }
                  setLocalText(null);
                }
              }}
              selectTextOnFocus
              maxLength={4}
              accessibilityLabel={`${product.name} quantity`}
            />
          )}

          <TouchableOpacity
            style={[styles.stepBtn, WebInteractiveStyle]}
            onPress={() => onAddToCart(product)}
            accessibilityRole="button"
            accessibilityLabel={`Increase ${product.name} quantity`}
          >
            <PlusIcon size={12} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <TouchableOpacity
        style={[
          styles.addBtn,
          { backgroundColor: theme.primary },
          WebInteractiveStyle,
        ]}
        onPress={() => onAddToCart(product)}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`Add ${product.name} to cart`}
      >
        <PlusIcon size={14} color={theme.primaryText} strokeWidth={2.7} />
      </TouchableOpacity>
    );
  };

  if (viewMode === 'list') {
    return (
      <TouchableOpacity
        style={[
          styles.listCard,
          {
            backgroundColor: inCart ? theme.surfaceRaised : theme.surface,
            borderColor: inCart ? theme.primary : theme.border,
            borderWidth: inCart ? 1.5 : 1,
          },
          isOut && styles.cardOut,
          WebInteractiveStyle,
        ]}
        onPress={handleCardPress}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ₹${product.sellingPrice.toFixed(0)}`}
      >
        {product.imageUrl ? (
          <Image
            source={{ uri: product.imageUrl }}
            style={[styles.listProductImage, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.listMonogramBox,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.listMonogramText, { color: theme.textPrimary }]}>{monogram}</Text>
          </View>
        )}

        <View style={styles.listMainContent}>
          <View style={styles.listTopRow}>
            <Text style={[styles.listProductName, { color: theme.textPrimary }]} numberOfLines={1}>
              {product.name}
            </Text>
            <View style={styles.listPriceGroup}>
              <Text style={[styles.listPriceAmount, { color: theme.textPrimary }, TabularNumsStyle]}>
                ₹{product.sellingPrice.toFixed(0)}
                {product.unit ? (
                  <Text style={[styles.unitSubText, { color: theme.textMuted }]}>
                    /{product.unit.toLowerCase()}
                  </Text>
                ) : null}
              </Text>
              {product.taxRate > 0 ? (
                <Text style={[styles.taxText, { color: theme.textMuted }]}>+{product.taxRate}% GST</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.listBottomRow}>
            <View style={styles.listMetaArea}>
              <Text style={[styles.listSkuText, { color: theme.textMuted }]} numberOfLines={1}>
                {product.sku || 'SKU-001'} · {product.category || 'General'}
              </Text>
              <View style={[styles.stockPill, styles.listStockPill, { backgroundColor: pillColors.bg }]}>
                <Text style={[styles.stockPillText, { color: pillColors.text }, TabularNumsStyle]}>
                  {isOut ? 'Out' : `${formatQuantityWithUnit(availableStock, product.unit)} left`}
                </Text>
              </View>
            </View>

            <View style={styles.listActionArea}>{renderCartAction()}</View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: inCart ? theme.surfaceRaised : theme.surface,
          borderColor: inCart ? theme.primary : theme.border,
          borderWidth: inCart ? 1.5 : 1,
        },
        isOut && styles.cardOut,
        WebInteractiveStyle,
      ]}
      onPress={handleCardPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ₹${product.sellingPrice.toFixed(0)}`}
    >
      <View style={styles.gridTouchableArea}>
        <View style={styles.topRow}>
          {product.imageUrl ? (
            <Image
              source={{ uri: product.imageUrl }}
              style={[styles.gridProductImage, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.monogramBox,
                { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.monogramText, { color: theme.textPrimary }]}>{monogram}</Text>
            </View>
          )}

          <View style={[styles.stockPill, { backgroundColor: pillColors.bg }]}>
            <Text style={[styles.stockPillText, { color: pillColors.text }, TabularNumsStyle]}>
              {isOut ? 'Out' : `${formatQuantityWithUnit(availableStock, product.unit)} left`}
            </Text>
          </View>
        </View>

        <View style={styles.infoArea}>
          <Text style={[styles.productName, { color: theme.textPrimary }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.skuText, { color: theme.textMuted }]} numberOfLines={1}>
            {product.sku || 'SKU-001'} · {product.category || 'General'}
          </Text>
        </View>

        <View style={[styles.progressBarTrack, { backgroundColor: theme.surfaceRaised }]}>
          <View
            style={[
              styles.progressBarFill,
              { width: isOut ? '0%' : `${stockPercent}%`, backgroundColor: pillColors.bar },
            ]}
          />
        </View>
      </View>

      <View style={styles.footerRow}>
        <View>
          <Text style={[styles.priceAmount, { color: theme.textPrimary }, TabularNumsStyle]}>
            <Text style={[styles.currencySymbol, { color: theme.textPrimary }]}>₹</Text>
            {product.sellingPrice.toFixed(0)}
            {product.unit ? (
              <Text style={[styles.unitSubText, { color: theme.textMuted }]}>
                /{product.unit.toLowerCase()}
              </Text>
            ) : null}
          </Text>
          {product.taxRate > 0 ? (
            <Text style={[styles.taxText, { color: theme.textMuted }]}>+{product.taxRate}% GST</Text>
          ) : null}
        </View>

        {renderCartAction()}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 13,
    justifyContent: 'space-between',
    minHeight: 162,
  },
  cardOut: {
    opacity: 0.52,
  },
  gridTouchableArea: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  monogramBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridProductImage: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
  },
  monogramText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stockPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  stockPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  infoArea: {
    flex: 1,
    justifyContent: 'center',
    marginVertical: 4,
  },
  productName: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 18,
    marginBottom: 2,
  },
  skuText: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  progressBarTrack: {
    height: 3,
    borderRadius: 2,
    marginVertical: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 2,
  },
  priceAmount: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  currencySymbol: {
    fontSize: 13,
    fontWeight: '700',
  },
  unitSubText: {
    fontSize: 10,
    fontWeight: '600',
  },
  taxText: {
    fontSize: 9.5,
    fontWeight: '500',
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  soldOutBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  soldOutText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 3,
    height: 32,
  },
  stepBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepQtyInput: {
    borderRadius: 8,
    borderWidth: 1,
    marginHorizontal: 1,
    minWidth: 32,
    height: 24,
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
  stepQtyBadge: {
    borderRadius: 8,
    borderWidth: 1,
    marginHorizontal: 1,
    paddingHorizontal: 6,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 36,
  },
  stepQtyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md + 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    width: '100%',
    minHeight: 64,
  },
  listMonogramBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  listProductImage: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
    marginRight: 10,
  },
  listMonogramText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  listMainContent: {
    flex: 1,
    justifyContent: 'center',
  },
  listTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  listProductName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginRight: 8,
  },
  listPriceGroup: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  listPriceAmount: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  listBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listMetaArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginRight: 8,
    overflow: 'hidden',
  },
  listSkuText: {
    fontSize: 10.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  listStockPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  listActionArea: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
