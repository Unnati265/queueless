# QueueLess — Skip the Line. Not Your Time.
**Live Demo:** [https://queueless-sfjm.netlify.app/](https://queueless-sfjm.netlify.app/)

A full-stack smart queue management system built with **React + TypeScript + Vite + Tailwind CSS + Framer Motion** and **Supabase (PostgreSQL, Auth, Realtime, RPCs, RLS)**.

## Core Architecture

- **PostgreSQL Schema & Atomic RPCs (`supabase/schema.sql`)**:
  - Tables: `locations`, `services`, `counters`, `profiles`, `tokens`, `token_private_details`, `queue_settings`, `queue_events`.
  - Advisory transaction locks (`pg_advisory_xact_lock`) guarantee collision-free token sequences under concurrent requests.
  - Duplicate active token prevention per phone number + service per day.
  - Privacy-preserving split: non-PII queue state sits in `tokens` for anonymous Supabase Realtime updates, while full names, phone numbers, and QR secrets sit in `token_private_details` locked by Row Level Security to authenticated staff/admins.
  - Staff-only `SECURITY DEFINER` RPCs (`call_next_token`, `complete_token`, `skip_token`, `update_token_priority`, `toggle_queue_pause`, `update_service_duration`, `toggle_counter_status`, `verify_token_qr`).
- **User Module (`/`, `/get-token`, `/track/:tokenNumber`)**:
  - Multi-location & category filtering (`Clinic`, `Bank`, `Government Office`, `Customer Service`).
  - **Smart Queue Recommendation** via `get_smart_counter_recommendations` highlights the least crowded counter.
  - Digital QR token pass with live position, people ahead, estimated wait time, and Realtime status alerts (`Almost Your Turn`, `Serving Now`).
- **Protected Staff Console (`/admin`, `/admin/login`)**:
  - Protected via Supabase Auth + `profiles.role` check (`staff` / `admin`).
  - KPIs, peak-hour volume & service wait analytics charts, one-click Call Next, Complete, Skip, Pause/Resume, service duration editor, counter management, priority/emergency token issuance, and QR verification.

## Setup Instructions

1. Install dependencies:
   ```bash
   npm install
   ```
2. In your Supabase Dashboard SQL Editor, run:
   - `supabase/schema.sql`
   - `supabase/seed.sql`
3. Create a staff/admin user in **Supabase Authentication -> Users**, then promote them in SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin', full_name = 'QueueLess Operations Lead'
   WHERE email = 'admin@queueless.app';
   ```
4. Copy `.env.example` to `.env` and set your public Supabase keys (never add `service_role` keys):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```
