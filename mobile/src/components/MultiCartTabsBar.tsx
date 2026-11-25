import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { ParkedCart } from '../types';
import { PlusIcon, PauseIcon, CloseIcon, LayersIcon } from './Icons';
import { Colors } from '../theme/colors';

interface MultiCartTabsBarProps {
  carts: ParkedCart[];
  activeCartId: string;
  onSelectCart: (cartId: string) => void;
  onAddNewCart: () => void;
  onCloseCart?: (cartId: string) => void;
  onOpenParkedModal: () => void;
  isDarkMode?: boolean;
}

export function MultiCartTabsBar({
  carts,
  activeCartId,
  onSelectCart,
  onAddNewCart,
  onCloseCart,
  onOpenParkedModal,
  isDarkMode = false,
}: MultiCartTabsBarProps) {
  const parkedCount = carts.filter((c) => c.id !== activeCartId && c.items.length > 0).length;
  const scrollViewRef = React.useRef<ScrollView>(null);

  React.useEffect(() => {
    const activeIndex = carts.findIndex((c) => c.id === activeCartId);
    if (activeIndex >= 0 && scrollViewRef.current) {
      const targetX = Math.max(0, 70 + activeIndex * 146 - 40);
      scrollViewRef.current.scrollTo({ x: targetX, animated: true });
    }
  }, [activeCartId, carts.length]);

  return (
    <View style={[styles.container, isDarkMode && { backgroundColor: '#0A0C10', borderBottomColor: '#2E3544' }]}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* All Parked Carts Drawer Launcher */}
        <TouchableOpacity
          style={[
            styles.parkedOverviewBtn,
            parkedCount > 0 && styles.parkedOverviewBtnActive,
            isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544' },
          ]}
          onPress={onOpenParkedModal}
          activeOpacity={0.8}
        >
          <LayersIcon size={14} color={parkedCount > 0 ? '#B45309' : (isDarkMode ? '#94A3B8' : Colors.muted)} strokeWidth={2.2} />
          <Text style={[
            styles.parkedOverviewText,
            parkedCount > 0 && styles.parkedOverviewTextActive,
            isDarkMode && { color: '#FFFFFF' },
          ]}>
            {parkedCount > 0 ? `${parkedCount} Parked` : 'Tabs'}
          </Text>
          {parkedCount > 0 && (
            <View style={styles.parkedDot} />
          )}
        </TouchableOpacity>

        {/* Separator Line */}
        <View style={[styles.divider, isDarkMode && { backgroundColor: '#2E3544' }]} />

        {/* List of Cart Tabs */}
        {carts.map((c) => {
          const isActive = c.id === activeCartId;
          const itemCount = c.items.reduce((sum, it) => sum + it.quantity, 0);
          const cartTotal = c.items.reduce((sum, it) => sum + it.product.sellingPrice * it.quantity, 0);

          return (
            <TouchableOpacity
              key={c.id}
              style={[
                styles.tabPill,
                isActive ? styles.tabPillActive : styles.tabPillInactive,
                isDarkMode && (isActive
                  ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                  : { backgroundColor: '#16181F', borderColor: '#2E3544' }),
              ]}
              onPress={() => onSelectCart(c.id)}
              activeOpacity={0.85}
            >
              {isActive && <View style={styles.activeIndicatorDot} />}

              <View style={styles.tabInfoCol}>
                <View style={styles.tabHeaderRow}>
                  <Text
                    style={[
                      styles.tabNameText,
                      isActive ? styles.tabNameTextActive : styles.tabNameTextInactive,
                      isDarkMode && (isActive ? { color: '#0F1115' } : { color: '#FFFFFF' }),
                    ]}
                    numberOfLines={1}
                  >
                    {c.name || 'Customer'}
                  </Text>
                  {c.customerNote ? (
                    <Text style={[styles.tabNoteTag, isDarkMode && { color: isActive ? '#475569' : '#94A3B8' }]} numberOfLines={1}>
                      · {c.customerNote}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.tabMetaRow}>
                  <Text
                    style={[
                      styles.tabMetaText,
                      isActive ? styles.tabMetaTextActive : styles.tabMetaTextInactive,
                      isDarkMode && (isActive ? { color: '#475569' } : { color: '#94A3B8' }),
                    ]}
                  >
                    {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    {itemCount > 0 ? ` · ₹${cartTotal.toFixed(0)}` : ''}
                  </Text>
                </View>
              </View>

              {/* Close Tab Button (only show if more than 1 cart exists) */}
              {carts.length > 1 && onCloseCart && (
                <TouchableOpacity
                  style={styles.closeTabBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    onCloseCart(c.id);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.7}
                >
                  <CloseIcon size={12} color={isActive ? (isDarkMode ? '#0F1115' : '#94A3B8') : '#94A3B8'} strokeWidth={2.4} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        })}

        {/* New Customer Cart Tab (+) */}
        <TouchableOpacity
          style={[styles.newTabBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544' }]}
          onPress={onAddNewCart}
          activeOpacity={0.8}
        >
          <View style={[styles.newTabIconWrapper, isDarkMode && { backgroundColor: '#2E3544' }]}>
            <PlusIcon size={12} color={isDarkMode ? '#FFFFFF' : '#000000'} strokeWidth={3} />
          </View>
          <Text style={[styles.newTabText, isDarkMode && { color: '#FFFFFF' }]}>New Customer</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 7,
  },
  scrollContent: {
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 7,
  },
  parkedOverviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  parkedOverviewBtnActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  parkedOverviewText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  parkedOverviewTextActive: {
    color: '#92400E',
  },
  parkedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D97706',
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 1,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    width: 140,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabPillActive: {
    backgroundColor: '#000000',
    borderColor: '#000000',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  tabPillInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  activeIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  tabInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  tabHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabNameText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  tabNameTextActive: {
    color: '#FFFFFF',
  },
  tabNameTextInactive: {
    color: '#1E293B',
  },
  tabNoteTag: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginLeft: 3,
    flexShrink: 1,
  },
  tabMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  tabMetaText: {
    fontSize: 10,
    fontWeight: '500',
  },
  tabMetaTextActive: {
    color: '#94A3B8',
  },
  tabMetaTextInactive: {
    color: '#64748B',
  },
  closeTabBtn: {
    padding: 2,
    marginLeft: 4,
    borderRadius: 6,
  },
  newTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  newTabIconWrapper: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
});
