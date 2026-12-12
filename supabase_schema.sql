-- ====================================================================
-- AutoDesk Pro — Supabase Database Setup Script
-- ====================================================================
-- FOR A NEW, EMPTY SUPABASE PROJECT ONLY. It stops without changing
-- anything if the tables already exist, so it cannot damage live data.
--
-- 1. Open the SQL Editor in the Supabase Dashboard and run this file.
-- 2. Create your admin user under Authentication > Users.
-- 3. Run supabase/migrations/ in order, 001 to 003 (see the instructions in each file).
--
-- Changes to an existing database belong in supabase/migrations/.
-- Demo data for local development is in supabase_seed.sql.
-- ====================================================================

DO $$
BEGIN
    IF to_regclass('public.cars') IS NOT NULL THEN
        RAISE EXCEPTION 'public.cars already exists. This script is for empty projects only; nothing was changed. Use supabase/migrations/ instead.';
    END IF;
END $$;

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create Cars Table (with array of images)
CREATE TABLE public.cars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    variant TEXT,
    year INTEGER NOT NULL CHECK (year >= 1886 AND year <= 2100),
    price NUMERIC NOT NULL CHECK (price >= 0),
    market_price NUMERIC CHECK (market_price >= 0),
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'upcoming', 'reserved', 'sold')),
    mileage INTEGER NOT NULL CHECK (mileage >= 0),
    transmission TEXT NOT NULL,
    fuel_type TEXT NOT NULL,
    color TEXT NOT NULL,
    images TEXT[] DEFAULT '{}'::TEXT[] NOT NULL, -- Array of image URLs
    description TEXT,
    engine_capacity TEXT,
    number_of_seats INTEGER CHECK (number_of_seats >= 1) DEFAULT 5,
    vin TEXT,
    registration_number TEXT,
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Create Clients Table
CREATE TABLE public.clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name TEXT NOT NULL,
    last_name TEXT,
    phone TEXT NOT NULL UNIQUE,
    email TEXT,
    occupation TEXT,
    company TEXT,
    street TEXT,
    city TEXT,
    state TEXT,
    country TEXT,
    postal_code TEXT,
    status TEXT NOT NULL DEFAULT 'Lead' CHECK (status IN ('Lead', 'Interested', 'Appointment Scheduled', 'Negotiation', 'Booked', 'Delivered', 'Inactive')),
    notes JSONB[] DEFAULT '{}'::JSONB[] NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create Join Table for Client Interested Vehicles (Many-to-Many)
CREATE TABLE public.client_interested_cars (
    client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
    car_id UUID REFERENCES public.cars(id) ON DELETE CASCADE,
    PRIMARY KEY (client_id, car_id)
);

CREATE TABLE public.appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
    client_name TEXT NOT NULL,
    client_phone TEXT,
    car_id UUID REFERENCES public.cars(id) ON DELETE CASCADE,
    car_name TEXT,
    appointment_type TEXT NOT NULL DEFAULT 'Meeting' CHECK (appointment_type IN ('Test Drive', 'Delivery', 'Inspection', 'Service', 'Meeting')),
    date DATE NOT NULL,
    time TEXT NOT NULL,
    estimated_duration INTEGER,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
    notes TEXT,
    assigned_staff TEXT,
    activity JSONB[] DEFAULT '{}'::JSONB[] NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Create Enquiries Table
CREATE TABLE public.enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    vehicle_id UUID REFERENCES public.cars(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved')),
    activity JSONB[] DEFAULT '{}'::JSONB[] NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE,
    converted_client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL
);

-- 6. Create Activities Table
CREATE TABLE public.activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL CHECK (type IN ('car', 'client', 'appointment', 'enquiry', 'image')),
    message TEXT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_name TEXT NOT NULL DEFAULT 'Admin'
);

-- 7. Enable Row Level Security (RLS) on all tables
ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_interested_cars ENABLE ROW LEVEL SECURITY;

-- 8. Create Policies (Allows authenticated administrators full read/write access)
CREATE POLICY "Allow authenticated full access to cars" ON public.cars 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to clients" ON public.clients 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to appointments" ON public.appointments 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to enquiries" ON public.enquiries 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to activities" ON public.activities 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to client_interested_cars" ON public.client_interested_cars 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- ====================================================================
-- 9. Setup Storage Bucket and Policies
-- ====================================================================

-- Create vehicles bucket if not exists
INSERT INTO storage.buckets (id, name, public) 
VALUES ('vehicles', 'vehicles', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for vehicles storage objects
CREATE POLICY "Allow public select access to vehicles bucket" ON storage.objects
    FOR SELECT TO public USING (bucket_id = 'vehicles');

CREATE POLICY "Allow authenticated insert access to vehicles bucket" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'vehicles');

CREATE POLICY "Allow authenticated update access to vehicles bucket" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'vehicles');

CREATE POLICY "Allow authenticated delete access to vehicles bucket" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'vehicles');


-- ====================================================================
-- 10. Business Settings Schema and Policies
-- ====================================================================

-- Create Business Settings Table
CREATE TABLE IF NOT EXISTS public.business_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name TEXT NOT NULL,
    logo TEXT,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT,
    address TEXT,
    working_hours TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to business_settings" ON public.business_settings
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Allow authenticated full access to business_settings" ON public.business_settings
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Insert Default Row
INSERT INTO public.business_settings (business_name, logo, phone, email, whatsapp, address, working_hours)
VALUES (
    'Inventory Pro Dealership',
    NULL,
    '+91 9876543210',
    'info@example.com',
    '+91 9876543210',
    '12 Main St, New Delhi, Delhi, 110001',
    '9:00 AM - 7:00 PM, Mon-Sat'
) ON CONFLICT DO NOTHING;

-- Create settings storage bucket if not exists
INSERT INTO storage.buckets (id, name, public) 
VALUES ('settings', 'settings', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for settings storage objects
CREATE POLICY "Allow public select access to settings bucket" ON storage.objects
    FOR SELECT TO public USING (bucket_id = 'settings');

CREATE POLICY "Allow authenticated insert access to settings bucket" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'settings');

CREATE POLICY "Allow authenticated update access to settings bucket" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'settings');

CREATE POLICY "Allow authenticated delete access to settings bucket" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'settings');

-- ====================================================================
-- 11. Car Activities Timeline Schema and Policies
-- ====================================================================

-- Create Car Activities Table
CREATE TABLE IF NOT EXISTS public.car_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('created', 'edited', 'status_changed', 'images_uploaded', 'deleted')),
    message TEXT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_name TEXT NOT NULL DEFAULT 'Admin'
);

-- Enable RLS
ALTER TABLE public.car_activities ENABLE ROW LEVEL SECURITY;

-- Allow authenticated administrator access
CREATE POLICY "Allow authenticated full access to car_activities" ON public.car_activities 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ====================================================================
-- 12. Client Work History Schema and Policies
-- ====================================================================

-- Create Client Work Table
CREATE TABLE IF NOT EXISTS public.client_work (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    work_type TEXT NOT NULL CHECK (work_type IN ('Service', 'Battery Warranty', 'Charger Warranty', 'Repair', 'Inspection', 'Other')),
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
    technician TEXT NOT NULL,
    notes TEXT,
    work_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.client_work ENABLE ROW LEVEL SECURITY;

-- Allow authenticated administrator access
CREATE POLICY "Allow authenticated full access to client_work" ON public.client_work 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ====================================================================
-- 13. Client Purchased Vehicle Migration
-- ====================================================================
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS purchased_car_id UUID REFERENCES public.cars(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS chassis_number TEXT,
ADD COLUMN IF NOT EXISTS purchase_date DATE,
ADD COLUMN IF NOT EXISTS purchase_price NUMERIC,
ADD COLUMN IF NOT EXISTS delivery_date DATE;


-- ====================================================================
-- 14. Stock Management System Tables
-- ====================================================================

-- Add stock quantity tracking directly to the cars table
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 0;

-- Table to store multiple vehicle photos with order tracking
CREATE TABLE IF NOT EXISTS public.vehicle_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID REFERENCES public.cars(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table to track individual chassis numbers for cars
CREATE TABLE IF NOT EXISTS public.vehicle_chassis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID REFERENCES public.cars(id) ON DELETE CASCADE,
    chassis_number TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Reserved', 'Sold')),
    assigned_client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table to log all stock transactions and quantity adjustments
CREATE TABLE IF NOT EXISTS public.vehicle_stock_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID REFERENCES public.cars(id) ON DELETE CASCADE,
    action TEXT NOT NULL, -- e.g., 'Stock Increase', 'Stock Decrease', 'Chassis Added', 'Chassis Deleted'
    quantity INTEGER NOT NULL,
    reason TEXT NOT NULL CHECK (reason IN ('Purchase', 'Return', 'Sale', 'Damage', 'Adjustment', 'Other')),
    notes TEXT,
    user_name TEXT NOT NULL DEFAULT 'Admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.vehicle_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_chassis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_stock_history ENABLE ROW LEVEL SECURITY;

-- Allow authenticated administrator access
CREATE POLICY "Allow authenticated full access to vehicle_images" ON public.vehicle_images 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to vehicle_chassis" ON public.vehicle_chassis 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow authenticated full access to vehicle_stock_history" ON public.vehicle_stock_history 
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ====================================================================
-- Stock Management: Idempotent Chassis Backfill Migration
-- ====================================================================
-- Backfills vehicle_chassis numbers for legacy inventory (stock_quantity > 0)
-- skips vehicles that already have chassis entries.

WITH candidate_cars AS (
    -- Step 1: Select vehicles with stock_quantity > 0 that have NO chassis records yet
    SELECT 
        c.id AS vehicle_id,
        c.brand,
        c.model,
        c.stock_quantity,
        c.created_at,
        UPPER(
            RPAD(
                LEFT(
                    REGEXP_REPLACE(
                        COALESCE(
                            NULLIF(REGEXP_REPLACE(c.model, '[^a-zA-Z0-9]', '', 'g'), ''),
                            REGEXP_REPLACE(c.brand || c.model, '[^a-zA-Z0-9]', '', 'g')
                        ),
                        '[^a-zA-Z0-9]', '', 'g'
                    ),
                    3
                ),
                3,
                'X'
            )
        ) AS prefix
    FROM 
        public.cars c
    WHERE 
        c.stock_quantity IS NOT NULL 
        AND c.stock_quantity > 0
        AND c.deleted_at IS NULL
        AND NOT EXISTS (
            SELECT 1 
            FROM public.vehicle_chassis vc 
            WHERE vc.vehicle_id = c.id
        )
),
existing_chassis_max AS (
    -- Step 2: Calculate highest existing numeric suffix per prefix to prevent collision
    SELECT 
        UPPER(SUBSTRING(chassis_number FROM '^([A-Z0-9]+)-')) AS prefix,
        COALESCE(
            MAX(
                CAST(
                    NULLIF(SUBSTRING(chassis_number FROM '-([0-9]+)$'), '') AS INTEGER
                )
            ), 
            0
        ) AS max_seq
    FROM 
        public.vehicle_chassis
    WHERE 
        chassis_number ~ '^[A-Z0-9]+-[0-9]+$'
    GROUP BY 
        UPPER(SUBSTRING(chassis_number FROM '^([A-Z0-9]+)-'))
),
expanded_units AS (
    -- Step 3: Expand each candidate vehicle into 1..stock_quantity rows
    SELECT 
        cc.vehicle_id,
        cc.prefix,
        cc.created_at,
        s.seq_num
    FROM 
        candidate_cars cc
    CROSS JOIN LATERAL 
        generate_series(1, cc.stock_quantity) AS s(seq_num)
),
numbered_units AS (
    -- Step 4: Number each unit sequentially with zero-padding (e.g., SPK-000001)
    SELECT 
        eu.vehicle_id,
        eu.prefix || '-' || LPAD(
            (
                COALESCE(ecm.max_seq, 0) + 
                ROW_NUMBER() OVER (
                    PARTITION BY eu.prefix 
                    ORDER BY eu.created_at, eu.vehicle_id, eu.seq_num
                )
            )::text,
            6,
            '0'
        ) AS generated_chassis_number
    FROM 
        expanded_units eu
    LEFT JOIN 
        existing_chassis_max ecm ON ecm.prefix = eu.prefix
)
-- Step 5: Insert backfilled chassis records safely
INSERT INTO public.vehicle_chassis (
    id,
    vehicle_id,
    chassis_number,
    status,
    assigned_client_id,
    created_at
)
SELECT 
    gen_random_uuid(),
    nu.vehicle_id,
    nu.generated_chassis_number,
    'Available'::text,
    NULL::uuid,
    timezone('utc'::text, now())
FROM numbered_units nu;

-- ====================================================================
-- Stock Management: CHAS-PENDING-* Placeholder Chassis Migration
-- ====================================================================
-- Replaces placeholder chassis_number values starting with 'CHAS-PENDING-'
-- with production formatted numbers (PREFIX-000001) while preserving all
-- record metadata (id, vehicle_id, status, assigned_client_id, created_at).

WITH pending_chassis AS (
    -- Step 1: Select all vehicle_chassis records that have placeholder numbers
    SELECT 
        vc.id AS chassis_id,
        vc.vehicle_id,
        vc.created_at,
        c.brand,
        c.model,
        UPPER(
            RPAD(
                LEFT(
                    REGEXP_REPLACE(
                        COALESCE(
                            NULLIF(REGEXP_REPLACE(c.model, '[^a-zA-Z0-9]', '', 'g'), ''),
                            REGEXP_REPLACE(c.brand || c.model, '[^a-zA-Z0-9]', '', 'g')
                        ),
                        '[^a-zA-Z0-9]', '', 'g'
                    ),
                    3
                ),
                3,
                'X'
            )
        ) AS prefix
    FROM 
        public.vehicle_chassis vc
    JOIN 
        public.cars c ON c.id = vc.vehicle_id
    WHERE 
        vc.chassis_number LIKE 'CHAS-PENDING-%'
),
existing_chassis_max AS (
    -- Step 2: Find max existing sequence number for each prefix among non-pending chassis numbers
    SELECT 
        UPPER(SUBSTRING(chassis_number FROM '^([A-Z0-9]+)-')) AS prefix,
        COALESCE(
            MAX(
                CAST(
                    NULLIF(SUBSTRING(chassis_number FROM '-([0-9]+)$'), '') AS INTEGER
                )
            ), 
            0
        ) AS max_seq
    FROM 
        public.vehicle_chassis
    WHERE 
        chassis_number NOT LIKE 'CHAS-PENDING-%'
        AND chassis_number ~ '^[A-Z0-9]+-[0-9]+$'
    GROUP BY 
        UPPER(SUBSTRING(chassis_number FROM '^([A-Z0-9]+)-'))
),
numbered_units AS (
    -- Step 3: Assign formatted chassis numbers sequentially
    SELECT 
        pc.chassis_id,
        pc.prefix || '-' || LPAD(
            (
                COALESCE(ecm.max_seq, 0) + 
                ROW_NUMBER() OVER (
                    PARTITION BY pc.prefix 
                    ORDER BY pc.created_at, pc.chassis_id
                )
            )::text,
            6,
            '0'
        ) AS generated_chassis_number
    FROM 
        pending_chassis pc
    LEFT JOIN 
        existing_chassis_max ecm ON ecm.prefix = pc.prefix
)
-- Step 4: Perform in-place UPDATE on vehicle_chassis
UPDATE public.vehicle_chassis vc
SET chassis_number = nu.generated_chassis_number
FROM numbered_units nu
WHERE vc.id = nu.chassis_id;

-- ====================================================================
-- 15. Accounts Module V1 Schema (Sales & Payment Receipts)
-- ====================================================================

-- 1. Create Sales Table
CREATE TABLE IF NOT EXISTS public.sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL UNIQUE,                       -- Format: INV-YYYY-XXXX (e.g. INV-2026-0001)
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
    car_id UUID NOT NULL REFERENCES public.cars(id) ON DELETE RESTRICT,
    chassis_id UUID NOT NULL REFERENCES public.vehicle_chassis(id) ON DELETE RESTRICT,
    sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
    sale_amount NUMERIC NOT NULL CHECK (sale_amount >= 0),    -- Base catalog / negotiated price
    discount_amount NUMERIC NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    final_amount NUMERIC NOT NULL CHECK (final_amount >= 0),  -- Price after discount (sale_amount - discount_amount)
    due_date DATE,                                            -- Final payment settlement due date
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (
        status IN ('Pending', 'Partial', 'Paid', 'Overdue', 'Cancelled')
    ),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

    -- Financial Invariants
    CONSTRAINT chk_discount_limit CHECK (discount_amount <= sale_amount),
    CONSTRAINT chk_final_amount_calc CHECK (final_amount = sale_amount - discount_amount)
);

-- Partial Unique Index: Prevents multiple active sales for the same physical chassis
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_chassis_sale 
ON public.sales (chassis_id) 
WHERE status <> 'Cancelled';

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_sales_client_id ON public.sales(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_car_id ON public.sales(car_id);
CREATE INDEX IF NOT EXISTS idx_sales_chassis_id ON public.sales(chassis_id);
CREATE INDEX IF NOT EXISTS idx_sales_sale_date ON public.sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_status ON public.sales(status);

-- Enable RLS
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

-- RLS Policy (Authenticated Admins)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'sales' AND policyname = 'Allow authenticated full access to sales'
    ) THEN
        CREATE POLICY "Allow authenticated full access to sales" 
        ON public.sales FOR ALL TO authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;


-- 2. Create Sales Payments Table
CREATE TABLE IF NOT EXISTS public.sales_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number TEXT NOT NULL UNIQUE,                       -- Format: REC-YYYY-XXXX (e.g. REC-2026-0001)
    sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC NOT NULL CHECK (amount > 0),
    payment_method TEXT NOT NULL CHECK (
        payment_method IN ('Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Vehicle Loan / Finance', 'Other')
    ),
    transaction_reference TEXT,                                -- Cheque #, UTR #, or Loan Account #
    notes TEXT,
    received_by TEXT NOT NULL DEFAULT 'Admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_sales_payments_sale_id ON public.sales_payments(sale_id);
CREATE INDEX IF NOT EXISTS idx_sales_payments_payment_date ON public.sales_payments(payment_date);

-- Enable RLS
ALTER TABLE public.sales_payments ENABLE ROW LEVEL SECURITY;

-- RLS Policy (Authenticated Admins)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'sales_payments' AND policyname = 'Allow authenticated full access to sales_payments'
    ) THEN
        CREATE POLICY "Allow authenticated full access to sales_payments" 
        ON public.sales_payments FOR ALL TO authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;


