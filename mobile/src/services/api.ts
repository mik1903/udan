import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

// Connected to backend server on Mac host
export const DEFAULT_BASE_URL = 'http://192.168.29.30:5001';
export let BASE_URL = DEFAULT_BASE_URL;
const CUSTOM_SERVER_URL_KEY = '@udan_backend_base_url';

let authToken: string | null = null;
let activeOrgId: string | null = null;
let urlLoaded = false;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

export function setActiveOrgId(orgId: string | null) {
  activeOrgId = orgId;
}

export async function getBackendUrl(): Promise<string> {
  if (!urlLoaded) {
    urlLoaded = true;
    try {
      const saved = await AsyncStorage.getItem(CUSTOM_SERVER_URL_KEY);
      if (saved && saved.trim()) {
        BASE_URL = saved.trim().replace(/\/+$/, '');
      }
    } catch {
      // Ignore storage error
    }
  }
  return BASE_URL;
}

export async function setBackendUrl(nextUrl: string): Promise<string> {
  const clean = nextUrl.trim().replace(/\/+$/, '') || DEFAULT_BASE_URL;
  BASE_URL = clean;
  urlLoaded = true;
  await AsyncStorage.setItem(CUSTOM_SERVER_URL_KEY, clean).catch(() => {});
  return BASE_URL;
}

async function resolveBearerToken(): Promise<string | null> {
  if (authToken) return authToken;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function request(endpoint: string, options: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 12000, ...fetchOptions } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  const token = await resolveBearerToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (activeOrgId) {
    headers['x-org-id'] = activeOrgId;
  }

  const primaryBase = await getBackendUrl();
  let response: Response;
  try {
    response = await fetchWithTimeout(`${primaryBase}${endpoint}`, { ...fetchOptions, headers }, timeoutMs);
  } catch (err) {
    // Fallback to ADB-forwarded localhost (127.0.0.1:5001) if LAN IP is blocked by phone VPN/firewall
    if (primaryBase !== 'http://127.0.0.1:5001') {
      response = await fetchWithTimeout(`http://127.0.0.1:5001${endpoint}`, { ...fetchOptions, headers }, timeoutMs);
    } else {
      throw err;
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}: Failed request`);
  }

  return data;
}

export const Api = {
  // Auth
  login: (phone: string, password: string) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) }),
  getMe: () => request('/api/auth/me'),

  // Products
  getProducts: (search?: string) =>
    request(`/api/products${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createProduct: (productData: any) =>
    request('/api/products', { method: 'POST', body: JSON.stringify(productData) }),
  updateProduct: (id: string, data: any) =>
    request(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id: string) =>
    request(`/api/products/${id}`, { method: 'DELETE' }),
  restockProduct: (productId: string, quantity: number, notes?: string) =>
    request('/api/stock/restock', { method: 'POST', body: JSON.stringify({ productId, quantity, notes }) }),
  adjustStock: (productId: string, newStockQuantity: number, reason?: string, notes?: string) =>
    request('/api/stock/adjust', { method: 'POST', body: JSON.stringify({ productId, newStockQuantity, reason, notes }) }),
  getLowStockAlerts: () => request('/api/stock/low-stock'),

  // UPI Accounts
  getUpiAccounts: () => request('/api/upi'),
  createUpiAccount: (data: any) =>
    request('/api/upi', { method: 'POST', body: JSON.stringify(data) }),
  updateUpiAccount: (id: string, data: any) =>
    request(`/api/upi/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUpiAccount: (id: string) =>
    request(`/api/upi/${id}`, { method: 'DELETE' }),
  resetUpiDaily: (id: string = 'all') =>
    request(`/api/upi/reset/${id}`, { method: 'POST' }),
  resetUpiDailyVolumes: () =>
    request('/api/upi/reset/all', { method: 'POST' }),

  // Orders
  createOrder: (orderData: any) =>
    request('/api/orders', { method: 'POST', body: JSON.stringify(orderData) }),
  getOrders: (status?: string) =>
    request(`/api/orders${status ? `?status=${status}` : ''}`),
  holdOrder: (orderId: string, note?: string) =>
    request(`/api/orders/${orderId}/hold`, { method: 'POST', body: JSON.stringify({ note }) }),
  cancelOrder: (orderId: string) =>
    request(`/api/orders/${orderId}/cancel`, { method: 'POST' }),
  deleteOrder: (orderId: string) =>
    request(`/api/orders/${orderId}/delete`, { method: 'POST' }),
  restoreOrder: (orderId: string) =>
    request(`/api/orders/${orderId}/restore`, { method: 'POST' }),

  // Payments & Simulation
  simulatePayment: (payload: { amount: number; text?: string; utr?: string }) =>
    request('/api/payments/simulate', { method: 'POST', body: JSON.stringify(payload) }),
  getPaymentLogs: () => request('/api/payments/logs'),
  getBusinessSuggestions: (context: any) =>
    request('/api/insights/business-suggestions', { method: 'POST', body: JSON.stringify(context) }),
  manualVerifyPayment: (orderId: string, utr?: string) =>
    request('/api/payments/manual-match', { method: 'POST', body: JSON.stringify({ orderId, utr }) }),

  // WhatsApp Linking & Automations
  getWhatsAppStatus: () => request('/api/whatsapp/status', { timeoutMs: 7000 }),
  connectWhatsApp: (payload?: { pairingPhone?: string; fresh?: boolean }) =>
    request('/api/whatsapp/connect', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
      timeoutMs: 20000,
    }),
  disconnectWhatsApp: () => request('/api/whatsapp/disconnect', { method: 'POST' }),
  updateWhatsAppSettings: (settings: {
    ownerWhatsappPhone?: string | null;
    autoInvoiceOnPaid?: boolean;
    autoLowStockAlert?: boolean;
    autoZReportDaily?: boolean;
    autoHoldOrderReminder?: boolean;
    holdReminderHours?: number;
    dailyReportTime?: string;
  }) =>
    request('/api/whatsapp/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  sendWhatsAppTest: (phone?: string, storeName?: string) =>
    request('/api/whatsapp/test', { method: 'POST', body: JSON.stringify({ phone, storeName }) }),
  getWhatsAppLogs: (limit = 30) => request(`/api/whatsapp/logs?limit=${limit}`),
  retryWhatsAppLog: (logId: string) =>
    request(`/api/whatsapp/logs/${logId}/retry`, { method: 'POST' }),
  triggerWhatsAppInvoice: (payload: { order: any; organization?: any; force?: boolean; overridePhone?: string }) =>
    request('/api/whatsapp/trigger/invoice', { method: 'POST', body: JSON.stringify(payload) }),
  triggerWhatsAppLowStock: (payload: { items: any[]; organization?: any; force?: boolean }) =>
    request('/api/whatsapp/trigger/low-stock', { method: 'POST', body: JSON.stringify(payload) }),
  triggerWhatsAppZReport: (payload: { report: any; organization?: any; force?: boolean }) =>
    request('/api/whatsapp/trigger/z-report', { method: 'POST', body: JSON.stringify(payload) }),
  triggerWhatsAppHoldReminder: (payload: { order: any; organization?: any; force?: boolean }) =>
    request('/api/whatsapp/trigger/hold-reminder', { method: 'POST', body: JSON.stringify(payload) }),
};
