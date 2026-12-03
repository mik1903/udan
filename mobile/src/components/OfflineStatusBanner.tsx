import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { OfflineState, offlineSyncService } from '../services/offlineSyncService';
import { Colors } from '../theme/colors';

interface OfflineStatusBannerProps {
  offlineState: OfflineState;
  onSyncComplete?: (syncedOrders: number) => void;
  isDarkMode?: boolean;
}

export function OfflineStatusBanner({
  offlineState,
  onSyncComplete,
  isDarkMode = false,
}: OfflineStatusBannerProps) {
  const [isManualSyncing, setIsManualSyncing] = useState<boolean>(false);

  // If online and no pending transactions, don't show the banner
  if (offlineState.isOnline && offlineState.pendingCount === 0 && !offlineState.isSyncing) {
    return null;
  }

  const handleSyncNow = async () => {
    if (isManualSyncing) return;
    setIsManualSyncing(true);
    try {
      const res = await offlineSyncService.syncQueue();
      if (res.syncedOrders > 0 && onSyncComplete) {
        onSyncComplete(res.syncedOrders);
      }
    } finally {
      setIsManualSyncing(false);
    }
  };

  const isSyncing = offlineState.isSyncing || isManualSyncing;
  const isOffline = !offlineState.isOnline;

  const bgStyle = isOffline
    ? isDarkMode ? '#2D2012' : '#FFFBEB'
    : isDarkMode ? '#172234' : '#EFF6FF';

  const borderStyle = isOffline
    ? isDarkMode ? '#78350F' : '#FDE68A'
    : isDarkMode ? '#1E3A8A' : '#BFDBFE';

  const textStyle = isOffline
    ? isDarkMode ? '#FDE68A' : '#92400E'
    : isDarkMode ? '#93C5FD' : '#1E40AF';

  const subTextStyle = isOffline
    ? isDarkMode ? '#FCD34D' : '#B45309'
    : isDarkMode ? '#60A5FA' : '#3B82F6';

  return (
    <View style={[styles.container, { backgroundColor: bgStyle, borderColor: borderStyle }]}>
      <View style={styles.textContainer}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: textStyle }]}>
            {isOffline
              ? '⚡ Working Offline'
              : `🔄 ${offlineState.pendingCount} Offline Sale${offlineState.pendingCount > 1 ? 's' : ''} Ready`}
          </Text>
          {offlineState.pendingCount > 0 && (
            <View
              style={[
                styles.badge,
                { backgroundColor: isOffline ? '#D97706' : '#2563EB' },
              ]}
            >
              <Text style={styles.badgeText}>{offlineState.pendingCount}</Text>
            </View>
          )}
        </View>

        <Text style={[styles.subtitle, { color: subTextStyle }]} numberOfLines={1}>
          {isOffline
            ? 'Billing & stock changes work locally. Will sync automatically.'
            : 'Internet restored. Sync to update cloud database.'}
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.syncBtn,
          isDarkMode && { backgroundColor: isOffline ? '#78350F' : '#1E3A8A' },
          isSyncing && { opacity: 0.7 },
        ]}
        onPress={handleSyncNow}
        disabled={isSyncing}
        activeOpacity={0.8}
      >
        {isSyncing ? (
          <ActivityIndicator size="small" color={isDarkMode ? '#FFFFFF' : Colors.black} />
        ) : (
          <Text style={[styles.syncBtnText, isDarkMode && { color: '#FFFFFF' }]}>
            {isOffline ? 'Check & Sync' : 'Sync Now'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    marginRight: 6,
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 10,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
  },
  syncBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
});
