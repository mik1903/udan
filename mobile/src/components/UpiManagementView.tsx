import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { UpiAccount } from '../types';
import { PlusIcon, RefreshIcon, CheckIcon, QrCodeIcon, EditIcon, TrashIcon } from './Icons';
import { Colors } from '../theme/colors';

interface UpiManagementViewProps {
  upiAccounts: UpiAccount[];
  selectedUpiId: string;
  onSelectUpiId: (id: string) => void;
  onOpenAddUpi: () => void;
  onOpenEditUpi: (account: UpiAccount) => void;
  onDeleteUpi: (id: string, vpa: string) => void;
  onResetDailyVolumes: () => void;
  isDarkMode?: boolean;
}

export function UpiManagementView({
  upiAccounts,
  selectedUpiId,
  onSelectUpiId,
  onOpenAddUpi,
  onOpenEditUpi,
  onDeleteUpi,
  onResetDailyVolumes,
  isDarkMode = false,
}: UpiManagementViewProps) {
  const isDark = !!isDarkMode;
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const totalStoreReceived = upiAccounts.reduce(
    (sum, a) => sum + (a.currentDayReceived || 0),
    0
  );

  return (
    <View style={styles.card}>
      {/* Section Header matching Profile Design */}
      <View style={styles.sectionHeader}>
        <View style={styles.headerTitleRow}>
          <QrCodeIcon size={18} color={isDark ? '#FFFFFF' : Colors.black} />
          <Text style={styles.sectionTitle}>UPI Routing & Limits</Text>
        </View>

        <View style={styles.headerBtnGroup}>
          <TouchableOpacity
            style={styles.addUpiBtn}
            onPress={onOpenAddUpi}
            activeOpacity={0.85}
          >
            <PlusIcon size={12} color={isDark ? '#0F1115' : '#FFFFFF'} strokeWidth={2.8} />
            <Text style={styles.addUpiBtnText}>Add UPI</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.resetBtn}
            onPress={onResetDailyVolumes}
            activeOpacity={0.85}
          >
            <RefreshIcon size={13} color={isDark ? '#FFFFFF' : Colors.black} />
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionSubtitle}>
        Manage multi-VPA settlement endpoints and daily threshold routing
      </Text>

      {/* Aggregate Overview Box */}
      <View style={styles.overviewBox}>
        <View>
          <Text style={styles.overviewLabel}>TODAY'S TOTAL UPI VOLUME</Text>
          <Text style={styles.overviewAmount}>₹{totalStoreReceived.toFixed(2)}</Text>
        </View>
        <View style={styles.activeVpaTag}>
          <QrCodeIcon size={13} color={isDark ? '#FFFFFF' : Colors.black} />
          <Text style={styles.activeVpaCount}>{upiAccounts.length} VPAs Active</Text>
        </View>
      </View>

      {/* Accounts List */}
      <View style={styles.accountsList}>
        {upiAccounts.map((item) => {
          const isSelected = selectedUpiId === item.id;
          const isOverLimit = item.currentDayReceived >= (item.dailyCap || 50000);
          const percentUsed = Math.min(
            100,
            Math.round((item.currentDayReceived / (item.dailyCap || 50000)) * 100)
          );

          return (
            <View
              key={item.id}
              style={[
                styles.accountCard,
                isSelected && styles.accountCardSelected,
                isOverLimit && styles.accountCardWarning,
              ]}
            >
              {/* Top Row: VPA, Default badge, and Edit/Delete buttons */}
              <View style={styles.cardTopRow}>
                <View style={styles.vpaInfo}>
                  <View style={styles.vpaTitleRow}>
                    <Text style={styles.vpaText}>{item.upiId}</Text>
                    {item.isDefault && (
                      <View style={styles.defaultPill}>
                        <Text style={styles.defaultPillText}>DEFAULT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.bankName}>
                    {item.payeeName} • {item.bankName || 'Current Account'}
                  </Text>
                </View>

                <View style={styles.cardActionGroup}>
                  <TouchableOpacity
                    style={styles.cardIconBtn}
                    onPress={() => onOpenEditUpi(item)}
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <EditIcon size={14} color={isDark ? '#FFFFFF' : Colors.black} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardIconBtn}
                    onPress={() => onDeleteUpi(item.id, item.upiId)}
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <TrashIcon size={14} color={Colors.red} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Threshold Meter Bar */}
              <View style={styles.meterContainer}>
                <View style={styles.meterBg}>
                  <View
                    style={[
                      styles.meterFill,
                      { width: `${percentUsed}%` },
                      isOverLimit && styles.meterFillWarning,
                    ]}
                  />
                </View>
              </View>

              <View style={styles.statsRow}>
                <Text style={styles.statsText}>
                  Collected Today: <Text style={styles.boldText}>₹{item.currentDayReceived.toFixed(2)}</Text>
                </Text>
                <Text style={styles.statsText}>Cap: ₹{item.dailyCap.toFixed(0)}</Text>
              </View>

              {/* Select for Customer QR Button */}
              <TouchableOpacity
                style={[
                  styles.selectBtn,
                  isSelected && styles.selectBtnSelected,
                ]}
                onPress={() => onSelectUpiId(item.id)}
                activeOpacity={0.85}
              >
                {isSelected ? (
                  <>
                    <CheckIcon size={13} color={isDark ? '#0F1115' : '#FFFFFF'} strokeWidth={2.8} />
                    <Text style={styles.selectBtnTextSelected}>
                      Active for Customer Billing QR
                    </Text>
                  </>
                ) : (
                  <Text style={styles.selectBtnText}>Select for Customer QR</Text>
                )}
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (isDark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#ECEFF2',
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
      marginBottom: 14,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#20232B' : '#F1F3F5',
      marginBottom: 6,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : Colors.black,
      letterSpacing: -0.2,
    },
    sectionSubtitle: {
      fontSize: 11,
      color: isDark ? '#94A3B8' : Colors.muted,
      lineHeight: 15,
      marginBottom: 12,
    },
    headerBtnGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    addUpiBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#FFFFFF' : Colors.black,
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 10,
      gap: 4,
    },
    addUpiBtnText: {
      color: isDark ? '#0F1115' : '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },
    resetBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: isDark ? '#20232B' : '#F1F3F5',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
      justifyContent: 'center',
      alignItems: 'center',
    },
    overviewBox: {
      backgroundColor: isDark ? '#20232B' : '#F8F9FA',
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    overviewLabel: {
      fontSize: 9.5,
      fontWeight: '700',
      color: isDark ? '#94A3B8' : Colors.muted,
      letterSpacing: 0.5,
      marginBottom: 2,
    },
    overviewAmount: {
      fontSize: 20,
      fontWeight: '900',
      color: isDark ? '#FFFFFF' : Colors.black,
      letterSpacing: -0.5,
    },
    activeVpaTag: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 10,
      gap: 5,
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
    },
    activeVpaCount: {
      fontSize: 10.5,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : Colors.black,
    },
    accountsList: {
      gap: 10,
    },
    accountCard: {
      backgroundColor: isDark ? '#20232B' : '#F8F9FA',
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
    },
    accountCardSelected: {
      borderColor: isDark ? '#FFFFFF' : Colors.black,
      borderWidth: 1.5,
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    },
    accountCardWarning: {
      borderColor: Colors.red,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 8,
    },
    vpaInfo: {
      flex: 1,
      paddingRight: 8,
    },
    vpaTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 2,
    },
    vpaText: {
      fontSize: 14,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : Colors.black,
      letterSpacing: -0.2,
    },
    defaultPill: {
      backgroundColor: isDark ? '#2A2E39' : '#E5E7EB',
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 5,
    },
    defaultPillText: {
      fontSize: 9,
      fontWeight: '800',
      color: isDark ? '#CBD5E1' : '#4B5563',
      letterSpacing: 0.5,
    },
    bankName: {
      fontSize: 11,
      color: isDark ? '#94A3B8' : Colors.muted,
    },
    cardActionGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    cardIconBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: isDark ? '#16181F' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
      justifyContent: 'center',
      alignItems: 'center',
    },
    meterContainer: {
      marginBottom: 6,
    },
    meterBg: {
      height: 5,
      backgroundColor: isDark ? '#2A2E39' : '#E5E7EB',
      borderRadius: 3,
      overflow: 'hidden',
    },
    meterFill: {
      height: '100%',
      backgroundColor: isDark ? '#FFFFFF' : Colors.black,
      borderRadius: 3,
    },
    meterFillWarning: {
      backgroundColor: Colors.red,
    },
    statsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    statsText: {
      fontSize: 10.5,
      color: isDark ? '#94A3B8' : Colors.muted,
    },
    boldText: {
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : Colors.black,
    },
    selectBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? '#20232B' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#2A2E39' : '#E5E7EB',
      paddingVertical: 8,
      borderRadius: 10,
      gap: 6,
    },
    selectBtnSelected: {
      backgroundColor: isDark ? '#FFFFFF' : Colors.black,
      borderColor: isDark ? '#FFFFFF' : Colors.black,
    },
    selectBtnText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : Colors.black,
    },
    selectBtnTextSelected: {
      fontSize: 11.5,
      fontWeight: '800',
      color: isDark ? '#0F1115' : '#FFFFFF',
    },
  });
