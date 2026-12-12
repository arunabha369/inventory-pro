-- ====================================================================
-- 001: Restrict all data to named admins, close open tables, allow the
--      'Return' stock reason, and repair vehicle updates.
-- ====================================================================
-- BEFORE RUNNING
-- 1. Take a backup (Dashboard > Database > Backups).
-- 2. Replace REPLACE_WITH_ADMIN_EMAIL below with the login email of every
--    person who should use the admin console.
-- 3. Run this whole file in the SQL Editor BEFORE deploying the new app code.
--
-- If none of the emails match a user, the script stops and changes nothing,
-- so it cannot lock you out.
--
-- The public website keeps working: visitors can still read vehicles, vehicle
-- images and business details, and send enquiries. Everything else is admin-only.
--
-- AFTER RUNNING
-- If a public website uses this database, open its inventory page and send a test enquiry.
-- Turn off "Allow new users to sign up" under Authentication > Sign In / Providers.
-- To add an admin later:
--   INSERT INTO public.admin_users (user_id)
--   SELECT id FROM auth.users WHERE email = 'person@example.com';
-- ====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.admin_users (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    admin_emails TEXT[] := ARRAY['REPLACE_WITH_ADMIN_EMAIL'];
BEGIN
    INSERT INTO public.admin_users (user_id)
    SELECT id FROM auth.users WHERE email = ANY (admin_emails)
    ON CONFLICT DO NOTHING;

    IF NOT EXISTS (SELECT 1 FROM public.admin_users) THEN
        RAISE EXCEPTION 'No admin found. Set admin_emails to an existing login email. Nothing was changed.';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

DROP POLICY IF EXISTS "Admins can read own admin row" ON public.admin_users;
CREATE POLICY "Admins can read own admin row" ON public.admin_users
    FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Replace every open policy with an admin check, then add back exactly what the public
-- public website needs. Its visitors use the public key, so they must keep
-- reading the vehicle catalogue and sending enquiries.
DO $$
DECLARE
    t TEXT;
    p RECORD;
BEGIN
    -- Customer and money data: no access at all for visitors, so every policy goes.
    FOREACH t IN ARRAY ARRAY[
        'clients', 'client_interested_cars', 'appointments', 'enquiries',
        'activities', 'client_work', 'sales', 'sales_payments'
    ] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
            EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
        END LOOP;
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
            'Admins have full access to ' || t, t
        );
    END LOOP;

    -- Catalogue data: existing read-only access for visitors stays; anything that could change data goes.
    FOREACH t IN ARRAY ARRAY[
        'cars', 'vehicle_images', 'vehicle_chassis', 'car_activities', 'vehicle_stock_history', 'business_settings'
    ] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        FOR p IN
            SELECT policyname FROM pg_policies
            WHERE schemaname = 'public' AND tablename = t
              AND (cmd <> 'SELECT' OR roles = ARRAY['authenticated']::name[])
        LOOP
            EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
        END LOOP;
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Admins have full access to ' || t, t);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
            'Admins have full access to ' || t, t
        );
    END LOOP;
END $$;

-- What the public website relies on, stated explicitly so it keeps working whatever the policies were before.
DROP POLICY IF EXISTS "Public can read vehicles" ON public.cars;
CREATE POLICY "Public can read vehicles" ON public.cars
    FOR SELECT TO anon USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Public can read vehicle images" ON public.vehicle_images;
CREATE POLICY "Public can read vehicle images" ON public.vehicle_images
    FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public can read business_settings" ON public.business_settings;
CREATE POLICY "Public can read business_settings" ON public.business_settings
    FOR SELECT TO anon, authenticated USING (true);

-- Visitors can send an enquiry but can never read other people's enquiries.
DROP POLICY IF EXISTS "Public can send enquiries" ON public.enquiries;
CREATE POLICY "Public can send enquiries" ON public.enquiries
    FOR INSERT TO anon, authenticated WITH CHECK (status = 'new' AND converted_client_id IS NULL);

-- Storage: anyone may view images (public buckets), only admins may change them.
DO $$
DECLARE
    b TEXT;
BEGIN
    FOREACH b IN ARRAY ARRAY['vehicles', 'settings'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Allow authenticated insert access to ' || b || ' bucket');
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Allow authenticated update access to ' || b || ' bucket');
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Allow authenticated delete access to ' || b || ' bucket');
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Admins can insert into ' || b || ' bucket');
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Admins can update ' || b || ' bucket');
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Admins can delete from ' || b || ' bucket');

        EXECUTE format('CREATE POLICY %I ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = %L AND public.is_admin())',
            'Admins can insert into ' || b || ' bucket', b);
        EXECUTE format('CREATE POLICY %I ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = %L AND public.is_admin())',
            'Admins can update ' || b || ' bucket', b);
        EXECUTE format('CREATE POLICY %I ON storage.objects FOR DELETE TO authenticated USING (bucket_id = %L AND public.is_admin())',
            'Admins can delete from ' || b || ' bucket', b);
    END LOOP;
END $$;

-- The live database has a trigger that sets cars.updated_at, but the column was missing,
-- so every update to a vehicle failed.
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE
    DEFAULT timezone('utc'::text, now()) NOT NULL;

-- The app records returned vehicles with reason 'Return', which the old check rejected.
ALTER TABLE public.vehicle_stock_history DROP CONSTRAINT IF EXISTS vehicle_stock_history_reason_check;
ALTER TABLE public.vehicle_stock_history ADD CONSTRAINT vehicle_stock_history_reason_check
    CHECK (reason IN ('Purchase', 'Return', 'Sale', 'Damage', 'Adjustment', 'Other'));

COMMIT;
