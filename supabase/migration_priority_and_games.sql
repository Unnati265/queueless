-- ============================================================================
-- QueueLess Incremental Migration:
-- 1. Senior Citizen (Old Age 60+) & Emergency Priority Tokens
-- 2. Realtime Multiplayer Waiting Lounge Games (Tic-Tac-Toe & RPS Showdown)
-- Safe to run on an existing QueueLess Supabase database.
-- ============================================================================

-- 1. Update tokens.priority constraint to include 'senior'
ALTER TABLE public.tokens DROP CONSTRAINT IF EXISTS tokens_priority_check;
ALTER TABLE public.tokens
  ADD CONSTRAINT tokens_priority_check
  CHECK (priority IN ('normal', 'priority', 'senior', 'emergency'));

-- 2. Update priority ranking: emergency (1) > senior (2) > priority (3) > normal (4)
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

-- 3. Update generate_token so customers can select Normal, Senior Citizen (60+), or Emergency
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

  PERFORM pg_advisory_xact_lock(hashtext(p_service_id::text || CURRENT_DATE::text));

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

  v_display_name := split_part(v_clean_name, ' ', 1);
  IF position(' ' IN v_clean_name) > 0 THEN
    v_display_name := v_display_name || ' ' || left(split_part(v_clean_name, ' ', 2), 1) || '.';
  END IF;

  INSERT INTO public.tokens (
    token_number, location_id, service_id, counter_id,
    customer_display_name, status, priority, queue_sequence,
    service_date, estimated_wait_minutes
  )
  VALUES (
    v_token_number, p_location_id, p_service_id, p_counter_id,
    v_display_name, 'waiting', v_effective_priority, v_next_seq,
    CURRENT_DATE, 0
  )
  RETURNING id INTO v_token_id;

  INSERT INTO public.token_private_details (
    token_id, customer_full_name, customer_phone, normalized_phone, qr_code_secret
  )
  VALUES (
    v_token_id, v_clean_name, v_clean_phone, v_norm_phone, v_qr_secret
  );

  PERFORM public.refresh_almost_your_turn(p_service_id);

  SELECT * INTO v_wait_info FROM public.compute_token_wait_info(v_token_id);

  UPDATE public.tokens
  SET estimated_wait_minutes = COALESCE(v_wait_info.estimated_wait_minutes, 0)
  WHERE id = v_token_id;

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, metadata)
  VALUES (
    v_token_id, p_location_id, p_service_id, p_counter_id,
    'token_created', jsonb_build_object('token_number', v_token_number, 'priority', v_effective_priority)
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

-- 4. Update staff priority RPC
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

  UPDATE public.tokens SET priority = p_priority WHERE id = p_token_id;
  PERFORM public.refresh_almost_your_turn(v_token.service_id);

  INSERT INTO public.queue_events (token_id, location_id, service_id, counter_id, event_type, actor_id, metadata)
  VALUES (
    v_token.id, v_token.location_id, v_token.service_id, v_token.counter_id,
    'priority_updated', auth.uid(),
    jsonb_build_object('token_number', v_token.token_number, 'priority', p_priority)
  );

  RETURN jsonb_build_object('ok', true, 'token_number', v_token.token_number, 'priority', p_priority);
END;
$$;

-- 5. Waiting Lounge Multiplayer Game Rooms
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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'game_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
  END IF;
END $$;
