import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Order, Product, SmsAutomationConfig, SmsMessageLogItem, SmsQuotaSnapshot } from '../types';
import { ZReportSummary } from './zReportService';
import { MessageTemplateService } from './messageTemplateService';

const SMS_CONFIG_KEY = '@udan_sms_automation_config_v1';
const SMS_LOGS_KEY = '@udan_sms_automation_logs_v1';
const MAX_LOGS = 50;

export function getTodayLocalDateKey(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DEFAULT_CONFIG: SmsAutomationConfig = {
  enabled: true,
  ownerSmsPhone: '',
  autoInvoiceOnPaid: true,
  autoLowStockAlert: true,
  autoZReportDaily: true,
  autoHoldOrderReminder: false,
  planName: 'Daily 100 SMS',
  planType: 'DAILY',
  planLimit: 100,
  lowSmsThreshold: 15,
  sentCountToday: 0,
  sentCountPack: 0,
  manualUsedOffset: 0,
  lastResetDate: getTodayLocalDateKey(),
  pausedForDate: null,
  lowAlertDismissedDate: null,
};

let cachedConfig: SmsAutomationConfig | null = null;
let cachedPermissionGranted = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

function normalizeDailyRollover(cfg: SmsAutomationConfig): { next: SmsAutomationConfig; changed: boolean } {
  const today = getTodayLocalDateKey();
  let changed = false;
  const next = { ...cfg };

  if (next.lastResetDate !== today) {
    next.lastResetDate = today;
    next.sentCountToday = 0;
    if (next.planType === 'DAILY') {
      next.manualUsedOffset = 0;
    }
    if (next.pausedForDate && next.pausedForDate !== today) {
      next.pausedForDate = null;
    }
    if (next.lowAlertDismissedDate && next.lowAlertDismissedDate !== today) {
      next.lowAlertDismissedDate = null;
    }
    changed = true;
  }

  return { next, changed };
}

function computeQuota(cfg: SmsAutomationConfig): SmsQuotaSnapshot {
  const today = getTodayLocalDateKey();
  const limit = Math.max(1, Number(cfg.planLimit) || 100);
  const baseUsed = cfg.planType === 'PACK' ? cfg.sentCountPack || 0 : cfg.sentCountToday || 0;
  const used = Math.max(0, baseUsed + (cfg.manualUsedOffset || 0));
  const remaining = Math.max(0, limit - used);
  const lowThreshold = Math.max(1, Math.min(limit, Number(cfg.lowSmsThreshold) || 15));
  const isExhausted = remaining <= 0;
  const isLow = remaining <= lowThreshold;
  const isPausedToday = cfg.pausedForDate === today;
  const isLowAlertDismissedToday = cfg.lowAlertDismissedDate === today;
  const percentUsed = Math.min(100, Math.round((used / limit) * 100));

  return {
    planName: cfg.planName || 'Daily 100 SMS',
    planType: cfg.planType || 'DAILY',
    limit,
    used,
    remaining,
    lowThreshold,
    isLow,
    isExhausted,
    isPausedToday,
    isLowAlertDismissedToday,
    percentUsed,
  };
}

function getNativeSmsModule(): {
  isSupported?: () => Promise<boolean>;
  sendSms?: (phoneNumber: string, message: string) => Promise<{ status: string; parts?: number }>;
} | null {
  if (Platform.OS !== 'android') return null;
  return NativeModules?.UdanSms || null;
}

export function normalizeSmsPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length >= 10) return `+${digits}`;
  return '';
}

function formatInvoiceSms(order: Order, organization?: any | null): string {
  return MessageTemplateService.renderSmsInvoice(order, organization);
}

function formatLowStockSms(items: Product[], organization?: any | null): string {
  const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
  const lines = items.slice(0, 5).map((p) => {
    const qtyLabel = p.currentStock <= 0 ? 'OUT OF STOCK' : `${p.currentStock} ${p.unit || 'PCS'} left`;
    return `- ${p.name}: ${qtyLabel}`;
  });
  const extra = items.length > 5 ? `\n+${items.length - 5} more items low` : '';
  return `LOW STOCK ALERT - ${storeName}\n${lines.join('\n')}${extra}\nOpen Udan POS to restock.`;
}

function formatZReportSms(report: ZReportSummary, organization?: any | null, lowStockCount = 0): string {
  const storeName = (organization?.businessName || organization?.name || 'Udan Store').toUpperCase();
  const variance =
    Math.abs(report.cashVariance) < 1
      ? 'Balanced'
      : report.cashVariance > 0
        ? `+Rs.${report.cashVariance.toFixed(0)}`
        : `-Rs.${Math.abs(report.cashVariance).toFixed(0)}`;
  return `DAY-END Z-REPORT - ${storeName}\nDate: ${report.dateDisplay}\nSales: Rs.${report.totalRevenue.toFixed(0)} (${report.totalInvoices} bills)\nCash: Rs.${report.cashSales.toFixed(0)} | UPI: Rs.${report.upiSales.toFixed(0)}\nProfit: Rs.${report.estimatedProfit.toFixed(0)} | Variance: ${variance}${lowStockCount > 0 ? `\nLow Stock: ${lowStockCount} items` : ''}`;
}

function formatHoldReminderSms(order: Order, organization?: any | null): string {
  return MessageTemplateService.renderHoldReminder(order, organization);
}

export const SmsAutomationService = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  isAndroidNativeAvailable(): boolean {
    const mod = getNativeSmsModule();
    return Boolean(Platform.OS === 'android' && mod && typeof mod.sendSms === 'function');
  },

  async hasPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    try {
      const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.SEND_SMS);
      cachedPermissionGranted = granted;
      return granted;
    } catch {
      return false;
    }
  },

  async requestPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    try {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS, {
        title: 'Allow SIM SMS Billing',
        message:
          'Udan uses your phone SIM card to automatically send bill receipts, low-stock alerts, and day-end reports via SMS.',
        buttonPositive: 'Allow',
        buttonNegative: 'Not Now',
      });
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      cachedPermissionGranted = granted;
      notifyListeners();
      return granted;
    } catch {
      return false;
    }
  },

  async loadConfig(): Promise<SmsAutomationConfig> {
    try {
      const raw = await AsyncStorage.getItem(SMS_CONFIG_KEY);
      const merged: SmsAutomationConfig = raw
        ? { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
        : { ...DEFAULT_CONFIG };
      const { next, changed } = normalizeDailyRollover(merged);
      cachedConfig = next;
      if (changed) {
        await AsyncStorage.setItem(SMS_CONFIG_KEY, JSON.stringify(next)).catch(() => {});
      }
    } catch {
      cachedConfig = { ...DEFAULT_CONFIG, lastResetDate: getTodayLocalDateKey() };
    }
    await this.hasPermission();
    return cachedConfig!;
  },

  async saveConfig(patch: Partial<SmsAutomationConfig>): Promise<SmsAutomationConfig> {
    const current = cachedConfig || (await this.loadConfig());
    const { next: rolled } = normalizeDailyRollover(current);
    const next: SmsAutomationConfig = { ...rolled, ...patch };
    cachedConfig = next;
    await AsyncStorage.setItem(SMS_CONFIG_KEY, JSON.stringify(next)).catch(() => {});
    notifyListeners();
    return next;
  },

  getCachedConfig(): SmsAutomationConfig {
    if (!cachedConfig) {
      return { ...DEFAULT_CONFIG, lastResetDate: getTodayLocalDateKey() };
    }
    const { next } = normalizeDailyRollover(cachedConfig);
    cachedConfig = next;
    return next;
  },

  getQuotaSnapshot(): SmsQuotaSnapshot {
    return computeQuota(this.getCachedConfig());
  },

  async pauseForToday(): Promise<SmsAutomationConfig> {
    return this.saveConfig({ pausedForDate: getTodayLocalDateKey() });
  },

  async resumeToday(): Promise<SmsAutomationConfig> {
    return this.saveConfig({ pausedForDate: null });
  },

  async dismissLowAlertForToday(): Promise<SmsAutomationConfig> {
    return this.saveConfig({ lowAlertDismissedDate: getTodayLocalDateKey() });
  },

  async resetPackUsage(): Promise<SmsAutomationConfig> {
    return this.saveConfig({ sentCountToday: 0, sentCountPack: 0, manualUsedOffset: 0, pausedForDate: null });
  },

  isAutoInvoiceReady(): boolean {
    const cfg = this.getCachedConfig();
    const quota = computeQuota(cfg);
    return Boolean(
      this.isAndroidNativeAvailable() &&
        cfg.enabled &&
        cfg.autoInvoiceOnPaid &&
        cachedPermissionGranted &&
        !quota.isPausedToday &&
        !quota.isExhausted
    );
  },

  async loadLogs(): Promise<SmsMessageLogItem[]> {
    try {
      const raw = await AsyncStorage.getItem(SMS_LOGS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  async appendLog(entry: SmsMessageLogItem): Promise<SmsMessageLogItem[]> {
    const existing = await this.loadLogs();
    const updated = [entry, ...existing].slice(0, MAX_LOGS);
    await AsyncStorage.setItem(SMS_LOGS_KEY, JSON.stringify(updated)).catch(() => {});
    return updated;
  },

  async sendSms(
    recipientRaw: string,
    message: string,
    triggerType: SmsMessageLogItem['triggerType'],
    referenceId?: string
  ): Promise<{ sent: boolean; error?: string; log?: SmsMessageLogItem; quota?: SmsQuotaSnapshot }> {
    const recipient = normalizeSmsPhone(recipientRaw);
    if (!recipient) {
      return { sent: false, error: 'Invalid 10-digit phone number' };
    }

    const mod = getNativeSmsModule();
    if (!mod || typeof mod.sendSms !== 'function') {
      const errMsg =
        Platform.OS === 'android'
          ? 'Native UdanSms module unavailable (rebuild APK required)'
          : 'SIM SMS sending is only supported on Android phones';
      return { sent: false, error: errMsg };
    }

    const permitted = await this.hasPermission();
    if (!permitted) {
      const log: SmsMessageLogItem = {
        id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        triggerType,
        recipient,
        message,
        referenceId,
        status: 'FAILED',
        error: 'SEND_SMS permission not granted',
        createdAt: new Date().toISOString(),
      };
      await this.appendLog(log);
      return { sent: false, error: log.error, log };
    }

    try {
      const res = await mod.sendSms(recipient, message);
      const parts = Math.max(1, Number(res?.parts) || 1);
      const cfg = await this.loadConfig();
      const updatedCfg = await this.saveConfig({
        sentCountToday: (cfg.sentCountToday || 0) + parts,
        sentCountPack: (cfg.sentCountPack || 0) + parts,
      });

      const log: SmsMessageLogItem = {
        id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        triggerType,
        recipient,
        message,
        referenceId,
        status: 'SENT',
        parts,
        createdAt: new Date().toISOString(),
      };
      await this.appendLog(log);
      return { sent: true, log, quota: computeQuota(updatedCfg) };
    } catch (err: any) {
      const errMsg = err?.message || 'Could not dispatch SIM SMS';
      const log: SmsMessageLogItem = {
        id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        triggerType,
        recipient,
        message,
        referenceId,
        status: 'FAILED',
        error: errMsg,
        createdAt: new Date().toISOString(),
      };
      await this.appendLog(log);
      return { sent: false, error: errMsg, log };
    }
  },

  async tryAutoSendInvoice(
    order: Order,
    organization?: any | null,
    options?: { force?: boolean; overridePhone?: string }
  ): Promise<{ sent: boolean; skippedReason?: string; quota?: SmsQuotaSnapshot }> {
    if (Platform.OS !== 'android') return { sent: false, skippedReason: 'Android only' };
    const cfg = await this.loadConfig();
    const quota = computeQuota(cfg);

    if (!options?.force) {
      if (!cfg.enabled || !cfg.autoInvoiceOnPaid) {
        return { sent: false, skippedReason: 'Auto SMS invoice disabled', quota };
      }
      if (quota.isPausedToday) {
        return { sent: false, skippedReason: 'Auto-SMS paused for today', quota };
      }
      if (quota.isExhausted) {
        await this.pauseForToday();
        return { sent: false, skippedReason: 'SMS plan limit reached — paused for today', quota: this.getQuotaSnapshot() };
      }
    }

    const phone = options?.overridePhone || order?.customerPhone;
    if (!phone || !normalizeSmsPhone(phone)) {
      return { sent: false, skippedReason: 'No valid customer phone number', quota };
    }

    if (!options?.force && order.id) {
      const logs = await this.loadLogs();
      const dup = logs.find(
        (l) => l.triggerType === 'INVOICE' && l.referenceId === order.id && l.status === 'SENT'
      );
      if (dup) return { sent: false, skippedReason: 'SMS invoice already sent for this order', quota };
    }

    await MessageTemplateService.ensureLoaded(organization?.id);
    const text = formatInvoiceSms(order, organization);
    const res = await this.sendSms(phone, text, 'INVOICE', order.id || order.orderNumber);
    return { sent: res.sent, skippedReason: res.error, quota: res.quota || this.getQuotaSnapshot() };
  },

  async tryAutoLowStockAlert(
    items: Product[],
    organization?: any | null,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string; quota?: SmsQuotaSnapshot }> {
    if (Platform.OS !== 'android' || !items || items.length === 0) return { sent: false };
    const cfg = await this.loadConfig();
    const quota = computeQuota(cfg);

    if (!force) {
      if (!cfg.enabled || !cfg.autoLowStockAlert) {
        return { sent: false, skippedReason: 'Auto low-stock SMS disabled', quota };
      }
      if (quota.isPausedToday || quota.isExhausted) {
        return { sent: false, skippedReason: 'Auto-SMS paused or quota finished', quota };
      }
    }

    const ownerPhone = cfg.ownerSmsPhone || organization?.phone;
    if (!ownerPhone || !normalizeSmsPhone(ownerPhone)) {
      return { sent: false, skippedReason: 'Owner SMS number not configured', quota };
    }

    let itemsToAlert = items;
    if (!force) {
      const twelveHoursAgo = Date.now() - 12 * 60 * 60 * 1000;
      const logs = await this.loadLogs();
      const recentIds = new Set(
        logs
          .filter(
            (l) =>
              l.triggerType === 'LOW_STOCK' &&
              l.status === 'SENT' &&
              new Date(l.createdAt).getTime() >= twelveHoursAgo
          )
          .flatMap((l) => (l.referenceId ? l.referenceId.split(',') : []))
      );
      itemsToAlert = items.filter((p) => !recentIds.has(p.id));
      if (itemsToAlert.length === 0) {
        return { sent: false, skippedReason: 'Low-stock SMS sent recently', quota };
      }
    }

    const text = formatLowStockSms(itemsToAlert, organization);
    const res = await this.sendSms(
      ownerPhone,
      text,
      'LOW_STOCK',
      itemsToAlert.map((i) => i.id).join(',')
    );
    return { sent: res.sent, skippedReason: res.error, quota: res.quota || this.getQuotaSnapshot() };
  },

  async tryAutoZReport(
    report: ZReportSummary,
    organization?: any | null,
    lowStockCount = 0,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string; quota?: SmsQuotaSnapshot }> {
    if (Platform.OS !== 'android') return { sent: false };
    const cfg = await this.loadConfig();
    const quota = computeQuota(cfg);

    if (!force) {
      if (!cfg.enabled || !cfg.autoZReportDaily) {
        return { sent: false, skippedReason: 'Auto Z-Report SMS disabled', quota };
      }
      if (quota.isPausedToday || quota.isExhausted) {
        return { sent: false, skippedReason: 'Auto-SMS paused or quota finished', quota };
      }
    }

    const ownerPhone = cfg.ownerSmsPhone || organization?.phone;
    if (!ownerPhone || !normalizeSmsPhone(ownerPhone)) {
      return { sent: false, skippedReason: 'Owner SMS number not configured', quota };
    }

    if (!force && report.date) {
      const logs = await this.loadLogs();
      const dup = logs.find(
        (l) => l.triggerType === 'Z_REPORT' && l.referenceId === report.date && l.status === 'SENT'
      );
      if (dup) return { sent: false, skippedReason: 'Z-Report SMS already sent today', quota };
    }

    const text = formatZReportSms(report, organization, lowStockCount);
    const res = await this.sendSms(ownerPhone, text, 'Z_REPORT', report.date);
    return { sent: res.sent, skippedReason: res.error, quota: res.quota || this.getQuotaSnapshot() };
  },

  async trySendHoldReminder(
    order: Order,
    organization?: any | null,
    force = false
  ): Promise<{ sent: boolean; skippedReason?: string; quota?: SmsQuotaSnapshot }> {
    if (Platform.OS !== 'android' || !order?.customerPhone) return { sent: false };
    const cfg = await this.loadConfig();
    const quota = computeQuota(cfg);

    if (!force) {
      if (!cfg.enabled || !cfg.autoHoldOrderReminder) {
        return { sent: false, skippedReason: 'Hold reminder SMS disabled', quota };
      }
      if (quota.isPausedToday || quota.isExhausted) {
        return { sent: false, skippedReason: 'Auto-SMS paused or quota finished', quota };
      }
    }

    await MessageTemplateService.ensureLoaded(organization?.id);
    const text = formatHoldReminderSms(order, organization);
    const res = await this.sendSms(order.customerPhone, text, 'HOLD_REMINDER', order.id);
    return { sent: res.sent, skippedReason: res.error, quota: res.quota || this.getQuotaSnapshot() };
  },
};
