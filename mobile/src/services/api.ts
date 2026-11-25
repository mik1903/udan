import { Platform } from 'react-native';

// Connected to backend server on Mac host
export const BASE_URL = 'http://192.168.29.30:5001';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

async function request(endpoint: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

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
};
