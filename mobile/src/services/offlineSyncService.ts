import AsyncStorage from '@react-native-async-storage/async-storage';
import { Order, OrderItem, Product } from '../types';
import { supabase, supabaseUrl, supabaseAnonKey } from './supabase';
import { sanitizeHoldNote } from '../utils/gstHelper';

const OFFLINE_ORDERS_QUEUE_KEY = '@udan_offline_orders_queue_v1';
const OFFLINE_RESTOCKS_QUEUE_KEY = '@udan_offline_restocks_queue_v1';
const CACHED_ORDERS_KEY = '@udan_cached_orders_v1';
const CACHED_PRODUCTS_KEY = '@udan_cached_products_v1';

export interface OfflineOrderPayload {
  orderNumber?: string;
  subtotal: number;
  taxAmount: number;
  discount: number;
  totalAmount: number;
  paymentMode: 'CASH' | 'UPI' | 'SPLIT';
  cashAmount?: number;
  upiAmount?: number;
  assignedUpiId?: string;
  customerGst?: string;
  customerTradeName?: string;
  customerAddress?: string;
  customerName?: string;
  customerPhone?: string;
  taxableSubtotal?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  isInterState?: boolean;
  placeOfSupply?: string;
  gstSlabSummaries?: any[];
  items: Array<{
    productId?: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    totalPrice: number;
  }>;
}

export interface OfflineRestockPayload {
  id: string;
  productId: string;
  qty: number;
  orgId: string;
  timestamp: string;
}

export interface OfflineState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt?: string;
}

type OfflineStateListener = (state: OfflineState) => void;

class OfflineSyncService {
  private static instance: OfflineSyncService;
  private state: OfflineState = {
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
  };
  private listeners: Set<OfflineStateListener> = new Set();
  private checkInterval: any = null;

  private constructor() {}

  public static getInstance(): OfflineSyncService {
    if (!OfflineSyncService.instance) {
      OfflineSyncService.instance = new OfflineSyncService();
    }
    return OfflineSyncService.instance;
  }

  public async init() {
    await this.updatePendingCount();
    // Start connectivity heartbeat
    this.checkConnection();
    this.checkInterval = setInterval(() => {
      this.checkConnection();
    }, 15000);
  }

  public subscribe(listener: OfflineStateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => {
      try {
        l({ ...this.state });
      } catch (e) {
        console.error('[OfflineSyncService] listener error', e);
      }
    });
  }

  public setOnline(isOnline: boolean) {
    if (this.state.isOnline !== isOnline) {
      this.state.isOnline = isOnline;
      this.notify();
      if (isOnline) {
        // Automatically trigger sync when coming online
        this.syncQueue().catch(() => {});
      }
    }
  }

  public getState(): OfflineState {
    return { ...this.state };
  }

  public isNetworkError(err: any): boolean {
    if (!this.state.isOnline) return true;
    const msg = String(err?.message || err || '').toLowerCase();
    return (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('network error') ||
      msg.includes('timeout') ||
      msg.includes('aborted') ||
      msg.includes('enotfound') ||
      msg.includes('econnrefused')
    );
  }

  public async checkConnection(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
        },
        signal: controller.signal,
        cache: 'no-store',
      }).catch(() => null);
      clearTimeout(timeout);

      const isConnected = !!(res && res.status >= 200 && res.status < 500);
      this.setOnline(isConnected);
      return isConnected;
    } catch {
      this.setOnline(false);
      return false;
    }
  }

  public async updatePendingCount(): Promise<number> {
    try {
      const orders = await this.getPendingOrders();
      const restocks = await this.getPendingRestocks();
      const count = orders.length + restocks.length;
      this.state.pendingCount = count;
      this.notify();
      return count;
    } catch {
      return 0;
    }
  }

  public async getPendingOrders(): Promise<{ payload: OfflineOrderPayload; orgId: string; userId?: string; localId: string; createdAt: string }[]> {
    try {
      const raw = await AsyncStorage.getItem(OFFLINE_ORDERS_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public async getPendingRestocks(): Promise<OfflineRestockPayload[]> {
    try {
      const raw = await AsyncStorage.getItem(OFFLINE_RESTOCKS_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  /**
   * Records an order offline, decrements local inventory stock immediately,
   * adds to pending sync queue, and records in cached orders history.
   */
  public async createOrderOffline(
    payload: OfflineOrderPayload,
    orgId: string,
    createdById?: string
  ): Promise<Order> {
    const timestamp = new Date().toISOString();
    const localId = `off_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const orderNumber = payload.orderNumber || `OFF-${Math.floor(1000 + Math.random() * 9000)}`;

    const isCash = payload.paymentMode === 'CASH';
    const isSplit = payload.paymentMode === 'SPLIT';
    const paymentRef = isSplit
      ? `SPLIT: CASH ₹${(payload.cashAmount || 0).toFixed(2)} + UPI ₹${(payload.upiAmount || 0).toFixed(2)} (OFFLINE)`
      : isCash
      ? 'CASH_TERMINAL_OFFLINE'
      : 'UPI_OFFLINE';

    let gstMeta: any = null;
    let holdNote: string | null = null;
    if (
      payload.customerGst ||
      payload.cgstAmount !== undefined ||
      payload.customerPhone ||
      payload.customerName
    ) {
      gstMeta = {
        custGst: payload.customerGst || undefined,
        custTrade: payload.customerTradeName || undefined,
        custAddr: payload.customerAddress || undefined,
        custName: payload.customerName || undefined,
        custPhone: payload.customerPhone || undefined,
        taxableSubtotal: payload.taxableSubtotal,
        cgst: payload.cgstAmount,
        sgst: payload.sgstAmount,
        igst: payload.igstAmount,
        isInterState: payload.isInterState,
        pos: payload.placeOfSupply,
        slabs: payload.gstSlabSummaries,
        isOfflineBill: true,
      };
      holdNote = `GST_META:${JSON.stringify(gstMeta)}`;
    }

    const items: OrderItem[] = (payload.items || []).map((it, idx) => ({
      id: `${localId}_item_${idx}`,
      productId: it.productId,
      productName: it.productName,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      taxRate: it.taxRate,
      totalPrice: it.totalPrice,
    }));

    const createdOrder: Order = {
      id: localId,
      orderNumber,
      subtotal: payload.subtotal,
      taxAmount: payload.taxAmount,
      discount: payload.discount,
      totalAmount: payload.totalAmount,
      paymentMode: payload.paymentMode,
      cashAmount: payload.cashAmount,
      upiAmount: payload.upiAmount,
      paymentStatus: isCash ? 'PAID' : 'PENDING',
      assignedUpiId: payload.assignedUpiId,
      paymentReference: paymentRef,
      holdNote: sanitizeHoldNote(holdNote),
      customerPhone: payload.customerPhone,
      customerName: payload.customerName,
      customerGst: payload.customerGst,
      customerTradeName: payload.customerTradeName,
      customerAddress: payload.customerAddress,
      taxableSubtotal: payload.taxableSubtotal,
      cgstAmount: payload.cgstAmount,
      sgstAmount: payload.sgstAmount,
      igstAmount: payload.igstAmount,
      isInterState: payload.isInterState,
      placeOfSupply: payload.placeOfSupply,
      gstSlabSummaries: payload.gstSlabSummaries,
      createdAt: timestamp,
      paidAt: isCash ? timestamp : undefined,
      items,
    };

    // 1. Decrement local stock immediately in cached products
    await this.decrementCachedStock(payload.items);

    // 2. Add to offline orders queue
    const queue = await this.getPendingOrders();
    queue.push({
      payload,
      orgId,
      userId: createdById,
      localId,
      createdAt: timestamp,
    });
    await AsyncStorage.setItem(OFFLINE_ORDERS_QUEUE_KEY, JSON.stringify(queue));

    // 3. Append to cached orders history
    await this.appendCachedOrder(createdOrder);

    await this.updatePendingCount();

    return createdOrder;
  }

  /**
   * Decrements stock in local AsyncStorage product cache
   */
  public async decrementCachedStock(
    items: Array<{ productId?: string; quantity: number }>
  ): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(CACHED_PRODUCTS_KEY);
      if (!raw) return;
      const products: Product[] = JSON.parse(raw);
      if (!Array.isArray(products)) return;

      let changed = false;
      const updated = products.map((p) => {
        const sold = items.find((i) => i.productId === p.id);
        if (sold) {
          changed = true;
          return {
            ...p,
            currentStock: Math.max(0, p.currentStock - sold.quantity),
          };
        }
        return p;
      });

      if (changed) {
        await AsyncStorage.setItem(CACHED_PRODUCTS_KEY, JSON.stringify(updated));
      }
    } catch (e) {
      console.log('[OfflineSyncService] decrementCachedStock error:', e);
    }
  }

  /**
   * Performs an offline inventory restock and updates local cached products
   */
  public async restockOffline(productId: string, qty: number, orgId: string): Promise<void> {
    try {
      // 1. Update local product stock
      const raw = await AsyncStorage.getItem(CACHED_PRODUCTS_KEY);
      if (raw) {
        const products: Product[] = JSON.parse(raw);
        if (Array.isArray(products)) {
          const updated = products.map((p) => {
            if (p.id === productId) {
              return {
                ...p,
                currentStock: p.currentStock + qty,
              };
            }
            return p;
          });
          await AsyncStorage.setItem(CACHED_PRODUCTS_KEY, JSON.stringify(updated));
        }
      }

      // 2. Queue restock event
      const restocks = await this.getPendingRestocks();
      restocks.push({
        id: `rst_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        productId,
        qty,
        orgId,
        timestamp: new Date().toISOString(),
      });
      await AsyncStorage.setItem(OFFLINE_RESTOCKS_QUEUE_KEY, JSON.stringify(restocks));
      await this.updatePendingCount();
    } catch (e) {
      console.log('[OfflineSyncService] restockOffline error:', e);
    }
  }

  public async appendCachedOrder(order: Order) {
    try {
      const raw = await AsyncStorage.getItem(CACHED_ORDERS_KEY);
      const orders: Order[] = raw ? JSON.parse(raw) : [];
      orders.unshift(order);
      // Keep up to 200 recent cached orders locally
      await AsyncStorage.setItem(CACHED_ORDERS_KEY, JSON.stringify(orders.slice(0, 200)));
    } catch (e) {
      console.log('[OfflineSyncService] appendCachedOrder error:', e);
    }
  }

  public async getCachedOrders(): Promise<Order[]> {
    try {
      const raw = await AsyncStorage.getItem(CACHED_ORDERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public async saveCachedOrders(orders: Order[]): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHED_ORDERS_KEY, JSON.stringify(orders.slice(0, 200)));
    } catch {}
  }

  /**
   * Synchronizes all queued offline orders and restocks with Supabase
   */
  public async syncQueue(
    onProgress?: (synced: number, total: number) => void
  ): Promise<{ success: boolean; syncedOrders: number; syncedRestocks: number; error?: string }> {
    if (this.state.isSyncing) {
      return { success: true, syncedOrders: 0, syncedRestocks: 0 };
    }

    const pendingOrders = await this.getPendingOrders();
    const pendingRestocks = await this.getPendingRestocks();
    const total = pendingOrders.length + pendingRestocks.length;

    if (total === 0) {
      return { success: true, syncedOrders: 0, syncedRestocks: 0 };
    }

    this.state.isSyncing = true;
    this.notify();

    let syncedOrders = 0;
    let syncedRestocks = 0;
    const remainingOrders: typeof pendingOrders = [];
    const remainingRestocks: typeof pendingRestocks = [];

    try {
      // 1. Sync restocks first so server inventory is accurate
      for (const rst of pendingRestocks) {
        try {
          const { data: prod, error: fetchProdErr } = await supabase
            .from('products')
            .select('current_stock')
            .eq('id', rst.productId)
            .single();

          if (fetchProdErr) throw fetchProdErr;

          if (prod) {
            const newStock = parseFloat(prod.current_stock || 0) + rst.qty;
            const { error: updErr } = await supabase
              .from('products')
              .update({
                current_stock: newStock,
                updated_at: new Date().toISOString(),
              })
              .eq('id', rst.productId);
            if (updErr) throw updErr;

            const { error: logErr } = await supabase.from('stock_logs').insert({
              product_id: rst.productId,
              org_id: rst.orgId,
              change_type: 'RESTOCK',
              quantity_changed: rst.qty,
              remaining_stock: newStock,
              notes: `Offline Restock +${rst.qty} synced at ${new Date().toLocaleTimeString()}`,
            });
            if (logErr) console.warn('[OfflineSyncService] stock_logs restock insert warn:', logErr.message);
          }
          syncedRestocks++;
          if (onProgress) onProgress(syncedOrders + syncedRestocks, total);
        } catch (err) {
          console.error('[OfflineSyncService] Failed to sync restock item:', err);
          remainingRestocks.push(rst);
        }
      }

      // 2. Sync orders
      for (const item of pendingOrders) {
        try {
          const p = item.payload;
          const isCash = p.paymentMode === 'CASH';
          const isSplit = p.paymentMode === 'SPLIT';
          const paymentRef = isSplit
            ? `SPLIT: CASH ₹${(p.cashAmount || 0).toFixed(2)} + UPI ₹${(p.upiAmount || 0).toFixed(2)}`
            : isCash
            ? 'CASH_TERMINAL'
            : null;

          let holdNote: string | null = null;
          if (
            p.customerGst ||
            p.cgstAmount !== undefined ||
            p.igstAmount !== undefined ||
            p.customerPhone ||
            p.customerName
          ) {
            const gstMeta = {
              custGst: p.customerGst,
              custTrade: p.customerTradeName,
              custAddr: p.customerAddress,
              custName: p.customerName,
              custPhone: p.customerPhone,
              taxableSubtotal: p.taxableSubtotal,
              cgst: p.cgstAmount,
              sgst: p.sgstAmount,
              igst: p.igstAmount,
              isInterState: p.isInterState,
              pos: p.placeOfSupply,
              slabs: p.gstSlabSummaries,
              syncedFromOffline: true,
              originalOfflineCreatedAt: item.createdAt,
            };
            holdNote = `GST_META:${JSON.stringify(gstMeta)}`;
          }

          // Insert order to supabase
          const { data: dbOrder, error: orderErr } = await supabase
            .from('orders')
            .insert({
              org_id: item.orgId,
              order_number: p.orderNumber || `UD-${Math.floor(1000 + Math.random() * 9000)}`,
              created_by_id: item.userId || null,
              subtotal: p.subtotal,
              tax_amount: p.taxAmount,
              discount: p.discount,
              total_amount: p.totalAmount,
              payment_mode: p.paymentMode,
              payment_status: isCash ? 'PAID' : 'PENDING',
              assigned_upi_id: p.assignedUpiId || null,
              paid_at: isCash ? item.createdAt : null,
              payment_reference: paymentRef,
              hold_note: holdNote,
              created_at: item.createdAt,
            })
            .select()
            .single();

          if (orderErr) throw orderErr;

          if (p.items && p.items.length > 0) {
            const itemsToInsert = p.items.map((it) => ({
              order_id: dbOrder.id,
              product_id: it.productId || null,
              product_name: it.productName,
              quantity: it.quantity,
              unit_price: it.unitPrice,
              tax_rate: it.taxRate,
              total_price: it.totalPrice,
            }));

            const { error: itemsErr } = await supabase.from('order_items').insert(itemsToInsert);
            if (itemsErr) throw itemsErr;

            // Reconcile stock on remote database
            for (const it of p.items) {
              if (it.productId) {
                try {
                  const { data: remoteProd } = await supabase
                    .from('products')
                    .select('current_stock')
                    .eq('id', it.productId)
                    .single();
                  if (remoteProd) {
                    const currentStock = parseFloat(remoteProd.current_stock || 0);
                    const remaining = Math.max(0, currentStock - it.quantity);
                    const { error: prodUpdErr } = await supabase
                      .from('products')
                      .update({
                        current_stock: remaining,
                        updated_at: new Date().toISOString(),
                      })
                      .eq('id', it.productId);
                    if (prodUpdErr) throw prodUpdErr;

                    const { error: stockLogErr } = await supabase.from('stock_logs').insert({
                      product_id: it.productId,
                      org_id: item.orgId,
                      change_type: 'SALE',
                      quantity_changed: -it.quantity,
                      remaining_stock: remaining,
                      notes: `Offline Sale #${dbOrder.order_number} synced`,
                    });
                    if (stockLogErr) console.warn('[OfflineSyncService] stock_logs sale insert warn:', stockLogErr.message);
                  }
                } catch (e) {
                  console.error('[OfflineSyncService] Stock update error on item:', e);
                }
              }
            }
          }

          syncedOrders++;
          if (onProgress) onProgress(syncedOrders + syncedRestocks, total);
        } catch (err) {
          console.error('[OfflineSyncService] Failed to sync order:', err);
          remainingOrders.push(item);
        }
      }

      // Update queues in storage
      await AsyncStorage.setItem(OFFLINE_ORDERS_QUEUE_KEY, JSON.stringify(remainingOrders));
      await AsyncStorage.setItem(OFFLINE_RESTOCKS_QUEUE_KEY, JSON.stringify(remainingRestocks));

      this.state.lastSyncedAt = new Date().toISOString();
      await this.updatePendingCount();

      return {
        success: remainingOrders.length === 0 && remainingRestocks.length === 0,
        syncedOrders,
        syncedRestocks,
      };
    } finally {
      this.state.isSyncing = false;
      this.notify();
    }
  }

  public destroy() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.listeners.clear();
  }
}

export const offlineSyncService = OfflineSyncService.getInstance();
