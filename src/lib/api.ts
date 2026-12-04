import { requireSupabase } from './supabase';
import type {
  CounterItem,
  CounterStatus,
  CreateGameRoomParams,
  GameRoom,
  GeneratedTokenResponse,
  JoinGameRoomParams,
  LiveTokenTracking,
  LocationItem,
  PlayGameMoveParams,
  QrVerificationResult,
  QueueSettingItem,
  ServiceItem,
  SmartCounterRecommendation,
  TokenPriority,
  TokenRecord,
} from '../types/queue';

export function formatApiError(err: unknown): string {
  if (!err) return 'An unexpected error occurred.';
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);

  // Strip PostgreSQL custom prefixes like "VALIDATION_ERROR: "
  return raw.replace(
    /^(VALIDATION_ERROR|NOT_FOUND|COUNTER_CLOSED|ACTIVE_TOKEN_EXISTS|UNAUTHORIZED|QUEUE_PAUSED|INVALID_TRANSITION):\s*/i,
    ''
  );
}

export async function fetchLocations(): Promise<LocationItem[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('locations')
    .select('*')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return (data ?? []) as LocationItem[];
}

export async function fetchServices(locationId?: string): Promise<ServiceItem[]> {
  const sb = requireSupabase();
  let query = sb
    .from('services')
    .select('*')
    .eq('is_active', true)
    .order('category')
    .order('name');
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as ServiceItem[];
}

export async function fetchCounters(serviceId?: string): Promise<CounterItem[]> {
  const sb = requireSupabase();
  let query = sb.from('counters').select('*').order('name');
  if (serviceId) {
    query = query.eq('service_id', serviceId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CounterItem[];
}

export async function fetchQueueSettings(serviceId?: string): Promise<QueueSettingItem[]> {
  const sb = requireSupabase();
  let query = sb.from('queue_settings').select('*');
  if (serviceId) {
    query = query.eq('service_id', serviceId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as QueueSettingItem[];
}

export async function fetchSmartCounterRecommendations(
  serviceId: string
): Promise<SmartCounterRecommendation[]> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('get_smart_counter_recommendations', {
    p_service_id: serviceId,
  });
  if (error) throw error;
  return (data ?? []) as SmartCounterRecommendation[];
}

export async function generateQueueToken(params: {
  locationId: string;
  serviceId: string;
  counterId: string | null;
  customerName: string;
  customerPhone: string;
  priority?: TokenPriority;
}): Promise<GeneratedTokenResponse> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('generate_token', {
    p_location_id: params.locationId,
    p_service_id: params.serviceId,
    p_counter_id: params.counterId,
    p_customer_name: params.customerName,
    p_customer_phone: params.customerPhone,
    p_priority: params.priority ?? 'normal',
  });
  if (error) throw error;
  return data as GeneratedTokenResponse;
}

export async function getTokenTracking(
  tokenNumber: string
): Promise<LiveTokenTracking | null> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('get_token_tracking', {
    p_token_number: tokenNumber.trim(),
  });
  if (error) throw error;
  return (data as LiveTokenTracking | null) ?? null;
}

export async function fetchTodayPublicTokens(): Promise<TokenRecord[]> {
  const sb = requireSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await sb
    .from('tokens')
    .select('*')
    //.eq('service_date', today)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as TokenRecord[];
}

export async function fetchAdminTodayTokens(): Promise<TokenRecord[]> {
  const sb = requireSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await sb
    .from('tokens')
    .select(
      '*, token_private_details(customer_full_name, customer_phone, qr_code_secret)'
    )
    //.eq('service_date', today)
    .order('queue_sequence', { ascending: true });
  if (error) throw error;
  return (data ?? []) as TokenRecord[];
}

export async function callNextToken(counterId: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('call_next_token', {
    p_counter_id: counterId,
  });
  if (error) throw error;
  return data as {
    called: boolean;
    token_id?: string;
    token_number?: string;
    priority?: TokenPriority;
    customer_display_name?: string;
    counter_name?: string;
    completed_previous?: string | null;
    message?: string;
  };
}

export async function completeToken(tokenId: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('complete_token', {
    p_token_id: tokenId,
  });
  if (error) throw error;
  return data;
}

export async function skipToken(tokenId: string, reason?: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('skip_token', {
    p_token_id: tokenId,
    p_reason: reason ?? 'Customer not present at counter',
  });
  if (error) throw error;
  return data;
}

export async function recallToken(tokenId: string, currentStatus: string) {
  const sb = requireSupabase();
  const patch =
    currentStatus === 'skipped'
      ? { status: 'waiting', skip_reason: null }
      : { called_at: new Date().toISOString() };
  const { data, error } = await sb
    .from('tokens')
    .update(patch)
    .eq('id', tokenId)
    .select('*')
    .single();
  if (error) throw error;
  return data as TokenRecord;
}

export async function updateTokenPriority(
  tokenId: string,
  priority: TokenPriority
) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('update_token_priority', {
    p_token_id: tokenId,
    p_priority: priority,
  });
  if (error) throw error;
  return data;
}

export async function toggleQueuePause(
  serviceId: string,
  isPaused: boolean,
  reason?: string
) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('toggle_queue_pause', {
    p_service_id: serviceId,
    p_is_paused: isPaused,
    p_reason: reason ?? null,
  });
  if (error) throw error;
  return data;
}

export async function updateServiceDuration(
  serviceId: string,
  avgMinutes: number
) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('update_service_duration', {
    p_service_id: serviceId,
    p_avg_minutes: avgMinutes,
  });
  if (error) throw error;
  return data;
}

export async function toggleCounterStatus(
  counterId: string,
  status: CounterStatus
) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('toggle_counter_status', {
    p_counter_id: counterId,
    p_status: status,
  });
  if (error) throw error;
  return data;
}

export async function verifyTokenQr(
  tokenNumber: string,
  qrSecret?: string
): Promise<QrVerificationResult> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('verify_token_qr', {
    p_token_number: tokenNumber.trim(),
    p_qr_secret: qrSecret?.trim() || null,
  });
  if (error) throw error;
  return data as QrVerificationResult;
}

export async function createServiceCounter(params: {
  locationId: string;
  serviceId: string;
  name: string;
  code: string;
  staffName: string;
  avgServiceMinutes: number;
}): Promise<CounterItem> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('counters')
    .insert({
      location_id: params.locationId,
      service_id: params.serviceId,
      name: params.name.trim(),
      code: params.code.trim().toUpperCase(),
      staff_name: params.staffName.trim() || null,
      status: 'open',
      avg_service_minutes: params.avgServiceMinutes,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as CounterItem;
}

// Gaming API functions
export async function createGameRoom(params: CreateGameRoomParams): Promise<GameRoom> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('create_game_room', {
    p_game_type: params.gameType,
    p_player_name: params.playerName,
    p_player_token: params.playerToken ?? null,
    p_location_id: params.locationId ?? null,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function joinGameRoom(params: JoinGameRoomParams): Promise<GameRoom> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('join_game_room', {
    p_room_id: params.roomId,
    p_player_name: params.playerName,
    p_player_token: params.playerToken ?? null,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function playGameMove(params: PlayGameMoveParams): Promise<GameRoom> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('play_game_move', {
    p_room_id: params.roomId,
    p_player_role: params.playerRole,
    p_move: params.move,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function rematchGameRoom(roomId: string): Promise<GameRoom> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('rematch_game_room', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function fetchGameRoom(roomId: string): Promise<GameRoom | null> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('game_rooms')
    .select('*')
    .eq('id', roomId)
    .single();
  if (error) throw error;
  return data as GameRoom | null;
}

export async function fetchActiveGameRooms(locationId?: string): Promise<GameRoom[]> {
  const sb = requireSupabase();
  let query = sb
    .from('game_rooms')
    .select('*')
    .in('status', ['waiting_for_opponent', 'in_progress'])
    .order('created_at', { ascending: false });
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.limit(20);
  if (error) throw error;
  return (data ?? []) as GameRoom[];
}

// Re-export game types for consumers
export type { GameRoom, GameType } from '../types/queue';
