import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { SmsQuotaSnapshot } from '../types';
import { AlertCircleIcon, CloseIcon } from './Icons';

interface SmsQuotaBannerProps {
  quota: SmsQuotaSnapshot | null;
  enabled: boolean;
  isDarkMode?: boolean;
  onOpenSettings: () => void;
  onPauseToday: () => void;
  onResumeToday: () => void;
  onDismissLowAlert: () => void;
}

export function SmsQuotaBanner({
  quota,
  enabled,
  isDarkMode = false,
  onOpenSettings,
  onPauseToday,
  onResumeToday,
  onDismissLowAlert,
}: SmsQuotaBannerProps) {
  if (Platform.OS !== 'android' || !enabled || !quota) return null;

  const showPaused = quota.isPausedToday;
  const showAlert = !showPaused && (quota.isExhausted || (quota.isLow && !quota.isLowAlertDismissedToday));
  if (!showPaused && !showAlert) return null;

  const isExhausted = quota.isExhausted && !showPaused;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onOpenSettings}
      style={[
        styles.banner,
        isExhausted
          ? isDarkMode
            ? styles.bannerRedDark
            : styles.bannerRed
          : isDarkMode
            ? styles.bannerAmberDark
            : styles.bannerAmber,
      ]}
    >
      <View style={styles.leftRow}>
        <AlertCircleIcon size={15} color={isExhausted ? '#EF4444' : '#D97706'} />
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.title,
              { color: isExhausted ? (isDarkMode ? '#FCA5A5' : '#991B1B') : isDarkMode ? '#FDE68A' : '#92400E' },
            ]}
            numberOfLines={1}
          >
            {showPaused
              ? 'Auto SIM SMS paused for today'
              : isExhausted
                ? `SMS plan finished (0/${quota.limit} left)`
                : `Low SIM SMS: ${quota.remaining}/${quota.limit} left (${quota.planName})`}
          </Text>
          <Text
            style={[
              styles.sub,
              { color: isExhausted ? (isDarkMode ? '#FECACA' : '#B91C1C') : isDarkMode ? '#FCD34D' : '#B45309' },
            ]}
            numberOfLines={1}
          >
            {showPaused
              ? 'Resumes automatically tomorrow · Manual WhatsApp still active'
              : 'Tap "Disable Today" to stop auto-SMS until tomorrow'}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        {showPaused ? (
          <TouchableOpacity
            style={styles.resumeBtn}
            onPress={(e) => {
              e.stopPropagation();
              onResumeToday();
            }}
          >
            <Text style={styles.resumeBtnText}>Resume</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.disableBtn, isExhausted && { backgroundColor: '#DC2626' }]}
              onPress={(e) => {
                e.stopPropagation();
                onPauseToday();
              }}
            >
              <Text style={styles.disableBtnText}>Disable Today</Text>
            </TouchableOpacity>
            {!isExhausted && (
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  onDismissLowAlert();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={13} color={isDarkMode ? '#FDE68A' : '#92400E'} />
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 14,
    marginTop: 6,
    marginBottom: 2,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  bannerAmber: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  bannerAmberDark: {
    backgroundColor: '#291E0F',
    borderColor: '#78350F',
  },
  bannerRed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  bannerRedDark: {
    backgroundColor: '#2A1418',
    borderColor: '#7F1D1D',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  sub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  disableBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  disableBtnText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  resumeBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  resumeBtnText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 3,
  },
});
