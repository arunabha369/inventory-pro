-- ====================================================================
-- Demo data for Inventory Pro. Every name, number and address is made up.
--
-- For a NEW, EMPTY demo Supabase project only. Run after supabase_schema.sql
-- and the files in supabase/migrations/. It stops without changing anything
-- if the database already has vehicles or clients, so it cannot overwrite
-- real data.
-- ====================================================================
BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.cars) OR EXISTS (SELECT 1 FROM public.clients) THEN
        RAISE EXCEPTION 'This database already has vehicles or clients. demo_seed.sql is only for a new, empty demo project.';
    END IF;
END $$;

-- Replace the default business details with the demo dealership.
DELETE FROM public.business_settings;

INSERT INTO public.business_settings (business_name, phone, email, whatsapp, address, working_hours)
VALUES ('Demo E-Motors', '+91 90000 00000', 'hello@demo-emotors.test', '+91 90000 00000', '12 Demo Road, Kolkata, West Bengal 700001', 'Mon to Sat, 10 AM to 7 PM');

CREATE TEMP TABLE m(brand text, model text, variant text, price numeric, mrp numeric, fuel text, seats int, cap text, color text, status text, n int, sold int, reserved int);
INSERT INTO m VALUES
 ('Volta','City Pro','Lithium 5.4 kWh',165000,172000,'Electric',5,'1.2 kW','Teal','available',9,4,1),
 ('Volta','City Lite','Lead Acid 4x100Ah',128000,135000,'Electric',5,'1.0 kW','White','available',7,3,1),
 ('Gati','Cargo Max','Loader 500 kg',189000,199000,'Electric',2,'1.5 kW','Blue','available',5,2,0),
 ('Gati','E-Auto Plus','Lithium 7.2 kWh',255000,268000,'Electric',4,'3.5 kW','Yellow','available',4,1,1),
 ('Swift Rides','Comfort','Lithium 5 kWh',152000,160000,'Electric',5,'1.2 kW','Red','available',3,1,0),
 ('Swift Rides','School Van','Lithium 6 kWh',178000,185000,'Electric',8,'1.5 kW','Yellow','reserved',2,0,2),
 ('Gati','Cargo Mini','Loader 300 kg',149000,155000,'Electric',2,'1.2 kW','Green','available',1,0,0),
 ('Volta','City Pro X','Lithium 8 kWh',198000,205000,'Electric',5,'1.5 kW','Black','upcoming',0,0,0);

INSERT INTO public.cars (brand, model, variant, year, price, market_price, status, mileage, transmission, fuel_type, color, description, engine_capacity, number_of_seats, created_at)
SELECT brand, model, variant, 2026, price, mrp, status, 110, 'Automatic', fuel, color,
       'Demo listing for '||brand||' '||model||'.', cap, seats, now() - (row_number() over ())::int * interval '9 days'
FROM m;

-- chassis per model
INSERT INTO public.vehicle_chassis (vehicle_id, chassis_number, status, created_at)
SELECT c.id, 'SW26'||lpad(dense_rank() over (order by c.model)::text,2,'0')||lpad(g::text,4,'0'),
       CASE WHEN g <= m.sold THEN 'Sold' WHEN g <= m.sold + m.reserved THEN 'Reserved' ELSE 'Available' END,
       now() - interval '100 days' + g * interval '3 days'
FROM public.cars c JOIN m ON m.model = c.model, generate_series(1, m.n) g;

INSERT INTO public.vehicle_stock_history (vehicle_id, action, quantity, reason, notes, created_at)
SELECT vehicle_id, 'Stock Increase', count(*), 'Purchase', 'Opening stock from supplier', min(created_at) FROM public.vehicle_chassis GROUP BY vehicle_id;

-- clients
CREATE TEMP TABLE names(i int, f text, l text, city text);
INSERT INTO names VALUES (1,'Rahul','Das','Kolkata'),(2,'Priya','Sen','Howrah'),(3,'Amit','Ghosh','Barasat'),(4,'Sunita','Roy','Kolkata'),
 (5,'Bikash','Mondal','Hooghly'),(6,'Rina','Paul','Durgapur'),(7,'Sanjay','Saha','Kolkata'),(8,'Tapas','Dey','Siliguri'),(9,'Mousumi','Bose','Howrah'),
 (10,'Arjun','Pal','Kalyani'),(11,'Kakoli','Nandi','Kolkata'),(12,'Debashis','Kar','Asansol'),(13,'Shyamal','Biswas','Krishnanagar'),(14,'Ankita','Mitra','Kolkata'),
 (15,'Ranjit','Halder','Bardhaman'),(16,'Pooja','Chakraborty','Kolkata'),(17,'Manoj','Jana','Haldia'),(18,'Lipika','Sarkar','Howrah');
INSERT INTO public.clients (first_name, last_name, phone, email, occupation, city, state, country, status, created_at)
SELECT f, l, '+91 9'||lpad((800000000 + i*1371)::text,9,'0'), lower(f)||'.'||lower(l)||'@example.test',
  (ARRAY['Driver','Fleet owner','Shop owner','Transporter','School operator'])[1 + i % 5], city, 'West Bengal', 'India',
  (ARRAY['Lead','Interested','Appointment Scheduled','Negotiation'])[1 + i % 4], now() - i * interval '6 days'
FROM names;

-- assign sold/reserved chassis to clients and create sales
DO $$
DECLARE ch RECORD; cl RECORD; i INT := 0; sid UUID; amt NUMERIC; d DATE;
BEGIN
  FOR ch IN SELECT vc.*, c.price FROM public.vehicle_chassis vc JOIN public.cars c ON c.id = vc.vehicle_id
            WHERE vc.status IN ('Sold','Reserved') ORDER BY vc.created_at LOOP
    i := i + 1;
    SELECT * INTO cl FROM public.clients ORDER BY created_at DESC OFFSET (i - 1) LIMIT 1;
    EXIT WHEN cl.id IS NULL;
    d := current_date - (95 - i * 5);
    UPDATE public.vehicle_chassis SET assigned_client_id = cl.id WHERE id = ch.id;
    UPDATE public.clients SET purchased_car_id = ch.vehicle_id, chassis_number = ch.chassis_number, purchase_date = d,
       purchase_price = ch.price, status = CASE WHEN ch.status = 'Sold' THEN 'Delivered' ELSE 'Booked' END,
       delivery_date = CASE WHEN ch.status = 'Sold' THEN d + 3 END
    WHERE id = cl.id;
    amt := ch.price - (i % 3) * 2000;
    INSERT INTO public.sales (invoice_number, client_id, car_id, chassis_id, sale_date, sale_amount, discount_amount, final_amount, due_date, status, created_at)
    VALUES ('INV-'||lpad(i::text,4,'0'), cl.id, ch.vehicle_id, ch.id, d, ch.price, ch.price - amt, amt, d + 30, 'Pending', d)
    RETURNING id INTO sid;
    INSERT INTO public.sales_payments (receipt_number, sale_id, payment_date, amount, payment_method, created_at)
    VALUES ('RCT-'||lpad((i*2-1)::text,4,'0'), sid, d, round(amt * CASE WHEN ch.status='Sold' THEN 0.6 ELSE 0.2 END), (ARRAY['Cash','UPI','Bank Transfer'])[1 + i % 3], d);
    IF ch.status = 'Sold' AND i % 4 <> 0 THEN
      INSERT INTO public.sales_payments (receipt_number, sale_id, payment_date, amount, payment_method, created_at)
      VALUES ('RCT-'||lpad((i*2)::text,4,'0'), sid, d + 20, amt - round(amt * 0.6), 'Vehicle Loan / Finance', d + 20);
    END IF;
    PERFORM public._refresh_sale_status(sid);
  END LOOP;
END $$;

SELECT public._sync_stock(id) FROM public.cars;

INSERT INTO public.client_interested_cars (client_id, car_id)
SELECT cl.id, (SELECT id FROM public.cars ORDER BY price LIMIT 1 OFFSET (abs(hashtext(cl.id::text)) % 6)) FROM public.clients cl WHERE purchased_car_id IS NULL;

-- workshop jobs for delivered clients
INSERT INTO public.client_work (client_id, work_type, status, technician, notes, work_date)
SELECT id, (ARRAY['Service','Battery Warranty','Inspection','Repair'])[1 + (abs(hashtext(id::text)) % 4)],
  (ARRAY['Completed','In Progress','Pending'])[1 + (abs(hashtext(id::text)) % 3)], (ARRAY['Raju','Sukanta','Imran'])[1 + (abs(hashtext(id::text)) % 3)],
  'Routine check after delivery', delivery_date + 25
FROM public.clients WHERE status = 'Delivered';

-- appointments
INSERT INTO public.appointments (client_id, client_name, client_phone, car_id, car_name, appointment_type, date, time, estimated_duration, status, notes, assigned_staff)
SELECT cl.id, cl.first_name||' '||cl.last_name, cl.phone, c.id, c.brand||' '||c.model,
  (ARRAY['Test Drive','Delivery','Inspection','Service','Meeting'])[1 + g % 5], current_date + (g - 3), lpad((10 + g % 7)::text,2,'0')||':00', 45,
  CASE WHEN g < 3 THEN 'completed' ELSE 'scheduled' END, 'Demo appointment', (ARRAY['Raju','Sukanta','Imran'])[1 + g % 3]
FROM generate_series(1,8) g
JOIN LATERAL (SELECT * FROM public.clients ORDER BY created_at OFFSET g LIMIT 1) cl ON true
JOIN LATERAL (SELECT * FROM public.cars ORDER BY created_at OFFSET (g % 6) LIMIT 1) c ON true;

-- enquiries
INSERT INTO public.enquiries (name, email, phone, vehicle_id, message, status, created_at)
SELECT 'Visitor '||g, 'visitor'||g||'@example.test', '+91 98'||lpad((30000000+g*777)::text,8,'0'),
  (SELECT id FROM public.cars ORDER BY created_at OFFSET (g % 5) LIMIT 1),
  'I would like the on-road price and EMI options.', (ARRAY['new','read','resolved'])[1 + g % 3], now() - g * interval '2 days'
FROM generate_series(1,9) g;

-- parts bills
INSERT INTO public.parts_bills (bill_number, client_id, customer_name, customer_phone, bill_type, vehicle_details, bill_date, items, total_amount, discount_amount, final_amount, due_date)
SELECT 'PB-'||lpad(row_number() over ()::text,4,'0'), id, first_name||' '||last_name, phone, 'Parts', chassis_number, delivery_date + 30,
  '[{"description":"Brake shoe set","quantity":1,"unit_price":650,"amount":650},{"description":"Controller service","quantity":1,"unit_price":400,"amount":400}]'::jsonb, 1050, 0, 1050, delivery_date + 45
FROM public.clients WHERE status = 'Delivered' LIMIT 4;

INSERT INTO public.activities (type, message, timestamp)
VALUES ('car','Added demo stock',now() - interval '2 hours'),('client','New lead from the website',now() - interval '1 hour'),('appointment','Test drive booked',now() - interval '20 minutes');


-- Spare parts, batteries and EMI plans

-- Spare parts with opening stock (via the same function the app uses)
SELECT public.create_part(d, q) FROM (VALUES
 ('{"sku":"BRK-SHOE-01","name":"Brake shoe set","category":"Spare Part","unit":"set","cost_price":420,"selling_price":650,"reorder_level":6,"location":"Rack A1","supplier":"Demo Auto Parts","compatible_models":"City Pro, City Lite"}'::jsonb, 18),
 ('{"sku":"TYR-300-10","name":"Tyre 3.00-10 tubeless","category":"Tyre","unit":"pcs","cost_price":1150,"selling_price":1600,"reorder_level":8,"location":"Bay 2","supplier":"Roadgrip Tyres"}'::jsonb, 5),
 ('{"sku":"CHG-48V-15A","name":"48V 15A smart charger","category":"Charger","unit":"pcs","cost_price":3200,"selling_price":4500,"reorder_level":3,"location":"Rack C3","supplier":"Volt Supplies"}'::jsonb, 7),
 ('{"sku":"CTR-48V-60A","name":"Motor controller 48V 60A","category":"Controller","unit":"pcs","cost_price":4800,"selling_price":6900,"reorder_level":2,"location":"Rack C1","supplier":"Volt Supplies"}'::jsonb, 2),
 ('{"sku":"MTR-1000W","name":"Hub motor 1000W","category":"Motor","unit":"pcs","cost_price":9800,"selling_price":13500,"reorder_level":1,"location":"Store room","supplier":"Gati Components"}'::jsonb, 3),
 ('{"sku":"HDL-LED-12V","name":"LED headlight 12V","category":"Accessory","unit":"pcs","cost_price":350,"selling_price":599,"reorder_level":10,"location":"Rack B2","supplier":"Bright Lamps"}'::jsonb, 26),
 ('{"sku":"MIR-SIDE-PR","name":"Side mirror pair","category":"Body Part","unit":"pair","cost_price":260,"selling_price":450,"reorder_level":5,"location":"Rack B4","supplier":"Demo Auto Parts"}'::jsonb, 0),
 ('{"sku":"SEAT-CVR-RX","name":"Rexine seat cover","category":"Accessory","unit":"pcs","cost_price":700,"selling_price":1100,"reorder_level":4,"location":"Rack B1","supplier":"Comfort Covers"}'::jsonb, 11),
 ('{"sku":"THR-GRIP-01","name":"Throttle grip assembly","category":"Spare Part","unit":"pcs","cost_price":480,"selling_price":750,"reorder_level":5,"location":"Rack A3","supplier":"Gati Components"}'::jsonb, 4)
) AS t(d, q);

-- A few movements so the history has content
SELECT public.move_part_stock((SELECT id FROM public.parts WHERE sku='BRK-SHOE-01'), 'Used in Service', 3, NULL, 'JOB-1042', 'Front and rear on City Pro');
SELECT public.move_part_stock((SELECT id FROM public.parts WHERE sku='HDL-LED-12V'), 'Sale', 4, NULL, 'Counter sale', NULL);
SELECT public.move_part_stock((SELECT id FROM public.parts WHERE sku='TYR-300-10'), 'Purchase', 4, 1120, 'RG/2026/881', 'Monthly order');
SELECT public.move_part_stock((SELECT id FROM public.parts WHERE sku='CHG-48V-15A'), 'Damage', 1, NULL, NULL, 'Dropped during unloading');

-- Batteries: some on the shelf, some fitted to sold units
INSERT INTO public.batteries (serial_number, battery_type, brand, model, voltage, capacity_ah, cost_price, selling_price, status, purchase_date, warranty_months, supplier)
SELECT 'LFP48-' || lpad(g::text, 4, '0'), 'LFP', 'VoltCell', 'VC-48100', 48, 100, 38000, 46000, 'In Stock', current_date - (g * 6), 36, 'Volt Supplies'
FROM generate_series(1, 6) g;
INSERT INTO public.batteries (serial_number, battery_type, brand, model, voltage, capacity_ah, cost_price, selling_price, status, purchase_date, warranty_months, supplier)
SELECT 'LA12-' || lpad(g::text, 4, '0'), 'Lead Acid', 'PowerMax', 'PM-12V120', 12, 120, 9500, 12500, 'In Stock', current_date - 40, 12, 'PowerMax Dist.'
FROM generate_series(1, 4) g;

WITH sold AS (
  SELECT vc.id AS chassis_id, vc.assigned_client_id AS client_id, row_number() OVER (ORDER BY vc.chassis_number) AS rn
  FROM public.vehicle_chassis vc WHERE vc.status = 'Sold' AND vc.assigned_client_id IS NOT NULL
)
INSERT INTO public.batteries (serial_number, battery_type, brand, model, voltage, capacity_ah, cost_price, selling_price, status, chassis_id, client_id, purchase_date, fitted_date, warranty_months, supplier)
SELECT 'LI60-' || lpad(rn::text, 4, '0'), 'Lithium-ion', 'VoltCell', 'VC-60105', 60, 105, 42000, 52000,
       CASE WHEN rn = 3 THEN 'Under Warranty Claim' ELSE 'Fitted' END,
       chassis_id, client_id, current_date - 400, current_date - (350 - rn * 30)::int, 12, 'Volt Supplies'
FROM sold WHERE rn <= 8;

-- EMI plans on two invoices that still have money owed
SELECT public.create_emi_plan(id, 12, 11, (current_date - interval '2 months')::date, 'In-house', 'Demo plan')
FROM (SELECT s.id FROM public.sales s
      WHERE s.status IN ('Pending','Overdue','Partial')
        AND s.final_amount > coalesce((SELECT sum(amount) FROM public.sales_payments p WHERE p.sale_id = s.id), 0)
      ORDER BY s.sale_date LIMIT 1) x;
SELECT public.create_emi_plan(id, 6, 9.5, (current_date + interval '5 days')::date, 'Demo Finance Ltd', NULL)
FROM (SELECT s.id FROM public.sales s
      WHERE s.status IN ('Pending','Overdue','Partial')
        AND NOT EXISTS (SELECT 1 FROM public.emi_plans e WHERE e.sale_id = s.id)
        AND s.final_amount > coalesce((SELECT sum(amount) FROM public.sales_payments p WHERE p.sale_id = s.id), 0)
      ORDER BY s.sale_date DESC LIMIT 1) x;
-- First instalment of the older plan paid
SELECT public.pay_emi_installment(i.id, 'UPI', (current_date - interval '58 days')::date, 'UTR-DEMO-001')
FROM public.emi_installments i JOIN public.emi_plans p ON p.id = i.plan_id
WHERE p.notes = 'Demo plan' AND i.installment_no = 1;

COMMIT;
