import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CartIcon, ArrowRightIcon, ChevronUpIcon, TrashIcon, PauseIcon } from './Icons';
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
          <Text style={styles.itemCountLabel}>
            {itemCount} {itemCount === 1 ? 'item' : 'items'} in bill
          </Text>
          <Text style={styles.totalDisplay}>₹{totalAmount.toFixed(2)}</Text>
        </View>

        <View style={styles.chevronPill}>
          <ChevronUpIcon size={14} color={Colors.black} />
        </View>
      </TouchableOpacity>

      <View style={styles.rightActionsGroup}>
        {onParkCart && (
          <TouchableOpacity
            style={styles.parkCartBtn}
            onPress={onParkCart}
            activeOpacity={0.75}
            accessibilityLabel="Park Cart"
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <PauseIcon size={15} color="#B45309" strokeWidth={2.4} />
          </TouchableOpacity>
        )}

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
          <ArrowRightIcon size={14} color="#FFFFFF" strokeWidth={2.8} />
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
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
    paddingRight: 12,
  },
  cartBadgeContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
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
  },
  itemCountLabel: {
    fontSize: 10.5,
    color: Colors.muted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalDisplay: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.4,
  },
  chevronPill: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    marginLeft: 6,
  },
  rightActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  parkCartBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearCartBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.black,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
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
