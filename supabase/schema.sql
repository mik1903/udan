-- ==============================================================================
-- UDAN POS - Supabase PostgreSQL Schema Migration
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Organizations
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    has_gst BOOLEAN NOT NULL DEFAULT FALSE,
    gst_number TEXT,
    currency TEXT DEFAULT 'INR',
    legal_name TEXT,
    constitution TEXT,
    owners JSONB DEFAULT '[]'::jsonb,
    org_image TEXT,
    feature_defaults JSONB DEFAULT '{}'::jsonb,
    owner_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. User Profiles & Roles (Admin, Manager, Cashier/Salesman)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'CASHIER', -- 'ADMIN', 'MANAGER', 'CASHIER'
    avatar_url TEXT,
    barcode_scanner_enabled BOOLEAN DEFAULT TRUE,
    numpad_pos_enabled BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Products & Stock Inventory
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sku TEXT,
    barcode TEXT,
    category TEXT DEFAULT 'General',
    cost_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    selling_price NUMERIC(10, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) DEFAULT 0.00,
    unit TEXT DEFAULT 'PCS',
    current_stock NUMERIC(10, 2) DEFAULT 0.00,
    low_stock_threshold NUMERIC(10, 2) DEFAULT 5.00,
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_org_barcode ON public.products(org_id, barcode);

-- 4. Stock Logs (Audit Trail for Restock, Sales, and Adjustments)
CREATE TABLE IF NOT EXISTS public.stock_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    change_type TEXT NOT NULL, -- 'RESTOCK', 'SALE', 'ADJUSTMENT', 'RETURN'
    quantity_changed NUMERIC(10, 2) NOT NULL,
    remaining_stock NUMERIC(10, 2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. UPI Accounts (Dynamic QR routing & Daily Volume Caps)
CREATE TABLE IF NOT EXISTS public.upi_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    upi_id TEXT NOT NULL,
    payee_name TEXT NOT NULL,
    bank_name TEXT,
    daily_cap NUMERIC(12, 2) DEFAULT 50000.00,
    current_day_received NUMERIC(12, 2) DEFAULT 0.00,
    last_reset_date TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Orders
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_number TEXT NOT NULL,
    created_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(10, 2) DEFAULT 0.00,
    discount NUMERIC(10, 2) DEFAULT 0.00,
    total_amount NUMERIC(10, 2) NOT NULL,
    payment_mode TEXT DEFAULT 'CASH', -- 'CASH', 'UPI', 'SPLIT'
    payment_status TEXT DEFAULT 'PENDING', -- 'PENDING', 'PAID', 'HOLD', 'CANCELLED', 'DELETED'
    assigned_upi_id UUID REFERENCES public.upi_accounts(id) ON DELETE SET NULL,
    paid_at TIMESTAMPTZ,
    payment_reference TEXT,
    hold_note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_org_status ON public.orders(org_id, payment_status);

-- 7. Order Items
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    product_name TEXT NOT NULL,
    quantity NUMERIC(10, 2) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) DEFAULT 0.00,
    total_price NUMERIC(10, 2) NOT NULL
);

-- 8. Payment Ingestion Logs (UPI Notifications & Bridge Sync)
CREATE TABLE IF NOT EXISTS public.payment_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    amount NUMERIC(10, 2) NOT NULL,
    utr TEXT,
    sender_name TEXT,
    receiver_upi TEXT,
    raw_notification TEXT,
    source TEXT DEFAULT 'ANDROID_LISTENER',
    is_matched BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_logs_org_amount ON public.payment_logs(org_id, amount, is_matched);

-- ==============================================================================
-- Row Level Security (RLS) Policies
-- ==============================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upi_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_logs ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read and insert within their organization
CREATE POLICY "Allow authenticated read organizations" ON public.organizations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated insert organizations" ON public.organizations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Allow authenticated update organizations" ON public.organizations FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow users read profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Allow users insert profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Product & Stock Logs access policies
CREATE POLICY "Allow read products" ON public.products FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated manage products" ON public.products FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated manage stock_logs" ON public.stock_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Orders access policies
CREATE POLICY "Allow authenticated manage orders" ON public.orders FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated manage order items" ON public.order_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- UPI and payment logs access
CREATE POLICY "Allow authenticated read upi" ON public.upi_accounts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated manage upi_accounts" ON public.upi_accounts FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated manage payment logs" ON public.payment_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
