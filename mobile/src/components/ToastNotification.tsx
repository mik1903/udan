import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { CheckCircleIcon, AlertCircleIcon, ShieldCheckIcon, CloseIcon, UndoIcon } from './Icons';
import { Colors } from '../theme/colors';

export interface ToastConfig {
  id: string;
  type: 'SUCCESS' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  duration?: number;
  action?: {
    label?: string;
    onPress: () => void | Promise<void>;
  };
}

interface ToastNotificationProps {
  toast: ToastConfig | null;
  onDismiss: () => void;
}

export function ToastNotification({ toast, onDismiss }: ToastNotificationProps) {
  const slideAnim = useRef(new Animated.Value(-120)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (toast) {
      slideAnim.setValue(-120);
      progressAnim.setValue(1);

      // Slide in
      Animated.spring(slideAnim, {
        toValue: 0,
        damping: 14,
        mass: 0.8,
        stiffness: 120,
        useNativeDriver: true,
      }).start();

      // Progress bar & auto dismiss
      const duration = toast.duration || (toast.action ? 6000 : 4200);
      Animated.timing(progressAnim, {
        toValue: 0,
        duration,
        useNativeDriver: false,
      }).start();

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        handleDismiss();
      }, duration);

      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }
  }, [toast]);

  function handleDismiss() {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.timing(slideAnim, {
      toValue: -140,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      onDismiss();
    });
  }

  async function handleAction() {
    if (toast?.action) {
      const actionFn = toast.action.onPress;
      handleDismiss();
      try {
        await actionFn();
      } catch (e) {
        console.error('Error executing toast action:', e);
      }
    }
  }

  if (!toast) return null;

  const isSuccess = toast.type === 'SUCCESS';
  const isWarning = toast.type === 'WARNING';

  const accentColor = isSuccess ? Colors.gold : isWarning ? Colors.amber : Colors.gold;
  const bgColor = Colors.onyx;

  return (
    <SafeAreaView pointerEvents="box-none" style={styles.safeContainer}>
      <Animated.View
        style={[
          styles.toastCard,
          {
            backgroundColor: bgColor,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.contentRow}>
          <View style={[styles.iconContainer, { backgroundColor: isSuccess ? Colors.goldBg : 'rgba(234, 179, 8, 0.15)' }]}>
            {isSuccess ? (
              <CheckCircleIcon size={20} color={accentColor} />
            ) : isWarning ? (
              <AlertCircleIcon size={20} color={accentColor} />
            ) : (
              <ShieldCheckIcon size={20} color={accentColor} />
            )}
          </View>

          <View style={styles.textContainer}>
            <Text style={styles.titleText}>{toast.title}</Text>
            <Text style={styles.messageText} numberOfLines={2}>
              {toast.message}
            </Text>
          </View>

          {toast.action && (
            <TouchableOpacity
              style={styles.undoBtn}
              onPress={handleAction}
              activeOpacity={0.8}
            >
              <UndoIcon size={12} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.undoBtnText}>{toast.action.label || 'Undo'}</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleDismiss}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <CloseIcon size={14} color={Colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Subtle timer progress bar in Bullion Gold */}
        <View style={styles.progressBarBg}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                backgroundColor: accentColor,
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 44 : (StatusBar.currentHeight || 28) + 10,
    left: 0,
    right: 0,
    zIndex: 99999,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  toastCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
    overflow: 'hidden',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  titleText: {
    color: Colors.ivory,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  messageText: {
    color: Colors.muted,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.black,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    marginLeft: 8,
    marginRight: 4,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  undoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  closeBtn: {
    padding: 6,
    marginLeft: 4,
  },
  progressBarBg: {
    height: 2.5,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
  },
});
