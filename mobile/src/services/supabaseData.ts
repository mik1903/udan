import { supabase, createEphemeralClient } from './supabase';
import { Product, UpiAccount, Order, OrderItem, PaymentLog, Organization } from '../types';
import { TeamMember } from './supabaseAuth';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
    let { data, error } = await query;

    // Fallback: If filtered query returned 0 rows, query all products accessible to the user
    if ((!data || data.length === 0) && targetOrgId) {
      const fallbackQuery = await supabase.from('products').select('*').order('name');
      if (fallbackQuery.data && fallbackQuery.data.length > 0) {
        data = fallbackQuery.data;
      }
    }

    if (error && (!data || data.length === 0)) {
      console.error('SupabaseData.getProducts error:', error);
      try {
        const cached = await AsyncStorage.getItem('@udan_cached_products_v1');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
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
      imageUrl: p.image_url || undefined,
      isActive: p.is_active ?? true,
    }));

    if (mapped.length > 0) {
      try {
        await AsyncStorage.setItem('@udan_cached_products_v1', JSON.stringify(mapped));
      } catch {}
    }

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

  async updateProduct(id: string, updates: Partial<Product>): Promise<void> {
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
    if (updates.imageUrl !== undefined) dbPayload.image_url = updates.imageUrl;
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
    await supabase.from('stock_logs').insert({
      org_id: orgId,
      product_id: id,
      change_type: 'RESTOCK',
      quantity_changed: qty,
      remaining_stock: newStock,
      notes: `Manual Restock +${qty} units via Terminal`,
    });
  },

  // ===================== UPI ACCOUNTS =====================
  async getUpiAccounts(orgId?: string): Promise<UpiAccount[]> {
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

    return data.map((u: any) => {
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

    return data.map((o: any) => {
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
        holdNote: o.hold_note,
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
      }

      // Decrement inventory stock
      for (const it of payload.items) {
        if (it.productId) {
          try {
            const { data: p } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', it.productId)
              .single();
            if (p) {
              const currentStock = parseFloat(p.current_stock || 0);
              const remaining = Math.max(0, currentStock - it.quantity);
              await supabase
                .from('products')
                .update({ current_stock: remaining })
                .eq('id', it.productId);

              await supabase.from('stock_logs').insert({
                org_id: orgId,
                product_id: it.productId,
                change_type: 'SALE',
                quantity_changed: -it.quantity,
                remaining_stock: remaining,
                notes: `Sale in Order #${orderNumber}`,
              });
            }
          } catch (e) {
            console.error('Stock decrement error:', e);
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

    return {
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

              await supabase
                .from('products')
                .update({
                  current_stock: restoredStock,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.product_id);

              await supabase.from('stock_logs').insert({
                org_id: order.org_id,
                product_id: item.product_id,
                change_type: 'RETURN',
                quantity_changed: qtyToRestore,
                remaining_stock: restoredStock,
                notes: `Restored stock from cancelled Order #${order.order_number}`,
              });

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
    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: 'PAID',
        paid_at: new Date().toISOString(),
        payment_reference: 'MANUAL_VERIFIED',
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);
    if (error) throw error;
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

                await supabase
                  .from('products')
                  .update({
                    current_stock: restoredStock,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.product_id);

                await supabase.from('stock_logs').insert({
                  org_id: existing.org_id,
                  product_id: item.product_id,
                  change_type: 'RETURN',
                  quantity_changed: qtyToRestore,
                  remaining_stock: restoredStock,
                  notes: `Restored stock from deleted Order #${existing.order_number}`,
                });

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

                await supabase
                  .from('products')
                  .update({
                    current_stock: newStock,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', item.product_id);

                await supabase.from('stock_logs').insert({
                  org_id: existing.org_id,
                  product_id: item.product_id,
                  change_type: 'SALE',
                  quantity_changed: -qtyToDeduct,
                  remaining_stock: newStock,
                  notes: `Re-deducted stock from restored Order #${existing.order_number}`,
                });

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
      await supabase
        .from('orders')
        .update({
          payment_status: 'PAID',
          paid_at: new Date().toISOString(),
          payment_reference: utr,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetOrder.id);

      // Update UPI account's current_day_received
      if (targetOrder.assigned_upi_id) {
        const { data: upiAcc } = await supabase
          .from('upi_accounts')
          .select('current_day_received')
          .eq('id', targetOrder.assigned_upi_id)
          .single();
        if (upiAcc) {
          const newReceived = parseFloat(upiAcc.current_day_received || 0) + amount;
          await supabase
            .from('upi_accounts')
            .update({ current_day_received: newReceived })
            .eq('id', targetOrder.assigned_upi_id);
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
        if (orgId) {
          try {
            const cached = await AsyncStorage.getItem(`@udan_organization_${orgId}`);
            if (cached) return JSON.parse(cached);
          } catch {}
        }
        return null;
      }

      let resolvedName = data.name;
      let resolvedGst = (data.gst_number && data.gst_number !== 'Not Registered') ? data.gst_number : undefined;
      let resolvedPhone = data.phone || undefined;
      let resolvedAddress = data.address || undefined;
      let resolvedCurrency = data.currency || 'INR';
      let resolvedConstitution: string | undefined = undefined;
      let resolvedOwners: string[] | undefined = undefined;
      let resolvedLegalName: string | undefined = undefined;

      // 1. Check Supabase Auth user metadata
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.user_metadata) {
          const meta = user.user_metadata;
          if (meta.orgName) resolvedName = meta.orgName;
          if (meta.gstNumber && meta.gstNumber !== 'Not Registered') resolvedGst = meta.gstNumber;
          if (meta.phone && !resolvedPhone) resolvedPhone = meta.phone;
          if (meta.address && !resolvedAddress) resolvedAddress = meta.address;
          if (meta.constitution) resolvedConstitution = meta.constitution;
          if (meta.owners) resolvedOwners = meta.owners;
          if (meta.legalName) resolvedLegalName = meta.legalName;
        }
      } catch {}

      // 2. If phone is not in organizations table or user metadata, check profiles table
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

      // 3. Fallback to local storage cache if any field remains unset
      try {
        const storedOrgRaw = await AsyncStorage.getItem(`@udan_organization_${data.id}`);
        if (storedOrgRaw) {
          const parsedOrg = JSON.parse(storedOrgRaw);
          if (!resolvedPhone && parsedOrg.phone) resolvedPhone = parsedOrg.phone;
          if (!resolvedAddress && parsedOrg.address) resolvedAddress = parsedOrg.address;
          if (!resolvedGst && parsedOrg.gstNumber && parsedOrg.gstNumber !== 'Not Registered') resolvedGst = parsedOrg.gstNumber;
          if (!resolvedConstitution && parsedOrg.constitution) resolvedConstitution = parsedOrg.constitution;
          if (!resolvedOwners && parsedOrg.owners) resolvedOwners = parsedOrg.owners;
          if (!resolvedLegalName && parsedOrg.legalName) resolvedLegalName = parsedOrg.legalName;
        }

        const storedExtra = await AsyncStorage.getItem(`@udan_org_extra_${data.id}`);
        if (storedExtra) {
          const parsed = JSON.parse(storedExtra);
          if (!resolvedConstitution && parsed.constitution) resolvedConstitution = parsed.constitution;
          if (!resolvedOwners && parsed.owners) resolvedOwners = parsed.owners;
          if (!resolvedLegalName && parsed.legalName) resolvedLegalName = parsed.legalName;
        }
      } catch {}

      const resolvedOrg: Organization = {
        id: data.id,
        name: resolvedName,
        phone: resolvedPhone || undefined,
        address: resolvedAddress || undefined,
        gstNumber: resolvedGst && resolvedGst !== 'Not Registered' ? resolvedGst : undefined,
        currency: resolvedCurrency,
        legalName: resolvedLegalName,
        constitution: resolvedConstitution,
        owners: resolvedOwners,
      };

      // Keep local persistent storage synchronized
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
      address?: string;
      gstNumber?: string | null;
      currency?: string;
      legalName?: string;
      constitution?: string;
      owners?: string[];
    }
  ): Promise<Organization> {
    const cleanGst = updates.gstNumber && updates.gstNumber !== 'Not Registered'
      ? updates.gstNumber.trim().toUpperCase()
      : undefined;

    const payload: any = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.address !== undefined) payload.address = updates.address;
    if (updates.gstNumber !== undefined) payload.gst_number = cleanGst || null;
    if (updates.currency !== undefined) payload.currency = updates.currency;

    let savedName = updates.name || 'udan';
    let savedPhone = updates.phone;
    let savedAddress = updates.address;
    let savedGst = cleanGst;
    let savedCurrency = updates.currency || 'INR';
    let savedConstitution = updates.constitution;
    let savedOwners = updates.owners;
    let savedLegalName = updates.legalName;

    // 1. Update organizations table in Supabase
    try {
      const { data, error } = await supabase
        .from('organizations')
        .update(payload)
        .eq('id', orgId)
        .select();

      if (!error && data && data.length > 0) {
        const row = data[0];
        savedName = row.name || savedName;
        if (row.phone) savedPhone = row.phone;
        if (row.address) savedAddress = row.address;
        if (row.gst_number) savedGst = row.gst_number;
        if (row.currency) savedCurrency = row.currency;
      } else if (error) {
        console.warn('Organizations table update error:', error.message);
      }
    } catch (dbErr: any) {
      console.warn('Organizations table direct update error:', dbErr?.message || dbErr);
    }

    // 2. Also sync phone to profiles table in database for the active admin user
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const profPayload: any = { updated_at: new Date().toISOString() };
        if (savedPhone) profPayload.phone = savedPhone;
        await supabase.from('profiles').update(profPayload).eq('id', user.id);
      }
    } catch (pErr: any) {
      console.warn('Profile table sync warning:', pErr?.message || pErr);
    }

    // 3. Always persist organization details to Supabase Auth metadata for seamless cross-device synchronization
    try {
      await supabase.auth.updateUser({
        data: {
          orgName: savedName,
          phone: savedPhone || undefined,
          address: savedAddress || undefined,
          gstNumber: savedGst || undefined,
          hasGst: !!savedGst,
          constitution: savedConstitution || undefined,
          owners: savedOwners || undefined,
          legalName: savedLegalName || undefined,
        },
      });
    } catch (authErr) {
      console.warn('Supabase auth metadata update warning:', authErr);
    }

    // 4. Save to local storage for instant persistent caching
    const resultOrg: Organization = {
      id: orgId,
      name: savedName,
      phone: savedPhone || undefined,
      address: savedAddress || undefined,
      gstNumber: savedGst || undefined,
      currency: savedCurrency,
      constitution: savedConstitution,
      owners: savedOwners,
      legalName: savedLegalName,
    };

    try {
      await AsyncStorage.setItem(`@udan_organization_${orgId}`, JSON.stringify(resultOrg));
      await AsyncStorage.setItem(
        `@udan_org_extra_${orgId}`,
        JSON.stringify({
          constitution: savedConstitution,
          owners: savedOwners,
          legalName: savedLegalName,
        })
      );
    } catch {}

    return resultOrg;
  },

  // ===================== TEAM & STAFF MEMBERS =====================
  async getTeamMembers(orgId: string): Promise<TeamMember[]> {
    try {
      const isOrgUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orgId);
      let query = supabase.from('profiles').select('*');
      if (isOrgUuid) {
        query = query.eq('org_id', orgId);
      }
      const { data: profiles, error } = await query;

      const { data: { user } } = await supabase.auth.getUser();
      const metaMembers: TeamMember[] = Array.isArray(user?.user_metadata?.teamMembers) ? user.user_metadata.teamMembers : [];
      const cachedRaw = await AsyncStorage.getItem(`@udan_team_${orgId}`);
      const cachedMembers: TeamMember[] = cachedRaw ? JSON.parse(cachedRaw) : [];

      if (!error && profiles && profiles.length > 0) {
        return profiles.map((p) => {
          const fromMeta = metaMembers.find((m) => m.id === p.id || m.email?.toLowerCase() === p.email?.toLowerCase());
          const fromCache = cachedMembers.find((m) => m.id === p.id || m.email?.toLowerCase() === p.email?.toLowerCase());
          return {
            id: p.id,
            name: p.name,
            email: p.email || '',
            role: (p.role || 'CASHIER').toUpperCase() as 'ADMIN' | 'CASHIER',
            phone: p.phone || undefined,
            isActive: p.is_active !== false,
            barcodeScannerEnabled: fromMeta?.barcodeScannerEnabled !== undefined
              ? fromMeta.barcodeScannerEnabled
              : fromCache?.barcodeScannerEnabled,
            numpadPosEnabled: fromMeta?.numpadPosEnabled !== undefined
              ? fromMeta.numpadPosEnabled
              : fromCache?.numpadPosEnabled,
          };
        });
      }

      if (metaMembers.length > 0) {
        return metaMembers;
      }

      if (cachedMembers.length > 0) {
        return cachedMembers;
      }
      return [];
    } catch {
      return [];
    }
  },

  async addTeamMember(orgId: string, member: TeamMember, orgName?: string): Promise<TeamMember[]> {
    let assignedId = member.id;

    // 1. Create Supabase Auth user via ephemeral client (so current admin stays logged in)
    try {
      const ephemeral = createEphemeralClient();
      const cleanEmail = member.email.trim().toLowerCase();
      const password = member.basePassword || 'UdanPass2026!';

      const { data: signUpData, error: signUpError } = await ephemeral.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          data: {
            name: member.name.trim(),
            role: member.role,
            orgId: orgId,
            orgName: orgName || 'udan store',
            isOwner: false,
            barcodeScannerEnabled: member.barcodeScannerEnabled,
            numpadPosEnabled: member.numpadPosEnabled,
          },
        },
      });

      if (signUpError) {
        const msg = signUpError.message || '';
        if (msg.toLowerCase().includes('already registered')) {
          throw new Error(`A user with email "${cleanEmail}" is already registered.`);
        }
        throw new Error(msg || 'Failed to create staff credentials in Supabase Auth.');
      }

      if (signUpData?.user?.id) {
        assignedId = signUpData.user.id;
      }
    } catch (authErr: any) {
      console.error('addTeamMember: Auth creation error:', authErr);
      throw authErr;
    }

    const memberWithId: TeamMember = {
      ...member,
      id: assignedId,
    };

    // 2. Resolve valid UUID for org_id if possible
    const isOrgUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orgId);
    let validOrgId: string | null = isOrgUuid ? orgId : null;
    if (!validOrgId) {
      try {
        const { data: orgs } = await supabase.from('organizations').select('id').limit(1);
        if (orgs && orgs.length > 0) {
          validOrgId = orgs[0].id;
        }
      } catch {}
    }

    // 3. Upsert into Supabase `profiles` table
    try {
      const { error: profileErr } = await supabase.from('profiles').upsert({
        id: assignedId,
        org_id: validOrgId || undefined,
        name: member.name.trim(),
        email: member.email.trim().toLowerCase(),
        role: member.role,
        is_active: true,
        updated_at: new Date().toISOString(),
      });
      if (profileErr) {
        console.warn('Upsert into profiles warning:', profileErr.message);
      }
    } catch (pErr) {
      console.warn('Profile upsert failed:', pErr);
    }

    // 4. Update local cache and admin user metadata
    const current = await this.getTeamMembers(orgId);
    const updated = [
      ...current.filter((m) => m.id !== assignedId && m.email !== member.email.toLowerCase()),
      memberWithId,
    ];

    try {
      await AsyncStorage.setItem(`@udan_team_${orgId}`, JSON.stringify(updated));
    } catch {}

    try {
      await AsyncStorage.setItem(
        `@udan_app_settings_${assignedId}`,
        JSON.stringify({
          barcodeScannerEnabled: member.barcodeScannerEnabled,
          numpadPosEnabled: member.numpadPosEnabled,
        })
      );
    } catch {}

    try {
      await supabase.auth.updateUser({
        data: {
          teamMembers: updated,
        },
      });
    } catch {}

    return updated;
  },

  async removeTeamMember(orgId: string, memberId: string): Promise<TeamMember[]> {
    try {
      const current = await this.getTeamMembers(orgId);
      const updated = current.filter((m) => m.id !== memberId);

      await AsyncStorage.setItem(`@udan_team_${orgId}`, JSON.stringify(updated));

      try {
        await supabase.auth.updateUser({
          data: {
            teamMembers: updated,
          },
        });
      } catch {}

      try {
        await supabase.from('profiles').delete().eq('id', memberId);
      } catch {}

      return updated;
    } catch (e) {
      console.warn('removeTeamMember error:', e);
      return [];
    }
  },

  async updateTeamMember(
    orgId: string,
    memberId: string,
    updates: {
      name?: string;
      role?: 'ADMIN' | 'CASHIER';
      phone?: string;
      isActive?: boolean;
      newPassword?: string;
      barcodeScannerEnabled?: boolean;
      numpadPosEnabled?: boolean;
    }
  ): Promise<TeamMember[]> {
    try {
      // 1. Call secure RPC update_store_team_member
      try {
        await supabase.rpc('update_store_team_member', {
          target_member_id: memberId,
          new_name: updates.name !== undefined ? updates.name.trim() : null,
          new_role: updates.role !== undefined ? updates.role : null,
          new_phone: updates.phone !== undefined ? updates.phone.trim() : null,
          new_is_active: updates.isActive !== undefined ? updates.isActive : null,
          new_password: (updates.newPassword && updates.newPassword.trim().length >= 6) ? updates.newPassword.trim() : null,
        });
      } catch (rpcErr) {
        console.warn('[updateTeamMember] RPC warning, falling back to table update:', rpcErr);
        const profileUpdates: any = { updated_at: new Date().toISOString() };
        if (updates.name !== undefined) profileUpdates.name = updates.name.trim();
        if (updates.role !== undefined) profileUpdates.role = updates.role;
        if (updates.phone !== undefined) profileUpdates.phone = updates.phone.trim() || null;
        if (updates.isActive !== undefined) profileUpdates.is_active = updates.isActive;
        await supabase.from('profiles').update(profileUpdates).eq('id', memberId);
      }

      // Re-fetch updated list & merge settings
      const current = await this.getTeamMembers(orgId);
      const updated = current.map((m) => {
        if (m.id === memberId) {
          return {
            ...m,
            ...(updates.name !== undefined ? { name: updates.name } : {}),
            ...(updates.role !== undefined ? { role: updates.role } : {}),
            ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
            ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
            ...(updates.barcodeScannerEnabled !== undefined ? { barcodeScannerEnabled: updates.barcodeScannerEnabled } : {}),
            ...(updates.numpadPosEnabled !== undefined ? { numpadPosEnabled: updates.numpadPosEnabled } : {}),
          };
        }
        return m;
      });

      await AsyncStorage.setItem(`@udan_team_${orgId}`, JSON.stringify(updated));

      // Persist per-user terminal preferences in local storage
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
        await supabase.auth.updateUser({
          data: {
            teamMembers: updated,
          },
        });
      } catch {}

      return updated;
    } catch (e) {
      console.warn('updateTeamMember error:', e);
      throw e;
    }
  },

  async toggleTeamMemberActive(orgId: string, memberId: string, isActive: boolean): Promise<TeamMember[]> {
    return this.updateTeamMember(orgId, memberId, { isActive });
  },
};
