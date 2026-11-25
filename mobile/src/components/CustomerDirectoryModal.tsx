import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Clipboard,
  Platform,
} from 'react-native';
import {
  CloseIcon,
  SearchIcon,
  WhatsAppIcon,
  UserIcon,
  SparklesIcon,
  ShareIcon,
  CheckCircleIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { WhatsAppService, CustomerContact } from '../services/whatsappService';

interface CustomerDirectoryModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  organization?: any | null;
  onClose: () => void;
  onSelectCustomer?: (customer: CustomerContact) => void;
}

export function CustomerDirectoryModal({
  visible,
  isDarkMode = false,
  organization,
  onClose,
  onSelectCustomer,
}: CustomerDirectoryModalProps) {
  const [customers, setCustomers] = useState<CustomerContact[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  useEffect(() => {
    if (visible) {
      loadList();
    }
  }, [visible]);

  const loadList = async () => {
    const list = await WhatsAppService.loadCustomers();
    setCustomers(list);
  };

  const filtered = customers.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return c.phone.includes(q) || (c.name && c.name.toLowerCase().includes(q));
  });

  const totalRevenue = customers.reduce((acc, c) => acc + (c.totalSpent || 0), 0);

  const handleCopyBroadcast = () => {
    if (customers.length === 0) {
      Alert.alert('No Customers Yet', 'Send digital invoices on WhatsApp to build your directory.');
      return;
    }
    const text = WhatsAppService.exportBroadcastList(customers);
    Clipboard.setString(text);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  const handleSendGreeting = (c: CustomerContact) => {
    const storeName = organization?.businessName || organization?.name || 'Our Store';
    const greeting = `🎉 *Special Festive Offer from ${storeName.toUpperCase()}!*

Namaste ${c.name ? c.name : ''}!
Thank you for being our valued customer. We are celebrating with exclusive festival discounts just for you!

🛍️ Visit us today & get special offers on your favorite items.
📍 ${organization?.address || 'Visit us in-store'}

_We look forward to serving you!_`;

    WhatsAppService.sendMessage(c.phone, greeting);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetContent}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Customer Phone Directory</Text>
              <Text style={styles.subTitle}>
                {customers.length} {customers.length === 1 ? 'customer' : 'customers'} saved for festival promotions
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Business Directory Analytics Strip */}
          <View style={styles.statsStrip}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{customers.length}</Text>
              <Text style={styles.statLabel}>Total Contacts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>₹{totalRevenue.toFixed(0)}</Text>
              <Text style={styles.statLabel}>Directory Spend</Text>
            </View>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={[styles.broadcastBtn, copiedNotice && styles.broadcastBtnCopied]}
              onPress={handleCopyBroadcast}
              activeOpacity={0.8}
            >
              {copiedNotice ? (
                <CheckCircleIcon size={14} color="#059669" />
              ) : (
                <ShareIcon size={14} color={isDark ? "#FFFFFF" : "#000000"} />
              )}
              <Text style={[styles.broadcastBtnText, copiedNotice && styles.broadcastBtnTextCopied]}>
                {copiedNotice ? 'Copied List!' : 'Export List'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Search Box */}
          <View style={styles.searchBox}>
            <SearchIcon size={16} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by phone number or customer name..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Customers List */}
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.phone}
            contentContainerStyle={styles.listContainer}
            renderItem={({ item }) => {
              const clean = item.phone.startsWith('91') && item.phone.length === 12
                ? item.phone.slice(2)
                : item.phone;
              const initial = item.name ? item.name.charAt(0).toUpperCase() : 'C';

              return (
                <View style={styles.customerCard}>
                  <View style={styles.avatarWrap}>
                    <Text style={styles.avatarText}>{initial}</Text>
                  </View>

                  <View style={styles.customerDetails}>
                    <View style={styles.nameRow}>
                      <Text style={styles.customerName}>
                        {item.name ? item.name : `+91 ${clean}`}
                      </Text>
                      {item.name ? <Text style={styles.customerPhone}>+91 {clean}</Text> : null}
                    </View>
                    <Text style={styles.spendMeta}>
                      ₹{item.totalSpent.toFixed(2)} spent • {item.visitCount}{' '}
                      {item.visitCount === 1 ? 'visit' : 'visits'}
                    </Text>
                  </View>

                  {/* Actions */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.greetingBtn}
                      onPress={() => handleSendGreeting(item)}
                      activeOpacity={0.8}
                    >
                      <WhatsAppIcon size={14} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.greetingBtnText}>Offer</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <SparklesIcon size={32} color="#D97706" />
                </View>
                <Text style={styles.emptyTitle}>
                  {searchQuery ? 'No Customers Match Search' : 'No Customers Saved Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {searchQuery
                    ? 'Try searching with a different name or 10-digit number.'
                    : 'When you tap "Send on WhatsApp" after billing a customer, their number is automatically saved here so you can broadcast festival greetings and special discounts.'}
                </Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
}

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContent: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: Platform.OS === 'android' ? '82%' : '85%',
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#F1F5F9',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  subTitle: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statNum: {
    fontSize: 16,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: isDark ? '#2E3544' : '#CBD5E1',
  },
  broadcastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#CBD5E1',
    gap: 6,
  },
  broadcastBtnCopied: {
    backgroundColor: isDark ? '#14291F' : '#ECFDF5',
    borderColor: isDark ? '#065F46' : '#A7F3D0',
  },
  broadcastBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  broadcastBtnTextCopied: {
    color: '#059669',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: isDark ? '#FFFFFF' : '#000000',
    paddingVertical: 0,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  avatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  customerDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'column',
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#000000',
  },
  customerPhone: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  spendMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
    marginTop: 3,
  },
  cardActions: {
    marginLeft: 8,
  },
  greetingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#25D366',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  greetingBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 48,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(217, 119, 6, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#000000',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    color: isDark ? '#94A3B8' : '#64748B',
    lineHeight: 18,
    textAlign: 'center',
  },
  });
}
