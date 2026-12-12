-- ====================================================================
-- 004: Spare parts stock, battery inventory, low-stock levels and EMI plans.
-- ====================================================================
-- Run after 003_atomic_saves.sql. Safe to run more than once.
-- Adds new tables and functions only. No existing table loses a column
-- and no existing row is changed, so the public website is not affected.
--
--   parts               Spare parts and accessories with a live quantity.
--   part_movements      Every change to a part's quantity, with the balance after it.
--   batteries           Each battery by serial number, where it is fitted and its warranty.
--   cars.reorder_level  Stock level below which a model shows as low stock.
--   emi_plans           In-house EMI plan for a vehicle invoice.
--   emi_installments    The monthly instalments of a plan. Paying one records
--                       a normal payment on the invoice, so Accounts stays correct.
-- ====================================================================

BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.record_sale_payment(uuid,numeric,text,date,text,text)') IS NULL THEN
        RAISE EXCEPTION 'Run 003_atomic_saves.sql first. Nothing was changed.';
    END IF;
END $$;

-- --------------------------------------------------------------------
-- Low-stock level per vehicle model
-- --------------------------------------------------------------------
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS reorder_level INT NOT NULL DEFAULT 2 CHECK (reorder_level >= 0);

-- --------------------------------------------------------------------
-- Spare parts and accessories
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Spare Part'
        CHECK (category IN ('Spare Part', 'Accessory', 'Tyre', 'Charger', 'Controller', 'Motor', 'Body Part', 'Other')),
    unit TEXT NOT NULL DEFAULT 'pcs',
    compatible_models TEXT,
    cost_price NUMERIC NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    selling_price NUMERIC NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
    quantity INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    reorder_level INT NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
    location TEXT,
    supplier TEXT,
    notes TEXT,
    archived_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.part_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_id UUID NOT NULL REFERENCES public.parts(id) ON DELETE CASCADE,
    movement_type TEXT NOT NULL
        CHECK (movement_type IN ('Opening', 'Purchase', 'Sale', 'Used in Service', 'Return', 'Damage', 'Adjustment')),
    quantity_change INT NOT NULL CHECK (quantity_change <> 0),
    balance_after INT NOT NULL CHECK (balance_after >= 0),
    unit_cost NUMERIC,
    reference TEXT,
    notes TEXT,
    user_name TEXT NOT NULL DEFAULT 'Admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_part_movements_part_id ON public.part_movements(part_id, created_at DESC);

-- --------------------------------------------------------------------
-- Batteries
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.batteries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    serial_number TEXT NOT NULL UNIQUE,
    battery_type TEXT NOT NULL DEFAULT 'Lithium-ion'
        CHECK (battery_type IN ('Lithium-ion', 'LFP', 'Lead Acid', 'Other')),
    brand TEXT,
    model TEXT,
    voltage NUMERIC CHECK (voltage IS NULL OR voltage > 0),
    capacity_ah NUMERIC CHECK (capacity_ah IS NULL OR capacity_ah > 0),
    cost_price NUMERIC NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    selling_price NUMERIC NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
    status TEXT NOT NULL DEFAULT 'In Stock'
        CHECK (status IN ('In Stock', 'Fitted', 'Sold', 'Under Warranty Claim', 'Returned', 'Scrapped')),
    chassis_id UUID REFERENCES public.vehicle_chassis(id) ON DELETE SET NULL,
    client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
    purchase_date DATE DEFAULT CURRENT_DATE,
    fitted_date DATE,
    warranty_months INT NOT NULL DEFAULT 12 CHECK (warranty_months >= 0),
    supplier TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

    CONSTRAINT chk_battery_fitted_has_owner CHECK (status NOT IN ('Fitted', 'Sold') OR client_id IS NOT NULL OR chassis_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_batteries_status ON public.batteries(status);
CREATE INDEX IF NOT EXISTS idx_batteries_client_id ON public.batteries(client_id);

-- --------------------------------------------------------------------
-- EMI plans
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emi_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL UNIQUE REFERENCES public.sales(id) ON DELETE RESTRICT,
    financier TEXT NOT NULL DEFAULT 'In-house',
    principal NUMERIC NOT NULL CHECK (principal > 0),
    interest_rate NUMERIC NOT NULL DEFAULT 0 CHECK (interest_rate >= 0 AND interest_rate <= 60),  -- flat, % per year
    tenure_months INT NOT NULL CHECK (tenure_months BETWEEN 1 AND 84),
    emi_amount NUMERIC NOT NULL CHECK (emi_amount > 0),
    total_interest NUMERIC NOT NULL DEFAULT 0 CHECK (total_interest >= 0),
    first_due_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.emi_installments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES public.emi_plans(id) ON DELETE CASCADE,
    installment_no INT NOT NULL CHECK (installment_no > 0),
    due_date DATE NOT NULL,
    principal_part NUMERIC NOT NULL CHECK (principal_part >= 0),
    interest_part NUMERIC NOT NULL DEFAULT 0 CHECK (interest_part >= 0),
    paid_on DATE,
    payment_id UUID REFERENCES public.sales_payments(id) ON DELETE SET NULL,
    payment_method TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

    UNIQUE (plan_id, installment_no)
);

CREATE INDEX IF NOT EXISTS idx_emi_installments_due ON public.emi_installments(due_date) WHERE paid_on IS NULL;

-- --------------------------------------------------------------------
-- Access: admins only, like every other business table (see 001).
-- --------------------------------------------------------------------
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batteries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emi_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emi_installments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['parts', 'part_movements', 'batteries', 'emi_plans', 'emi_installments'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Admins have full access to %1$s" ON public.%1$I', t);
        EXECUTE format('CREATE POLICY "Admins have full access to %1$s" ON public.%1$I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t);
    END LOOP;
END $$;

-- --------------------------------------------------------------------
-- Functions
-- --------------------------------------------------------------------

-- Adds or removes stock of a part and records the movement. The row lock stops two
-- saves at the same moment from both taking the last unit.
CREATE OR REPLACE FUNCTION public.move_part_stock(
    p_part_id UUID, p_type TEXT, p_quantity INT, p_unit_cost NUMERIC DEFAULT NULL,
    p_reference TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL
)
RETURNS public.parts LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    p public.parts;
    change INT;
BEGIN
    IF p_quantity IS NULL OR p_quantity = 0 THEN
        RAISE EXCEPTION 'Quantity must not be zero.';
    END IF;
    change := CASE
        WHEN p_type IN ('Opening', 'Purchase', 'Return') THEN abs(p_quantity)
        WHEN p_type IN ('Sale', 'Used in Service', 'Damage') THEN -abs(p_quantity)
        WHEN p_type = 'Adjustment' THEN p_quantity
        ELSE NULL
    END;
    IF change IS NULL THEN
        RAISE EXCEPTION 'Unknown movement type: %', p_type;
    END IF;

    SELECT * INTO p FROM public.parts WHERE id = p_part_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Part not found.';
    END IF;
    IF p.quantity + change < 0 THEN
        RAISE EXCEPTION 'Only % % of % in stock.', p.quantity, p.unit, p.name;
    END IF;

    UPDATE public.parts
    SET quantity = quantity + change,
        cost_price = CASE WHEN p_type = 'Purchase' AND p_unit_cost IS NOT NULL AND p_unit_cost >= 0
                          THEN public._money(p_unit_cost) ELSE cost_price END,
        updated_at = now()
    WHERE id = p_part_id
    RETURNING * INTO p;

    INSERT INTO public.part_movements (part_id, movement_type, quantity_change, balance_after, unit_cost, reference, notes)
    VALUES (p_part_id, p_type, change, p.quantity, p_unit_cost, nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''));

    RETURN p;
END;
$$;

-- Creates a part with its opening stock in one step.
CREATE OR REPLACE FUNCTION public.create_part(p_data JSONB, p_opening INT DEFAULT 0)
RETURNS public.parts LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    created public.parts;
BEGIN
    INSERT INTO public.parts (sku, name, category, unit, compatible_models, cost_price, selling_price, reorder_level, location, supplier, notes)
    VALUES (
        upper(btrim(p_data->>'sku')),
        btrim(p_data->>'name'),
        coalesce(nullif(p_data->>'category', ''), 'Spare Part'),
        coalesce(nullif(btrim(p_data->>'unit'), ''), 'pcs'),
        nullif(btrim(p_data->>'compatible_models'), ''),
        public._money(coalesce((p_data->>'cost_price')::numeric, 0)),
        public._money(coalesce((p_data->>'selling_price')::numeric, 0)),
        coalesce((p_data->>'reorder_level')::int, 5),
        nullif(btrim(p_data->>'location'), ''),
        nullif(btrim(p_data->>'supplier'), ''),
        nullif(btrim(p_data->>'notes'), '')
    )
    RETURNING * INTO created;

    IF coalesce(p_opening, 0) > 0 THEN
        created := public.move_part_stock(created.id, 'Opening', p_opening, created.cost_price, NULL, 'Opening stock');
    END IF;
    RETURN created;
END;
$$;

-- Creates an EMI plan for what is still owed on an invoice and builds its schedule.
-- Interest is flat. The principal parts add up exactly to the amount owed.
CREATE OR REPLACE FUNCTION public.create_emi_plan(
    p_sale_id UUID, p_tenure INT, p_interest_rate NUMERIC, p_first_due DATE,
    p_financier TEXT DEFAULT 'In-house', p_notes TEXT DEFAULT NULL
)
RETURNS public.emi_plans LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    s public.sales;
    owed NUMERIC;
    rate NUMERIC := coalesce(p_interest_rate, 0);
    interest NUMERIC;
    base_principal NUMERIC;
    base_interest NUMERIC;
    plan public.emi_plans;
    i INT;
BEGIN
    IF p_tenure IS NULL OR p_tenure < 1 OR p_tenure > 84 THEN
        RAISE EXCEPTION 'Tenure must be between 1 and 84 months.';
    END IF;
    IF p_first_due IS NULL THEN
        RAISE EXCEPTION 'Choose the first EMI date.';
    END IF;
    SELECT * INTO s FROM public.sales WHERE id = p_sale_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale record not found.';
    END IF;
    IF s.status = 'Cancelled' THEN
        RAISE EXCEPTION 'This invoice is cancelled.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.emi_plans WHERE sale_id = p_sale_id) THEN
        RAISE EXCEPTION 'This invoice already has an EMI plan.';
    END IF;

    owed := public._money(s.final_amount - public._sale_paid(p_sale_id));
    IF owed <= 0 THEN
        RAISE EXCEPTION 'Nothing is owed on this invoice.';
    END IF;

    interest := round(owed * rate / 100 * p_tenure / 12, 0);
    base_principal := floor(owed / p_tenure);
    base_interest := floor(interest / p_tenure);

    INSERT INTO public.emi_plans (sale_id, financier, principal, interest_rate, tenure_months, emi_amount, total_interest, first_due_date, notes)
    VALUES (p_sale_id, coalesce(nullif(btrim(p_financier), ''), 'In-house'), owed, rate, p_tenure,
            base_principal + base_interest, interest, p_first_due, nullif(btrim(p_notes), ''))
    RETURNING * INTO plan;

    FOR i IN 1..p_tenure LOOP
        INSERT INTO public.emi_installments (plan_id, installment_no, due_date, principal_part, interest_part)
        VALUES (
            plan.id, i, (p_first_due + make_interval(months => i - 1))::date,
            CASE WHEN i = p_tenure THEN owed - base_principal * (p_tenure - 1) ELSE base_principal END,
            CASE WHEN i = p_tenure THEN interest - base_interest * (p_tenure - 1) ELSE base_interest END
        );
    END LOOP;

    -- The invoice is due when the last instalment is due.
    UPDATE public.sales SET due_date = (p_first_due + make_interval(months => p_tenure - 1))::date, updated_at = now()
    WHERE id = p_sale_id;
    PERFORM public._refresh_sale_status(p_sale_id);

    RETURN plan;
END;
$$;

-- Marks an instalment paid and records its principal as a payment on the invoice.
CREATE OR REPLACE FUNCTION public.pay_emi_installment(
    p_installment_id UUID, p_method TEXT, p_payment_date DATE DEFAULT NULL, p_reference TEXT DEFAULT NULL
)
RETURNS public.emi_installments LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    inst public.emi_installments;
    plan public.emi_plans;
    pay public.sales_payments;
BEGIN
    SELECT * INTO inst FROM public.emi_installments WHERE id = p_installment_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Instalment not found.';
    END IF;
    IF inst.paid_on IS NOT NULL THEN
        RAISE EXCEPTION 'This instalment is already paid.';
    END IF;
    SELECT * INTO plan FROM public.emi_plans WHERE id = inst.plan_id;
    IF EXISTS (SELECT 1 FROM public.emi_installments WHERE plan_id = inst.plan_id AND installment_no < inst.installment_no AND paid_on IS NULL) THEN
        RAISE EXCEPTION 'Pay the earlier instalments first.';
    END IF;

    IF inst.principal_part > 0 THEN
        pay := public.record_sale_payment(plan.sale_id, inst.principal_part, p_method, p_payment_date, p_reference,
            format('EMI %s of %s', inst.installment_no, plan.tenure_months)
            || CASE WHEN inst.interest_part > 0 THEN format(' (plus ₹%s interest)', inst.interest_part) ELSE '' END);
    END IF;

    UPDATE public.emi_installments
    SET paid_on = coalesce(p_payment_date, public._today()), payment_id = pay.id, payment_method = p_method
    WHERE id = p_installment_id
    RETURNING * INTO inst;
    RETURN inst;
END;
$$;

-- Removes an EMI plan that has no paid instalments.
CREATE OR REPLACE FUNCTION public.delete_emi_plan(p_plan_id UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.emi_installments WHERE plan_id = p_plan_id AND paid_on IS NOT NULL) THEN
        RAISE EXCEPTION 'Instalments have been paid on this plan, so it cannot be removed.';
    END IF;
    DELETE FROM public.emi_plans WHERE id = p_plan_id;
END;
$$;

REVOKE ALL ON FUNCTION public.move_part_stock(UUID, TEXT, INT, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_part(JSONB, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_emi_plan(UUID, INT, NUMERIC, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pay_emi_installment(UUID, TEXT, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_emi_plan(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_part_stock(UUID, TEXT, INT, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_part(JSONB, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_emi_plan(UUID, INT, NUMERIC, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pay_emi_installment(UUID, TEXT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_emi_plan(UUID) TO authenticated;

COMMIT;
