-- ====================================================================
-- 002: Parts and repair bills, with their payments.
-- ====================================================================
-- Run after 001_admin_only_access.sql. Safe to run more than once.
--
-- parts_bills holds what a customer was charged (a client, or a walk-in
-- customer with no client record). parts_bill_payments holds each amount
-- received; every payment gets its own slip number.
-- ====================================================================

BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.is_admin()') IS NULL THEN
        RAISE EXCEPTION 'Run 001_admin_only_access.sql first. Nothing was changed.';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.parts_bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_number TEXT NOT NULL UNIQUE,                         -- Format: PRT-YYYY-XXXXX
    client_id UUID REFERENCES public.clients(id) ON DELETE RESTRICT,  -- NULL for a walk-in customer
    customer_name TEXT NOT NULL,                              -- Copied at billing time so old slips never change
    customer_phone TEXT,
    bill_type TEXT NOT NULL DEFAULT 'Parts' CHECK (bill_type IN ('Parts', 'Repair', 'Parts & Repair', 'Other')),
    vehicle_details TEXT,                                     -- Registration or chassis number the work was for
    bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
    items JSONB NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0),
    total_amount NUMERIC NOT NULL CHECK (total_amount >= 0),
    discount_amount NUMERIC NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    final_amount NUMERIC NOT NULL CHECK (final_amount >= 0),
    due_date DATE,
    notes TEXT,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

    CONSTRAINT chk_parts_discount_limit CHECK (discount_amount <= total_amount),
    CONSTRAINT chk_parts_final_amount CHECK (final_amount = total_amount - discount_amount)
);

CREATE TABLE IF NOT EXISTS public.parts_bill_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slip_number TEXT NOT NULL UNIQUE,                         -- Format: SLP-YYYY-XXXXX
    bill_id UUID NOT NULL REFERENCES public.parts_bills(id) ON DELETE RESTRICT,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC NOT NULL CHECK (amount > 0),
    payment_method TEXT NOT NULL CHECK (payment_method IN ('Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Other')),
    transaction_reference TEXT,
    notes TEXT,
    received_by TEXT NOT NULL DEFAULT 'Admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_parts_bills_client_id ON public.parts_bills(client_id);
CREATE INDEX IF NOT EXISTS idx_parts_bills_bill_date ON public.parts_bills(bill_date);
CREATE INDEX IF NOT EXISTS idx_parts_bill_payments_bill_id ON public.parts_bill_payments(bill_id);

ALTER TABLE public.parts_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts_bill_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins have full access to parts_bills" ON public.parts_bills;
CREATE POLICY "Admins have full access to parts_bills" ON public.parts_bills
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins have full access to parts_bill_payments" ON public.parts_bill_payments;
CREATE POLICY "Admins have full access to parts_bill_payments" ON public.parts_bill_payments
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

COMMIT;
