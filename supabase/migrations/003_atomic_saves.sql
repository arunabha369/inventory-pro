-- ====================================================================
-- 003: All-or-nothing saves.
-- ====================================================================
-- Every save that touches more than one table (a client's purchase, stock,
-- chassis, payments, parts bills, enquiry conversion, photos) now runs inside
-- one database function. A function runs as a single transaction, so if any
-- step fails, nothing is saved and the user sees the error.
--
-- Run after 001 and 002. Safe to run more than once.
-- The functions run with the caller's permissions, so the admin-only rules
-- from 001 still apply to everything they do.
-- ====================================================================

BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.is_admin()') IS NULL OR to_regclass('public.parts_bills') IS NULL THEN
        RAISE EXCEPTION 'Run 001_admin_only_access.sql and 002_parts_repair_bills.sql first. Nothing was changed.';
    END IF;
END $$;

-- The dealership's calendar day, used for default dates and overdue checks.
CREATE OR REPLACE FUNCTION public._today()
RETURNS DATE LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date;
$$;

CREATE OR REPLACE FUNCTION public._money(v NUMERIC)
RETURNS NUMERIC LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT round(v, 2);
$$;

-- Payment status from amounts and due date. Mirrors computeSaleStatusAndBalance in the app.
CREATE OR REPLACE FUNCTION public._payment_status(p_final NUMERIC, p_paid NUMERIC, p_due DATE, p_cancelled BOOLEAN)
RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT CASE
        WHEN p_cancelled THEN 'Cancelled'
        WHEN greatest(0, round(p_final - p_paid, 2)) <= 0 THEN 'Paid'
        WHEN p_due IS NOT NULL AND p_due < public._today() THEN 'Overdue'
        WHEN p_paid > 0 THEN 'Partial'
        ELSE 'Pending'
    END;
$$;

-- Next sequential number such as INV-2026-0001. The lock stops two saves taking the same number.
CREATE OR REPLACE FUNCTION public._next_number(p_table TEXT, p_column TEXT, p_prefix TEXT, p_pad INT)
RETURNS TEXT LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    full_prefix TEXT := p_prefix || '-' || extract(year FROM now() AT TIME ZONE 'Asia/Kolkata')::int || '-';
    last_seq INT;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('number:' || p_table));
    EXECUTE format(
        'SELECT coalesce(max(substring(%1$I FROM ''-([0-9]+)$'')::int), 0) FROM public.%2$I WHERE %1$I LIKE $1',
        p_column, p_table
    ) INTO last_seq USING full_prefix || '%';
    RETURN full_prefix || lpad((last_seq + 1)::text, p_pad, '0');
END;
$$;

-- Stock quantity is the number of physical units (chassis) of a model, whatever their status.
CREATE OR REPLACE FUNCTION public._sync_stock(p_vehicle_id UUID)
RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
    UPDATE public.cars
    SET stock_quantity = (SELECT count(*) FROM public.vehicle_chassis WHERE vehicle_id = p_vehicle_id)
    WHERE id = p_vehicle_id;
$$;

CREATE OR REPLACE FUNCTION public._log_stock(p_vehicle_id UUID, p_action TEXT, p_quantity INT, p_reason TEXT, p_notes TEXT)
RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
    INSERT INTO public.vehicle_stock_history (vehicle_id, action, quantity, reason, notes)
    VALUES (p_vehicle_id, p_action, p_quantity, p_reason, p_notes);
    INSERT INTO public.car_activities (car_id, type, message) VALUES (p_vehicle_id, 'edited', p_notes);
$$;

-- ====================================================================
-- Stock and chassis
-- ====================================================================

CREATE OR REPLACE FUNCTION public.adjust_stock(p_vehicle_id UUID, p_quantity INT, p_reason TEXT, p_notes TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    car RECORD;
    available INT;
    prefix TEXT;
    model_clean TEXT;
    last_seq INT;
    action TEXT := CASE WHEN p_quantity >= 0 THEN 'Stock Increase' ELSE 'Stock Decrease' END;
BEGIN
    IF p_quantity IS NULL OR p_quantity = 0 THEN
        RAISE EXCEPTION 'Quantity must not be zero.';
    END IF;

    SELECT * INTO car FROM public.cars WHERE id = p_vehicle_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Vehicle not found.';
    END IF;

    IF p_quantity < 0 THEN
        SELECT count(*) INTO available FROM public.vehicle_chassis WHERE vehicle_id = p_vehicle_id AND status = 'Available';
        IF abs(p_quantity) > available THEN
            RAISE EXCEPTION 'Cannot decrease by %. Only % units are available.', abs(p_quantity), available;
        END IF;
        DELETE FROM public.vehicle_chassis WHERE id IN (
            SELECT id FROM public.vehicle_chassis
            WHERE vehicle_id = p_vehicle_id AND status = 'Available'
            ORDER BY created_at DESC
            LIMIT abs(p_quantity)
        );
    ELSE
        model_clean := regexp_replace(coalesce(car.model, ''), '[^a-zA-Z0-9]', '', 'g');
        prefix := upper(substr(rpad(
            CASE WHEN length(model_clean) >= 3 THEN substr(model_clean, 1, 3)
                 ELSE regexp_replace(coalesce(car.brand, ''), '[^a-zA-Z0-9]', '', 'g') || model_clean END,
            3, 'X'), 1, 3));
        PERFORM pg_advisory_xact_lock(hashtext('chassis:' || prefix));
        SELECT coalesce(max(substring(chassis_number FROM '-([0-9]+)$')::int), 0) INTO last_seq
        FROM public.vehicle_chassis WHERE chassis_number ILIKE prefix || '-%';

        INSERT INTO public.vehicle_chassis (vehicle_id, chassis_number, status)
        SELECT p_vehicle_id, prefix || '-' || lpad((last_seq + g)::text, 6, '0'), 'Available'
        FROM generate_series(1, p_quantity) g;
    END IF;

    PERFORM public._sync_stock(p_vehicle_id);
    INSERT INTO public.vehicle_stock_history (vehicle_id, action, quantity, reason, notes)
    VALUES (p_vehicle_id, action, p_quantity, p_reason, nullif(p_notes, ''));
    INSERT INTO public.car_activities (car_id, type, message)
    VALUES (p_vehicle_id, 'edited', action || ' of ' || abs(p_quantity) || ' unit(s) — Reason: ' || p_reason);
END;
$$;

CREATE OR REPLACE FUNCTION public.add_chassis(p_vehicle_id UUID, p_chassis_number TEXT, p_status TEXT, p_client_id UUID DEFAULT NULL)
RETURNS public.vehicle_chassis LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    created public.vehicle_chassis;
BEGIN
    PERFORM 1 FROM public.cars WHERE id = p_vehicle_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Vehicle not found.';
    END IF;
    BEGIN
        INSERT INTO public.vehicle_chassis (vehicle_id, chassis_number, status, assigned_client_id)
        VALUES (p_vehicle_id, btrim(p_chassis_number), p_status, p_client_id)
        RETURNING * INTO created;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Duplicate chassis number: a vehicle with chassis % already exists.', btrim(p_chassis_number);
    END;
    PERFORM public._sync_stock(p_vehicle_id);
    PERFORM public._log_stock(p_vehicle_id, 'Chassis Added', 1, 'Adjustment', 'Added Chassis: ' || created.chassis_number);
    RETURN created;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_chassis(p_chassis_id UUID, p_chassis_number TEXT, p_status TEXT, p_client_id UUID DEFAULT NULL)
RETURNS public.vehicle_chassis LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    v_old public.vehicle_chassis;
    updated public.vehicle_chassis;
BEGIN
    SELECT * INTO v_old FROM public.vehicle_chassis WHERE id = p_chassis_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Chassis not found.';
    END IF;
    -- A unit on an invoice belongs to that sale; change it from the client's record instead.
    IF v_old.status <> p_status AND EXISTS (
        SELECT 1 FROM public.sales WHERE chassis_id = p_chassis_id AND status <> 'Cancelled'
    ) THEN
        RAISE EXCEPTION 'Chassis % is on an active invoice. Change it from the client''s purchased vehicle instead.', v_old.chassis_number;
    END IF;
    BEGIN
        UPDATE public.vehicle_chassis
        SET chassis_number = btrim(p_chassis_number), status = p_status, assigned_client_id = p_client_id
        WHERE id = p_chassis_id
        RETURNING * INTO updated;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Duplicate chassis number: a vehicle with chassis % already exists.', btrim(p_chassis_number);
    END;
    IF v_old.status <> p_status THEN
        INSERT INTO public.vehicle_stock_history (vehicle_id, action, quantity, reason, notes)
        VALUES (v_old.vehicle_id, 'Chassis Status Changed', 0, 'Adjustment',
                'Chassis ' || v_old.chassis_number || ' changed from ' || v_old.status || ' to ' || p_status);
    END IF;
    RETURN updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_chassis(p_chassis_id UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    ch public.vehicle_chassis;
BEGIN
    SELECT * INTO ch FROM public.vehicle_chassis WHERE id = p_chassis_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Chassis not found.';
    END IF;
    IF ch.status = 'Sold' THEN
        RAISE EXCEPTION 'Cannot delete Sold chassis (%). Sold chassis represent historical customer sales data and cannot be deleted.', ch.chassis_number;
    END IF;
    IF ch.status = 'Reserved' THEN
        RAISE EXCEPTION 'Cannot delete Reserved chassis (%). Reserved chassis cannot be deleted until the reservation is released.', ch.chassis_number;
    END IF;
    IF EXISTS (SELECT 1 FROM public.sales WHERE chassis_id = p_chassis_id) THEN
        RAISE EXCEPTION 'Cannot delete chassis % because it appears on an invoice.', ch.chassis_number;
    END IF;
    DELETE FROM public.vehicle_chassis WHERE id = p_chassis_id;
    PERFORM public._sync_stock(ch.vehicle_id);
    INSERT INTO public.vehicle_stock_history (vehicle_id, action, quantity, reason, notes)
    VALUES (ch.vehicle_id, 'Chassis Deleted', -1, 'Adjustment', 'Deleted Chassis: ' || ch.chassis_number);
    INSERT INTO public.car_activities (car_id, type, message)
    VALUES (ch.vehicle_id, 'edited', 'Deleted available chassis: ' || ch.chassis_number);
END;
$$;

-- Replaces a vehicle's photo list (order matters: the first is the featured photo).
CREATE OR REPLACE FUNCTION public.set_vehicle_photos(p_vehicle_id UUID, p_urls TEXT[], p_activity TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    PERFORM 1 FROM public.cars WHERE id = p_vehicle_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Vehicle not found.';
    END IF;
    DELETE FROM public.vehicle_images WHERE vehicle_id = p_vehicle_id;
    INSERT INTO public.vehicle_images (vehicle_id, image_url, sort_order)
    SELECT p_vehicle_id, u.url, u.ord - 1 FROM unnest(coalesce(p_urls, '{}')) WITH ORDINALITY AS u(url, ord);
    UPDATE public.cars SET images = coalesce(p_urls, '{}') WHERE id = p_vehicle_id;
    IF p_activity IS NOT NULL THEN
        INSERT INTO public.car_activities (car_id, type, message) VALUES (p_vehicle_id, 'images_uploaded', p_activity);
    END IF;
END;
$$;

-- ====================================================================
-- Vehicle sales (invoices) and their payments
-- ====================================================================

CREATE OR REPLACE FUNCTION public._sale_paid(p_sale_id UUID)
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT coalesce(sum(amount), 0) FROM public.sales_payments WHERE sale_id = p_sale_id;
$$;

CREATE OR REPLACE FUNCTION public._refresh_sale_status(p_sale_id UUID)
RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
    UPDATE public.sales s
    SET status = public._payment_status(s.final_amount, public._sale_paid(s.id), s.due_date, s.status = 'Cancelled'),
        updated_at = now()
    WHERE s.id = p_sale_id;
$$;

CREATE OR REPLACE FUNCTION public._create_sale(p_client_id UUID, p_car_id UUID, p_chassis_id UUID, p_amount NUMERIC, p_sale_date DATE, p_notes TEXT)
RETURNS UUID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    amount NUMERIC := public._money(coalesce(p_amount, 0));
    sale_id UUID;
BEGIN
    IF EXISTS (SELECT 1 FROM public.sales WHERE chassis_id = p_chassis_id AND status <> 'Cancelled') THEN
        RAISE EXCEPTION 'An active invoice already exists for this chassis.';
    END IF;
    INSERT INTO public.sales (invoice_number, client_id, car_id, chassis_id, sale_date, sale_amount, discount_amount, final_amount, status, notes)
    VALUES (public._next_number('sales', 'invoice_number', 'INV', 4), p_client_id, p_car_id, p_chassis_id,
            coalesce(p_sale_date, public._today()), amount, 0, amount, 'Pending', p_notes)
    RETURNING id INTO sale_id;
    RETURN sale_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_sale_terms(p_sale_id UUID, p_sale_amount NUMERIC, p_discount NUMERIC, p_due_date DATE, p_notes TEXT)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    s public.sales;
    v_amount NUMERIC := public._money(p_sale_amount);
    v_discount NUMERIC := public._money(coalesce(p_discount, 0));
    v_paid NUMERIC;
BEGIN
    SELECT * INTO s FROM public.sales WHERE id = p_sale_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale record not found.';
    END IF;
    IF s.status = 'Cancelled' THEN
        RAISE EXCEPTION 'A cancelled invoice cannot be changed.';
    END IF;
    IF v_amount IS NULL OR v_amount < 0 THEN
        RAISE EXCEPTION 'Sale amount cannot be negative.';
    END IF;
    IF v_discount < 0 OR v_discount > v_amount THEN
        RAISE EXCEPTION 'Discount (₹%) cannot exceed the sale amount (₹%).', v_discount, v_amount;
    END IF;
    v_paid := public._sale_paid(p_sale_id);
    IF v_amount - v_discount < v_paid THEN
        RAISE EXCEPTION 'Final price (₹%) cannot be less than the ₹% already received.', v_amount - v_discount, v_paid;
    END IF;
    UPDATE public.sales
    SET sale_amount = v_amount, discount_amount = v_discount, final_amount = v_amount - v_discount,
        due_date = p_due_date, notes = nullif(p_notes, '')
    WHERE id = p_sale_id;
    PERFORM public._refresh_sale_status(p_sale_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_sale_id UUID, p_amount NUMERIC, p_method TEXT, p_payment_date DATE DEFAULT NULL,
    p_reference TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL
)
RETURNS public.sales_payments LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    s public.sales;
    v_amount NUMERIC := public._money(p_amount);
    balance NUMERIC;
    created public.sales_payments;
BEGIN
    IF v_amount IS NULL OR v_amount <= 0 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero.';
    END IF;
    SELECT * INTO s FROM public.sales WHERE id = p_sale_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale record not found.';
    END IF;
    IF s.status = 'Cancelled' THEN
        RAISE EXCEPTION 'Cannot record payments against a cancelled sale.';
    END IF;
    balance := s.final_amount - public._sale_paid(p_sale_id);
    IF v_amount > balance + 0.01 THEN
        RAISE EXCEPTION 'Payment amount (₹%) exceeds the remaining balance (₹%).', v_amount, greatest(balance, 0);
    END IF;
    INSERT INTO public.sales_payments (receipt_number, sale_id, payment_date, amount, payment_method, transaction_reference, notes)
    VALUES (public._next_number('sales_payments', 'receipt_number', 'REC', 4), p_sale_id,
            coalesce(p_payment_date, public._today()), v_amount, p_method, nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''))
    RETURNING * INTO created;
    PERFORM public._refresh_sale_status(p_sale_id);
    RETURN created;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_sale_payment(
    p_payment_id UUID, p_amount NUMERIC, p_method TEXT, p_payment_date DATE,
    p_reference TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL
)
RETURNS public.sales_payments LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    p public.sales_payments;
    s public.sales;
    v_amount NUMERIC := public._money(p_amount);
    others NUMERIC;
    updated public.sales_payments;
BEGIN
    IF v_amount IS NULL OR v_amount <= 0 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero.';
    END IF;
    SELECT * INTO p FROM public.sales_payments WHERE id = p_payment_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment record not found.';
    END IF;
    SELECT * INTO s FROM public.sales WHERE id = p.sale_id FOR UPDATE;
    others := public._sale_paid(s.id) - p.amount;
    IF others + v_amount > s.final_amount + 0.01 THEN
        RAISE EXCEPTION 'Updated payment amount (₹%) exceeds the maximum allowed (₹%).', v_amount, greatest(s.final_amount - others, 0);
    END IF;
    UPDATE public.sales_payments
    SET amount = v_amount, payment_method = p_method, payment_date = p_payment_date,
        transaction_reference = nullif(btrim(p_reference), ''), notes = nullif(btrim(p_notes), '')
    WHERE id = p_payment_id
    RETURNING * INTO updated;
    PERFORM public._refresh_sale_status(s.id);
    RETURN updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_sale_payment(p_payment_id UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    sid UUID;
BEGIN
    SELECT sale_id INTO sid FROM public.sales_payments WHERE id = p_payment_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment record not found.';
    END IF;
    PERFORM 1 FROM public.sales WHERE id = sid FOR UPDATE;
    DELETE FROM public.sales_payments WHERE id = p_payment_id;
    PERFORM public._refresh_sale_status(sid);
END;
$$;

-- ====================================================================
-- Clients and their purchased vehicles
-- ====================================================================

CREATE OR REPLACE FUNCTION public._holds_vehicle(p_status TEXT, p_car_id UUID)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT p_status IN ('Booked', 'Delivered') OR (p_status = 'Inactive' AND p_car_id IS NOT NULL);
$$;

-- Returns the chassis this client may take, or raises the reason it cannot.
CREATE OR REPLACE FUNCTION public._usable_chassis(p_client_id UUID, p_car_id UUID, p_chassis_number TEXT)
RETURNS public.vehicle_chassis LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    ch public.vehicle_chassis;
BEGIN
    SELECT * INTO ch FROM public.vehicle_chassis
    WHERE vehicle_id = p_car_id AND chassis_number = p_chassis_number FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Chassis % is not in inventory for this vehicle. Add it on the vehicle''s Chassis tab first.', p_chassis_number;
    END IF;
    IF ch.status <> 'Available' AND (p_client_id IS NULL OR ch.assigned_client_id IS DISTINCT FROM p_client_id) THEN
        RAISE EXCEPTION 'Chassis % is already % to another customer.', p_chassis_number, lower(ch.status);
    END IF;
    RETURN ch;
END;
$$;

CREATE OR REPLACE FUNCTION public._claim_chassis(p_client public.clients, p_car_id UUID, p_chassis_number TEXT)
RETURNS public.vehicle_chassis LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    ch public.vehicle_chassis := public._usable_chassis(p_client.id, p_car_id, p_chassis_number);
    client_name TEXT := btrim(p_client.first_name || ' ' || coalesce(p_client.last_name, ''));
BEGIN
    UPDATE public.vehicle_chassis
    SET status = CASE WHEN p_client.status = 'Booked' THEN 'Reserved' ELSE 'Sold' END,
        assigned_client_id = p_client.id
    WHERE id = ch.id;
    IF ch.status = 'Available' THEN
        PERFORM public._log_stock(p_car_id, 'Stock Decrease', -1, 'Sale',
            'Vehicle assigned (' || p_client.status || ') to ' || client_name || ' (Chassis: ' || p_chassis_number || ')');
    END IF;
    RETURN ch;
END;
$$;

CREATE OR REPLACE FUNCTION public._release_chassis(p_chassis public.vehicle_chassis, p_reason TEXT, p_note TEXT)
RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
    UPDATE public.vehicle_chassis SET status = 'Available', assigned_client_id = NULL WHERE id = p_chassis.id;
    SELECT public._log_stock(p_chassis.vehicle_id, 'Stock Increase', 1, p_reason, p_note);
$$;

-- Creates or updates a client, and keeps chassis, stock history and invoices in step.
--   p_id          NULL to create a client
--   p_data        the client fields to set; keys that are left out keep their value
--   p_interested  interested vehicle ids, or NULL to leave them unchanged
--   p_add_vehicle TRUE when a changed chassis is an extra purchase, not a correction
CREATE OR REPLACE FUNCTION public.save_client(p_id UUID, p_data JSONB, p_interested UUID[] DEFAULT NULL, p_add_vehicle BOOLEAN DEFAULT FALSE)
RETURNS UUID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    existing public.clients;
    target public.clients;
    was_holding BOOLEAN := FALSE;
    keeps_vehicle BOOLEAN;
    releasing BOOLEAN;
    chassis_changed BOOLEAN;
    client_name TEXT;
    ch public.vehicle_chassis;
    prev_ch public.vehicle_chassis;
    s RECORD;
    car_price NUMERIC;
    phone_digits TEXT;
BEGIN
    IF p_id IS NOT NULL THEN
        SELECT * INTO existing FROM public.clients WHERE id = p_id AND deleted_at IS NULL FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Client not found.';
        END IF;
        target := jsonb_populate_record(existing, p_data - 'id' - 'created_at' - 'deleted_at');
        was_holding := public._holds_vehicle(existing.status, existing.purchased_car_id);
    ELSE
        target := jsonb_populate_record(NULL::public.clients, p_data - 'id' - 'created_at' - 'deleted_at');
        target.status := coalesce(target.status, 'Lead');
        target.notes := coalesce(target.notes, '{}');
    END IF;

    IF coalesce(btrim(target.first_name), '') = '' THEN
        RAISE EXCEPTION 'First name is required.';
    END IF;
    IF coalesce(btrim(target.phone), '') = '' THEN
        RAISE EXCEPTION 'Phone number is required.';
    END IF;

    -- Same phone number in any format (+91 98765 43210 and 9876543210 are one person)
    phone_digits := right(regexp_replace(target.phone, '[^0-9]', '', 'g'), 10);
    IF EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.deleted_at IS NULL AND c.id IS DISTINCT FROM p_id
          AND right(regexp_replace(c.phone, '[^0-9]', '', 'g'), 10) = phone_digits
    ) THEN
        RAISE EXCEPTION 'A client with phone number % already exists.', target.phone;
    END IF;
    IF nullif(btrim(target.email), '') IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.deleted_at IS NULL AND c.id IS DISTINCT FROM p_id AND lower(c.email) = lower(btrim(target.email))
    ) THEN
        RAISE EXCEPTION 'A client with email address % already exists.', target.email;
    END IF;

    IF target.status IN ('Booked', 'Delivered') THEN
        IF target.purchased_car_id IS NULL THEN
            RAISE EXCEPTION 'A Purchased Vehicle must be selected before setting status to %.', target.status;
        END IF;
        IF coalesce(btrim(target.chassis_number), '') = '' THEN
            RAISE EXCEPTION 'An available Chassis Number must be selected before setting status to %.', target.status;
        END IF;
    END IF;

    -- An Inactive customer keeps a delivered vehicle; an Inactive booking lapses and frees the unit.
    keeps_vehicle := target.status IN ('Booked', 'Delivered') OR (
        target.status = 'Inactive' AND was_holding AND existing.status <> 'Booked' AND target.purchased_car_id IS NOT NULL
    );
    releasing := was_holding AND NOT keeps_vehicle;
    chassis_changed := keeps_vehicle AND was_holding AND target.chassis_number IS DISTINCT FROM existing.chassis_number;

    IF releasing THEN
        SELECT sa.invoice_number, public._sale_paid(sa.id) AS paid INTO s
        FROM public.sales sa
        WHERE sa.client_id = p_id AND sa.status <> 'Cancelled' AND public._sale_paid(sa.id) > 0
        LIMIT 1;
        IF FOUND THEN
            RAISE EXCEPTION 'Invoice % has ₹% received. Delete or refund its payment receipts on the Accounts page before releasing this vehicle.', s.invoice_number, s.paid;
        END IF;
        target.purchased_car_id := NULL;
        target.chassis_number := NULL;
        target.purchase_date := NULL;
        target.purchase_price := NULL;
        target.delivery_date := NULL;
    END IF;

    -- Save the client row
    IF p_id IS NULL THEN
        INSERT INTO public.clients (
            first_name, last_name, phone, email, occupation, company, street, city, state, country, postal_code,
            status, notes, purchased_car_id, chassis_number, purchase_date, purchase_price, delivery_date
        ) VALUES (
            btrim(target.first_name), nullif(btrim(target.last_name), ''), btrim(target.phone), nullif(btrim(target.email), ''),
            nullif(btrim(target.occupation), ''), nullif(btrim(target.company), ''), nullif(btrim(target.street), ''),
            nullif(btrim(target.city), ''), nullif(btrim(target.state), ''), nullif(btrim(target.country), ''),
            nullif(btrim(target.postal_code), ''), target.status, target.notes, target.purchased_car_id,
            nullif(btrim(target.chassis_number), ''), target.purchase_date, target.purchase_price, target.delivery_date
        ) RETURNING * INTO target;
    ELSE
        UPDATE public.clients SET
            first_name = btrim(target.first_name), last_name = nullif(btrim(target.last_name), ''),
            phone = btrim(target.phone), email = nullif(btrim(target.email), ''),
            occupation = nullif(btrim(target.occupation), ''), company = nullif(btrim(target.company), ''),
            street = nullif(btrim(target.street), ''), city = nullif(btrim(target.city), ''),
            state = nullif(btrim(target.state), ''), country = nullif(btrim(target.country), ''),
            postal_code = nullif(btrim(target.postal_code), ''), status = target.status, notes = target.notes,
            purchased_car_id = target.purchased_car_id, chassis_number = nullif(btrim(target.chassis_number), ''),
            purchase_date = target.purchase_date, purchase_price = target.purchase_price,
            delivery_date = target.delivery_date, updated_at = now()
        WHERE id = p_id
        RETURNING * INTO target;
    END IF;

    IF p_interested IS NOT NULL THEN
        DELETE FROM public.client_interested_cars WHERE client_id = target.id;
        INSERT INTO public.client_interested_cars (client_id, car_id)
        SELECT DISTINCT target.id, unnest(p_interested);
    END IF;

    client_name := btrim(target.first_name || ' ' || coalesce(target.last_name, ''));

    -- A. Newly booked or delivered
    IF NOT was_holding AND keeps_vehicle THEN
        ch := public._claim_chassis(target, target.purchased_car_id, target.chassis_number);
    END IF;

    -- B. Sale undone: release every vehicle this client holds and cancel their invoices
    IF releasing THEN
        FOR ch IN SELECT * FROM public.vehicle_chassis
                  WHERE assigned_client_id = target.id AND status IN ('Sold', 'Reserved') FOR UPDATE LOOP
            PERFORM public._release_chassis(ch, 'Return',
                'Vehicle assignment released for ' || client_name || ' (Chassis: ' || ch.chassis_number || ' returned to available inventory)');
        END LOOP;
        UPDATE public.sales
        SET status = 'Cancelled', updated_at = now(),
            notes = coalesce(notes || ' | ', '') || 'Cancelled: Vehicle released in CRM'
        WHERE client_id = target.id AND status <> 'Cancelled';
        RETURN target.id;
    END IF;

    IF NOT keeps_vehicle THEN
        RETURN target.id;
    END IF;

    IF chassis_changed THEN
        -- C. Still holding a vehicle, but the chassis on the record changed
        SELECT * INTO prev_ch FROM public.vehicle_chassis
        WHERE vehicle_id = existing.purchased_car_id AND chassis_number = existing.chassis_number FOR UPDATE;
        ch := public._usable_chassis(target.id, target.purchased_car_id, target.chassis_number);
        IF NOT p_add_vehicle AND EXISTS (
            SELECT 1 FROM public.sales WHERE client_id = target.id AND chassis_id = ch.id AND status <> 'Cancelled'
        ) THEN
            RAISE EXCEPTION 'Chassis % is already on another of this client''s invoices.', target.chassis_number;
        END IF;
        ch := public._claim_chassis(target, target.purchased_car_id, target.chassis_number);

        IF p_add_vehicle THEN
            -- Additional purchase: the previous vehicle stays sold and keeps or gets its own invoice
            IF prev_ch.id IS NOT NULL AND existing.status = 'Delivered' THEN
                SELECT * INTO s FROM public.sales WHERE client_id = target.id AND chassis_id = prev_ch.id ORDER BY created_at DESC LIMIT 1;
                IF NOT FOUND THEN
                    SELECT price INTO car_price FROM public.cars WHERE id = existing.purchased_car_id;
                    PERFORM public._create_sale(target.id, existing.purchased_car_id, prev_ch.id,
                        coalesce(existing.purchase_price, car_price),
                        coalesce(existing.purchase_date, existing.delivery_date),
                        'Historical sale record for vehicle ' || existing.chassis_number);
                ELSIF s.status = 'Cancelled' THEN
                    UPDATE public.sales SET status = 'Pending' WHERE id = s.id;
                    PERFORM public._refresh_sale_status(s.id);
                END IF;
            END IF;
        ELSIF prev_ch.id IS NOT NULL THEN
            -- Correction: same sale, different unit. The invoice and its payments move across.
            IF prev_ch.assigned_client_id = target.id THEN
                PERFORM public._release_chassis(prev_ch, 'Adjustment',
                    'Chassis corrected for ' || client_name || ': ' || existing.chassis_number || ' replaced by ' || target.chassis_number);
            END IF;
            SELECT * INTO s FROM public.sales WHERE client_id = target.id AND chassis_id = prev_ch.id AND status <> 'Cancelled' LIMIT 1;
            IF FOUND THEN
                UPDATE public.sales SET car_id = target.purchased_car_id, chassis_id = ch.id, updated_at = now() WHERE id = s.id;
                IF target.purchase_price IS NOT NULL AND public._money(target.purchase_price) <> s.sale_amount THEN
                    PERFORM public.update_sale_terms(s.id, target.purchase_price, s.discount_amount, s.due_date, s.notes);
                END IF;
            END IF;
        END IF;
    ELSIF was_holding THEN
        -- D. Same chassis, status changed between Booked and Delivered
        UPDATE public.vehicle_chassis
        SET status = CASE WHEN target.status = 'Booked' THEN 'Reserved' ELSE 'Sold' END
        WHERE vehicle_id = target.purchased_car_id AND chassis_number = target.chassis_number AND assigned_client_id = target.id;
    END IF;

    -- Every delivered vehicle needs an invoice
    IF target.status = 'Delivered' THEN
        SELECT * INTO ch FROM public.vehicle_chassis
        WHERE vehicle_id = target.purchased_car_id AND chassis_number = target.chassis_number;
        IF FOUND AND NOT EXISTS (
            SELECT 1 FROM public.sales WHERE client_id = target.id AND chassis_id = ch.id AND status <> 'Cancelled'
        ) THEN
            SELECT price INTO car_price FROM public.cars WHERE id = target.purchased_car_id;
            PERFORM public._create_sale(target.id, target.purchased_car_id, ch.id,
                coalesce(target.purchase_price, car_price),
                coalesce(target.purchase_date, target.delivery_date),
                'Automated financial sale invoice generated upon vehicle delivery to ' || client_name);
        END IF;
    END IF;

    RETURN target.id;
END;
$$;

-- Archives clients (they stay in the database). Clients with invoices, bills or vehicles keep their records.
CREATE OR REPLACE FUNCTION public.archive_clients(p_ids UUID[])
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    found_row RECORD;
BEGIN
    PERFORM 1 FROM public.clients WHERE id = ANY (p_ids) FOR UPDATE;
    SELECT status INTO found_row FROM public.sales WHERE client_id = ANY (p_ids) ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Cannot archive a client with a sale record (status: %).', found_row.status;
    END IF;
    SELECT bill_number INTO found_row FROM public.parts_bills WHERE client_id = ANY (p_ids) AND cancelled_at IS NULL LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Cannot archive a client with a parts or repair bill (%).', found_row.bill_number;
    END IF;
    SELECT chassis_number INTO found_row FROM public.vehicle_chassis
    WHERE assigned_client_id = ANY (p_ids) AND status IN ('Sold', 'Reserved') LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Cannot archive a client holding chassis %. Change their status to release the vehicle first.', found_row.chassis_number;
    END IF;
    UPDATE public.clients SET deleted_at = now() WHERE id = ANY (p_ids) AND deleted_at IS NULL;
END;
$$;

-- Turns a website enquiry into a client, or links it to the client who already has that phone number.
CREATE OR REPLACE FUNCTION public.convert_enquiry_to_client(p_enquiry_id UUID)
RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    enq public.enquiries;
    v_client_id UUID;
    v_already BOOLEAN := FALSE;
    v_first TEXT;
    v_last TEXT;
    v_note TEXT;
BEGIN
    SELECT * INTO enq FROM public.enquiries WHERE id = p_enquiry_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Enquiry not found.';
    END IF;

    SELECT c.id INTO v_client_id FROM public.clients c
    WHERE c.deleted_at IS NULL
      AND right(regexp_replace(c.phone, '[^0-9]', '', 'g'), 10) = right(regexp_replace(enq.phone, '[^0-9]', '', 'g'), 10)
    LIMIT 1;

    IF v_client_id IS NOT NULL THEN
        v_already := TRUE;
        v_note := 'Linked to existing client profile';
    ELSE
        v_first := coalesce(nullif(split_part(btrim(enq.name), ' ', 1), ''), 'Unknown');
        v_last := nullif(btrim(substr(btrim(enq.name), length(v_first) + 1)), '');
        INSERT INTO public.clients (first_name, last_name, phone, email, status, notes)
        VALUES (v_first, v_last, enq.phone, nullif(enq.email, ''), 'Lead', ARRAY[jsonb_build_object(
            'id', 'note-' || substr(md5(random()::text), 1, 7),
            'date', public._today(),
            'time', to_char(now() AT TIME ZONE 'Asia/Kolkata', 'HH24:MI'),
            'author', 'System',
            'message', 'Converted from Website Enquiry: "' || left(enq.message, 200) || CASE WHEN length(enq.message) > 200 THEN '..."' ELSE '"' END
        )])
        RETURNING id INTO v_client_id;
        IF enq.vehicle_id IS NOT NULL THEN
            INSERT INTO public.client_interested_cars (client_id, car_id) VALUES (v_client_id, enq.vehicle_id) ON CONFLICT DO NOTHING;
        END IF;
        v_note := 'Converted to new client profile';
        INSERT INTO public.activities (type, message) VALUES ('client', 'Converted enquiry from ' || enq.name || ' to Client');
    END IF;

    UPDATE public.enquiries
    SET status = 'resolved', resolved_at = now(), updated_at = now(), converted_client_id = v_client_id,
        activity = coalesce(activity, '{}') || jsonb_build_object(
            'id', 'enqact-' || substr(md5(random()::text), 1, 7), 'action', 'converted',
            'timestamp', now(), 'administrator', 'Admin', 'note', v_note)
    WHERE id = p_enquiry_id;

    RETURN jsonb_build_object('client_id', v_client_id, 'already_exists', v_already);
END;
$$;

-- ====================================================================
-- Parts and repair bills
-- ====================================================================

CREATE OR REPLACE FUNCTION public._parts_paid(p_bill_id UUID)
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT coalesce(sum(amount), 0) FROM public.parts_bill_payments WHERE bill_id = p_bill_id;
$$;

CREATE OR REPLACE FUNCTION public.add_parts_payment(
    p_bill_id UUID, p_amount NUMERIC, p_method TEXT, p_payment_date DATE DEFAULT NULL,
    p_reference TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL
)
RETURNS public.parts_bill_payments LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    b public.parts_bills;
    v_amount NUMERIC := public._money(p_amount);
    balance NUMERIC;
    created public.parts_bill_payments;
BEGIN
    IF v_amount IS NULL OR v_amount <= 0 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero.';
    END IF;
    SELECT * INTO b FROM public.parts_bills WHERE id = p_bill_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill not found.';
    END IF;
    IF b.cancelled_at IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot record a payment on a cancelled bill.';
    END IF;
    balance := b.final_amount - public._parts_paid(p_bill_id);
    IF v_amount > balance THEN
        RAISE EXCEPTION 'Payment (₹%) cannot be more than the balance due (₹%).', v_amount, greatest(balance, 0);
    END IF;
    INSERT INTO public.parts_bill_payments (slip_number, bill_id, payment_date, amount, payment_method, transaction_reference, notes)
    VALUES (public._next_number('parts_bill_payments', 'slip_number', 'SLP', 5), p_bill_id,
            coalesce(p_payment_date, public._today()), v_amount, p_method, nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''))
    RETURNING * INTO created;
    RETURN created;
END;
$$;

-- p_bill: client_id, customer_name, customer_phone, bill_type, vehicle_details, bill_date,
--         items [{description, quantity, unit_price}], discount_amount, due_date, notes
-- p_payment: NULL, or {amount, payment_method, payment_date, transaction_reference}
CREATE OR REPLACE FUNCTION public.create_parts_bill(p_bill JSONB, p_payment JSONB DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    v_items JSONB;
    total NUMERIC;
    discount NUMERIC := public._money(coalesce((p_bill->>'discount_amount')::numeric, 0));
    v_bill_id UUID;
    payment public.parts_bill_payments;
BEGIN
    IF coalesce(btrim(p_bill->>'customer_name'), '') = '' THEN
        RAISE EXCEPTION 'Customer name is required.';
    END IF;

    SELECT coalesce(jsonb_agg(jsonb_build_object(
               'description', btrim(i->>'description'),
               'quantity', (i->>'quantity')::numeric,
               'unit_price', public._money((i->>'unit_price')::numeric),
               'amount', public._money((i->>'quantity')::numeric * public._money((i->>'unit_price')::numeric))
           ) ORDER BY ord), '[]'::jsonb)
    INTO v_items
    FROM jsonb_array_elements(coalesce(p_bill->'items', '[]'::jsonb)) WITH ORDINALITY AS t(i, ord)
    WHERE coalesce(btrim(i->>'description'), '') <> '';

    IF jsonb_array_length(v_items) = 0 THEN
        RAISE EXCEPTION 'Add at least one part or service.';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_items) i WHERE (i->>'quantity')::numeric IS NULL OR (i->>'quantity')::numeric <= 0) THEN
        RAISE EXCEPTION 'Quantity must be greater than zero.';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_items) i WHERE (i->>'unit_price')::numeric IS NULL OR (i->>'unit_price')::numeric < 0) THEN
        RAISE EXCEPTION 'Price cannot be negative.';
    END IF;

    SELECT public._money(sum((i->>'amount')::numeric)) INTO total FROM jsonb_array_elements(v_items) i;
    IF discount < 0 OR discount > total THEN
        RAISE EXCEPTION 'Discount must be between ₹0 and ₹%.', total;
    END IF;

    INSERT INTO public.parts_bills (
        bill_number, client_id, customer_name, customer_phone, bill_type, vehicle_details, bill_date,
        items, total_amount, discount_amount, final_amount, due_date, notes
    ) VALUES (
        public._next_number('parts_bills', 'bill_number', 'PRT', 5),
        nullif(p_bill->>'client_id', '')::uuid,
        btrim(p_bill->>'customer_name'),
        nullif(btrim(p_bill->>'customer_phone'), ''),
        coalesce(p_bill->>'bill_type', 'Parts'),
        nullif(btrim(p_bill->>'vehicle_details'), ''),
        coalesce(nullif(p_bill->>'bill_date', '')::date, public._today()),
        v_items, total, discount, total - discount,
        nullif(p_bill->>'due_date', '')::date,
        nullif(btrim(p_bill->>'notes'), '')
    ) RETURNING id INTO v_bill_id;

    IF p_payment IS NOT NULL AND coalesce((p_payment->>'amount')::numeric, 0) > 0 THEN
        payment := public.add_parts_payment(
            v_bill_id, (p_payment->>'amount')::numeric, p_payment->>'payment_method',
            nullif(p_payment->>'payment_date', '')::date, p_payment->>'transaction_reference', p_payment->>'notes'
        );
    END IF;

    RETURN jsonb_build_object('bill_id', v_bill_id, 'payment_id', payment.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_parts_bill(p_bill_id UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    paid NUMERIC;
BEGIN
    PERFORM 1 FROM public.parts_bills WHERE id = p_bill_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bill not found.';
    END IF;
    paid := public._parts_paid(p_bill_id);
    IF paid > 0 THEN
        RAISE EXCEPTION 'This bill has ₹% received. Delete its payment slips before cancelling it.', paid;
    END IF;
    UPDATE public.parts_bills SET cancelled_at = now(), updated_at = now() WHERE id = p_bill_id AND cancelled_at IS NULL;
END;
$$;

-- ====================================================================
-- Service records may only be added for clients who bought a vehicle
-- ====================================================================

CREATE OR REPLACE FUNCTION public._check_client_work()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.clients WHERE id = NEW.client_id AND purchased_car_id IS NOT NULL)
       AND NOT EXISTS (SELECT 1 FROM public.vehicle_chassis WHERE assigned_client_id = NEW.client_id AND status IN ('Sold', 'Reserved')) THEN
        RAISE EXCEPTION 'Service records can only be added for clients who have bought a vehicle.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_work_requires_purchase ON public.client_work;
CREATE TRIGGER trg_client_work_requires_purchase
    BEFORE INSERT ON public.client_work
    FOR EACH ROW EXECUTE FUNCTION public._check_client_work();

-- ====================================================================
-- Who may call these: logged-in users only (the admin rules from 001 do the rest)
-- ====================================================================

DO $$
DECLARE
    f RECORD;
BEGIN
    FOR f IN
        SELECT p.oid::regprocedure AS sig, p.proname
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname IN (
            '_today', '_money', '_payment_status', '_next_number', '_sync_stock', '_log_stock',
            'adjust_stock', 'add_chassis', 'update_chassis', 'delete_chassis', 'set_vehicle_photos',
            '_sale_paid', '_refresh_sale_status', '_create_sale', 'update_sale_terms',
            'record_sale_payment', 'update_sale_payment', 'delete_sale_payment',
            '_holds_vehicle', '_usable_chassis', '_claim_chassis', '_release_chassis',
            'save_client', 'archive_clients', 'convert_enquiry_to_client',
            '_parts_paid', 'add_parts_payment', 'create_parts_bill', 'cancel_parts_bill'
        )
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f.sig);
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    END LOOP;
END $$;

COMMIT;
