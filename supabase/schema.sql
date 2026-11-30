-- ============================================================================
-- QueueLess — Smart Queue Management System
-- Complete PostgreSQL Schema, RPC Functions, RLS Policies & Realtime Setup
-- Run this script in the Supabase SQL Editor before running seed.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('Clinic', 'Bank', 'Government Office', 'Customer Service')),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  avg_service_minutes INTEGER NOT NULL DEFAULT 8 CHECK (avg_service_minutes BETWEEN 1 AND 180),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (location_id, code)
);

CREATE TABLE IF NOT EXISTS public.counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  staff_name TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paused', 'closed')),
  current_token_id UUID,
  avg_service_minutes INTEGER CHECK (avg_service_minutes IS NULL OR avg_service_minutes BETWEEN 1 AND 180),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (location_id, code)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT NOT NULL DEFAULT 'Staff Member',
  role TEXT NOT NULL DEFAULT 'pending' CHECK (role IN ('pending', 'staff', 'admin')),
  assigned_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  assigned_counter_id UUID REFERENCES public.counters(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_number TEXT NOT NULL UNIQUE,
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  counter_id UUID REFERENCES public.counters(id) ON DELETE SET NULL,
  customer_display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'almost_your_turn', 'serving', 'completed', 'skipped')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'priority', 'senior', 'emergency')),
  queue_sequence INTEGER NOT NULL,
  service_date DATE NOT NULL DEFAULT CURRENT_DATE,
  estimated_wait_minutes INTEGER NOT NULL DEFAULT 0,
  skip_reason TEXT,
  called_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_id, service_date, queue_sequence)
);

-- Protected PII & QR verification secret separated from public Realtime tokens table
CREATE TABLE IF NOT EXISTS public.token_private_details (
  token_id UUID PRIMARY KEY REFERENCES public.tokens(id) ON DELETE CASCADE,
  customer_full_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  normalized_phone TEXT NOT NULL,
  qr_code_secret TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'counters_current_token_fk'
  ) THEN
    ALTER TABLE public.counters
      ADD CONSTRAINT counters_current_token_fk
      FOREIGN KEY (current_token_id) REFERENCES public.tokens(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.queue_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  is_paused BOOLEAN NOT NULL DEFAULT false,
  pause_reason TEXT,
  avg_service_minutes INTEGER NOT NULL DEFAULT 8 CHECK (avg_service_minutes BETWEEN 1 AND 180),
  almost_turn_threshold INTEGER NOT NULL DEFAULT 2 CHECK (almost_turn_threshold BETWEEN 1 AND 10),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_id)
);

CREATE TABLE IF NOT EXISTS public.queue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id UUID REFERENCES public.tokens(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  counter_id UUID REFERENCES public.counters(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_tokens_service_date_status ON public.tokens(service_id, service_date, status);
CREATE INDEX IF NOT EXISTS idx_tokens_counter_status ON public.tokens(counter_id, status);
CREATE INDEX IF NOT EXISTS idx_tokens_number_upper ON public.tokens(UPPER(token_number));
CREATE INDEX IF NOT EXISTS idx_token_private_phone ON public.token_private_details(normalized_phone);
CREATE INDEX IF NOT EXISTS idx_queue_events_service_created ON public.queue_events(service_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. AUTH & ROLE HELPERS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('staff', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app_role TEXT;
BEGIN
  v_app_role := COALESCE(NEW.raw_app_meta_data->>'role', 'pending');
  IF v_app_role NOT IN ('pending', 'staff', 'admin') THEN
    v_app_role := 'pending';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(NEW.email, 'Staff'), '@', 1)),
    v_app_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. INTERNAL QUEUE CALCULATION HELPERS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.priority_rank(p_priority TEXT)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_priority
    WHEN 'emergency' THEN 1
    WHEN 'senior' THEN 2
    WHEN 'priority' THEN 3
    ELSE 4
  END;
$$;

CREATE OR REPLACE FUNCTION public.refresh_almost_your_turn(p_service_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_threshold INTEGER := 2;
BEGIN
  SELECT COALESCE(almost_turn_threshold, 2)
  INTO v_threshold
  FROM public.queue_settings
  WHERE service_id = p_service_id;

  WITH ordered_waiting AS (
    SELECT
      id,
      ROW_NUMBER() OVER (
        ORDER BY public.priority_rank(priority) ASC, queue_sequence ASC, created_at ASC
      ) AS rn
    FROM public.tokens
    WHERE service_id = p_service_id
      AND service_date = CURRENT_DATE
      AND status IN ('waiting', 'almost_your_turn')
  )
  UPDATE public.tokens t
  SET status = CASE
    WHEN ow.rn <= v_threshold THEN 'almost_your_turn'
    ELSE 'waiting'
  END
  FROM ordered_waiting ow
  WHERE t.id = ow.id
    AND t.status IS DISTINCT FROM CASE
      WHEN ow.rn <= v_threshold THEN 'almost_your_turn'
      ELSE 'waiting'
    END;
END;
$$;

CREATE OR REPLACE FUNCTION public.compute_token_wait_info(p_token_id UUID)
RETURNS TABLE (
  queue_position INTEGER,
  people_ahead INTEGER,
  estimated_wait_minutes INTEGER,
  current_serving_token TEXT,
  is_queue_paused BOOLEAN,
  pause_reason TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
  v_avg_minutes INTEGER := 8;
  v_open_counters INTEGER := 1;
  v_is_paused BOOLEAN := false;
  v_pause_reason TEXT := NULL;
  v_ahead INTEGER := 0;
  v_serving_count INTEGER := 0;
  v_current_serving TEXT := NULL;
BEGIN
  SELECT * INTO v_token FROM public.tokens WHERE id = p_token_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(qs.is_paused, false),
    qs.pause_reason,
    COALESCE(qs.avg_service_minutes, s.avg_service_minutes, 8)
  INTO v_is_paused, v_pause_reason, v_avg_minutes
  FROM public.services s
  LEFT JOIN public.queue_settings qs ON qs.service_id = s.id
  WHERE s.id = v_token.service_id;

  IF v_token.counter_id IS NOT NULL THEN
    SELECT
      COALESCE(c.avg_service_minutes, v_avg_minutes),
      (c.status = 'paused')
    INTO v_avg_minutes, v_is_paused
    FROM public.counters c
    WHERE c.id = v_token.counter_id;
    -- Also keep service-level pause active if paused globally
    IF NOT v_is_paused THEN
      SELECT COALESCE(is_paused, false) INTO v_is_paused
      FROM public.queue_settings WHERE service_id = v_token.service_id;
    END IF;
  END IF;

  SELECT COUNT(*)
  INTO v_open_counters
  FROM public.counters c
  WHERE c.service_id = v_token.service_id
    AND c.status = 'open';

  v_open_counters := GREATEST(v_open_counters, 1);

  -- Find current serving token (prefer assigned counter, else latest serving in service)
  IF v_token.counter_id IS NOT NULL THEN
    SELECT t.token_number INTO v_current_serving
    FROM public.tokens t
    WHERE t.counter_id = v_token.counter_id
      AND t.service_date = v_token.service_date
      AND t.status = 'serving'
    ORDER BY t.called_at DESC NULLS LAST
    LIMIT 1;
  END IF;

  IF v_current_serving IS NULL THEN
    SELECT t.token_number INTO v_current_serving
    FROM public.tokens t
    WHERE t.service_id = v_token.service_id
      AND t.service_date = v_token.service_date
      AND t.status = 'serving'
    ORDER BY t.called_at DESC NULLS LAST
    LIMIT 1;
  END IF;

  IF v_token.status = 'serving' THEN
    RETURN QUERY SELECT 0, 0, 0, COALESCE(v_current_serving, v_token.token_number), v_is_paused, v_pause_reason;
    RETURN;
  ELSIF v_token.status IN ('completed', 'skipped') THEN
    RETURN QUERY SELECT 0, 0, 0, v_current_serving, v_is_paused, v_pause_reason;
    RETURN;
  END IF;

  SELECT COUNT(*)
  INTO v_ahead
  FROM public.tokens t
  WHERE t.service_id = v_token.service_id
    AND t.service_date = v_token.service_date
    AND t.status IN ('waiting', 'almost_your_turn')
    AND (v_token.counter_id IS NULL OR t.counter_id IS NULL OR t.counter_id = v_token.counter_id)
    AND (
      public.priority_rank(t.priority) < public.priority_rank(v_token.priority)
      OR (
        public.priority_rank(t.priority) = public.priority_rank(v_token.priority)
        AND (
          t.queue_sequence < v_token.queue_sequence
          OR (t.queue_sequence = v_token.queue_sequence AND t.created_at < v_token.created_at)
        )
      )
    );

  SELECT COUNT(*)
  INTO v_serving_count
  FROM public.tokens t
  WHERE t.service_id = v_token.service_id
    AND t.service_date = v_token.service_date
    AND t.status = 'serving'
    AND (v_token.counter_id IS NULL OR t.counter_id = v_token.counter_id);

  -- Effective wait: people ahead divided by active open counters + partial time for currently serving + pause buffer
  RETURN QUERY SELECT
    v_ahead + 1,
    v_ahead,
    GREATEST(
      1,
      CEIL(
        ((v_ahead + CASE WHEN v_serving_count > 0 THEN 0.5 ELSE 0 END) * v_avg_minutes)::NUMERIC
        / (CASE WHEN v_token.counter_id IS NOT NULL THEN 1 ELSE v_open_counters END)
      )::INTEGER + CASE WHEN v_is_paused THEN 10 ELSE 0 END
    ),
    v_current_serving,
    v_is_paused,
    v_pause_reason;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. PUBLIC & PROTECTED RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- Generate a unique token atomically with duplicate-active-token protection
CREATE OR REPLACE FUNCTION public.generate_token(
  p_location_id UUID,
  p_service_id UUID,
  p_counter_id UUID DEFAULT NULL,
  p_customer_name TEXT DEFAULT '',
  p_customer_phone TEXT DEFAULT '',
  p_priority TEXT DEFAULT 'normal'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name TEXT;
  v_clean_phone TEXT;
  v_norm_phone TEXT;
  v_display_name TEXT;
  v_service public.services%ROWTYPE;
  v_location public.locations%ROWTYPE;
  v_counter public.counters%ROWTYPE;
  v_existing_token TEXT;
  v_next_seq INTEGER;
  v_token_number TEXT;
  v_qr_secret TEXT;
  v_token_id UUID;
  v_effective_priority TEXT := 'normal';
  v_wait_info RECORD;
  v_date_prefix TEXT;
BEGIN
  v_clean_name := trim(regexp_replace(COALESCE(p_customer_name, ''), '\s+', ' ', 'g'));
  v_clean_phone := trim(COALESCE(p_customer_phone, ''));
  v_norm_phone := regexp_replace(v_clean_phone, '[^0-9]', '', 'g');

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Please enter a valid full name (2-80 characters).';
  END IF;

  IF char_length(v_norm_phone) < 7 OR char_length(v_norm_phone) > 15 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Please enter a valid phone number (7-15 digits).';
  END IF;

  -- Customers may request 'normal', 'senior' (60+ / old age), or 'emergency'; staff may also set 'priority'
  IF p_priority IN ('senior', 'emergency') THEN
    v_effective_priority := p_priority;
  ELSIF p_priority = 'priority' AND public.is_staff_or_admin() THEN
    v_effective_priority := 'priority';
  END IF;

  SELECT * INTO v_location FROM public.locations WHERE id = p_location_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Selected service center is unavailable.';
  END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND location_id = p_location_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Selected service is unavailable at this location.';
  END IF;

  IF p_counter_id IS NOT NULL THEN
    SELECT * INTO v_counter FROM public.counters WHERE id = p_counter_id AND service_id = p_service_id AND location_id = p_location_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Selected counter does not belong to this service.';
    END IF;
    IF v_counter.status = 'closed' THEN
      RAISE EXCEPTION 'COUNTER_CLOSED: Selected counter is currently closed. Please choose an open counter.';
    END IF;
  END IF;

  -- Serialize concurrent token generation per service per day
  PERFORM pg_advisory_xact_lock(hashtext(p_service_id::text || CURRENT_DATE::text));

  -- Prevent duplicate active token for same phone + service today
  SELECT t.token_number INTO v_existing_token
  FROM public.tokens t
  JOIN public.token_private_details p ON p.token_id = t.id
  WHERE t.service_id = p_service_id
    AND t.service_date = CURRENT_DATE
    AND t.status IN ('waiting', 'almost_your_turn', 'serving')
    AND p.normalized_phone = v_norm_phone
  LIMIT 1;

  IF v_existing_token IS NOT NULL THEN
    RAISE EXCEPTION 'ACTIVE_TOKEN_EXISTS: This phone number already has an active token (%) for this service today.', v_existing_token;
  END IF;

  SELECT COALESCE(MAX(queue_sequence), 0) + 1
  INTO v_next_seq
  FROM public.tokens
  WHERE service_id = p_service_id
    AND service_date = CURRENT_DATE;

  v_date_prefix := to_char(CURRENT_DATE, 'MMDD');
  v_token_number := upper(v_service.code) || '-' || v_date_prefix || '-' || lpad(v_next_seq::text, 3, '0');
  v_qr_secret := left(replace(gen_random_uuid()::text, '-', ''), 16);

  -- Public-safe display name (First name + Last initial if present)
  v_display_name := split_part(v_clean_name, ' ', 1);
  IF position(' ' IN v_clean_name) > 0 THEN
    v_display_name := v_display_name || ' ' || left(split_part(v_clean_name, ' ', 2), 1) || '.';
  END IF;

  INSERT INTO public.tokens (
    token_number,
    location_id,
    service_id,
    counter_id,
    customer_display_name,
    status,
    priority,
    queue_sequence,
    service_date,
    estimated_wait_minutes
  )
  VALUES (
    v_token_number,
    p_location_id,
    p_service_id,
    p_counter_id,
    v_display_name,
    'waiting',
    v_effective_priority,
    v_next_seq,
    CURRENT_DATE,
    0
  )
  RETURNING id INTO v_token_id;

  INSERT INTO public.token_private_details (
    token_id,
    customer_full_name,
    customer_phone,
    normalized_phone,
    qr_code_secret
  )
  VALUES (
    v_token_id,
    v_clean_name,
    v_clean_phone,
    v_norm_phone,
    v_qr_secret
  );

  PERFORM public.refresh_almost_your_turn(p_service_id);

  SELECT * INTO v_wait_info FROM public.compute_token_wait_info(v_token_id);

  UPDATE public.tokens
  SET estimated_wait_minutes = COALESCE(v_wait_info.estimated_wait_minutes, 0)
  WHERE id = v_token_id;

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, metadata)
  VALUES (
    v_token_id,
    p_location_id,
    p_service_id,
    p_counter_id,
    'token_created',
    jsonb_build_object('token_number', v_token_number, 'priority', v_effective_priority)
  );

  RETURN jsonb_build_object(
    'id', v_token_id,
    'token_number', v_token_number,
    'qr_code_secret', v_qr_secret,
    'status', (SELECT status FROM public.tokens WHERE id = v_token_id),
    'priority', v_effective_priority,
    'customer_display_name', v_display_name,
    'location_id', v_location.id,
    'location_name', v_location.name,
    'location_address', v_location.address,
    'service_id', v_service.id,
    'service_name', v_service.name,
    'service_category', v_service.category,
    'counter_id', v_counter.id,
    'counter_name', v_counter.name,
    'queue_position', COALESCE(v_wait_info.queue_position, 1),
    'people_ahead', COALESCE(v_wait_info.people_ahead, 0),
    'estimated_wait_minutes', COALESCE(v_wait_info.estimated_wait_minutes, 0),
    'current_serving_token', v_wait_info.current_serving_token,
    'is_queue_paused', COALESCE(v_wait_info.is_queue_paused, false),
    'pause_reason', v_wait_info.pause_reason,
    'created_at', (SELECT created_at FROM public.tokens WHERE id = v_token_id)
  );
END;
$$;

-- Public live tracking lookup by token number (privacy-safe)
CREATE OR REPLACE FUNCTION public.get_token_tracking(p_token_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
  v_location public.locations%ROWTYPE;
  v_service public.services%ROWTYPE;
  v_counter public.counters%ROWTYPE;
  v_wait_info RECORD;
  v_qr_secret TEXT;
  v_total_waiting INTEGER := 0;
BEGIN
  IF trim(COALESCE(p_token_number, '')) = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Please provide a token number.';
  END IF;

  SELECT *
  INTO v_token
  FROM public.tokens
  WHERE UPPER(token_number) = UPPER(trim(p_token_number))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_location FROM public.locations WHERE id = v_token.location_id;
  SELECT * INTO v_service FROM public.services WHERE id = v_token.service_id;
  IF v_token.counter_id IS NOT NULL THEN
    SELECT * INTO v_counter FROM public.counters WHERE id = v_token.counter_id;
  END IF;

  SELECT * INTO v_wait_info FROM public.compute_token_wait_info(v_token.id);

  SELECT COUNT(*) INTO v_total_waiting
  FROM public.tokens
  WHERE service_id = v_token.service_id
    AND service_date = v_token.service_date
    AND status IN ('waiting', 'almost_your_turn');

  -- Include QR secret only for staff/admin or return masked token verification code
  SELECT qr_code_secret INTO v_qr_secret
  FROM public.token_private_details
  WHERE token_id = v_token.id;

  RETURN jsonb_build_object(
    'id', v_token.id,
    'token_number', v_token.token_number,
    'qr_code_secret', CASE WHEN public.is_staff_or_admin() THEN v_qr_secret ELSE NULL END,
    'status', v_token.status,
    'priority', v_token.priority,
    'customer_display_name', v_token.customer_display_name,
    'location_id', v_location.id,
    'location_name', v_location.name,
    'location_address', v_location.address,
    'service_id', v_service.id,
    'service_name', v_service.name,
    'service_category', v_service.category,
    'avg_service_minutes', v_service.avg_service_minutes,
    'counter_id', v_counter.id,
    'counter_name', v_counter.name,
    'counter_status', v_counter.status,
    'queue_position', COALESCE(v_wait_info.queue_position, 0),
    'people_ahead', COALESCE(v_wait_info.people_ahead, 0),
    'estimated_wait_minutes', COALESCE(v_wait_info.estimated_wait_minutes, 0),
    'current_serving_token', v_wait_info.current_serving_token,
    'is_queue_paused', COALESCE(v_wait_info.is_queue_paused, false),
    'pause_reason', v_wait_info.pause_reason,
    'total_waiting_in_service', v_total_waiting,
    'service_date', v_token.service_date,
    'called_at', v_token.called_at,
    'completed_at', v_token.completed_at,
    'created_at', v_token.created_at
  );
END;
$$;

-- Smart Queue Recommendation: returns counters with live waiting count & estimated wait
CREATE OR REPLACE FUNCTION public.get_smart_counter_recommendations(p_service_id UUID)
RETURNS TABLE (
  counter_id UUID,
  counter_name TEXT,
  counter_code TEXT,
  staff_name TEXT,
  status TEXT,
  waiting_count BIGINT,
  estimated_wait_minutes INTEGER,
  current_serving_token TEXT,
  is_recommended BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service_avg INTEGER := 8;
BEGIN
  SELECT COALESCE(qs.avg_service_minutes, s.avg_service_minutes, 8)
  INTO v_service_avg
  FROM public.services s
  LEFT JOIN public.queue_settings qs ON qs.service_id = s.id
  WHERE s.id = p_service_id;

  RETURN QUERY
  WITH counter_stats AS (
    SELECT
      c.id AS cid,
      c.name AS cname,
      c.code AS ccode,
      c.staff_name AS sname,
      c.status AS cstatus,
      COALESCE(c.avg_service_minutes, v_service_avg) AS eff_avg,
      (
        SELECT COUNT(*)
        FROM public.tokens t
        WHERE t.service_id = p_service_id
          AND t.service_date = CURRENT_DATE
          AND t.status IN ('waiting', 'almost_your_turn')
          AND t.counter_id = c.id
      ) AS wcount,
      (
        SELECT t.token_number
        FROM public.tokens t
        WHERE t.id = c.current_token_id
        LIMIT 1
      ) AS serving_tok
    FROM public.counters c
    WHERE c.service_id = p_service_id
  ),
  ranked AS (
    SELECT
      *,
      CASE
        WHEN cstatus = 'open' THEN
          ROW_NUMBER() OVER (
            PARTITION BY (cstatus = 'open')
            ORDER BY wcount ASC, (wcount * eff_avg) ASC, cname ASC
          )
        ELSE 999
      END AS open_rank
    FROM counter_stats
  )
  SELECT
    cid,
    cname,
    ccode,
    sname,
    cstatus,
    wcount,
    ((wcount + 1) * eff_avg)::INTEGER,
    serving_tok,
    (cstatus = 'open' AND open_rank = 1)
  FROM ranked
  ORDER BY (cstatus = 'open') DESC, wcount ASC, cname ASC;
END;
$$;

-- Staff RPC: Call next token for a counter
CREATE OR REPLACE FUNCTION public.call_next_token(p_counter_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_counter public.counters%ROWTYPE;
  v_is_paused BOOLEAN := false;
  v_next_token public.tokens%ROWTYPE;
  v_completed_prev TEXT := NULL;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  SELECT * INTO v_counter FROM public.counters WHERE id = p_counter_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Counter not found.';
  END IF;

  IF v_counter.status = 'closed' THEN
    RAISE EXCEPTION 'COUNTER_CLOSED: Cannot call next token while counter is closed.';
  END IF;

  IF v_counter.status = 'paused' THEN
    RAISE EXCEPTION 'QUEUE_PAUSED: Counter is currently paused. Resume it first.';
  END IF;

  SELECT COALESCE(is_paused, false) INTO v_is_paused
  FROM public.queue_settings
  WHERE service_id = v_counter.service_id;

  IF v_is_paused THEN
    RAISE EXCEPTION 'QUEUE_PAUSED: This service queue is currently paused. Resume the queue first.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_counter.service_id::text || CURRENT_DATE::text));

  -- Auto-complete any currently serving token on this counter
  IF v_counter.current_token_id IS NOT NULL THEN
    UPDATE public.tokens
    SET status = 'completed',
        completed_at = now()
    WHERE id = v_counter.current_token_id
      AND status = 'serving'
    RETURNING token_number INTO v_completed_prev;
  END IF;

  -- Pick highest-priority waiting token assigned to this counter or unassigned in the same service
  SELECT *
  INTO v_next_token
  FROM public.tokens
  WHERE service_id = v_counter.service_id
    AND service_date = CURRENT_DATE
    AND status IN ('waiting', 'almost_your_turn')
    AND (counter_id = p_counter_id OR counter_id IS NULL)
  ORDER BY
    public.priority_rank(priority) ASC,
    CASE WHEN counter_id = p_counter_id THEN 0 ELSE 1 END ASC,
    queue_sequence ASC,
    created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    UPDATE public.counters SET current_token_id = NULL WHERE id = p_counter_id;
    RETURN jsonb_build_object(
      'called', false,
      'completed_previous', v_completed_prev,
      'message', 'No waiting tokens left in this queue.'
    );
  END IF;

  UPDATE public.tokens
  SET status = 'serving',
      counter_id = p_counter_id,
      called_at = now(),
      estimated_wait_minutes = 0
  WHERE id = v_next_token.id;

  UPDATE public.counters
  SET current_token_id = v_next_token.id
  WHERE id = p_counter_id;

  PERFORM public.refresh_almost_your_turn(v_counter.service_id);

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, actor_id, metadata)
  VALUES (
    v_next_token.id,
    v_counter.location_id,
    v_counter.service_id,
    p_counter_id,
    'token_called',
    auth.uid(),
    jsonb_build_object('token_number', v_next_token.token_number, 'completed_previous', v_completed_prev)
  );

  RETURN jsonb_build_object(
    'called', true,
    'token_id', v_next_token.id,
    'token_number', v_next_token.token_number,
    'priority', v_next_token.priority,
    'customer_display_name', v_next_token.customer_display_name,
    'counter_name', v_counter.name,
    'completed_previous', v_completed_prev
  );
END;
$$;

-- Staff RPC: Complete a specific token
CREATE OR REPLACE FUNCTION public.complete_token(p_token_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  SELECT * INTO v_token FROM public.tokens WHERE id = p_token_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Token not found.';
  END IF;

  IF v_token.status NOT IN ('serving', 'waiting', 'almost_your_turn') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Token % is already %.', v_token.token_number, v_token.status;
  END IF;

  UPDATE public.tokens
  SET status = 'completed',
      completed_at = now(),
      estimated_wait_minutes = 0
  WHERE id = p_token_id;

  UPDATE public.counters
  SET current_token_id = NULL
  WHERE current_token_id = p_token_id;

  PERFORM public.refresh_almost_your_turn(v_token.service_id);

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, actor_id, metadata)
  VALUES (
    v_token.id,
    v_token.location_id,
    v_token.service_id,
    v_token.counter_id,
    'token_completed',
    auth.uid(),
    jsonb_build_object('token_number', v_token.token_number)
  );

  RETURN jsonb_build_object('ok', true, 'token_number', v_token.token_number, 'status', 'completed');
END;
$$;

-- Staff RPC: Skip a token
CREATE OR REPLACE FUNCTION public.skip_token(p_token_id UUID, p_reason TEXT DEFAULT 'Customer not present')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  SELECT * INTO v_token FROM public.tokens WHERE id = p_token_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Token not found.';
  END IF;

  IF v_token.status IN ('completed', 'skipped') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Token % is already %.', v_token.token_number, v_token.status;
  END IF;

  UPDATE public.tokens
  SET status = 'skipped',
      skip_reason = NULLIF(trim(COALESCE(p_reason, '')), ''),
      estimated_wait_minutes = 0
  WHERE id = p_token_id;

  UPDATE public.counters
  SET current_token_id = NULL
  WHERE current_token_id = p_token_id;

  PERFORM public.refresh_almost_your_turn(v_token.service_id);

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, actor_id, metadata)
  VALUES (
    v_token.id,
    v_token.location_id,
    v_token.service_id,
    v_token.counter_id,
    'token_skipped',
    auth.uid(),
    jsonb_build_object('token_number', v_token.token_number, 'reason', p_reason)
  );

  RETURN jsonb_build_object('ok', true, 'token_number', v_token.token_number, 'status', 'skipped');
END;
$$;

-- Staff RPC: Update token priority (normal / priority / senior / emergency)
CREATE OR REPLACE FUNCTION public.update_token_priority(p_token_id UUID, p_priority TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  IF p_priority NOT IN ('normal', 'priority', 'senior', 'emergency') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Invalid priority level.';
  END IF;

  SELECT * INTO v_token FROM public.tokens WHERE id = p_token_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Token not found.';
  END IF;

  UPDATE public.tokens
  SET priority = p_priority
  WHERE id = p_token_id;

  PERFORM public.refresh_almost_your_turn(v_token.service_id);

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, actor_id, metadata)
  VALUES (
    v_token.id,
    v_token.location_id,
    v_token.service_id,
    v_token.counter_id,
    'priority_updated',
    auth.uid(),
    jsonb_build_object('token_number', v_token.token_number, 'priority', p_priority)
  );

  RETURN jsonb_build_object('ok', true, 'token_number', v_token.token_number, 'priority', p_priority);
END;
$$;

-- Staff RPC: Pause or resume a service queue
CREATE OR REPLACE FUNCTION public.toggle_queue_pause(
  p_service_id UUID,
  p_is_paused BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Service not found.';
  END IF;

  INSERT INTO public.queue_settings (location_id, service_id, is_paused, pause_reason, avg_service_minutes, updated_by, updated_at)
  VALUES (
    v_service.location_id,
    v_service.id,
    p_is_paused,
    CASE WHEN p_is_paused THEN NULLIF(trim(COALESCE(p_reason, '')), '') ELSE NULL END,
    v_service.avg_service_minutes,
    auth.uid(),
    now()
  )
  ON CONFLICT (service_id) DO UPDATE SET
    is_paused = EXCLUDED.is_paused,
    pause_reason = EXCLUDED.pause_reason,
    updated_by = auth.uid(),
    updated_at = now();

  INSERT INTO public.queue_events (location_id, service_id, event_type, actor_id, metadata)
  VALUES (
    v_service.location_id,
    v_service.id,
    CASE WHEN p_is_paused THEN 'queue_paused' ELSE 'queue_resumed' END,
    auth.uid(),
    jsonb_build_object('reason', p_reason)
  );

  RETURN jsonb_build_object('ok', true, 'service_id', p_service_id, 'is_paused', p_is_paused);
END;
$$;

-- Staff RPC: Update average service duration
CREATE OR REPLACE FUNCTION public.update_service_duration(
  p_service_id UUID,
  p_avg_minutes INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  IF p_avg_minutes < 1 OR p_avg_minutes > 180 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Average service duration must be between 1 and 180 minutes.';
  END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Service not found.';
  END IF;

  UPDATE public.services SET avg_service_minutes = p_avg_minutes WHERE id = p_service_id;
  UPDATE public.counters SET avg_service_minutes = p_avg_minutes WHERE service_id = p_service_id;

  INSERT INTO public.queue_settings (location_id, service_id, avg_service_minutes, updated_by, updated_at)
  VALUES (v_service.location_id, v_service.id, p_avg_minutes, auth.uid(), now())
  ON CONFLICT (service_id) DO UPDATE SET
    avg_service_minutes = EXCLUDED.avg_service_minutes,
    updated_by = auth.uid(),
    updated_at = now();

  RETURN jsonb_build_object('ok', true, 'service_id', p_service_id, 'avg_service_minutes', p_avg_minutes);
END;
$$;

-- Staff RPC: Change counter status
CREATE OR REPLACE FUNCTION public.toggle_counter_status(
  p_counter_id UUID,
  p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required.';
  END IF;

  IF p_status NOT IN ('open', 'paused', 'closed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Counter status must be open, paused, or closed.';
  END IF;

  UPDATE public.counters SET status = p_status WHERE id = p_counter_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Counter not found.';
  END IF;

  RETURN jsonb_build_object('ok', true, 'counter_id', p_counter_id, 'status', p_status);
END;
$$;

-- Staff RPC: Verify scanned QR code against stored secret
CREATE OR REPLACE FUNCTION public.verify_token_qr(
  p_token_number TEXT,
  p_qr_secret TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tokens%ROWTYPE;
  v_priv public.token_private_details%ROWTYPE;
  v_location_name TEXT;
  v_service_name TEXT;
  v_counter_name TEXT;
  v_secret_match BOOLEAN := false;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or admin permissions required to verify QR tokens.';
  END IF;

  SELECT * INTO v_token
  FROM public.tokens
  WHERE UPPER(token_number) = UPPER(trim(p_token_number))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'Token number does not exist.');
  END IF;

  SELECT * INTO v_priv FROM public.token_private_details WHERE token_id = v_token.id;
  SELECT name INTO v_location_name FROM public.locations WHERE id = v_token.location_id;
  SELECT name INTO v_service_name FROM public.services WHERE id = v_token.service_id;
  SELECT name INTO v_counter_name FROM public.counters WHERE id = v_token.counter_id;

  IF p_qr_secret IS NULL OR trim(p_qr_secret) = '' THEN
    v_secret_match := true; -- Manual staff lookup by token number
  ELSE
    v_secret_match := (v_priv.qr_code_secret = trim(p_qr_secret));
  END IF;

  RETURN jsonb_build_object(
    'valid', v_secret_match,
    'reason', CASE WHEN v_secret_match THEN 'Verified authentic QueueLess token.' ELSE 'QR signature mismatch!' END,
    'token_id', v_token.id,
    'token_number', v_token.token_number,
    'status', v_token.status,
    'priority', v_token.priority,
    'customer_full_name', v_priv.customer_full_name,
    'customer_phone', v_priv.customer_phone,
    'location_name', v_location_name,
    'service_name', v_service_name,
    'counter_name', v_counter_name,
    'service_date', v_token.service_date,
    'created_at', v_token.created_at
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.token_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_events ENABLE ROW LEVEL SECURITY;

-- Locations
DROP POLICY IF EXISTS "Public read active locations" ON public.locations;
CREATE POLICY "Public read active locations" ON public.locations
  FOR SELECT USING (is_active = true OR public.is_staff_or_admin());

DROP POLICY IF EXISTS "Admin manage locations" ON public.locations;
CREATE POLICY "Admin manage locations" ON public.locations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Services
DROP POLICY IF EXISTS "Public read active services" ON public.services;
CREATE POLICY "Public read active services" ON public.services
  FOR SELECT USING (is_active = true OR public.is_staff_or_admin());

DROP POLICY IF EXISTS "Staff manage services" ON public.services;
CREATE POLICY "Staff manage services" ON public.services
  FOR ALL USING (public.is_staff_or_admin()) WITH CHECK (public.is_staff_or_admin());

-- Counters
DROP POLICY IF EXISTS "Public read counters" ON public.counters;
CREATE POLICY "Public read counters" ON public.counters
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Staff manage counters" ON public.counters;
CREATE POLICY "Staff manage counters" ON public.counters
  FOR ALL USING (public.is_staff_or_admin()) WITH CHECK (public.is_staff_or_admin());

-- Profiles
DROP POLICY IF EXISTS "Users read own profile or admin reads all" ON public.profiles;
CREATE POLICY "Users read own profile or admin reads all" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Admin update profiles" ON public.profiles;
CREATE POLICY "Admin update profiles" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Tokens (non-PII queue board & realtime updates)
DROP POLICY IF EXISTS "Public read today tokens" ON public.tokens;
CREATE POLICY "Public read today tokens" ON public.tokens
  FOR SELECT USING (service_date = CURRENT_DATE OR public.is_staff_or_admin());

DROP POLICY IF EXISTS "Staff update tokens" ON public.tokens;
CREATE POLICY "Staff update tokens" ON public.tokens
  FOR UPDATE USING (public.is_staff_or_admin()) WITH CHECK (public.is_staff_or_admin());

-- Private token details (strictly staff/admin only)
DROP POLICY IF EXISTS "Staff read private token details" ON public.token_private_details;
CREATE POLICY "Staff read private token details" ON public.token_private_details
  FOR SELECT USING (public.is_staff_or_admin());

-- Queue settings
DROP POLICY IF EXISTS "Public read queue settings" ON public.queue_settings;
CREATE POLICY "Public read queue settings" ON public.queue_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Staff manage queue settings" ON public.queue_settings;
CREATE POLICY "Staff manage queue settings" ON public.queue_settings
  FOR ALL USING (public.is_staff_or_admin()) WITH CHECK (public.is_staff_or_admin());

-- Queue events
DROP POLICY IF EXISTS "Staff read queue events" ON public.queue_events;
CREATE POLICY "Staff read queue events" ON public.queue_events
  FOR SELECT USING (public.is_staff_or_admin());

-- Table-level privileges (RLS policies above enforce row-level & role-based access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.locations, public.services, public.counters, public.tokens, public.queue_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.locations, public.services, public.counters, public.queue_settings TO authenticated;
GRANT UPDATE ON public.tokens TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.token_private_details, public.queue_events TO authenticated;

-- Grant execute on public & staff RPCs
GRANT EXECUTE ON FUNCTION public.generate_token(UUID, UUID, UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_token_tracking(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_smart_counter_recommendations(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.call_next_token(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_token(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.skip_token(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_token_priority(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_queue_pause(UUID, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_service_duration(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_counter_status(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_token_qr(TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. WAITING LOUNGE MULTIPLAYER GAME ROOMS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.game_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT NOT NULL UNIQUE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  game_type TEXT NOT NULL CHECK (game_type IN ('tic_tac_toe', 'rock_paper_scissors')),
  status TEXT NOT NULL DEFAULT 'waiting_for_opponent' CHECK (status IN ('waiting_for_opponent', 'in_progress', 'finished')),
  player_x_name TEXT NOT NULL,
  player_x_token TEXT,
  player_o_name TEXT,
  player_o_token TEXT,
  current_turn TEXT NOT NULL DEFAULT 'X' CHECK (current_turn IN ('X', 'O')),
  board JSONB NOT NULL,
  winner TEXT CHECK (winner IS NULL OR winner IN ('X', 'O', 'draw')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_rooms_status_created ON public.game_rooms(status, created_at DESC);

CREATE OR REPLACE FUNCTION public.initial_game_board(p_game_type TEXT)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_game_type
    WHEN 'tic_tac_toe' THEN '["","","","","","","","",""]'::jsonb
    ELSE '{"round":1,"xScore":0,"oScore":0,"xPick":null,"oPick":null,"lastRound":null}'::jsonb
  END;
$$;

CREATE OR REPLACE FUNCTION public.create_game_room(
  p_game_type TEXT,
  p_player_name TEXT,
  p_player_token TEXT DEFAULT NULL,
  p_location_id UUID DEFAULT NULL
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name TEXT;
  v_room_code TEXT;
  v_room public.game_rooms%ROWTYPE;
BEGIN
  IF p_game_type NOT IN ('tic_tac_toe', 'rock_paper_scissors') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Unsupported game type.';
  END IF;

  v_clean_name := COALESCE(NULLIF(trim(p_player_name), ''), 'Guest Player');
  v_room_code := 'QL-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 4));

  INSERT INTO public.game_rooms (
    room_code, location_id, game_type, status,
    player_x_name, player_x_token, current_turn, board
  )
  VALUES (
    v_room_code, p_location_id, p_game_type, 'waiting_for_opponent',
    left(v_clean_name, 40), NULLIF(trim(COALESCE(p_player_token, '')), ''),
    'X', public.initial_game_board(p_game_type)
  )
  RETURNING * INTO v_room;

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_game_room(
  p_room_id UUID,
  p_player_name TEXT,
  p_player_token TEXT DEFAULT NULL
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.game_rooms%ROWTYPE;
  v_clean_name TEXT;
BEGIN
  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Game room not found.';
  END IF;

  IF v_room.status <> 'waiting_for_opponent' OR v_room.player_o_name IS NOT NULL THEN
    RAISE EXCEPTION 'ROOM_FULL: Another waiting customer already joined this match.';
  END IF;

  v_clean_name := COALESCE(NULLIF(trim(p_player_name), ''), 'Challenger');

  UPDATE public.game_rooms
  SET player_o_name = left(v_clean_name, 40),
      player_o_token = NULLIF(trim(COALESCE(p_player_token, '')), ''),
      status = 'in_progress',
      updated_at = now()
  WHERE id = p_room_id
  RETURNING * INTO v_room;

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.play_game_move(
  p_room_id UUID,
  p_player_role TEXT,
  p_move JSONB
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.game_rooms%ROWTYPE;
  v_board JSONB;
  v_idx INTEGER;
  v_winner TEXT := NULL;
  v_win_lines INTEGER[][] := ARRAY[
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];
  v_line INTEGER;
  v_choice TEXT;
  v_xpick TEXT;
  v_opick TEXT;
  v_round INTEGER;
  v_xscore INTEGER;
  v_oscore INTEGER;
  v_round_win TEXT;
BEGIN
  IF p_player_role NOT IN ('X', 'O') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Invalid player role.';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Game room not found.';
  END IF;

  IF v_room.status <> 'in_progress' THEN
    RAISE EXCEPTION 'GAME_NOT_ACTIVE: Match is not currently in progress.';
  END IF;

  v_board := v_room.board;

  IF v_room.game_type = 'tic_tac_toe' THEN
    IF v_room.current_turn <> p_player_role THEN
      RAISE EXCEPTION 'NOT_YOUR_TURN: Please wait for your opponent.';
    END IF;

    v_idx := (p_move->>'index')::INTEGER;
    IF v_idx IS NULL OR v_idx < 0 OR v_idx > 8 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Invalid board square.';
    END IF;

    IF COALESCE(v_board->>v_idx, '') <> '' THEN
      RAISE EXCEPTION 'INVALID_MOVE: That square is already taken.';
    END IF;

    v_board := jsonb_set(v_board, ARRAY[v_idx::text], to_jsonb(p_player_role));

    FOR v_line IN 1..8 LOOP
      IF (v_board->>(v_win_lines[v_line][1])) = p_player_role
         AND (v_board->>(v_win_lines[v_line][2])) = p_player_role
         AND (v_board->>(v_win_lines[v_line][3])) = p_player_role THEN
        v_winner := p_player_role;
        EXIT;
      END IF;
    END LOOP;

    IF v_winner IS NULL AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(v_board) AS cell WHERE cell = ''
    ) THEN
      v_winner := 'draw';
    END IF;

    UPDATE public.game_rooms
    SET board = v_board,
        current_turn = CASE WHEN v_winner IS NULL THEN (CASE WHEN p_player_role = 'X' THEN 'O' ELSE 'X' END) ELSE current_turn END,
        winner = v_winner,
        status = CASE WHEN v_winner IS NOT NULL THEN 'finished' ELSE 'in_progress' END,
        updated_at = now()
    WHERE id = p_room_id
    RETURNING * INTO v_room;

    RETURN v_room;
  ELSE
    -- rock_paper_scissors (Best of 3)
    v_choice := lower(COALESCE(p_move->>'choice', ''));
    IF v_choice NOT IN ('rock', 'paper', 'scissors') THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Pick rock, paper, or scissors.';
    END IF;

    IF p_player_role = 'X' THEN
      IF v_board->>'xPick' IS NOT NULL THEN
        RAISE EXCEPTION 'ALREADY_PICKED: You already locked in your choice for this round.';
      END IF;
      v_board := jsonb_set(v_board, '{xPick}', to_jsonb(v_choice));
    ELSE
      IF v_board->>'oPick' IS NOT NULL THEN
        RAISE EXCEPTION 'ALREADY_PICKED: You already locked in your choice for this round.';
      END IF;
      v_board := jsonb_set(v_board, '{oPick}', to_jsonb(v_choice));
    END IF;

    v_xpick := v_board->>'xPick';
    v_opick := v_board->>'oPick';

    IF v_xpick IS NOT NULL AND v_opick IS NOT NULL THEN
      v_round := COALESCE((v_board->>'round')::INTEGER, 1);
      v_xscore := COALESCE((v_board->>'xScore')::INTEGER, 0);
      v_oscore := COALESCE((v_board->>'oScore')::INTEGER, 0);

      IF v_xpick = v_opick THEN
        v_round_win := 'draw';
      ELSIF (v_xpick = 'rock' AND v_opick = 'scissors')
         OR (v_xpick = 'paper' AND v_opick = 'rock')
         OR (v_xpick = 'scissors' AND v_opick = 'paper') THEN
        v_round_win := 'X';
        v_xscore := v_xscore + 1;
      ELSE
        v_round_win := 'O';
        v_oscore := v_oscore + 1;
      END IF;

      IF v_xscore >= 2 THEN
        v_winner := 'X';
      ELSIF v_oscore >= 2 THEN
        v_winner := 'O';
      END IF;

      v_board := jsonb_build_object(
        'round', CASE WHEN v_winner IS NULL THEN v_round + 1 ELSE v_round END,
        'xScore', v_xscore,
        'oScore', v_oscore,
        'xPick', NULL,
        'oPick', NULL,
        'lastRound', jsonb_build_object('round', v_round, 'x', v_xpick, 'o', v_opick, 'winner', v_round_win)
      );
    END IF;

    UPDATE public.game_rooms
    SET board = v_board,
        winner = v_winner,
        status = CASE WHEN v_winner IS NOT NULL THEN 'finished' ELSE 'in_progress' END,
        updated_at = now()
    WHERE id = p_room_id
    RETURNING * INTO v_room;

    RETURN v_room;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.rematch_game_room(p_room_id UUID)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.game_rooms%ROWTYPE;
BEGIN
  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Game room not found.';
  END IF;

  IF v_room.player_o_name IS NULL THEN
    RAISE EXCEPTION 'WAITING: Cannot rematch before an opponent joins.';
  END IF;

  UPDATE public.game_rooms
  SET board = public.initial_game_board(v_room.game_type),
      winner = NULL,
      status = 'in_progress',
      current_turn = CASE WHEN v_room.current_turn = 'X' THEN 'O' ELSE 'X' END,
      updated_at = now()
  WHERE id = p_room_id
  RETURNING * INTO v_room;

  RETURN v_room;
END;
$$;

ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read game rooms" ON public.game_rooms;
CREATE POLICY "Public read game rooms" ON public.game_rooms
  FOR SELECT USING (true);

GRANT SELECT ON public.game_rooms TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_game_room(TEXT, TEXT, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_game_room(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_game_move(UUID, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rematch_game_room(UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'tokens'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tokens;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'counters'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.counters;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'queue_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_settings;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'game_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
  END IF;
END $$;
