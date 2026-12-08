import { supabase, createEphemeralClient } from './supabase';
import { Product, UpiAccount, Order, OrderItem, PaymentLog, Organization } from '../types';
import { TeamMember } from './supabaseAuth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { offlineSyncService } from './offlineSyncService';
import { sanitizeHoldNote } from '../utils/gstHelper';

export const SupabaseData = {
  // ===================== PRODUCTS =====================
  async getProducts(orgId?: string): Promise<Product[]> {
    let targetOrgId = orgId;
    if (!targetOrgId || targetOrgId === 'undefined') {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: prof } = await supabase.from('profiles').select('org_id').eq('id', user.id).maybeSingle();
          targetOrgId = prof?.org_id || user.user_metadata?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
        }
      } catch {}
    }

    let query = supabase.from('products').select('*').order('name');
    if (targetOrgId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetOrgId)) {
      query = query.eq('org_id', targetOrgId);
    }
    const { data, error } = await query;

    if (error) {
      console.error('SupabaseData.getProducts error:', error);
      if (offlineSyncService.isNetworkError(error)) {
        try {
          const cached = await AsyncStorage.getItem('@udan_cached_products_v1');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed)) return parsed;
          }
        } catch {}
      }
      throw error;
    }
    if (!data) return [];

    const mapped: Product[] = data.map((p: any) => ({
      id: p.id,
      name: p.name,
      sku: p.sku || '',
      barcode: p.barcode || '',
      category: p.category || 'General',
      costPrice: parseFloat(p.cost_price || 0),
      sellingPrice: parseFloat(p.selling_price || 0),
      taxRate: parseFloat(p.tax_rate || 0),
      unit: p.unit || 'PCS',
      currentStock: parseFloat(p.current_stock || 0),
      lowStockThreshold: parseFloat(p.low_stock_threshold || 5),
      imageUrl: (p.image_url && typeof p.image_url === 'string' && (p.image_url.startsWith('http') || p.image_url.length < 200000)) ? p.image_url : undefined,
      isActive: p.is_active ?? true,
    }));

    try {
      await AsyncStorage.setItem('@udan_cached_products_v1', JSON.stringify(mapped));
    } catch {}

    return mapped;
  },

  async createProduct(
    product: {
      name: string;
      sku?: string;
      barcode?: string;
      category?: string;
      costPrice?: number;
      sellingPrice: number;
      taxRate?: number;
      unit?: string;
      currentStock?: number;
      lowStockThreshold?: number;
      imageUrl?: string;
    },
    orgId: string
  ): Promise<Product> {
    const { data, error } = await supabase
      .from('products')
      .insert({
        org_id: orgId,
        name: product.name,
        sku: product.sku || '',
        barcode: product.barcode || '',
        category: product.category || 'General',
        cost_price: product.costPrice || 0,
        selling_price: product.sellingPrice,
        tax_rate: product.taxRate || 0,
        unit: product.unit || 'PCS',
        current_stock: product.currentStock || 0,
        low_stock_threshold: product.lowStockThreshold || 5,
        image_url: product.imageUrl || null,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      console.error('SupabaseData.createProduct error:', error);
      throw error;
    }

    return {
      id: data.id,
      name: data.name,
      sku: data.sku || '',
      barcode: data.barcode || '',
      category: data.category || 'General',
      costPrice: parseFloat(data.cost_price || 0),
      sellingPrice: parseFloat(data.selling_price || 0),
      taxRate: parseFloat(data.tax_rate || 0),
      unit: data.unit || 'PCS',
      currentStock: parseFloat(data.current_stock || 0),
      lowStockThreshold: parseFloat(data.low_stock_threshold || 5),
      imageUrl: data.image_url || undefined,
      isActive: data.is_active ?? true,
    };
  },

  async updateProduct(id: string, updates: Omit<Partial<Product>, 'imageUrl'> & { imageUrl?: string | null }): Promise<void> {
    const dbPayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.name !== undefined) dbPayload.name = updates.name;
    if (updates.sku !== undefined) dbPayload.sku = updates.sku;
    if (updates.barcode !== undefined) dbPayload.barcode = updates.barcode;
    if (updates.category !== undefined) dbPayload.category = updates.category;
    if (updates.costPrice !== undefined) dbPayload.cost_price = updates.costPrice;
    if (updates.sellingPrice !== undefined) dbPayload.selling_price = updates.sellingPrice;
    if (updates.taxRate !== undefined) dbPayload.tax_rate = updates.taxRate;
    if (updates.unit !== undefined) dbPayload.unit = updates.unit;
    if (updates.currentStock !== undefined) dbPayload.current_stock = updates.currentStock;
    if (updates.lowStockThreshold !== undefined)
      dbPayload.low_stock_threshold = updates.lowStockThreshold;
    if (updates.imageUrl !== undefined) dbPayload.image_url = updates.imageUrl || null;
    if (updates.isActive !== undefined) dbPayload.is_active = updates.isActive;

    const { error } = await supabase.from('products').update(dbPayload).eq('id', id);
    if (error) {
      console.error('SupabaseData.updateProduct error:', error);
      throw error;
    }
  },

  async deleteProduct(id: string): Promise<void> {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      console.error('SupabaseData.deleteProduct error:', error);
      throw error;
    }
  },

  async restockProduct(id: string, qty: number, orgId: string): Promise<void> {
    try {
      // Read current stock
      const { data: current, error: fetchErr } = await supabase
        .from('products')
        .select('current_stock')
        .eq('id', id)
        .single();

      if (fetchErr || !current) throw fetchErr || new Error('Product not found');

      const newStock = parseFloat(current.current_stock || 0) + qty;

      const { error: updateErr } = await supabase
        .from('products')
        .update({ current_stock: newStock, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (updateErr) throw updateErr;

      // Log to stock_logs
      const { error: stockLogErr } = await supabase.from('stock_logs').insert({
        org_id: orgId,
        product_id: id,
        change_type: 'RESTOCK',
        quantity_changed: qty,
        remaining_stock: newStock,
        notes: `Manual Restock +${qty} units via Terminal`,
      });
      if (stockLogErr) {
        console.warn('Supabase restockProduct stock_logs warning:', stockLogErr.message);
      }
    } catch (err) {
      if (offlineSyncService.isNetworkError(err)) {
        console.warn('Network offline during restockProduct, queueing offline restock:', err);
        await offlineSyncService.restockOffline(id, qty, orgId);
        return;
      }
      throw err;
    }
  },

  // ===================== UPI ACCOUNTS =====================
  async getUpiAccounts(orgId?: string): Promise<UpiAccount[]> {
    try {
      let query = supabase.from('upi_accounts').select('*').order('created_at');
      if (orgId) {
        query = query.eq('org_id', orgId);
      }
      const { data, error } = await query;
      if (error) {
        console.error('SupabaseData.getUpiAccounts error:', error);
        throw error;
      }
      if (!data) return [];

      const mapped = data.map((u: any) => {
        const dailyCap = parseFloat(u.daily_cap || 50000);
        const received = parseFloat(u.current_day_received || 0);
        const remaining = Math.max(0, dailyCap - received);
        const percentUsed = dailyCap > 0 ? Math.min(100, (received / dailyCap) * 100) : 0;
        const isThresholdReached = percentUsed >= 90;

        return {
          id: u.id,
          upiId: u.upi_id,
          payeeName: u.payee_name,
          bankName: u.bank_name || 'HDFC Bank',
          dailyCap,
          currentDayReceived: received,
          remaining,
          percentUsed,
          isThresholdReached,
          isActive: u.is_active ?? true,
          isDefault: u.is_default ?? false,
        };
      });

      try {
        await AsyncStorage.setItem('@udan_cached_upi_accounts_v1', JSON.stringify(mapped));
      } catch {}

      return mapped;
    } catch (err) {
      if (offlineSyncService.isNetworkError(err)) {
        try {
          const cached = await AsyncStorage.getItem('@udan_cached_upi_accounts_v1');
          if (cached) return JSON.parse(cached);
        } catch {}
      }
      throw err;
    }
  },

  async createUpiAccount(
    account: {
      upiId: string;
      payeeName: string;
      bankName?: string;
      dailyCap?: number;
      isDefault?: boolean;
    },
    orgId: string
  ): Promise<UpiAccount> {
    if (account.isDefault) {
      await supabase
        .from('upi_accounts')
        .update({ is_default: false, updated_at: new Date().toISOString() })
        .eq('org_id', orgId);
    }

    const { data, error } = await supabase
      .from('upi_accounts')
      .insert({
        org_id: orgId,
        upi_id: account.upiId,
        payee_name: account.payeeName,
        bank_name: account.bankName || 'HDFC Bank',
        daily_cap: account.dailyCap || 50000,
        current_day_received: 0,
        is_active: true,
        is_default: account.isDefault || false,
      })
      .select()
      .single();

    if (error) throw error;

    const dailyCap = parseFloat(data.daily_cap || 50000);
    return {
      id: data.id,
      upiId: data.upi_id,
      payeeName: data.payee_name,
      bankName: data.bank_name,
      dailyCap,
      currentDayReceived: 0,
      remaining: dailyCap,
      percentUsed: 0,
      isThresholdReached: false,
      isActive: data.is_active,
      isDefault: data.is_default,
    };
  },

  async updateUpiAccount(id: string, updates: Partial<UpiAccount>): Promise<void> {
    if (updates.isDefault) {
      const { data: currentAcc } = await supabase
        .from('upi_accounts')
        .select('org_id')
        .eq('id', id)
        .maybeSingle();
      if (currentAcc?.org_id) {
        await supabase
          .from('upi_accounts')
          .update({ is_default: false, updated_at: new Date().toISOString() })
          .eq('org_id', currentAcc.org_id)
          .neq('id', id);
      }
    }

    const dbPayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.upiId !== undefined) dbPayload.upi_id = updates.upiId;
    if (updates.payeeName !== undefined) dbPayload.payee_name = updates.payeeName;
    if (updates.bankName !== undefined) dbPayload.bank_name = updates.bankName;
    if (updates.dailyCap !== undefined) dbPayload.daily_cap = updates.dailyCap;
    if (updates.isActive !== undefined) dbPayload.is_active = updates.isActive;
    if (updates.isDefault !== undefined) dbPayload.is_default = updates.isDefault;

    const { error } = await supabase.from('upi_accounts').update(dbPayload).eq('id', id);
    if (error) throw error;
  },

  async deleteUpiAccount(id: string): Promise<void> {
    const { error } = await supabase.from('upi_accounts').delete().eq('id', id);
    if (error) throw error;
  },

  async resetUpiDailyVolumes(orgId?: string): Promise<void> {
    let query = supabase.from('upi_accounts').update({
      current_day_received: 0,
      last_reset_date: new Date().toISOString(),
    });
    if (orgId) {
      query = query.eq('org_id', orgId);
    } else {
      query = query.gte('daily_cap', 0);
    }
    const { error } = await query;
    if (error) throw error;
  },

  // ===================== ORDERS =====================
  async getOrders(orgId?: string): Promise<Order[]> {
    try {
      let query = supabase
        .from('orders')
        .select('*, order_items(*), upi_accounts(*)')
        .order('created_at', { ascending: false });

      if (orgId) {
        query = query.eq('org_id', orgId);
      }

      const { data, error } = await query;
      if (error) {
        console.error('SupabaseData.getOrders error:', error);
        throw error;
      }
      if (!data) return [];

      const mappedOrders: Order[] = data.map((o: any) => {
        const items: OrderItem[] = (o.order_items || []).map((it: any) => ({
          id: it.id,
          productId: it.product_id,
          productName: it.product_name,
          quantity: parseFloat(it.quantity || 0),
          unitPrice: parseFloat(it.unit_price || 0),
          taxRate: parseFloat(it.tax_rate || 0),
          totalPrice: parseFloat(it.total_price || 0),
        }));

        const assignedUpi = o.upi_accounts
          ? {
              id: o.upi_accounts.id,
              upiId: o.upi_accounts.upi_id,
              payeeName: o.upi_accounts.payee_name,
              bankName: o.upi_accounts.bank_name,
              dailyCap: parseFloat(o.upi_accounts.daily_cap || 0),
              currentDayReceived: parseFloat(o.upi_accounts.current_day_received || 0),
              remaining: Math.max(
                0,
                parseFloat(o.upi_accounts.daily_cap || 0) -
                  parseFloat(o.upi_accounts.current_day_received || 0)
              ),
              percentUsed: 0,
              isThresholdReached: false,
              isActive: o.upi_accounts.is_active,
              isDefault: o.upi_accounts.is_default,
            }
          : undefined;

        const totalAmount = parseFloat(o.total_amount || 0);

        // Parse Split amounts if SPLIT payment mode
        let cashAmount: number | undefined = undefined;
        let upiAmount: number | undefined = undefined;
        if (o.payment_mode === 'SPLIT' && o.payment_reference) {
          const match = o.payment_reference.match(/CASH\s*[₹Rs.]*\s*([0-9.]+).*UPI\s*[₹Rs.]*\s*([0-9.]+)/i);
          if (match) {
            cashAmount = parseFloat(match[1]);
            upiAmount = parseFloat(match[2]);
          }
        }

        let dynamicUpiUri = '';
        if (assignedUpi?.upiId) {
          const qrAmount = o.payment_mode === 'SPLIT' && upiAmount !== undefined ? upiAmount : totalAmount;
          dynamicUpiUri = `upi://pay?pa=${assignedUpi.upiId}&pn=${encodeURIComponent(
            assignedUpi.payeeName || 'Store'
          )}&am=${qrAmount.toFixed(2)}&cu=INR&tn=Invoice-${o.order_number}`;
        }

        let deletedAt: string | undefined = undefined;
        let gstMeta: any = null;

        if (o.hold_note) {
          if (o.hold_note.includes('DELETED_BACKUP:')) {
            try {
              const rawBackup = o.hold_note.split('DELETED_BACKUP:')[1]?.split('\n')[0];
              const parsed = JSON.parse(rawBackup);
              deletedAt = parsed.deletedAt;
            } catch {
              // ignore parsing error
            }
          }
          if (o.hold_note.includes('GST_META:')) {
            try {
              const rawGst = o.hold_note.split('GST_META:')[1];
              gstMeta = JSON.parse(rawGst);
            } catch {
              // ignore parsing error
            }
          }
        }

        return {
          id: o.id,
          orderNumber: o.order_number,
          subtotal: parseFloat(o.subtotal || 0),
          taxAmount: parseFloat(o.tax_amount || 0),
          discount: parseFloat(o.discount || 0),
          totalAmount,
          paymentMode: o.payment_mode || 'UPI',
          cashAmount,
          upiAmount,
          paymentStatus: o.payment_status || 'PENDING',
          assignedUpiId: o.assigned_upi_id,
          assignedUpi,
          dynamicUpiUri,
          paymentReference: o.payment_reference,
          holdNote: sanitizeHoldNote(o.hold_note),
          customerGst: gstMeta?.custGst,
          customerTradeName: gstMeta?.custTrade,
          customerAddress: gstMeta?.custAddr,
          customerName: gstMeta?.custName,
          customerPhone: gstMeta?.custPhone,
          taxableSubtotal: gstMeta?.taxableSubtotal !== undefined ? parseFloat(gstMeta.taxableSubtotal) : undefined,
          cgstAmount: gstMeta?.cgst !== undefined ? parseFloat(gstMeta.cgst) : undefined,
          sgstAmount: gstMeta?.sgst !== undefined ? parseFloat(gstMeta.sgst) : undefined,
          igstAmount: gstMeta?.igst !== undefined ? parseFloat(gstMeta.igst) : undefined,
          isInterState: gstMeta?.isInterState,
          placeOfSupply: gstMeta?.pos,
          gstSlabSummaries: gstMeta?.slabs,
          createdAt: o.created_at,
          paidAt: o.paid_at,
          deletedAt,
          items,
        };
      });

      await offlineSyncService.saveCachedOrders(mappedOrders);
      return mappedOrders;
    } catch (err) {
      if (offlineSyncService.isNetworkError(err)) {
        console.warn('SupabaseData.getOrders offline, loading cached orders:', err);
        const cached = await offlineSyncService.getCachedOrders();
        return cached;
      }
      console.error('SupabaseData.getOrders database error:', err);
      throw err;
    }
  },

  async createOrder(
    payload: {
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
    },
    orgId: string,
    createdById?: string
  ): Promise<Order> {
    try {
      const orderNumber = payload.orderNumber || `UD-${Math.floor(1000 + Math.random() * 9000)}`;
      const isCash = payload.paymentMode === 'CASH';
      const isSplit = payload.paymentMode === 'SPLIT';
      const paymentRef = isSplit
        ? `SPLIT: CASH ₹${(payload.cashAmount || 0).toFixed(2)} + UPI ₹${(payload.upiAmount || 0).toFixed(2)}`
        : isCash
        ? 'CASH_TERMINAL'
        : null;

      let holdNote: string | null = null;
      if (
        payload.customerGst ||
        payload.cgstAmount !== undefined ||
        payload.igstAmount !== undefined ||
        payload.customerPhone ||
        payload.customerName
      ) {
        const gstMeta = {
          custGst: payload.customerGst,
          custTrade: payload.customerTradeName,
          custAddr: payload.customerAddress,
          custName: payload.customerName,
          custPhone: payload.customerPhone,
          taxableSubtotal: payload.taxableSubtotal,
          cgst: payload.cgstAmount,
          sgst: payload.sgstAmount,
          igst: payload.igstAmount,
          isInterState: payload.isInterState,
          pos: payload.placeOfSupply,
          slabs: payload.gstSlabSummaries,
        };
        holdNote = `GST_META:${JSON.stringify(gstMeta)}`;
      }

      // 1. Insert order
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert({
          org_id: orgId,
          order_number: orderNumber,
          created_by_id: createdById || null,
          subtotal: payload.subtotal,
          tax_amount: payload.taxAmount,
          discount: payload.discount,
          total_amount: payload.totalAmount,
          payment_mode: payload.paymentMode,
          payment_status: isCash ? 'PAID' : 'PENDING',
          assigned_upi_id: payload.assignedUpiId || null,
          paid_at: isCash ? new Date().toISOString() : null,
          payment_reference: paymentRef,
          hold_note: holdNote,
        })
        .select()
        .single();

      if (orderErr) throw orderErr;

      // 2. Insert items
      if (payload.items && payload.items.length > 0) {
        const itemsToInsert = payload.items.map((it) => ({
          order_id: order.id,
          product_id: it.productId || null,
          product_name: it.productName,
          quantity: it.quantity,
          unit_price: it.unitPrice,
          tax_rate: it.taxRate,
          total_price: it.totalPrice,
        }));

        const { error: itemsErr } = await supabase.from('order_items').insert(itemsToInsert);
        if (itemsErr) {
          console.error('SupabaseData.createOrder order_items insert error:', itemsErr);
          throw itemsErr;
        }

        // Decrement inventory stock
        for (const it of payload.items) {
          if (it.productId) {
            const { data: p, error: prodFetchErr } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', it.productId)
              .single();
            if (prodFetchErr) {
              console.error('Stock fetch error:', prodFetchErr);
              throw prodFetchErr;
            }
            if (p) {
              const currentStock = parseFloat(p.current_stock || 0);
              const remaining = Math.max(0, currentStock - it.quantity);
              const { error: prodUpdErr } = await supabase
                .from('products')
                .update({
                  current_stock: remaining,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', it.productId);
              if (prodUpdErr) {
                console.error('Stock decrement error:', prodUpdErr);
                throw prodUpdErr;
              }

              const { error: logErr } = await supabase.from('stock_logs').insert({
                org_id: orgId,
                product_id: it.productId,
                change_type: 'SALE',
                quantity_changed: -it.quantity,
                remaining_stock: remaining,
                notes: `Sale in Order #${orderNumber}`,
              });
              if (logErr) {
                console.warn('Stock log insert warning:', logErr.message);
              }
            }
          }
        }
      }

      // 3. Fetch UPI account if assigned
      let assignedUpi: UpiAccount | undefined;
      let dynamicUpiUri = '';
      if (payload.assignedUpiId) {
        const { data: upi } = await supabase
          .from('upi_accounts')
          .select('*')
          .eq('id', payload.assignedUpiId)
          .single();
        if (upi) {
          assignedUpi = {
            id: upi.id,
            upiId: upi.upi_id,
            payeeName: upi.payee_name,
            bankName: upi.bank_name,
            dailyCap: parseFloat(upi.daily_cap || 0),
            currentDayReceived: parseFloat(upi.current_day_received || 0),
            remaining: Math.max(
              0,
              parseFloat(upi.daily_cap || 0) - parseFloat(upi.current_day_received || 0)
            ),
            percentUsed: 0,
            isThresholdReached: false,
            isActive: upi.is_active,
            isDefault: upi.is_default,
          };
          const upiChargeAmt = isSplit && payload.upiAmount !== undefined
            ? payload.upiAmount
            : payload.totalAmount;
          dynamicUpiUri = `upi://pay?pa=${upi.upi_id}&pn=${encodeURIComponent(
            upi.payee_name
          )}&am=${upiChargeAmt.toFixed(2)}&cu=INR&tn=Invoice-${orderNumber}`;
        }
      }

      const resolvedOrder: Order = {
        id: order.id,
        orderNumber: order.order_number,
        subtotal: parseFloat(order.subtotal || 0),
        taxAmount: parseFloat(order.tax_amount || 0),
        discount: parseFloat(order.discount || 0),
        totalAmount: parseFloat(order.total_amount || 0),
        paymentMode: order.payment_mode,
        cashAmount: payload.cashAmount,
        upiAmount: payload.upiAmount,
        paymentStatus: order.payment_status,
        assignedUpiId: order.assigned_upi_id,
        assignedUpi,
        dynamicUpiUri,
        paymentReference: order.payment_reference,
        customerGst: payload.customerGst,
        customerTradeName: payload.customerTradeName,
        customerAddress: payload.customerAddress,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        taxableSubtotal: payload.taxableSubtotal,
        cgstAmount: payload.cgstAmount,
        sgstAmount: payload.sgstAmount,
        igstAmount: payload.igstAmount,
        isInterState: payload.isInterState,
        placeOfSupply: payload.placeOfSupply,
        gstSlabSummaries: payload.gstSlabSummaries,
        createdAt: order.created_at,
        paidAt: order.paid_at,
        items: payload.items.map((it, idx) => ({
          id: `item-${idx}`,
          ...it,
        })),
      };

      // Also append to local cached orders
      await offlineSyncService.appendCachedOrder(resolvedOrder);

      return resolvedOrder;
    } catch (err) {
      if (offlineSyncService.isNetworkError(err)) {
        console.warn('Network offline during createOrder, queueing offline order:', err);
        return await offlineSyncService.createOrderOffline(payload, orgId, createdById);
      }
      console.error('SupabaseData.createOrder database error:', err);
      throw err;
    }
  },

  async holdOrder(orderId: string, note?: string): Promise<void> {
    const { data: existing } = await supabase
      .from('orders')
      .select('hold_note')
      .eq('id', orderId)
      .single();

    let combinedNote = note || 'Customer payment pending';
    if (existing?.hold_note && existing.hold_note.includes('GST_META:')) {
      const gstPart = existing.hold_note.split('GST_META:')[1];
      combinedNote = `${combinedNote}\nGST_META:${gstPart}`;
    }

    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: 'HOLD',
        hold_note: combinedNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);
    if (error) throw error;
  },

  async cancelOrder(
    orderId: string
  ): Promise<{
    order: { id: string; orderNumber: string; orgId: string };
    restoredItems: Array<{ productId: string; productName: string; quantity: number }>;
  }> {
    // 1. Fetch order details first
    const { data: order, error: fetchErr } = await supabase
      .from('orders')
      .select('id, org_id, order_number, payment_status')
      .eq('id', orderId)
      .single();

    if (fetchErr) {
      console.error('SupabaseData.cancelOrder fetch error:', fetchErr);
      throw fetchErr;
    }

    if (!order) {
      throw new Error('Order not found in database.');
    }

    // Guard: If already cancelled, do not double-restore stock
    if (order.payment_status === 'CANCELLED') {
      return {
        order: { id: order.id, orderNumber: order.order_number, orgId: order.org_id },
        restoredItems: [],
      };
    }

    // 2. Fetch order items to restore product stock
    const { data: orderItems, error: itemsErr } = await supabase
      .from('order_items')
      .select('product_id, product_name, quantity')
      .eq('order_id', orderId);

    if (itemsErr) {
      console.error('SupabaseData.cancelOrder order_items error:', itemsErr);
    }

    // 3. Update order status to CANCELLED
    const { error: updateErr } = await supabase
      .from('orders')
      .update({
        payment_status: 'CANCELLED',
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (updateErr) throw updateErr;

    // 4. Restore inventory for each item and insert stock_logs audit trail
    const restoredItems: Array<{ productId: string; productName: string; quantity: number }> = [];

    if (orderItems && orderItems.length > 0) {
      for (const item of orderItems) {
        if (item.product_id && item.quantity > 0) {
          try {
            const { data: prod } = await supabase
              .from('products')
              .select('id, current_stock')
              .eq('id', item.product_id)
              .single();

            if (prod) {
              const currentStock = parseFloat(prod.current_stock || 0);
              const qtyToRestore = parseFloat(item.quantity as any) || 0;
              const restoredStock = currentStock + qtyToRestore;

              const { error: restoreProdErr } = await supabase
                .from('products')
                .update({
                  current_stock: restoredStock,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.product_id);
              if (restoreProdErr) throw restoreProdErr;

              const { error: restoreLogErr } = await supabase.from('stock_logs').insert({
                org_id: order.org_id,
                product_id: item.product_id,
                change_type: 'RETURN',
                quantity_changed: qtyToRestore,
                remaining_stock: restoredStock,
                notes: `Restored stock from cancelled Order #${order.order_number}`,
              });
              if (restoreLogErr) console.warn('cancelOrder stock_logs warning:', restoreLogErr.message);

              restoredItems.push({
                productId: item.product_id,
                productName: item.product_name,
                quantity: qtyToRestore,
              });
            }
          } catch (stockErr) {
            console.error('Error restoring stock for product:', item.product_id, stockErr);
          }
        }
      }
    }

    return {
      order: { id: order.id, orderNumber: order.order_number, orgId: order.org_id },
      restoredItems,
    };
  },

  async manualVerifyPayment(orderId: string): Promise<void> {
    const { data: existingOrder, error: fetchErr } = await supabase
      .from('orders')
      .select('id, org_id, order_number, total_amount, payment_mode, payment_status, payment_reference, assigned_upi_id')
      .eq('id', orderId)
      .single();
    if (fetchErr) throw fetchErr;

    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: 'PAID',
        paid_at: nowIso,
        payment_reference: existingOrder?.payment_reference || 'MANUAL_VERIFIED',
        updated_at: nowIso,
      })
      .eq('id', orderId);
    if (error) throw error;

    if (existingOrder && existingOrder.payment_status !== 'PAID') {
      let upiPaidAmt = parseFloat(existingOrder.total_amount || 0);
      if (existingOrder.payment_mode === 'SPLIT' && existingOrder.payment_reference) {
        const match = existingOrder.payment_reference.match(/UPI\s*[₹Rs.]*\s*([0-9.]+)/i);
        if (match) {
          upiPaidAmt = parseFloat(match[1]) || upiPaidAmt;
        }
      }

      if (existingOrder.assigned_upi_id && upiPaidAmt > 0) {
        try {
          const { data: upiAcc } = await supabase
            .from('upi_accounts')
            .select('current_day_received, upi_id')
            .eq('id', existingOrder.assigned_upi_id)
            .single();
          if (upiAcc) {
            const newReceived = parseFloat(upiAcc.current_day_received || 0) + upiPaidAmt;
            const { error: upiUpdErr } = await supabase
              .from('upi_accounts')
              .update({
                current_day_received: newReceived,
                updated_at: nowIso,
              })
              .eq('id', existingOrder.assigned_upi_id);
            if (upiUpdErr) throw upiUpdErr;

            const { error: payLogErr } = await supabase.from('payment_logs').insert({
              org_id: existingOrder.org_id,
              order_id: existingOrder.id,
              amount: upiPaidAmt,
              utr: `MAN-${existingOrder.order_number}`,
              sender_name: 'Customer UPI',
              receiver_upi: upiAcc.upi_id || '',
              source: 'MANUAL_VERIFY',
              is_matched: true,
              raw_notification: `Manual confirmation for Order #${existingOrder.order_number} (Rs ${upiPaidAmt.toFixed(2)})`,
            });
            if (payLogErr) console.warn('manualVerifyPayment payment_logs warning:', payLogErr.message);
          }
        } catch (upiErr) {
          console.warn('UPI volume/log update warning during manualVerifyPayment:', upiErr);
        }
      }
    }
  },

  async deleteOrder(orderId: string): Promise<{
    order: { id: string; orderNumber: string; orgId: string };
    restoredItems: Array<{ productId: string; productName: string; quantity: number }>;
  }> {
    // 1. Fetch current order to preserve original status, org, and order number
    const { data: existing, error: fetchErr } = await supabase
      .from('orders')
      .select('id, org_id, order_number, payment_status, hold_note')
      .eq('id', orderId)
      .single();

    if (fetchErr) {
      console.error('SupabaseData.deleteOrder fetch error:', fetchErr);
      throw fetchErr;
    }

    if (!existing) {
      throw new Error('Order not found');
    }

    // Guard: If already deleted, do not double-restore stock
    if (existing.payment_status === 'DELETED') {
      return {
        order: { id: existing.id, orderNumber: existing.order_number, orgId: existing.org_id },
        restoredItems: [],
      };
    }

    // Determine if stock should be restored.
    // Stock is only restored if the order wasn't CANCELLED previously (cancelled orders already restored stock).
    const shouldRestoreStock = existing.payment_status !== 'CANCELLED';
    const restoredItems: Array<{ productId: string; productName: string; quantity: number }> = [];

    if (shouldRestoreStock) {
      // 2. Fetch order items to return purchased quantities back to stock
      const { data: orderItems, error: itemsErr } = await supabase
        .from('order_items')
        .select('product_id, product_name, quantity')
        .eq('order_id', orderId);

      if (itemsErr) {
        console.error('SupabaseData.deleteOrder order_items error:', itemsErr);
      }

      if (orderItems && orderItems.length > 0) {
        for (const item of orderItems) {
          if (item.product_id && item.quantity > 0) {
            try {
              const { data: prod } = await supabase
                .from('products')
                .select('id, current_stock')
                .eq('id', item.product_id)
                .single();

              if (prod) {
                const currentStock = parseFloat(prod.current_stock || 0);
                const qtyToRestore = parseFloat(item.quantity as any) || 0;
                const restoredStock = currentStock + qtyToRestore;

                const { error: delProdErr } = await supabase
                  .from('products')
                  .update({
                    current_stock: restoredStock,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.product_id);
                if (delProdErr) throw delProdErr;

                const { error: delLogErr } = await supabase.from('stock_logs').insert({
                  org_id: existing.org_id,
                  product_id: item.product_id,
                  change_type: 'RETURN',
                  quantity_changed: qtyToRestore,
                  remaining_stock: restoredStock,
                  notes: `Restored stock from deleted Order #${existing.order_number}`,
                });
                if (delLogErr) console.warn('deleteOrder stock_logs warning:', delLogErr.message);

                restoredItems.push({
                  productId: item.product_id,
                  productName: item.product_name,
                  quantity: qtyToRestore,
                });
              }
            } catch (stockErr) {
              console.error('Error restoring stock for product:', item.product_id, stockErr);
            }
          }
        }
      }
    }

    const backupData = JSON.stringify({
      origStatus: existing?.payment_status || 'PAID',
      deletedAt: new Date().toISOString(),
      prevHoldNote: existing?.hold_note || null,
      stockRestored: shouldRestoreStock,
    });

    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: 'DELETED',
        hold_note: `DELETED_BACKUP:${backupData}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (error) {
      console.error('SupabaseData.deleteOrder error:', error);
      throw error;
    }

    return {
      order: { id: existing.id, orderNumber: existing.order_number, orgId: existing.org_id },
      restoredItems,
    };
  },

  async restoreOrder(orderId: string): Promise<{
    order: { id: string; orderNumber: string; orgId: string };
    deductedItems: Array<{ productId: string; productName: string; quantity: number }>;
  }> {
    // 1. Fetch the deleted order to read backup information
    const { data: existing, error: fetchErr } = await supabase
      .from('orders')
      .select('id, org_id, order_number, hold_note')
      .eq('id', orderId)
      .single();

    if (fetchErr) {
      console.error('SupabaseData.restoreOrder fetch error:', fetchErr);
      throw fetchErr;
    }

    if (!existing) {
      throw new Error('Order not found');
    }

    let restoreStatus = 'PAID';
    let prevHoldNote: string | null = null;
    let stockWasRestored = true;

    if (existing?.hold_note && existing.hold_note.startsWith('DELETED_BACKUP:')) {
      try {
        const parsed = JSON.parse(existing.hold_note.replace('DELETED_BACKUP:', ''));
        restoreStatus = parsed.origStatus || 'PAID';
        prevHoldNote = parsed.prevHoldNote || null;
        if (parsed.stockRestored !== undefined) {
          stockWasRestored = parsed.stockRestored;
        } else {
          stockWasRestored = restoreStatus !== 'CANCELLED';
        }
      } catch (e) {
        restoreStatus = 'PAID';
        stockWasRestored = true;
      }
    }

    // 2. Re-deduct stock if stock was returned when the order was deleted
    const deductedItems: Array<{ productId: string; productName: string; quantity: number }> = [];

    if (stockWasRestored && restoreStatus !== 'CANCELLED') {
      const { data: orderItems, error: itemsErr } = await supabase
        .from('order_items')
        .select('product_id, product_name, quantity')
        .eq('order_id', orderId);

      if (itemsErr) {
        console.error('SupabaseData.restoreOrder order_items error:', itemsErr);
      }

      if (orderItems && orderItems.length > 0) {
        for (const item of orderItems) {
          if (item.product_id && item.quantity > 0) {
            try {
              const { data: prod } = await supabase
                .from('products')
                .select('id, current_stock')
                .eq('id', item.product_id)
                .single();

              if (prod) {
                const currentStock = parseFloat(prod.current_stock || 0);
                const qtyToDeduct = parseFloat(item.quantity as any) || 0;
                const newStock = Math.max(0, currentStock - qtyToDeduct);

                const { error: resProdErr } = await supabase
                  .from('products')
                  .update({
                    current_stock: newStock,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.product_id);
                if (resProdErr) throw resProdErr;

                const { error: resLogErr } = await supabase.from('stock_logs').insert({
                  org_id: existing.org_id,
                  product_id: item.product_id,
                  change_type: 'SALE',
                  quantity_changed: -qtyToDeduct,
                  remaining_stock: newStock,
                  notes: `Re-deducted stock from restored Order #${existing.order_number}`,
                });
                if (resLogErr) console.warn('restoreOrder stock_logs warning:', resLogErr.message);

                deductedItems.push({
                  productId: item.product_id,
                  productName: item.product_name,
                  quantity: qtyToDeduct,
                });
              }
            } catch (stockErr) {
              console.error('Error re-deducting stock for product:', item.product_id, stockErr);
            }
          }
        }
      }
    }

    // 3. Update order back to original status
    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: restoreStatus,
        hold_note: prevHoldNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (error) {
      console.error('SupabaseData.restoreOrder error:', error);
      throw error;
    }

    return {
      order: { id: existing.id, orderNumber: existing.order_number, orgId: existing.org_id },
      deductedItems,
    };
  },

  // ===================== PAYMENT LOGS & SIMULATION =====================
  async getPaymentLogs(orgId?: string): Promise<PaymentLog[]> {
    let query = supabase
      .from('payment_logs')
      .select('*, orders(order_number, total_amount)')
      .order('created_at', { ascending: false });

    if (orgId) {
      query = query.eq('org_id', orgId);
    }

    const { data, error } = await query;
    if (error) {
      console.error('SupabaseData.getPaymentLogs error:', error);
      throw error;
    }
    if (!data) return [];

    return data.map((l: any) => ({
      id: l.id,
      amount: parseFloat(l.amount || 0),
      utr: l.utr || '',
      senderName: l.sender_name || 'Bank UPI Customer',
      receiverUpi: l.receiver_upi || '',
      rawNotification: l.raw_notification || '',
      source: l.source || 'ANDROID_LISTENER',
      isMatched: l.is_matched ?? false,
      createdAt: l.created_at,
      order: l.orders
        ? {
            orderNumber: l.orders.order_number,
            totalAmount: parseFloat(l.orders.total_amount || 0),
          }
        : undefined,
    }));
  },

  async simulatePayment(
    orgId: string,
    payload: {
      amount: number;
      utr?: string;
      senderName?: string;
      receiverUpi?: string;
    }
  ): Promise<{ matchedOrder: Order | null; paymentLog: PaymentLog }> {
    const utr = payload.utr || `UTR${Date.now()}`;
    const amount = payload.amount;

    // Check for matching pending/hold order with exact amount
    const { data: matchedOrders } = await supabase
      .from('orders')
      .select('*, order_items(*), upi_accounts(*)')
      .eq('org_id', orgId)
      .in('payment_status', ['PENDING', 'HOLD'])
      .eq('total_amount', amount)
      .order('created_at', { ascending: false })
      .limit(1);

    const targetOrder = matchedOrders && matchedOrders.length > 0 ? matchedOrders[0] : null;

    // Insert payment log into Supabase
    const { data: log, error: logErr } = await supabase
      .from('payment_logs')
      .insert({
        org_id: orgId,
        order_id: targetOrder?.id || null,
        amount,
        utr,
        sender_name: payload.senderName || 'Tester Simulation',
        receiver_upi: payload.receiverUpi || '',
        source: 'TEST_BENCH',
        is_matched: !!targetOrder,
        raw_notification: `Received Rs ${amount} from Tester (Ref: ${utr})`,
      })
      .select()
      .single();

    if (logErr) throw logErr;

    let updatedOrder: Order | null = null;
    if (targetOrder) {
      const { error: ordPayErr } = await supabase
        .from('orders')
        .update({
          payment_status: 'PAID',
          paid_at: new Date().toISOString(),
          payment_reference: utr,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetOrder.id);
      if (ordPayErr) throw ordPayErr;

      // Update UPI account's current_day_received
      if (targetOrder.assigned_upi_id) {
        const { data: upiAcc } = await supabase
          .from('upi_accounts')
          .select('current_day_received')
          .eq('id', targetOrder.assigned_upi_id)
          .single();
        if (upiAcc) {
          const newReceived = parseFloat(upiAcc.current_day_received || 0) + amount;
          const { error: upiSimErr } = await supabase
            .from('upi_accounts')
            .update({ current_day_received: newReceived, updated_at: new Date().toISOString() })
            .eq('id', targetOrder.assigned_upi_id);
          if (upiSimErr) throw upiSimErr;
        }
      }

      updatedOrder = {
        id: targetOrder.id,
        orderNumber: targetOrder.order_number,
        subtotal: parseFloat(targetOrder.subtotal || 0),
        taxAmount: parseFloat(targetOrder.tax_amount || 0),
        discount: parseFloat(targetOrder.discount || 0),
        totalAmount: parseFloat(targetOrder.total_amount || 0),
        paymentMode: targetOrder.payment_mode,
        paymentStatus: 'PAID',
        assignedUpiId: targetOrder.assigned_upi_id,
        paymentReference: utr,
        createdAt: targetOrder.created_at,
        paidAt: new Date().toISOString(),
        items: (targetOrder.order_items || []).map((it: any) => ({
          id: it.id,
          productId: it.product_id,
          productName: it.product_name,
          quantity: parseFloat(it.quantity || 0),
          unitPrice: parseFloat(it.unit_price || 0),
          taxRate: parseFloat(it.tax_rate || 0),
          totalPrice: parseFloat(it.total_price || 0),
        })),
      };
    }

    return {
      matchedOrder: updatedOrder,
      paymentLog: {
        id: log.id,
        amount: parseFloat(log.amount),
        utr: log.utr,
        senderName: log.sender_name,
        receiverUpi: log.receiver_upi,
        source: log.source,
        isMatched: log.is_matched,
        createdAt: log.created_at,
      },
    };
  },

  // ===================== ORGANIZATION =====================
  async getOrganization(orgId?: string): Promise<Organization | null> {
    try {
      let targetOrgId = orgId;
      if (!targetOrgId || targetOrgId === 'undefined') {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: prof } = await supabase.from('profiles').select('org_id').eq('id', user.id).maybeSingle();
            targetOrgId = prof?.org_id || user.user_metadata?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
          }
        } catch {}
      }

      const isOrgUuid = targetOrgId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetOrgId);
      let query = supabase.from('organizations').select('*');
      if (isOrgUuid) {
        query = query.eq('id', targetOrgId);
      } else {
        query = query.eq('id', 'cb64a099-71de-4be8-b809-09d93605ca05');
      }
      let { data, error } = await query
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if ((error || !data) && targetOrgId) {
        const fallback = await supabase
          .from('organizations')
          .select('*')
          .eq('id', 'cb64a099-71de-4be8-b809-09d93605ca05')
          .maybeSingle();
        if (fallback.data) {
          data = fallback.data;
          error = null;
        }
      }

      if (error || !data) {
        if (orgId && (!error || offlineSyncService.isNetworkError(error))) {
          try {
            const cached = await AsyncStorage.getItem(`@udan_organization_${orgId}`);
            if (cached) return JSON.parse(cached);
          } catch {}
        }
        return null;
      }

      let resolvedName = data.name;
      const dbGstin = (data.gst_number && data.gst_number !== 'Not Registered') ? data.gst_number : undefined;
      let resolvedHasGst: boolean = data.has_gst !== undefined && data.has_gst !== null
        ? Boolean(data.has_gst)
        : Boolean(dbGstin);
      let resolvedGst = resolvedHasGst ? dbGstin : undefined;
      let resolvedPhone = data.phone || undefined;
      let resolvedAddress = data.address || undefined;
      let resolvedCurrency = data.currency || 'INR';
      let resolvedConstitution: string | undefined = data.constitution || undefined;
      let resolvedOwners: string[] | undefined = Array.isArray(data.owners) && data.owners.length > 0 ? data.owners : undefined;
      let resolvedLegalName: string | undefined = data.legal_name || undefined;
      let resolvedOrgImage: string | undefined = data.org_image || undefined;
      let resolvedFeatureDefaults: Organization['featureDefaults'] | undefined =
        data.feature_defaults || undefined;

      // 1. Only fill missing DB fields from Supabase Auth user metadata (never overwrite explicit DB has_gst/values!)
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.user_metadata) {
          const meta = user.user_metadata;
          if (!resolvedName && meta.orgName) resolvedName = meta.orgName;
          if (resolvedHasGst && !resolvedGst && meta.gstNumber && meta.gstNumber !== 'Not Registered') {
            resolvedGst = meta.gstNumber;
          }
          if (!resolvedPhone && meta.phone) resolvedPhone = meta.phone;
          if (!resolvedAddress && meta.address) resolvedAddress = meta.address;
          if (!resolvedConstitution && meta.constitution) resolvedConstitution = meta.constitution;
          if (!resolvedOwners && meta.owners) resolvedOwners = meta.owners;
          if (!resolvedLegalName && meta.legalName) resolvedLegalName = meta.legalName;
          if (!resolvedOrgImage && meta.orgImage) resolvedOrgImage = meta.orgImage;
          if (!resolvedFeatureDefaults && meta.orgFeatureDefaults) resolvedFeatureDefaults = meta.orgFeatureDefaults;
        }
      } catch {}

      // 2. If phone is still missing, check profiles table
      if (!resolvedPhone && data.id) {
        try {
          const { data: adminProf } = await supabase
            .from('profiles')
            .select('phone')
            .eq('org_id', data.id)
            .not('phone', 'is', null)
            .limit(1)
            .maybeSingle();
          if (adminProf?.phone) {
            resolvedPhone = adminProf.phone;
          }
        } catch {}
      }

      const resolvedOrg: Organization = {
        id: data.id,
        name: resolvedName,
        phone: resolvedPhone || undefined,
        address: resolvedAddress || undefined,
        hasGst: resolvedHasGst,
        gstNumber: resolvedHasGst && resolvedGst && resolvedGst !== 'Not Registered' ? resolvedGst : undefined,
        currency: resolvedCurrency,
        legalName: resolvedLegalName,
        constitution: resolvedConstitution,
        owners: resolvedOwners,
        orgImage: resolvedOrgImage,
        featureDefaults: resolvedFeatureDefaults,
      };

      // Keep local persistent cache synchronized with DB
      try {
        await AsyncStorage.setItem(`@udan_organization_${data.id}`, JSON.stringify(resolvedOrg));
      } catch {}

      return resolvedOrg;
    } catch {
      return null;
    }
  },

  async updateOrganization(
    orgId: string,
    updates: {
      name?: string;
      phone?: string;
      contactEmail?: string;
      address?: string;
      hasGst?: boolean;
      gstNumber?: string | null;
      currency?: string;
      legalName?: string;
      constitution?: string;
      owners?: string[];
      orgImage?: string | null;
      featureDefaults?: Organization['featureDefaults'];
    }
  ): Promise<Organization> {
    const cleanGst = updates.gstNumber && updates.gstNumber !== 'Not Registered'
      ? updates.gstNumber.trim().toUpperCase()
      : undefined;

    const payload: any = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.phone !== undefined) payload.phone = updates.phone || null;
    if (updates.address !== undefined) payload.address = updates.address || null;
    if (updates.hasGst !== undefined) {
      const nextHasGst = Boolean(updates.hasGst && cleanGst);
      payload.has_gst = nextHasGst;
      payload.gst_number = nextHasGst ? cleanGst : null;
    } else if (updates.gstNumber !== undefined) {
      payload.has_gst = Boolean(cleanGst);
      payload.gst_number = cleanGst || null;
    }
    if (updates.currency !== undefined) payload.currency = updates.currency;
    if (updates.legalName !== undefined) payload.legal_name = updates.legalName || null;
    if (updates.constitution !== undefined) payload.constitution = updates.constitution || null;
    if (updates.owners !== undefined) payload.owners = updates.owners || [];
    if (updates.orgImage !== undefined) payload.org_image = updates.orgImage || null;
    if (updates.contactEmail !== undefined) {
      const { data: existing, error: readError } = await supabase.from('organizations').select('feature_defaults').eq('id', orgId).single();
      if (readError) throw new Error(readError.message || 'Could not load organization settings.');
      payload.feature_defaults = { ...(existing?.feature_defaults || {}), ...(updates.featureDefaults || {}), contactEmail: updates.contactEmail.trim() };
    } else if (updates.featureDefaults !== undefined) payload.feature_defaults = updates.featureDefaults;

    // 1. Update organizations table in Supabase (throw on error so UI never silently diverges)
    const { data, error } = await supabase
      .from('organizations')
      .update(payload)
      .eq('id', orgId)
      .select()
      .single();

    if (error) {
      console.error('Organizations table update error:', error);
      throw new Error(error.message || 'Failed to update organization in Supabase.');
    }

    const savedName = data?.name || updates.name || 'udan';
    const savedPhone = data?.phone || undefined;
    const savedAddress = data?.address || undefined;
    const rawSavedGst = (data?.gst_number && data.gst_number !== 'Not Registered') ? data.gst_number : undefined;
    const savedHasGst: boolean = data?.has_gst !== undefined && data?.has_gst !== null
      ? Boolean(data.has_gst && rawSavedGst)
      : Boolean(rawSavedGst);
    const savedGst = savedHasGst ? rawSavedGst : undefined;
    const savedCurrency = data?.currency || updates.currency || 'INR';
    const savedLegalName = data?.legal_name || undefined;
    const savedConstitution = data?.constitution || undefined;
    const savedOwners = Array.isArray(data?.owners) && data.owners.length > 0 ? data.owners : undefined;
    const savedOrgImage = data?.org_image || undefined;
    const savedFeatureDefaults = data?.feature_defaults || undefined;

    // 2. Also sync phone to profiles table in database for the active user
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && updates.phone !== undefined) {
        await supabase
          .from('profiles')
          .update({ phone: savedPhone || null, updated_at: new Date().toISOString() })
          .eq('id', user.id);
      }
    } catch (pErr: any) {
      console.warn('Profile table sync warning:', pErr?.message || pErr);
    }

    // 3. Mirror compact fields to Supabase Auth metadata (never store base64 images in JWT claims)
    try {
      const metaUpdate: Record<string, any> = {
        orgName: savedName,
        phone: savedPhone || null,
        address: savedAddress || null,
        gstNumber: savedGst || null,
        hasGst: savedHasGst,
        constitution: savedConstitution || null,
        owners: savedOwners || [],
        legalName: savedLegalName || null,
        orgImage: null,
        profileImage: null,
        avatarUrl: null,
        teamMembers: null,
      };
      if (updates.featureDefaults !== undefined) {
        metaUpdate.orgFeatureDefaults = savedFeatureDefaults;
      }
      await supabase.auth.updateUser({ data: metaUpdate });
    } catch (authErr) {
      console.warn('Supabase auth metadata update warning:', authErr);
    }

    // 4. Save to local cache synchronized with DB
    const resultOrg: Organization = {
      id: orgId,
      name: savedName,
      phone: savedPhone,
      address: savedAddress,
      hasGst: savedHasGst,
      gstNumber: savedGst,
      currency: savedCurrency,
      constitution: savedConstitution,
      owners: savedOwners,
      legalName: savedLegalName,
      orgImage: savedOrgImage,
      featureDefaults: savedFeatureDefaults,
    };

    try {
      await AsyncStorage.setItem(`@udan_organization_${orgId}`, JSON.stringify(resultOrg));
    } catch {}

    return resultOrg;
  },

  // ===================== TEAM & STAFF MEMBERS =====================
  async getTeamMembers(orgId: string): Promise<TeamMember[]> {
    const isOrgUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orgId);
    let query = supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (isOrgUuid) {
      query = query.eq('org_id', orgId);
    }

    const { data: profiles, error } = await query;

    if (error) {
      console.error('SupabaseData.getTeamMembers error:', error);
      if (offlineSyncService.isNetworkError(error)) {
        try {
          const cachedRaw = await AsyncStorage.getItem(`@udan_team_${orgId}`);
          if (cachedRaw) return JSON.parse(cachedRaw);
        } catch {}
      }
      throw error;
    }

    const mapped: TeamMember[] = (profiles || []).map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email || '',
      role: (p.role || 'CASHIER').toUpperCase() as 'ADMIN' | 'CASHIER',
      phone: p.phone || undefined,
      isActive: p.is_active !== false,
      barcodeScannerEnabled: p.barcode_scanner_enabled ?? true,
      numpadPosEnabled: p.numpad_pos_enabled ?? true,
    }));

    try {
      await AsyncStorage.setItem(`@udan_team_${orgId}`, JSON.stringify(mapped));
    } catch {}

    return mapped;
  },

  async addTeamMember(orgId: string, member: TeamMember, orgName?: string): Promise<TeamMember[]> {
    const cleanEmail = member.email.trim().toLowerCase();
    const cleanName = member.name.trim();
    const cleanPhone = member.phone?.trim() || null;
    const password = member.basePassword || 'UdanPass2026!';
    const barcodeEnabled = member.barcodeScannerEnabled ?? true;
    const numpadEnabled = member.numpadPosEnabled ?? true;

    // 1. Resolve valid UUID for org_id first
    const isOrgUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orgId);
    let validOrgId: string | null = isOrgUuid ? orgId : null;
    if (!validOrgId) {
      const { data: orgs, error: orgErr } = await supabase.from('organizations').select('id').limit(1);
      if (orgErr) throw orgErr;
      if (orgs && orgs.length > 0) {
        validOrgId = orgs[0].id;
      }
    }
    if (!validOrgId) {
      throw new Error('Could not resolve a valid store organization ID.');
    }

    // 2. Create Supabase Auth user via ephemeral client (so current admin stays logged in)
    let assignedId = member.id;
    let relinkedExisting = false;

    const ephemeral = createEphemeralClient();
    const { data: signUpData, error: signUpError } = await ephemeral.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          name: cleanName,
          role: member.role,
          orgId: validOrgId,
          orgName: orgName || 'udan store',
          isOwner: false,
          barcodeScannerEnabled: barcodeEnabled,
          numpadPosEnabled: numpadEnabled,
        },
      },
    });

    if (signUpError) {
      const msg = signUpError.message || '';
      if (msg.toLowerCase().includes('already registered')) {
        const { data: relinkedId, error: relinkErr } = await supabase.rpc('relink_revoked_team_member', {
          target_org_id: validOrgId,
          member_email: cleanEmail,
          member_name: cleanName,
          member_password: password,
          member_role: member.role,
          member_phone: cleanPhone,
          member_barcode_enabled: barcodeEnabled,
          member_numpad_enabled: numpadEnabled,
        });
        if (relinkErr) {
          throw new Error(relinkErr.message || `A user with email "${cleanEmail}" is already registered.`);
        }
        if (!relinkedId) {
          throw new Error(`A user with email "${cleanEmail}" is already registered.`);
        }
        assignedId = relinkedId;
        relinkedExisting = true;
      } else {
        throw new Error(msg || 'Failed to create staff credentials in Supabase Auth.');
      }
    } else if (signUpData?.user?.id) {
      assignedId = signUpData.user.id;
    }

    if (!assignedId) {
      throw new Error('Supabase Auth did not return a user ID for the new member.');
    }

    // 3. Sync confirmed Auth + `profiles` record atomically via RPC (throw on failure!)
    if (!relinkedExisting) {
      const { error: syncErr } = await supabase.rpc('sync_team_member_profile', {
        target_member_id: assignedId,
        target_org_id: validOrgId,
        member_name: cleanName,
        member_email: cleanEmail,
        member_role: member.role,
        member_phone: cleanPhone,
        member_barcode_enabled: barcodeEnabled,
        member_numpad_enabled: numpadEnabled,
      });

      if (syncErr) {
        const { error: profileErr } = await supabase.from('profiles').upsert({
          id: assignedId,
          org_id: validOrgId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          role: member.role,
          barcode_scanner_enabled: barcodeEnabled,
          numpad_pos_enabled: numpadEnabled,
          is_active: true,
          updated_at: new Date().toISOString(),
        });
        if (profileErr) {
          throw new Error(profileErr.message || syncErr.message || 'Failed to save staff profile to Supabase.');
        }
      }
    }

    try {
      await AsyncStorage.setItem(
        `@udan_app_settings_${assignedId}`,
        JSON.stringify({
          barcodeScannerEnabled: barcodeEnabled,
          numpadPosEnabled: numpadEnabled,
        })
      );
    } catch {}

    try {
      await supabase.auth.updateUser({ data: { teamMembers: null } });
    } catch {}

    return await this.getTeamMembers(validOrgId);
  },

  async removeTeamMember(orgId: string, memberId: string): Promise<TeamMember[]> {
    const { error: revokeErr } = await supabase.rpc('revoke_store_team_member', {
      target_member_id: memberId,
      target_org_id: orgId,
    });
    if (revokeErr) {
      throw new Error(revokeErr.message || 'Failed to revoke staff login access.');
    }

    const { error: delErr } = await supabase
      .from('profiles')
      .delete()
      .eq('id', memberId)
      .eq('org_id', orgId);
    if (delErr) {
      throw new Error(delErr.message || 'Failed to remove staff profile from Supabase.');
    }

    try {
      await AsyncStorage.removeItem(`@udan_app_settings_${memberId}`);
      await supabase.auth.updateUser({ data: { teamMembers: null } });
    } catch {}

    return await this.getTeamMembers(orgId);
  },

  async updateTeamMember(
    orgId: string,
    memberId: string,
    updates: {
      name?: string;
      email?: string;
      role?: 'ADMIN' | 'CASHIER';
      phone?: string;
      isActive?: boolean;
      newPassword?: string;
      barcodeScannerEnabled?: boolean;
      numpadPosEnabled?: boolean;
    }
  ): Promise<TeamMember[]> {
    const cleanPassword = updates.newPassword && updates.newPassword.trim().length >= 6
      ? updates.newPassword.trim()
      : null;
    const cleanEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : undefined;

    // 1. Update both `profiles` and `auth.users` (+ `auth.identities` for login email) atomically via RPC
    const { error: rpcErr } = await supabase.rpc('update_store_team_member', {
      target_member_id: memberId,
      new_name: updates.name !== undefined ? updates.name.trim() : null,
      new_role: updates.role !== undefined ? updates.role : null,
      new_phone: updates.phone !== undefined ? updates.phone.trim() : null,
      new_is_active: updates.isActive !== undefined ? updates.isActive : null,
      new_password: cleanPassword,
      new_barcode_scanner_enabled: updates.barcodeScannerEnabled !== undefined ? updates.barcodeScannerEnabled : null,
      new_numpad_pos_enabled: updates.numpadPosEnabled !== undefined ? updates.numpadPosEnabled : null,
      new_email: cleanEmail || null,
    });

    if (rpcErr) {
      const msg = rpcErr.message || '';
      if (msg.toLowerCase().includes('already exists') || msg.toLowerCase().includes('valid email')) {
        throw new Error(msg);
      }
      console.warn('[updateTeamMember] RPC fallback to direct profile update:', msg);
      const profileUpdates: any = { updated_at: new Date().toISOString() };
      if (updates.name !== undefined) profileUpdates.name = updates.name.trim();
      if (cleanEmail) profileUpdates.email = cleanEmail;
      if (updates.role !== undefined) profileUpdates.role = updates.role;
      if (updates.phone !== undefined) profileUpdates.phone = updates.phone.trim() || null;
      if (updates.isActive !== undefined) profileUpdates.is_active = updates.isActive;
      if (updates.barcodeScannerEnabled !== undefined) {
        profileUpdates.barcode_scanner_enabled = updates.barcodeScannerEnabled;
      }
      if (updates.numpadPosEnabled !== undefined) {
        profileUpdates.numpad_pos_enabled = updates.numpadPosEnabled;
      }

      const { error: directErr } = await supabase
        .from('profiles')
        .update(profileUpdates)
        .eq('id', memberId);

      if (directErr) {
        throw new Error(directErr.message || msg || 'Failed to update team member in Supabase.');
      }
    }

    if (cleanEmail) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id === memberId && user.email?.toLowerCase() !== cleanEmail) {
          await supabase.auth.refreshSession();
        }
      } catch {}
    }

    // 2. Persist per-user terminal preferences in local storage & clear legacy teamMembers metadata
    try {
      const userSettingsKey = `@udan_app_settings_${memberId}`;
      const rawUserSet = await AsyncStorage.getItem(userSettingsKey);
      const userSet = rawUserSet ? JSON.parse(rawUserSet) : {};
      if (updates.barcodeScannerEnabled !== undefined) {
        userSet.barcodeScannerEnabled = updates.barcodeScannerEnabled;
      }
      if (updates.numpadPosEnabled !== undefined) {
        userSet.numpadPosEnabled = updates.numpadPosEnabled;
      }
      await AsyncStorage.setItem(userSettingsKey, JSON.stringify(userSet));
    } catch {}

    try {
      await supabase.auth.updateUser({ data: { teamMembers: null } });
    } catch {}

    return await this.getTeamMembers(orgId);
  },

  async toggleTeamMemberActive(orgId: string, memberId: string, isActive: boolean): Promise<TeamMember[]> {
    return this.updateTeamMember(orgId, memberId, { isActive });
  },
};
