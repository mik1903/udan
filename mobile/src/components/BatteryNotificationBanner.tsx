import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { batteryService, BatteryStatus } from '../services/batteryService';
import { AlertCircleIcon, CloseIcon, ZapIcon } from './Icons';
import { getThemeColors } from '../theme/colors';

interface BatteryNotificationBannerProps {
  status: BatteryStatus;
  isDarkMode?: boolean;
}

export function BatteryNotificationBanner({
  status,
  isDarkMode = false,
}: BatteryNotificationBannerProps) {
  const [localDismissedUntil, setLocalDismissedUntil] = useState<number>(status.bannerDismissedUntil || 0);
  const [showCriticalModal, setShowCriticalModal] = useState<boolean>(false);
  const theme = getThemeColors(isDarkMode);

  // Sync with singleton service dismissal state across tab remounts
  React.useEffect(() => {
    setLocalDismissedUntil(status.bannerDismissedUntil || 0);
  }, [status.bannerDismissedUntil]);

  // Auto trigger critical modal once when entering critical zone (if not already acknowledged)
  React.useEffect(() => {
    if (status.isCritical && !status.criticalPromptAcknowledged && !status.isCharging) {
      setShowCriticalModal(true);
    } else if (status.isCharging || !status.isCritical || status.criticalPromptAcknowledged) {
      setShowCriticalModal(false);
    }
  }, [status.isCritical, status.isCharging, status.criticalPromptAcknowledged]);

  const dismissedUntil = Math.max(localDismissedUntil, status.bannerDismissedUntil || 0);
  const isDismissed = Date.now() < dismissedUntil;

  const handleCloseBanner = () => {
    const until = Date.now() + 30 * 60 * 1000;
    setLocalDismissedUntil(until);
    batteryService.dismissBanner(30 * 60 * 1000);
  };

  const handleCloseModal = () => {
    setShowCriticalModal(false);
    batteryService.acknowledgeCriticalPrompt();
  };

  if (!status.isSupported || status.isCharging || (!status.isLow && !status.isCritical)) {
    return null;
  }

  const showBanner = !isDismissed;
  if (!showBanner && !showCriticalModal) {
    return null;
  }

  const isCritical = status.isCritical;
  const accentColor = isCritical ? theme.red : theme.amber;
  const badgeBg = isCritical ? theme.redBg : theme.amberBg;
  const badgeText = isCritical ? theme.redText : theme.amberText;
  const cardBorderColor = isCritical
    ? (isDarkMode ? 'rgba(239, 68, 68, 0.32)' : '#FECACA')
    : (isDarkMode ? 'rgba(245, 158, 11, 0.32)' : '#FDE68A');

  return (
    <>
      {showBanner && (
        <View
          style={[
            styles.container,
            {
              backgroundColor: theme.surface,
              borderColor: cardBorderColor,
            },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
            <AlertCircleIcon size={18} color={accentColor} strokeWidth={2.2} />
          </View>

          <View style={styles.textCol}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={1}>
                {isCritical ? 'Critical Battery' : 'Low Battery'}
              </Text>
              <View style={[styles.percentPill, { backgroundColor: badgeBg }]}>
                <Text style={[styles.percentPillText, { color: badgeText }]}>
                  {status.percentage}%
                </Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
              {isCritical
                ? 'Plug in charger now to prevent shutdown.'
                : 'Connect charger soon for uninterrupted billing.'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleCloseBanner}
            style={[styles.closeBtn, { backgroundColor: theme.surfaceRaised }]}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Close battery alert"
          >
            <CloseIcon size={14} color={theme.textSecondary} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      )}

      {/* Milo Neo-Fintech Critical Battery Modal */}
      <Modal
        visible={showCriticalModal}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={handleCloseModal}
              style={[styles.modalCloseIconBtn, { backgroundColor: theme.surfaceRaised }]}
              activeOpacity={0.75}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Close battery popup"
            >
              <CloseIcon size={15} color={theme.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>

            <View
              style={[
                styles.modalIconWrap,
                {
                  backgroundColor: theme.redBg,
                  borderColor: isDarkMode ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
                },
              ]}
            >
              <AlertCircleIcon size={28} color={theme.red} strokeWidth={2.2} />
            </View>

            <View style={[styles.modalStatusPill, { backgroundColor: theme.redBg }]}>
              <Text style={[styles.modalStatusText, { color: theme.redText }]}>
                BATTERY CRITICAL • {status.percentage}%
              </Text>
            </View>

            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
              Connect Your Charger
            </Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              Your device battery is dangerously low. Sudden shutdowns during billing or thermal receipt printing can interrupt active checkouts.
            </Text>

            <View
              style={[
                styles.tipsBox,
                {
                  backgroundColor: theme.surfaceRaised,
                  borderColor: theme.border,
                },
              ]}
            >
              <ZapIcon size={15} color={theme.amber} strokeWidth={2.2} />
              <Text style={[styles.tipsText, { color: theme.textSecondary }]}>
                Plug in power before printing slips or taking payments.
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, { backgroundColor: theme.primary }]}
                onPress={handleCloseModal}
                activeOpacity={0.85}
              >
                <Text style={[styles.modalConfirmText, { color: theme.primaryText }]}>
                  I Understand, Keep Billing
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  textCol: {
    flex: 1,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  percentPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  percentPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 19, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    position: 'relative',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 12,
  },
  modalCloseIconBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  modalIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  modalStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  tipsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    width: '100%',
    marginBottom: 20,
  },
  tipsText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  modalActions: {
    width: '100%',
  },
  modalConfirmBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});
