import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, Image } from 'react-native';
import { Product } from '../types';
import { PlusIcon, MinusIcon } from './Icons';
import { Colors } from '../theme/colors';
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
  const [localText, setLocalText] = useState<string | null>(null);

  useEffect(() => {
    setLocalText(null);
  }, [quantityInCart]);

  const isWeighed = isWeighedOrMeasured(product.unit);

  // Available stock accounts for units already selected in cart
  const availableStock = Math.max(0, product.currentStock - quantityInCart);
  const isOut = availableStock <= 0;
  const isLow = availableStock <= product.lowStockThreshold && !isOut;
  const inCart = quantityInCart > 0;

  // Extract 2-letter monogram (e.g. "Amul Butter" -> "AB", "Basmati Rice" -> "BR")
  const words = product.name.trim().split(/\s+/);
  const monogram =
    words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : product.name.slice(0, 2).toUpperCase();

  // Stock percentage for progress bar using maximum recorded baseline
  const baselineStock = Math.max(product.maxStock || 0, product.currentStock, 1);
  const stockPercent = Math.min(100, Math.max(isOut ? 0 : 4, Math.round((availableStock / baselineStock) * 100)));

  const handleCardPress = () => {
    if (onOpenManualQuantity) {
      onOpenManualQuantity(product);
    } else {
      onAddToCart(product);
    }
  };

  const handleAddPress = () => {
    if (isWeighed && onOpenManualQuantity) {
      onOpenManualQuantity(product);
    } else {
      onAddToCart(product);
    }
  };

  if (viewMode === 'list') {
    return (
      <View
        style={[
          styles.listCard,
          inCart && styles.listCardInCart,
          isOut && styles.cardOut,
          isDarkMode && {
            backgroundColor: '#16181F',
            borderColor: inCart ? '#FFFFFF' : '#2A2E39',
          },
        ]}
      >
        {/* Left: Avatar Touchable */}
        <TouchableOpacity
          onPress={handleCardPress}
          activeOpacity={0.8}
        >
          {product.imageUrl ? (
            <Image
              source={{ uri: product.imageUrl }}
              style={[styles.listProductImage, isDarkMode && { borderColor: '#2E3544' }]}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.listMonogramBox, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
              <Text style={[styles.listMonogramText, isDarkMode && { color: '#FFFFFF' }]}>{monogram}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Right: Main 2-row layout */}
        <View style={styles.listMainContent}>
          {/* Row 1: Product Name (left) & Price (right) */}
          <TouchableOpacity
            style={styles.listTopRow}
            onPress={handleCardPress}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.listProductName, isDarkMode && { color: '#FFFFFF' }]}
              numberOfLines={1}
            >
              {product.name}
            </Text>
            <View style={styles.listPriceGroup}>
              <Text style={[styles.listPriceAmount, isDarkMode && { color: '#FFFFFF' }]}>
                ₹{product.sellingPrice.toFixed(0)}
                {product.unit ? (
                  <Text style={[styles.unitSubText, isDarkMode && { color: '#94A3B8' }]}>
                    /{product.unit.toLowerCase()}
                  </Text>
                ) : null}
              </Text>
              {product.taxRate > 0 ? (
                <Text style={[styles.taxText, isDarkMode && { color: '#94A3B8' }]}>
                  +{product.taxRate}% GST
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>

          {/* Row 2: SKU & Stock pill (left) & Action button / Stepper (right) */}
          <View style={styles.listBottomRow}>
            <TouchableOpacity
              style={styles.listMetaArea}
              onPress={handleCardPress}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.listSkuText, isDarkMode && { color: '#94A3B8' }]}
                numberOfLines={1}
              >
                {product.sku || 'SKU-001'} • {product.category || 'General'}
              </Text>
              <View
                style={[
                  styles.stockPill,
                  styles.listStockPill,
                  isOut ? styles.pillOut : isLow ? styles.pillLow : styles.pillOk,
                  isDarkMode && (
                    isOut ? { backgroundColor: 'rgba(239, 68, 68, 0.2)' }
                    : isLow ? { backgroundColor: 'rgba(245, 158, 11, 0.2)' }
                    : { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
                  ),
                ]}
              >
                <Text
                  style={[
                    styles.stockPillText,
                    isOut ? styles.textOut : isLow ? styles.textLow : styles.textOk,
                    isDarkMode && (
                      isOut ? { color: '#F87171' }
                      : isLow ? { color: '#FBBF24' }
                      : { color: '#34D399' }
                    ),
                  ]}
                >
                  {isOut ? 'Out' : `${formatQuantityWithUnit(availableStock, product.unit)} left`}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.listActionArea}>
              {isOut ? (
                <View style={[styles.soldOutBadge, isDarkMode && { backgroundColor: '#20232B' }]}>
                  <Text style={[styles.soldOutText, isDarkMode && { color: '#94A3B8' }]}>Out</Text>
                </View>
              ) : inCart ? (
                <View style={[styles.activeStepper, isDarkMode && { backgroundColor: '#20232B', borderColor: '#FFFFFF' }]}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => onRemoveFromCart(product.id)}
                  >
                    <MinusIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  </TouchableOpacity>

                  {isWeighed ? (
                    <TouchableOpacity
                      style={[styles.stepQtyBadge, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544' }]}
                      onPress={() => onOpenManualQuantity?.(product)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.stepQtyBadgeText, isDarkMode && { color: '#FFFFFF' }]}>
                        {formatQuantityWithUnit(quantityInCart, product.unit)}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TextInput
                      style={[styles.stepQtyInput, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544', color: '#FFFFFF' }]}
                      keyboardType="numeric"
                      value={localText !== null ? localText : String(quantityInCart)}
                      onChangeText={(text) => {
                        setLocalText(text);
                        const parsed = parseInt(text.replace(/[^0-9]/g, ''), 10);
                        if (!isNaN(parsed) && onUpdateQuantity) {
                          onUpdateQuantity(product, parsed);
                        }
                      }}
                      onBlur={() => {
                        if (localText !== null) {
                          const parsed = parseInt(localText.replace(/[^0-9]/g, ''), 10);
                          if (isNaN(parsed) || parsed <= 0) {
                            onRemoveFromCart(product.id);
                          }
                          setLocalText(null);
                        }
                      }}
                      selectTextOnFocus
                    />
                  )}

                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => {
                      if (isWeighed && onOpenManualQuantity) {
                        onOpenManualQuantity(product);
                      } else {
                        onAddToCart(product);
                      }
                    }}
                  >
                    <PlusIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.addBtn, isDarkMode && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF' }]}
                  onPress={handleAddPress}
                  activeOpacity={0.8}
                >
                  <PlusIcon size={14} color={isDarkMode ? '#0F1115' : '#FFFFFF'} strokeWidth={2.8} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        inCart && styles.cardInCart,
        isOut && styles.cardOut,
        isDarkMode && {
          backgroundColor: '#16181F',
          borderColor: inCart ? '#FFFFFF' : '#2A2E39',
        },
      ]}
    >
      <TouchableOpacity
        style={styles.gridTouchableArea}
        onPress={handleCardPress}
        activeOpacity={0.85}
      >
        {/* Top Section: Monogram Avatar or Product Image + Category + Stock Pill */}
        <View style={styles.topRow}>
          {product.imageUrl ? (
            <Image
              source={{ uri: product.imageUrl }}
              style={[styles.gridProductImage, isDarkMode && { borderColor: '#2E3544' }]}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.monogramBox, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
              <Text style={[styles.monogramText, isDarkMode && { color: '#FFFFFF' }]}>{monogram}</Text>
            </View>
          )}

          <View
            style={[
              styles.stockPill,
              isOut ? styles.pillOut : isLow ? styles.pillLow : styles.pillOk,
              isDarkMode && (
                isOut ? { backgroundColor: 'rgba(239, 68, 68, 0.2)' }
                : isLow ? { backgroundColor: 'rgba(245, 158, 11, 0.2)' }
                : { backgroundColor: 'rgba(16, 185, 129, 0.2)' }
              ),
            ]}
          >
            <Text
              style={[
                styles.stockPillText,
                isOut ? styles.textOut : isLow ? styles.textLow : styles.textOk,
                isDarkMode && (
                  isOut ? { color: '#F87171' }
                  : isLow ? { color: '#FBBF24' }
                  : { color: '#34D399' }
                ),
              ]}
            >
              {isOut ? 'Out' : `${formatQuantityWithUnit(availableStock, product.unit)} left`}
            </Text>
          </View>
        </View>

        {/* Main Info */}
        <View style={styles.infoArea}>
          <Text style={[styles.productName, isDarkMode && { color: '#FFFFFF' }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.skuText, isDarkMode && { color: '#94A3B8' }]} numberOfLines={1}>
            {product.sku || 'SKU-001'} • {product.category || 'General'}
          </Text>
        </View>

        {/* Dynamic Stock Level Progress Line */}
        <View style={[styles.progressBarTrack, isDarkMode && { backgroundColor: '#2E3544' }]}>
          <View
            style={[
              styles.progressBarFill,
              { width: isOut ? '0%' : `${stockPercent}%` },
              isOut
                ? { backgroundColor: Colors.red }
                : isLow
                ? { backgroundColor: Colors.amber }
                : { backgroundColor: Colors.green },
            ]}
          />
        </View>
      </TouchableOpacity>

      {/* Footer: Price & Cart Action */}
      <View style={styles.footerRow}>
        <View style={styles.priceGroup}>
          <Text style={[styles.priceAmount, isDarkMode && { color: '#FFFFFF' }]}>
            <Text style={[styles.currencySymbol, isDarkMode && { color: '#FFFFFF' }]}>₹</Text>
            {product.sellingPrice.toFixed(0)}
            {product.unit ? <Text style={[styles.unitSubText, isDarkMode && { color: '#94A3B8' }]}>/{product.unit.toLowerCase()}</Text> : null}
          </Text>
          {product.taxRate > 0 ? (
            <Text style={[styles.taxText, isDarkMode && { color: '#94A3B8' }]}>+{product.taxRate}% GST</Text>
          ) : null}
        </View>

        {isOut ? (
          <View style={[styles.soldOutBadge, isDarkMode && { backgroundColor: '#20232B' }]}>
            <Text style={[styles.soldOutText, isDarkMode && { color: '#94A3B8' }]}>Out</Text>
          </View>
        ) : inCart ? (
          /* Stepper with direct editable quantity input or formatted badge */
          <View style={[styles.activeStepper, isDarkMode && { backgroundColor: '#20232B', borderColor: '#FFFFFF' }]}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => onRemoveFromCart(product.id)}
            >
              <MinusIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.black} />
            </TouchableOpacity>

            {isWeighed ? (
              <TouchableOpacity
                style={[styles.stepQtyBadge, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544' }]}
                onPress={() => onOpenManualQuantity?.(product)}
                activeOpacity={0.7}
              >
                <Text style={[styles.stepQtyBadgeText, isDarkMode && { color: '#FFFFFF' }]}>
                  {formatQuantityWithUnit(quantityInCart, product.unit)}
                </Text>
              </TouchableOpacity>
            ) : (
              <TextInput
                style={[styles.stepQtyInput, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544', color: '#FFFFFF' }]}
                value={localText !== null ? localText : String(quantityInCart)}
                onChangeText={(text) => {
                  const numeric = text.replace(/[^0-9]/g, '');
                  setLocalText(numeric);
                  if (numeric !== '') {
                    const val = parseInt(numeric, 10);
                    if (val > 0) {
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
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={4}
              />
            )}

            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => {
                if (isWeighed && onOpenManualQuantity) {
                  onOpenManualQuantity(product);
                } else {
                  onAddToCart(product);
                }
              }}
            >
              <PlusIcon size={12} color={isDarkMode ? '#FFFFFF' : Colors.black} />
            </TouchableOpacity>
          </View>
        ) : (
          /* Clean circular Add Button */
          <TouchableOpacity
            style={[styles.addBtn, isDarkMode && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF' }]}
            onPress={handleAddPress}
            activeOpacity={0.8}
          >
            <PlusIcon size={14} color={isDarkMode ? '#0F1115' : '#FFFFFF'} strokeWidth={2.8} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    justifyContent: 'space-between',
    minHeight: 168,
  },
  cardInCart: {
    borderColor: Colors.black,
    backgroundColor: '#FAFAFB',
    borderWidth: 1.5,
  },
  cardOut: {
    opacity: 0.5,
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
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridProductImage: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  monogramText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: 0.5,
  },
  stockPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  pillOk: {
    backgroundColor: Colors.greenBg,
  },
  pillLow: {
    backgroundColor: Colors.amberBg,
  },
  pillOut: {
    backgroundColor: Colors.redBg,
  },
  stockPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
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
  infoArea: {
    flex: 1,
    justifyContent: 'center',
    marginVertical: 4,
  },
  productName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.black,
    letterSpacing: -0.2,
    lineHeight: 18,
    marginBottom: 2,
  },
  skuText: {
    fontSize: 10.5,
    color: Colors.muted,
    fontWeight: '500',
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: '#E5E7EB',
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
  priceGroup: {},
  priceAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.4,
  },
  currencySymbol: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.black,
  },
  taxText: {
    fontSize: 9.5,
    color: Colors.muted,
    fontWeight: '500',
  },
  addActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  manualQtyAddBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  manualQtyAddText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.2,
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.black,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  soldOutBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#F1F3F5',
    borderRadius: 8,
  },
  soldOutText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.muted,
  },
  activeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F5',
    borderWidth: 1.5,
    borderColor: Colors.black,
    borderRadius: 16,
    paddingHorizontal: 3,
    height: 32,
  },
  stepBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepQtyInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginHorizontal: 1,
    minWidth: 32,
    height: 24,
    fontSize: 12.5,
    fontWeight: '800',
    color: Colors.black,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 4,
  },

  // List view specific styles
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
    width: '100%',
    minHeight: 64,
  },
  listCardInCart: {
    borderWidth: 1.5,
    borderColor: Colors.black,
    backgroundColor: '#FAFAFB',
  },
  listMonogramBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  listProductImage: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 10,
  },
  listMonogramText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: 0.5,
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
    color: Colors.black,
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
    color: Colors.black,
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
    color: Colors.muted,
    fontWeight: '500',
    flexShrink: 1,
  },
  listStockPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    flexShrink: 0,
  },
  listActionArea: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  gridTouchableArea: {
    flex: 1,
  },
  unitSubText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  stepQtyBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    color: Colors.black,
  },
});
