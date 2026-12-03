import type { BatteryState } from 'expo-battery';

// Safe dynamic require for expo-battery so the app does not crash when native module is absent (e.g. simulator)
let Battery: typeof import('expo-battery') | null = null;
try {
  Battery = require('expo-battery');
} catch {
  Battery = null;
}

const BATTERY_STATE_UNKNOWN = 0 as BatteryState;
const BATTERY_STATE_CHARGING = 2 as BatteryState;
const BATTERY_STATE_FULL = 3 as BatteryState;

export interface BatteryStatus {
  level: number; // 0 to 1 (e.g. 0.15 = 15%)
  percentage: number; // 0 to 100
  isCharging: boolean;
  batteryState: BatteryState;
  isLow: boolean; // <= 20% and not charging
  isCritical: boolean; // <= 10% and not charging
  isSupported: boolean;
  bannerDismissedUntil: number;
  criticalPromptAcknowledged: boolean;
}

type BatteryListener = (status: BatteryStatus) => void;

class BatteryService {
  private static instance: BatteryService;
  private bannerDismissedUntil = 0;
  private criticalPromptAcknowledged = false;
  private currentStatus: BatteryStatus = {
    level: 1.0,
    percentage: 100,
    isCharging: false,
    batteryState: BATTERY_STATE_UNKNOWN,
    isLow: false,
    isCritical: false,
    isSupported: Boolean(Battery),
    bannerDismissedUntil: 0,
    criticalPromptAcknowledged: false,
  };
  private listeners: Set<BatteryListener> = new Set();
  private isInitialized = false;
  private levelSubscription: { remove: () => void } | null = null;
  private stateSubscription: { remove: () => void } | null = null;
  private pollInterval: any = null;

  private constructor() {}

  public static getInstance(): BatteryService {
    if (!BatteryService.instance) {
      BatteryService.instance = new BatteryService();
    }
    return BatteryService.instance;
  }

  public async init(): Promise<BatteryStatus> {
    if (this.isInitialized) {
      return this.currentStatus;
    }

    if (!Battery) {
      this.currentStatus.isSupported = false;
      this.isInitialized = true;
      return this.currentStatus;
    }

    try {
      const isAvailable = await Battery.isAvailableAsync().catch(() => false);
      if (!isAvailable) {
        this.currentStatus.isSupported = false;
        this.isInitialized = true;
        return this.currentStatus;
      }

      await this.refreshStatus();

      // Listen for battery level changes
      try {
        this.levelSubscription = Battery.addBatteryLevelListener(({ batteryLevel }) => {
          this.handleUpdate(batteryLevel, this.currentStatus.batteryState);
        });
      } catch (err) {
        console.log('[BatteryService] addBatteryLevelListener not supported:', err);
      }

      // Listen for charging state changes
      try {
        this.stateSubscription = Battery.addBatteryStateListener(({ batteryState }) => {
          this.handleUpdate(this.currentStatus.level, batteryState);
        });
      } catch (err) {
        console.log('[BatteryService] addBatteryStateListener not supported:', err);
      }

      // Regular polling fallback every 60s for continuous protection
      this.pollInterval = setInterval(() => {
        this.refreshStatus().catch(() => {});
      }, 60000);

      this.isInitialized = true;
    } catch (err) {
      console.log('[BatteryService] Init error, falling back:', err);
      this.currentStatus.isSupported = false;
      this.isInitialized = true;
    }

    return this.currentStatus;
  }

  public async refreshStatus(): Promise<BatteryStatus> {
    if (!Battery) {
      this.currentStatus.isSupported = false;
      return this.currentStatus;
    }

    try {
      const isAvailable = await Battery.isAvailableAsync().catch(() => false);
      if (!isAvailable) {
        this.currentStatus.isSupported = false;
        return this.currentStatus;
      }

      const [level, state] = await Promise.all([
        Battery.getBatteryLevelAsync().catch(() => -1),
        Battery.getBatteryStateAsync().catch(() => BATTERY_STATE_UNKNOWN),
      ]);

      const validLevel = level >= 0 ? level : 1.0;
      this.handleUpdate(validLevel, state);
    } catch (err) {
      console.log('[BatteryService] Refresh error:', err);
    }
    return this.currentStatus;
  }

  private handleUpdate(rawLevel: number, batteryState: BatteryState) {
    const level = Math.max(0, Math.min(1, rawLevel));
    const percentage = Math.round(level * 100);
    const isCharging =
      batteryState === (Battery?.BatteryState?.CHARGING ?? BATTERY_STATE_CHARGING) ||
      batteryState === (Battery?.BatteryState?.FULL ?? BATTERY_STATE_FULL);

    const isLow = percentage <= 20 && !isCharging;
    const isCritical = percentage <= 10 && !isCharging;

    // Reset dismissals only when charger is connected or battery recovers above low threshold
    if (isCharging || !isLow) {
      this.bannerDismissedUntil = 0;
    }
    if (isCharging || !isCritical) {
      this.criticalPromptAcknowledged = false;
    }

    const updated: BatteryStatus = {
      level,
      percentage,
      isCharging,
      batteryState,
      isLow,
      isCritical,
      isSupported: true,
      bannerDismissedUntil: this.bannerDismissedUntil,
      criticalPromptAcknowledged: this.criticalPromptAcknowledged,
    };

    this.currentStatus = updated;
    this.notifyListeners(updated);
  }

  public dismissBanner(durationMs = 30 * 60 * 1000): void {
    this.bannerDismissedUntil = Date.now() + durationMs;
    this.currentStatus = {
      ...this.currentStatus,
      bannerDismissedUntil: this.bannerDismissedUntil,
    };
    this.notifyListeners(this.currentStatus);
  }

  public acknowledgeCriticalPrompt(): void {
    this.criticalPromptAcknowledged = true;
    this.currentStatus = {
      ...this.currentStatus,
      criticalPromptAcknowledged: true,
    };
    this.notifyListeners(this.currentStatus);
  }

  public getStatus(): BatteryStatus {
    return this.currentStatus;
  }

  public subscribe(listener: BatteryListener): () => void {
    this.listeners.add(listener);
    // Send immediate initial status
    listener(this.currentStatus);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(status: BatteryStatus) {
    this.listeners.forEach((listener) => {
      try {
        listener(status);
      } catch (e) {
        console.error('[BatteryService] Listener notification error', e);
      }
    });
  }

  public destroy() {
    if (this.levelSubscription) {
      this.levelSubscription.remove();
      this.levelSubscription = null;
    }
    if (this.stateSubscription) {
      this.stateSubscription.remove();
      this.stateSubscription = null;
    }
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.listeners.clear();
    this.isInitialized = false;
  }
}

export const batteryService = BatteryService.getInstance();
