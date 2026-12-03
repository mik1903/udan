import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product, Organization } from '../types';
import { CloseIcon, AlertCircleIcon, PlusIcon, MinusIcon, CheckCircleIcon } from './Icons';
import { Colors } from '../theme/colors';
import { formatQuantityWithUnit } from '../utils/unitHelper';

const RESTOCK_CONFIG_KEY = '@udan_restock_reminder_config';

interface RestockReminderModalProps {
  visible: boolean;
  products: Product[];
  organization?: Organization | null;
  isDarkMode?: boolean;
  onClose: () => void;
  onRestockProduct: (product: Product, quantity: number) => Promise<void>;
  onBatchRestock?: (items: Array<{ product: Product; quantity: number }>) => Promise<void>;
}

export function RestockReminderModal({
  visible,
  products,
  organization,
  isDarkMode = false,
  onClose,
  onRestockProduct,
  onBatchRestock,
}: RestockReminderModalProps) {
  const [restockQuantities, setRestockQuantities] = useState<Record<string, number>>({});
  const [dailyClosingReminder, setDailyClosingReminder] = useState<boolean>(true);
  const [outOfStockAlert, setOutOfStockAlert] = useState<boolean>(true);
  const [isRestockingAll, setIsRestockingAll] = useState<boolean>(false);

  // Filter products needing restock
  const lowStockItems = products.filter(
    (p) => p.currentStock <= (p.lowStockThreshold || 5)
  );

  useEffect(() => {
    if (visible) {
      // Default restock target: difference to maxStock or 20 units
      const initial: Record<string, number> = {};
      lowStockItems.forEach((p) => {
        const threshold = p.lowStockThreshold || 5;
        const target = p.maxStock && p.maxStock > p.currentStock
          ? p.maxStock - p.currentStock
          : Math.max(10, threshold * 3);
        initial[p.id] = Math.round(target);
      });
      setRestockQuantities(initial);

      // Load reminder config
      AsyncStorage.getItem(RESTOCK_CONFIG_KEY)
        .then((res) => {
          if (res) {
            const parsed = JSON.parse(res);
            if (parsed.dailyClosingReminder !== undefined) {
              setDailyClosingReminder(parsed.dailyClosingReminder);
            }
            if (parsed.outOfStockAlert !== undefined) {
              setOutOfStockAlert(parsed.outOfStockAlert);
            }
          }
        })
        .catch(() => {});
    }
  }, [visible, products]);

  const saveConfig = (key: string, val: boolean) => {
    const updated = {
      dailyClosingReminder: key === 'dailyClosing' ? val : dailyClosingReminder,
      outOfStockAlert: key === 'outOfStock' ? val : outOfStockAlert,
    };
    AsyncStorage.setItem(RESTOCK_CONFIG_KEY, JSON.stringify(updated)).catch(() => {});
  };

  const handleAdjustQty = (productId: string, delta: number) => {
    setRestockQuantities((prev) => {
      const curr = prev[productId] || 10;
      const next = Math.max(1, curr + delta);
      return { ...prev, [productId]: next };
    });
  };

  const handleGenerateWhatsAppMessage = async () => {
    const storeName = organization?.name || 'My Store';
    const dateStr = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    let message = `📦 *PURCHASE ORDER & RESTOCK REQUEST*\n`;
    message += `🏬 *Store:* ${storeName}\n`;
    message += `📅 *Date:* ${dateStr}\n`;
    message += `--------------------------------\n`;

    lowStockItems.forEach((item, index) => {
      const orderQty = restockQuantities[item.id] || 10;
      const statusText = item.currentStock <= 0 ? 'OUT OF STOCK' : `Stock: ${formatQuantityWithUnit(item.currentStock, item.unit)}`;
      message += `${index + 1}. *${item.name}*\n`;
      message += `   👉 Order: *${orderQty} ${item.unit || 'units'}* (${statusText})\n`;
    });

    message += `--------------------------------\n`;
    message += `Total Items: ${lowStockItems.length}\n`;
    message += `Please confirm dispatch schedule. Thank you! 🙏\n`;
    message += `_Sent via Udan for Sales_`;

    const encoded = encodeURIComponent(message);
    const whatsappUrl = `whatsapp://send?text=${encoded}`;

    try {
      const supported = await Linking.canOpenURL(whatsappUrl);
      if (supported) {
        await Linking.openURL(whatsappUrl);
      } else {
        await Share.share({
          message,
          title: `Restock Order - ${storeName}`,
        });
      }
    } catch {
      await Share.share({
        message,
        title: `Restock Order - ${storeName}`,
      });
    }
  };

  const handleRestockAll = async () => {
    if (lowStockItems.length === 0 || isRestockingAll) return;
    setIsRestockingAll(true);
    try {
      if (onBatchRestock) {
        const payload = lowStockItems.map((p) => ({
          product: p,
          quantity: restockQuantities[p.id] || 10,
        }));
        await onBatchRestock(payload);
      } else {
        for (const item of lowStockItems) {
          const qty = restockQuantities[item.id] || 10;
          await onRestockProduct(item, qty);
        }
      }
      onClose();
    } catch (err: any) {
      Alert.alert('Restock Error', err?.message || 'Could not complete restock.');
    } finally {
      setIsRestockingAll(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, isDarkMode && { backgroundColor: '#13151D', borderColor: '#262A38' }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconWrap, isDarkMode && { backgroundColor: '#2D2012' }]}>
                <AlertCircleIcon size={18} color="#F59E0B" />
              </View>
              <View>
                <Text style={[styles.title, isDarkMode && { color: '#FFFFFF' }]}>
                  Restock & Supplier Orders
                </Text>
                <Text style={[styles.subtitle, isDarkMode && { color: '#94A3B8' }]}>
                  {lowStockItems.length} item{lowStockItems.length === 1 ? '' : 's'} need replenishment
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <CloseIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Quick Alert Banner */}
          <View style={[styles.banner, isDarkMode && { backgroundColor: '#1E2433', borderColor: '#2B3448' }]}>
            <Text style={[styles.bannerText, isDarkMode && { color: '#93C5FD' }]}>
              💡 Tip: Generate a formatted purchase order ready to send to your wholesale supplier via WhatsApp in 1 tap.
            </Text>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {lowStockItems.length === 0 ? (
              <View style={styles.emptyState}>
                <CheckCircleIcon size={44} color="#10B981" />
                <Text style={[styles.emptyTitle, isDarkMode && { color: '#FFFFFF' }]}>All Stock Healthy</Text>
                <Text style={[styles.emptySub, isDarkMode && { color: '#94A3B8' }]}>
                  None of your products are currently below their reorder threshold.
                </Text>
              </View>
            ) : (
              lowStockItems.map((item) => {
                const orderQty = restockQuantities[item.id] || 10;
                const isOut = item.currentStock <= 0;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.itemRow,
                      isDarkMode && { backgroundColor: '#1A1D27', borderColor: '#2E3447' },
                    ]}
                  >
                    <View style={styles.itemInfo}>
                      <Text style={[styles.itemName, isDarkMode && { color: '#FFFFFF' }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={styles.itemMetaRow}>
                        <View
                          style={[
                            styles.stockStatusBadge,
                            { backgroundColor: isOut ? '#FEE2E2' : '#FEF3C7' },
                            isDarkMode && { backgroundColor: isOut ? '#3B1818' : '#3B2F18' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.stockStatusText,
                              { color: isOut ? '#DC2626' : '#D97706' },
                              isDarkMode && { color: isOut ? '#FCA5A5' : '#FDE68A' },
                            ]}
                          >
                            {isOut ? 'Out of Stock' : `${formatQuantityWithUnit(item.currentStock, item.unit)} left`}
                          </Text>
                        </View>
                        <Text style={[styles.thresholdHint, isDarkMode && { color: '#64748B' }]}>
                          Min: {formatQuantityWithUnit(item.lowStockThreshold || 5, item.unit)}
                        </Text>
                      </View>
                    </View>

                    {/* Quantity Stepper */}
                    <View style={styles.stepperContainer}>
                      <Text style={[styles.orderQtyLabel, isDarkMode && { color: '#94A3B8' }]}>Order Qty</Text>
                      <View style={[styles.stepper, isDarkMode && { backgroundColor: '#111319', borderColor: '#333A4E' }]}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => handleAdjustQty(item.id, -5)}
                        >
                          <MinusIcon size={12} color={isDarkMode ? '#FFFFFF' : '#0F172A'} />
                        </TouchableOpacity>

                        <Text style={[styles.stepVal, isDarkMode && { color: '#FFFFFF' }]}>
                          +{orderQty}
                        </Text>

                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => handleAdjustQty(item.id, +5)}
                        >
                          <PlusIcon size={12} color={isDarkMode ? '#FFFFFF' : '#0F172A'} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}

            {/* Automated Reminders Config Section */}
            <View style={[styles.configBox, isDarkMode && { backgroundColor: '#181C26', borderColor: '#2B3245' }]}>
              <Text style={[styles.configTitle, isDarkMode && { color: '#E2E8F0' }]}>
                AUTOMATED REMINDER SETTINGS
              </Text>

              <TouchableOpacity
                style={styles.toggleRow}
                onPress={() => {
                  const n = !dailyClosingReminder;
                  setDailyClosingReminder(n);
                  saveConfig('dailyClosing', n);
                }}
              >
                <View style={[styles.checkbox, dailyClosingReminder && styles.checkboxActive]}>
                  {dailyClosingReminder && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleLabel, isDarkMode && { color: '#FFFFFF' }]}>
                    Daily Evening Restock Check (8:00 PM)
                  </Text>
                  <Text style={[styles.toggleSub, isDarkMode && { color: '#64748B' }]}>
                    Summarize products that dipped below min threshold during today's sales.
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.toggleRow}
                onPress={() => {
                  const n = !outOfStockAlert;
                  setOutOfStockAlert(n);
                  saveConfig('outOfStock', n);
                }}
              >
                <View style={[styles.checkbox, outOfStockAlert && styles.checkboxActive]}>
                  {outOfStockAlert && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleLabel, isDarkMode && { color: '#FFFFFF' }]}>
                    Instant Out-of-Stock Alert during Billing
                  </Text>
                  <Text style={[styles.toggleSub, isDarkMode && { color: '#64748B' }]}>
                    Notify immediately when the last available unit of an item is sold.
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          {lowStockItems.length > 0 && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.whatsappBtn, isDarkMode && { backgroundColor: '#059669' }]}
                onPress={handleGenerateWhatsAppMessage}
                activeOpacity={0.85}
              >
                <Text style={styles.whatsappBtnText}>📲 Send WhatsApp Order</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.restockAllBtn, isDarkMode && { backgroundColor: '#3B82F6' }]}
                onPress={handleRestockAll}
                disabled={isRestockingAll}
                activeOpacity={0.85}
              >
                <Text style={styles.restockAllBtnText}>
                  {isRestockingAll ? 'Updating...' : '⚡ Quick Restock All'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  banner: {
    backgroundColor: '#EFF6FF',
    marginHorizontal: 20,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 11.5,
    color: '#1E40AF',
    lineHeight: 16,
  },
  list: {
    paddingHorizontal: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 260,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  itemInfo: {
    flex: 1,
    marginRight: 12,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stockStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  thresholdHint: {
    fontSize: 10,
    color: '#64748B',
  },
  stepperContainer: {
    alignItems: 'flex-end',
  },
  orderQtyLabel: {
    fontSize: 9.5,
    color: '#64748B',
    marginBottom: 3,
    fontWeight: '600',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  stepVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    minWidth: 32,
    textAlign: 'center',
  },
  configBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 10,
    marginBottom: 16,
  },
  configTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#64748B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  toggleSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  whatsappBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  whatsappBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  restockAllBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  restockAllBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
