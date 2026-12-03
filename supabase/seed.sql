-- ============================================================================
-- QueueLess — Realistic Multi-Location Seed Data (v2)
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Uses deterministic UUIDs so it can be re-run safely (ON CONFLICT DO NOTHING).
-- Covers 4 locations, 12 services, 16 counters, 22 tokens across priorities/statuses.
-- ============================================================================

-- 1. LOCATIONS (Multi-industry: Clinic, Civic, Cafe/Retail, Bank)
INSERT INTO public.locations (id, name, slug, address, city, description, is_active) VALUES
  ('11111111-1111-4111-8111-111111111101', 'City Care General Hospital', 'city-care-general', '420 Meridian Avenue, Suite 100', 'San Francisco', 'Outpatient clinics, diagnostics, and pharmacy desk.', true),
  ('11111111-1111-4111-8111-111111111102', 'Metro Civic Service Center', 'metro-civic-center', '150 Municipal Square, Wing B', 'Oakland', 'Passport renewals, vehicle licensing, permits, and civil records.', true),
  ('11111111-1111-4111-8111-111111111103', 'Brew & Byte Roasters', 'brew-byte-roasters', '710 Market Street', 'San Francisco', 'Specialty coffee, light bites, and co-working counter service.', true),
  ('11111111-1111-4111-8111-111111111104', 'Apex Downtown Bank', 'apex-bank-downtown', '88 Financial Plaza, Ground Floor', 'San Francisco', 'Retail banking, wealth advisory, and loan services.', true)
ON CONFLICT (id) DO NOTHING;

-- 2. SERVICES (All 4 categories: Clinic, Government Office, Customer Service, Bank)
INSERT INTO public.services (id, location_id, category, name, code, description, avg_service_minutes, is_active) VALUES
  -- Clinic (City Care General Hospital)
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Clinic', 'General Consultation (OPD)', 'MED', 'Primary care physician consultation and vitals check', 12, true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Clinic', 'Diagnostics & Lab Draw', 'LAB', 'Blood work, ECG, and rapid diagnostic screening', 8, true),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', 'Clinic', 'Specialist Referral Desk', 'REF', 'Cardiology, orthopedics, and dermatology referrals', 15, true),
  -- Government Office (Metro Civic Service Center)
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102', 'Government Office', 'Passport & ID Renewal', 'PAS', 'Biometric capture and document verification', 15, true),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111102', 'Government Office', 'Permits & Vehicle Registration', 'REG', 'Title transfers, tags, and municipal permits', 10, true),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102', 'Government Office', 'Vital Records & Certificates', 'VIT', 'Birth, marriage, and death certificates', 7, true),
  -- Customer Service (Brew & Byte Roasters)
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111103', 'Customer Service', 'Coffee & Pastry Counter', 'CAF', 'Espresso drinks, pour-over, and fresh pastries', 4, true),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111103', 'Customer Service', 'Co-working Day Pass', 'COW', 'WiFi, power, and 4-hour desk reservation', 2, true),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111103', 'Customer Service', 'Merchandise & Beans', 'MRC', 'Bagged coffee, brew gear, and branded merch', 3, true),
  -- Bank (Apex Downtown Bank)
  ('22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111104', 'Bank', 'Teller & Cash Services', 'BNK', 'Deposits, wire transfers, and cashier checks', 6, true),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111104', 'Bank', 'Loans & Account Opening', 'LON', 'New accounts, mortgage review, and KYC verification', 18, true),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111104', 'Bank', 'Wealth Advisory Desk', 'WLT', 'Investment planning and portfolio review', 20, true)
ON CONFLICT (id) DO NOTHING;

-- 3. COUNTERS (16 counters across all services)
INSERT INTO public.counters (id, location_id, service_id, name, code, staff_name, status, avg_service_minutes) VALUES
  -- Clinic counters
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Desk A1 — Dr. Maya Lin', 'A1', 'Dr. Maya Lin', 'open', 12),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Desk A2 — Dr. Evan Brooks', 'A2', 'Dr. Evan Brooks', 'open', 11),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'Lab Bay 1 — Priya Nair', 'L1', 'Priya Nair', 'open', 8),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 'Referral Window — Samir K.', 'RW', 'Samir Kapoor', 'open', 15),
  -- Government counters
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 'Window 04 — Biometrics', 'W4', 'Sandra Patel', 'open', 15),
  ('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 'Window 05 — Documents', 'W5', 'Marcus Reed', 'open', 14),
  ('33333333-3333-4333-8333-333333333307', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222205', 'Window 07 — Permits', 'W7', 'Ana Morales', 'open', 10),
  ('33333333-3333-4333-8333-333333333308', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222206', 'Vital Records Desk', 'VR', 'James Liu', 'open', 7),
  -- Brew & Byte counters
  ('33333333-3333-4333-8333-333333333309', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222207', 'Espresso Bar — Main', 'EB1', 'Devon Park', 'open', 4),
  ('33333333-3333-4333-8333-333333333310', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222207', 'Espresso Bar — Express', 'EB2', 'Sofia Rossi', 'open', 3),
  ('33333333-3333-4333-8333-333333333311', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222208', 'Co-working Check-in', 'CW1', 'Alex Chen', 'open', 2),
  ('33333333-3333-4333-8333-333333333312', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222209', 'Merchandise Counter', 'MC1', 'Jordan Kim', 'open', 3),
  -- Bank counters
  ('33333333-3333-4333-8333-333333333313', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222210', 'Teller 1 — Carlos Mendez', 'T1', 'Carlos Mendez', 'open', 6),
  ('33333333-3333-4333-8333-333333333314', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222210', 'Teller 2 — Hannah Kim', 'T2', 'Hannah Kim', 'open', 5),
  ('33333333-3333-4333-8333-333333333315', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222211', 'Advisory Suite 1', 'AD1', 'Liam O''Connor', 'open', 18),
  ('33333333-3333-4333-8333-333333333316', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222212', 'Wealth Suite 2', 'WS2', 'Elena Vasquez', 'open', 20)
ON CONFLICT (id) DO NOTHING;

-- 4. QUEUE SETTINGS
INSERT INTO public.queue_settings (location_id, service_id, is_paused, avg_service_minutes, almost_turn_threshold)
SELECT location_id, id, false, avg_service_minutes, 2
FROM public.services
ON CONFLICT (service_id) DO NOTHING;

-- 5. REALISTIC DEMO TOKENS FOR TODAY (22 tokens across all services, statuses, priorities)
DO $$
DECLARE
  v_dp TEXT := to_char(CURRENT_DATE, 'MMDD');
  t1  UUID := '44444444-4444-4444-8444-444444444401';
  t2  UUID := '44444444-4444-4444-8444-444444444402';
  t3  UUID := '44444444-4444-4444-8444-444444444403';
  t4  UUID := '44444444-4444-4444-8444-444444444404';
  t5  UUID := '44444444-4444-4444-8444-444444444405';
  t6  UUID := '44444444-4444-4444-8444-444444444406';
  t7  UUID := '44444444-4444-4444-8444-444444444407';
  t8  UUID := '44444444-4444-4444-8444-444444444408';
  t9  UUID := '44444444-4444-4444-8444-444444444409';
  t10 UUID := '44444444-4444-4444-8444-444444444410';
  t11 UUID := '44444444-4444-4444-8444-444444444411';
  t12 UUID := '44444444-4444-4444-8444-444444444412';
  t13 UUID := '44444444-4444-4444-8444-444444444413';
  t14 UUID := '44444444-4444-4444-8444-444444444414';
  t15 UUID := '44444444-4444-4444-8444-444444444415';
  t16 UUID := '44444444-4444-4444-8444-444444444416';
  t17 UUID := '44444444-4444-4444-8444-444444444417';
  t18 UUID := '44444444-4444-4444-8444-444444444418';
  t19 UUID := '44444444-4444-4444-8444-444444444419';
  t20 UUID := '44444444-4444-4444-8444-444444444420';
  t21 UUID := '44444444-4444-4444-8444-444444444421';
  t22 UUID := '44444444-4444-4444-8444-444444444422';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tokens WHERE service_date = CURRENT_DATE) THEN
    INSERT INTO public.tokens (id, token_number, location_id, service_id, counter_id, customer_display_name, status, priority, queue_sequence, service_date, estimated_wait_minutes, called_at, completed_at, created_at) VALUES
      -- Clinic OPD tokens (MED- service)
      (t1,  'MED-' || v_dp || '-001', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Elena R.',       'completed',  'normal',   1, CURRENT_DATE, 0, now() - interval '95 minutes', now() - interval '86 minutes', now() - interval '105 minutes'),
      (t2,  'MED-' || v_dp || '-002', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 'Noah K.',        'completed',  'senior',   2, CURRENT_DATE, 0, now() - interval '62 minutes', now() - interval '53 minutes', now() - interval '75 minutes'),
      (t3,  'MED-' || v_dp || '-003', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Aria M.',        'serving',    'normal',   3, CURRENT_DATE, 0, now() - interval '4 minutes',  NULL, now() - interval '25 minutes'),
      (t4,  'MED-' || v_dp || '-004', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Julian V.',      'almost_your_turn', 'priority', 4, CURRENT_DATE, 10, NULL, NULL, now() - interval '18 minutes'),
      (t5,  'MED-' || v_dp || '-005', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 'Sienna L.',      'almost_your_turn', 'normal',   5, CURRENT_DATE, 10, NULL, NULL, now() - interval '12 minutes'),
      (t6,  'MED-' || v_dp || '-006', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'Omar S.',        'waiting',    'normal',   6, CURRENT_DATE, 20, NULL, NULL, now() - interval '6 minutes'),
      (t7,  'MED-' || v_dp || '-007', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 'Priya D.',       'waiting',    'senior',   7, CURRENT_DATE, 24, NULL, NULL, now() - interval '3 minutes'),
      -- Clinic Lab tokens (LAB- service)
      (t8,  'LAB-' || v_dp || '-001', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', '33333333-3333-4333-8333-333333333303', 'Marcus T.',      'completed',  'normal',   1, CURRENT_DATE, 0, now() - interval '40 minutes', now() - interval '32 minutes', now() - interval '50 minutes'),
      (t9,  'LAB-' || v_dp || '-002', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', '33333333-3333-4333-8333-333333333303', 'Fatima A.',      'serving',    'emergency', 2, CURRENT_DATE, 0, now() - interval '2 minutes',  NULL, now() - interval '10 minutes'),
      -- Government Passport tokens (PAS- service)
      (t10, 'PAS-' || v_dp || '-001', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', '33333333-3333-4333-8333-333333333305', 'Mateo G.',       'serving',    'normal',   1, CURRENT_DATE, 0, now() - interval '3 minutes',  NULL, now() - interval '14 minutes'),
      (t11, 'PAS-' || v_dp || '-002', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', '33333333-3333-4333-8333-333333333306', 'Yuki T.',        'almost_your_turn', 'priority', 2, CURRENT_DATE, 12, NULL, NULL, now() - interval '9 minutes'),
      (t12, 'PAS-' || v_dp || '-003', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', '33333333-3333-4333-8333-333333333305', 'Carlos R.',      'waiting',    'senior',   3, CURRENT_DATE, 22, NULL, NULL, now() - interval '5 minutes'),
      (t13, 'PAS-' || v_dp || '-004', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', '33333333-3333-4333-8333-333333333306', 'Aisha K.',       'waiting',    'normal',   4, CURRENT_DATE, 28, NULL, NULL, now() - interval '2 minutes'),
      -- Government Permits tokens (REG- service)
      (t14, 'REG-' || v_dp || '-001', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222205', '33333333-3333-4333-8333-333333333307', 'David L.',       'completed',  'normal',   1, CURRENT_DATE, 0, now() - interval '35 minutes', now() - interval '28 minutes', now() - interval '45 minutes'),
      (t15, 'REG-' || v_dp || '-002', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222205', '33333333-3333-4333-8333-333333333307', 'Sophie M.',      'waiting',    'normal',   2, CURRENT_DATE, 15, NULL, NULL, now() - interval '8 minutes'),
      -- Brew & Byte tokens (CAF- service)
      (t16, 'CAF-' || v_dp || '-001', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222207', '33333333-3333-4333-8333-333333333309', 'Jenna P.',       'completed',  'normal',   1, CURRENT_DATE, 0, now() - interval '12 minutes', now() - interval '8 minutes', now() - interval '20 minutes'),
      (t17, 'CAF-' || v_dp || '-002', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222207', '33333333-3333-4333-8333-333333333310', 'Ryan O.',        'serving',    'normal',   2, CURRENT_DATE, 0, now() - interval '1 minute',   NULL, now() - interval '5 minutes'),
      (t18, 'CAF-' || v_dp || '-003', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222207', '33333333-3333-4333-8333-333333333309', 'Leah N.',        'waiting',    'normal',   3, CURRENT_DATE, 6, NULL, NULL, now() - interval '2 minutes'),
      -- Bank Teller tokens (BNK- service)
      (t19, 'BNK-' || v_dp || '-001', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222210', '33333333-3333-4333-8333-333333333313', 'Chloe T.',       'completed',  'normal',   1, CURRENT_DATE, 0, now() - interval '45 minutes', now() - interval '39 minutes', now() - interval '55 minutes'),
      (t20, 'BNK-' || v_dp || '-002', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222210', '33333333-3333-4333-8333-333333333314', 'Lucas W.',       'serving',    'senior',   2, CURRENT_DATE, 0, now() - interval '2 minutes',  NULL, now() - interval '15 minutes'),
      (t21, 'BNK-' || v_dp || '-003', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222210', '33333333-3333-4333-8333-333333333313', 'Nadia B.',       'almost_your_turn', 'priority', 3, CURRENT_DATE, 5, NULL, NULL, now() - interval '9 minutes'),
      -- Bank Loans token (LON- service)
      (t22, 'LON-' || v_dp || '-001', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222211', '33333333-3333-4333-8333-333333333315', 'Robert K.',      'waiting',    'emergency', 1, CURRENT_DATE, 35, NULL, NULL, now() - interval '1 minute');

    INSERT INTO public.token_private_details (token_id, customer_full_name, customer_phone, normalized_phone, qr_code_secret) VALUES
      (t1,  'Elena Rostova',        '+1 415 555 0101', '14155550101', 'demo-med-001-sec'),
      (t2,  'Noah Kim',             '+1 415 555 0102', '14155550102', 'demo-med-002-sec'),
      (t3,  'Aria Morales',         '+1 415 555 0103', '14155550103', 'demo-med-003-sec'),
      (t4,  'Julian Vance',         '+1 415 555 0104', '14155550104', 'demo-med-004-sec'),
      (t5,  'Sienna Lin',           '+1 415 555 0105', '14155550105', 'demo-med-005-sec'),
      (t6,  'Omar Siddiqui',        '+1 415 555 0106', '14155550106', 'demo-med-006-sec'),
      (t7,  'Priya Desai',          '+1 415 555 0107', '14155550107', 'demo-med-007-sec'),
      (t8,  'Marcus Tan',           '+1 415 555 0108', '14155550108', 'demo-lab-001-sec'),
      (t9,  'Fatima Ahmed',         '+1 415 555 0109', '14155550109', 'demo-lab-002-sec'),
      (t10, 'Mateo Garcia',         '+1 510 555 0110', '15105550110', 'demo-pas-001-sec'),
      (t11, 'Yuki Tanaka',          '+1 510 555 0111', '15105550111', 'demo-pas-002-sec'),
      (t12, 'Carlos Rodriguez',     '+1 510 555 0112', '15105550112', 'demo-pas-003-sec'),
      (t13, 'Aisha Khan',           '+1 510 555 0113', '15105550113', 'demo-pas-004-sec'),
      (t14, 'David Liu',            '+1 510 555 0114', '15105550114', 'demo-reg-001-sec'),
      (t15, 'Sophie Martin',        '+1 510 555 0115', '15105550115', 'demo-reg-002-sec'),
      (t16, 'Jenna Park',           '+1 415 555 0116', '14155550116', 'demo-caf-001-sec'),
      (t17, 'Ryan O''Connor',       '+1 415 555 0117', '14155550117', 'demo-caf-002-sec'),
      (t18, 'Leah Nguyen',          '+1 415 555 0118', '14155550118', 'demo-caf-003-sec'),
      (t19, 'Chloe Tan',            '+1 415 555 0119', '14155550119', 'demo-bnk-001-sec'),
      (t20, 'Lucas Wright',         '+1 415 555 0120', '14155550120', 'demo-bnk-002-sec'),
      (t21, 'Nadia Bennett',        '+1 415 555 0121', '14155550121', 'demo-bnk-003-sec'),
      (t22, 'Robert Kim',           '+1 415 555 0122', '14155550122', 'demo-lon-001-sec');

    -- Set current_token_id on counters that are serving
    UPDATE public.counters SET current_token_id = t3  WHERE id = '33333333-3333-4333-8333-333333333301';
    UPDATE public.counters SET current_token_id = t9  WHERE id = '33333333-3333-4333-8333-333333333303';
    UPDATE public.counters SET current_token_id = t10 WHERE id = '33333333-3333-4333-8333-333333333305';
    UPDATE public.counters SET current_token_id = t17 WHERE id = '33333333-3333-4333-8333-333333333310';
    UPDATE public.counters SET current_token_id = t20 WHERE id = '33333333-3333-4333-8333-333333333314';

    -- Refresh almost_your_turn status for services with active tokens
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222201'); -- MED
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222202'); -- LAB
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222204'); -- PAS
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222205'); -- REG
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222207'); -- CAF
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222210'); -- BNK
    PERFORM public.refresh_almost_your_turn('22222222-2222-4222-8222-222222222211'); -- LON
  END IF;
END $$;

-- 6. OPTIONAL: Staff/Admin "Reset Demo Data" utility (run manually in SQL Editor when needed)
-- DELETE FROM public.tokens WHERE service_date = CURRENT_DATE;
-- DELETE FROM public.token_private_details WHERE token_id IN (SELECT id FROM public.tokens WHERE service_date = CURRENT_DATE);
-- Then re-run this seed.sql to repopulate.