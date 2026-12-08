import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CartIcon, ArrowRightIcon, ChevronUpIcon, TrashIcon } from './Icons';
import { getThemeColors, LightColors, Radius, TabularNumsStyle, WebInteractiveStyle } from '../theme/colors';

interface CartBottomBarProps {
  itemCount: number;
  totalAmount: number;
  parkedCount?: number;
  onOpenCartSheet: () => void;
  onQuickCheckout: () => void;
  onClearCart?: () => void;
  onParkCart?: () => void;
  isDarkMode?: boolean;
}

export function CartBottomBar({
  itemCount,
  totalAmount,
  onOpenCartSheet,
  onQuickCheckout,
  onClearCart,
  isDarkMode = false,
}: CartBottomBarProps) {
  const theme = getThemeColors(isDarkMode);

  if (itemCount === 0) {
    return (
      <View
        style={[
          styles.emptyBarContainer,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ]}
      >
        <View style={styles.emptyBarContent}>
          <CartIcon size={15} color={theme.textMuted} />
          <Text style={[styles.emptyBarText, { color: theme.textMuted }]}>
            Cart empty · Tap items to add to customer bill
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.barContainer,
        { backgroundColor: theme.surface, borderTopColor: theme.border },
      ]}
    >
      <TouchableOpacity
        style={[styles.summarySection, WebInteractiveStyle]}
        onPress={onOpenCartSheet}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Open cart with ${itemCount} items totaling ₹${totalAmount.toFixed(2)}`}
      >
        <View
          style={[
            styles.cartBadgeContainer,
            { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
          ]}
        >
          <CartIcon size={18} color={theme.textPrimary} />
          <View
            style={[
              styles.badgePill,
              { backgroundColor: theme.primary, borderColor: theme.surface },
            ]}
          >
            <Text style={[styles.badgeText, { color: theme.primaryText }, TabularNumsStyle]}>
              {itemCount}
            </Text>
          </View>
        </View>

        <View style={styles.priceInfo}>
          <Text style={[styles.itemCountLabel, { color: theme.textMuted }]} numberOfLines={1}>
            {itemCount} {itemCount === 1 ? 'item' : 'items'} in bill
          </Text>
          <Text
            style={[styles.totalDisplay, { color: theme.textPrimary }, TabularNumsStyle]}
            numberOfLines={1}
          >
            ₹{totalAmount.toFixed(2)}
          </Text>
        </View>

        <View style={[styles.chevronPill, { backgroundColor: theme.surfaceRaised }]}>
          <ChevronUpIcon size={14} color={theme.textPrimary} />
        </View>
      </TouchableOpacity>

      <View style={styles.rightActionsGroup}>
        {onClearCart && (
          <TouchableOpacity
            style={[
              styles.clearCartBtn,
              { backgroundColor: theme.redBg, borderColor: theme.redBorder },
              WebInteractiveStyle,
            ]}
            onPress={onClearCart}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Clear cart"
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <TrashIcon size={16} color={theme.redText} strokeWidth={2.2} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.checkoutBtn,
            { backgroundColor: theme.primary },
            WebInteractiveStyle,
          ]}
          onPress={onQuickCheckout}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Proceed to checkout"
        >
          <Text style={[styles.checkoutBtnText, { color: theme.primaryText }]}>CHECKOUT</Text>
          <ArrowRightIcon size={13} color={theme.primaryText} strokeWidth={2.8} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECEFF2',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 6,
  },
  summarySection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  cartBadgeContainer: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: LightColors.black,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  priceInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemCountLabel: {
    fontSize: 10,
    color: LightColors.muted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalDisplay: {
    fontSize: 17,
    fontWeight: '800',
    color: LightColors.black,
    letterSpacing: -0.3,
  },
  chevronPill: {
    padding: 5,
    borderRadius: 7,
    backgroundColor: '#F1F3F5',
    marginLeft: 4,
  },
  rightActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearCartBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F1115',
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 11,
    gap: 5,
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  emptyBarContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECEFF2',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  emptyBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyBarText: {
    fontSize: 11.5,
    color: LightColors.muted,
    fontWeight: '500',
  },
});
