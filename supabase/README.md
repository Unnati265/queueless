# QueueLess Supabase Backend Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Run `supabase/schema.sql` to create all tables, indexes, RLS policies, Realtime publications, and atomic queue RPC functions.
4. Run `supabase/seed.sql` to populate realistic multi-location demo data (clinics, banks, government offices, customer service centers, counters, and today's sample tokens).
5. Create a staff/admin user under **Authentication -> Users -> Add user** (e.g. `admin@queueless.app`), then promote them to admin in the SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin', full_name = 'QueueLess Operations Lead'
   WHERE email = 'admin@queueless.app';
   ```
6. Copy `.env.example` to `.env` in the project root and paste your **Project URL** (`VITE_SUPABASE_URL`) and **anon public key** (`VITE_SUPABASE_ANON_KEY`) from **Project Settings -> API**. Never put the `service_role` key in `.env` or frontend code.
