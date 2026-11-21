import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CartIcon, ArrowRightIcon, ChevronUpIcon, TrashIcon } from './Icons';
import { Colors } from '../theme/colors';

interface CartBottomBarProps {
  itemCount: number;
  totalAmount: number;
  parkedCount?: number;
  onOpenCartSheet: () => void;
  onQuickCheckout: () => void;
  onClearCart?: () => void;
  onParkCart?: () => void;
}

export function CartBottomBar({
  itemCount,
  totalAmount,
  parkedCount = 0,
  onOpenCartSheet,
  onQuickCheckout,
  onClearCart,
  onParkCart,
}: CartBottomBarProps) {
  if (itemCount === 0) {
    return (
      <View style={styles.emptyBarContainer}>
        <View style={styles.emptyBarContent}>
          <CartIcon size={15} color={Colors.muted} />
          <Text style={styles.emptyBarText}>
            Cart empty • Tap items to add to customer bill
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.barContainer}>
      <TouchableOpacity
        style={styles.summarySection}
        onPress={onOpenCartSheet}
        activeOpacity={0.85}
      >
        <View style={styles.cartBadgeContainer}>
          <CartIcon size={18} color={Colors.black} />
          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>{itemCount}</Text>
          </View>
        </View>

        <View style={styles.priceInfo}>
          <Text style={styles.itemCountLabel} numberOfLines={1}>
            {itemCount} {itemCount === 1 ? 'item' : 'items'} in bill
          </Text>
          <Text style={styles.totalDisplay} numberOfLines={1}>₹{totalAmount.toFixed(2)}</Text>
        </View>

        <View style={styles.chevronPill}>
          <ChevronUpIcon size={14} color={Colors.black} />
        </View>
      </TouchableOpacity>

      <View style={styles.rightActionsGroup}>
        {onClearCart && (
          <TouchableOpacity
            style={styles.clearCartBtn}
            onPress={onClearCart}
            activeOpacity={0.75}
            accessibilityLabel="Clear cart"
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <TrashIcon size={16} color="#DC2626" strokeWidth={2.2} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.checkoutBtn}
          onPress={onQuickCheckout}
          activeOpacity={0.85}
        >
          <Text style={styles.checkoutBtnText}>CHECKOUT</Text>
          <ArrowRightIcon size={13} color="#FFFFFF" strokeWidth={2.8} />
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
    backgroundColor: Colors.black,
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
    color: Colors.muted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalDisplay: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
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
    color: Colors.muted,
    fontWeight: '500',
  },
});
