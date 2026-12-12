# Inventory Pro

Inventory and sales console for electric vehicle dealerships (e-rickshaws, e-autos and
e-loaders): vehicle and chassis stock, spare parts, batteries, clients, bookings and
deliveries, invoices and payments, EMI plans, parts and repair bills, appointments,
enquiries and reports.

## Features

- **Dashboard**: money collected this month, money still owed, stock value, low stock alerts,
  invoiced vs collected chart and units by status.
- **Vehicles and Stock Center**: every model with available, reserved and sold units, a reorder
  level per model, restock alerts, every chassis unit and the full stock movement history.
- **Spare Parts**: parts catalogue with SKU, cost, selling price and reorder level, stock in and
  out with reasons (purchase, sale, repair use, damage, adjustment) and a movement log.
- **Batteries**: every pack by serial number, which chassis and customer it went to, and when
  its warranty ends, with warranty claims tracked.
- **Clients, enquiries and appointments**: from first enquiry to booking and delivery.
- **Accounts**: invoices, payments with receipts, outstanding balances and parts and repair bills,
  with printable PDFs.
- **EMI & Finance**: instalment plans on outstanding invoices (flat-rate interest), the full
  schedule, collecting an instalment (recorded as a payment on the invoice), and who is late
  or due this week.
- **Reports**: invoiced vs collected by month, money owed by age, best-selling models,
  client to delivery funnel, payment mix and CSV exports.
- **Alerts**: new enquiries, today's visits, overdue invoices, low vehicle and part stock, EMIs
  late or due within a week, and battery warranties ending within 30 days.
- Light and dark themes throughout.

## Tech

React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, Supabase (Postgres, Auth, Storage).
There is no separate backend: the app talks to Supabase directly, row level security limits
every table to admins, and anything that changes more than one table runs inside a Postgres
function so it saves completely or not at all.

## Run locally

```bash
npm ci
cp .env.example .env.local   # then fill in your Supabase URL and anon key
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run the unit tests |

## Set up a Supabase project

Use a new project of its own (the free plan is enough).

1. Create a project at supabase.com and open its **SQL Editor**.
2. Run `supabase_schema.sql`.
3. Under **Authentication > Users**, add the user you will sign in with (email and password).
4. Open `supabase/migrations/001_admin_only_access.sql`, replace `REPLACE_WITH_ADMIN_EMAIL` with
   that email, and run it. Then run `002`, `003` and `004` in order.
5. Optional: run `supabase/demo_seed.sql` to fill the app with made-up demo data. It stops
   without changing anything if the project already has vehicles or clients.
6. Under **Authentication > Sign In / Providers**, turn off "Allow new users to sign up".
7. Copy the project URL and the anon (publishable) key from **Project Settings > API** into
   `.env.local`.

| Migration | What it does |
|---|---|
| `001_admin_only_access.sql` | Admin-only access and safe public read rules |
| `002_parts_repair_bills.sql` | Parts and repair bills with payment slips |
| `003_atomic_saves.sql` | Database functions for all-or-nothing saves |
| `004_inventory_finance.sql` | Reorder levels, spare parts, batteries, EMI plans and instalments |

Each migration stops without changing anything if it is run in the wrong order, and can
safely be run more than once.

To add another admin:

```sql
INSERT INTO public.admin_users (user_id)
SELECT id FROM auth.users WHERE email = 'person@example.com';
```

## Deploy on Vercel

1. In Vercel, choose **Add New > Project** and import this repository. Vercel detects Vite.
2. Add two environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. `vercel.json` already sends every route to the app.
4. In Supabase, under **Authentication > URL Configuration**, set the Site URL to your Vercel
   address and add `https://YOUR-APP.vercel.app/reset-password` to Redirect URLs, so password
   reset emails work.

Cloudflare Pages works too: build command `npm run build`, output folder `dist`, the same two
environment variables, and a `public/_redirects` file containing `/* /index.html 200`.
