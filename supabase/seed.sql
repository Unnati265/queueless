-- ============================================================================
-- QueueLess — Realistic Multi-Location Seed Data
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Uses deterministic UUIDs so it can be re-run safely.
-- ============================================================================

-- 1. LOCATIONS (Multi-location support)
INSERT INTO public.locations (id, name, slug, address, city, description, is_active) VALUES
  ('11111111-1111-4111-8111-111111111101', 'Metro Care Medical Center', 'metro-care-medical', '420 Meridian Avenue, Suite 100', 'San Francisco', 'Outpatient clinics, diagnostics, and pharmacy desk.', true),
  ('11111111-1111-4111-8111-111111111102', 'Apex National Bank — Downtown', 'apex-bank-downtown', '88 Financial Plaza, Ground Floor', 'San Francisco', 'Retail banking, wealth advisory, and loan services.', true),
  ('11111111-1111-4111-8111-111111111103', 'Civic Center Citizen Hub', 'civic-citizen-hub', '150 Municipal Square, Wing B', 'Oakland', 'Passport renewals, vehicle licensing, and civil records.', true),
  ('11111111-1111-4111-8111-111111111104', 'NovaTel Flagship Support Hub', 'novatel-flagship', '710 Market Street', 'San Francisco', 'Device repairs, billing support, and enterprise onboarding.', true)
ON CONFLICT (id) DO NOTHING;

-- 2. SERVICES (All 4 categories)
INSERT INTO public.services (id, location_id, category, name, code, description, avg_service_minutes, is_active) VALUES
  -- Clinic
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Clinic', 'General Consultation (OPD)', 'MED', 'Primary care physician consultation and vitals check', 10, true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Clinic', 'Diagnostics & Lab Draw', 'LAB', 'Blood work, ECG, and rapid diagnostic screening', 7, true),
  -- Bank
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Bank', 'Teller & Cash Services', 'BNK', 'Deposits, wire transfers, and cashier checks', 6, true),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102', 'Bank', 'Loans & Account Opening', 'LON', 'New accounts, mortgage review, and KYC verification', 15, true),
  -- Government Office
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111103', 'Government Office', 'Passport & ID Renewal', 'PAS', 'Biometric capture and document verification', 12, true),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111103', 'Government Office', 'Permits & Vehicle Registration', 'REG', 'Title transfers, tags, and municipal permits', 9, true),
  -- Customer Service
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111104', 'Customer Service', 'Device Repair & Diagnostics', 'REP', 'Hardware inspection and warranty swap', 12, true),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111104', 'Customer Service', 'Billing & Plan Support', 'BIL', 'Account adjustments, SIM activation, and plan upgrades', 5, true)
ON CONFLICT (id) DO NOTHING;

-- 3. COUNTERS
INSERT INTO public.counters (id, location_id, service_id, name, code, staff_name, status, avg_service_minutes) VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Desk A1 — Dr. Maya Lin', 'A1', 'Dr. Maya Lin', 'open', 10),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Desk A2 — Dr. Evan Brooks', 'A2', 'Dr. Evan Brooks', 'open', 9),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'Lab Bay 1 — Priya Nair', 'L1', 'Priya Nair', 'open', 7),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', 'Teller 1 — Carlos Mendez', 'T1', 'Carlos Mendez', 'open', 6),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', 'Teller 2 — Hannah Kim', 'T2', 'Hannah Kim', 'open', 5),
  ('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 'Advisory Suite 1', 'AD1', 'Liam O''Connor', 'open', 15),
  ('33333333-3333-4333-8333-333333333307', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222205', 'Window 04 — Biometrics', 'W4', 'Sandra Patel', 'open', 12),
  ('33333333-3333-4333-8333-333333333308', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222206', 'Window 07 — Permits', 'W7', 'Marcus Reed', 'open', 9),
  ('33333333-3333-4333-8333-333333333309', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222207', 'Genius Bar 1', 'G1', 'Devon Park', 'open', 12),
  ('33333333-3333-4333-8333-333333333310', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222208', 'Express Desk B1', 'B1', 'Sofia Rossi', 'open', 5)
ON CONFLICT (id) DO NOTHING;

-- 4. QUEUE SETTINGS
INSERT INTO public.queue_settings (location_id, service_id, is_paused, avg_service_minutes, almost_turn_threshold)
SELECT location_id, id, false, avg_service_minutes, 2
FROM public.services
ON CONFLICT (service_id) DO NOTHING;

-- 5. REALISTIC DEMO TOKENS FOR TODAY
-- Completed, serving, almost_your_turn, and waiting tokens across services
DO $$
DECLARE
  v_dp TEXT := to_char(CURRENT_DATE, 'MMDD');
  t1 UUID := '44444444-4444-4444-8444-444444444401';
  t2 UUID := '44444444-4444-4444-8444-444444444402';
  t3 UUID := '44444444-4444-4444-8444-444444444403';
  t4 UUID := '44444444-4444-4444-8444-444444444404';
  t5 UUID := '44444444-4444-4444-8444-444444444405';
  t6 UUID := '44444444-4444-4444-8444-444444444406';
  t7 UUID := '44444444-4444-4444-8444-444444444407';
  t8 UUID := '44444444-4444-4444-8444-444444444408';
  t9 UUID := '44444444-4444-4444-8444-444444444409';
  t10 UUID := '44444444-4444-4444-8444-444444444410';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tokens WHERE service_date = CURRENT_DATE) THEN
    INSERT INTO public.tokens (id, token_number, location_id, service_id, counter_id, customer_display_name, status, priority, queue_sequence, service_date, estimated_wait_minutes, called_at, completed_at, created_at) VALUES
      -- Clinic OPD tokens
      (t1, 'MED-' || v_dp || '-001', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Elena R.', 'completed', 'normal', 1, CURRENT_DATE, 0, now() - interval '95 minutes', now() - interval '86 minutes', now() - interval '105 minutes'),
      (t2, 'MED-' || v_dp || '-002', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 'Noah K.', 'completed', 'priority', 2, CURRENT_DATE, 0, now() - interval '62 minutes', now() - interval '53 minutes', now() - interval '75 minutes'),
      (t3, 'MED-' || v_dp || '-003', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Aria M.', 'serving', 'normal', 3, CURRENT_DATE, 0, now() - interval '4 minutes', NULL, now() - interval '25 minutes'),
      (t4, 'MED-' || v_dp || '-004', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Julian V.', 'almost_your_turn', 'priority', 4, CURRENT_DATE, 10, NULL, NULL, now() - interval '18 minutes'),
      (t5, 'MED-' || v_dp || '-005', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 'Sienna L.', 'almost_your_turn', 'normal', 5, CURRENT_DATE, 10, NULL, NULL, now() - interval '12 minutes'),
      (t6, 'MED-' || v_dp || '-006', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Omar S.', 'waiting', 'normal', 6, CURRENT_DATE, 20, NULL, NULL, now() - interval '6 minutes'),
      -- Bank Teller tokens
      (t7, 'BNK-' || v_dp || '-001', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333304', 'Chloe T.', 'completed', 'normal', 1, CURRENT_DATE, 0, now() - interval '45 minutes', now() - interval '39 minutes', now() - interval '55 minutes'),
      (t8, 'BNK-' || v_dp || '-002', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333304', 'Lucas W.', 'serving', 'normal', 2, CURRENT_DATE, 0, now() - interval '2 minutes', NULL, now() - interval '15 minutes'),
      (t9, 'BNK-' || v_dp || '-003', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333305', 'Nadia B.', 'almost_your_turn', 'normal', 3, CURRENT_DATE, 5, NULL, NULL, now() - interval '9 minutes'),
      -- Gov Passport token
      (t10, 'PAS-' || v_dp || '-001', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222205', '33333333-3333-4333-8333-333333333307', 'Mateo G.', 'serving', 'normal', 1, CURRENT_DATE, 0, now() - interval '3 minutes', NULL, now() - interval '14 minutes');

    INSERT INTO public.token_private_details (token_id, customer_full_name, customer_phone, normalized_phone, qr_code_secret) VALUES
      (t1, 'Elena Rostova', '+1 415 555 0101', '14155550101', 'demo-med-001-sec'),
      (t2, 'Noah Kim', '+1 415 555 0102', '14155550102', 'demo-med-002-sec'),
      (t3, 'Aria Morales', '+1 415 555 0103', '14155550103', 'demo-med-003-sec'),
      (t4, 'Julian Vance', '+1 415 555 0104', '14155550104', 'demo-med-004-sec'),
      (t5, 'Sienna Lin', '+1 415 555 0105', '14155550105', 'demo-med-005-sec'),
      (t6, 'Omar Siddiqui', '+1 415 555 0106', '14155550106', 'demo-med-006-sec'),
      (t7, 'Chloe Tan', '+1 415 555 0107', '14155550107', 'demo-bnk-001-sec'),
      (t8, 'Lucas Wright', '+1 415 555 0108', '14155550108', 'demo-bnk-002-sec'),
      (t9, 'Nadia Bennett', '+1 415 555 0109', '14155550109', 'demo-bnk-003-sec'),
      (t10, 'Mateo Garcia', '+1 510 555 0110', '15105550110', 'demo-pas-001-sec');

    UPDATE public.counters SET current_token_id = t3 WHERE id = '33333333-3333-4333-8333-333333333301';
    UPDATE public.counters SET current_token_id = t8 WHERE id = '33333333-3333-4333-8333-333333333304';
    UPDATE public.counters SET current_token_id = t10 WHERE id = '33333333-3333-4333-8333-333333333307';

    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222201');
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222203');
  END IF;
END $$;
