export type ServiceCategory =
  | 'Clinic'
  | 'Bank'
  | 'Government Office'
  | 'Customer Service';

export type CounterStatus = 'open' | 'paused' | 'closed';

export type TokenStatus =
  | 'waiting'
  | 'almost_your_turn'
  | 'serving'
  | 'completed'
  | 'skipped';

export type TokenPriority = 'normal' | 'priority' | 'senior' | 'emergency';

export type StaffRole = 'pending' | 'staff' | 'admin';

export interface LocationItem {
  id: string;
  name: string;
  slug: string;
  address: string;
  city: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ServiceItem {
  id: string;
  location_id: string;
  category: ServiceCategory;
  name: string;
  code: string;
  description: string | null;
  avg_service_minutes: number;
  is_active: boolean;
  created_at: string;
}

export interface CounterItem {
  id: string;
  location_id: string;
  service_id: string;
  name: string;
  code: string;
  staff_name: string | null;
  status: CounterStatus;
  current_token_id: string | null;
  avg_service_minutes: number | null;
  created_at: string;
}

export interface QueueSettingItem {
  id: string;
  location_id: string;
  service_id: string;
  is_paused: boolean;
  pause_reason: string | null;
  avg_service_minutes: number;
  almost_turn_threshold: number;
  updated_at: string;
}

export interface StaffProfile {
  id: string;
  email: string | null;
  full_name: string;
  role: StaffRole;
  assigned_location_id: string | null;
  assigned_counter_id: string | null;
  created_at: string;
}

export interface SmartCounterRecommendation {
  counter_id: string;
  counter_name: string;
  counter_code: string;
  staff_name: string | null;
  status: CounterStatus;
  waiting_count: number;
  estimated_wait_minutes: number;
  current_serving_token: string | null;
  is_recommended: boolean;
}

export interface GeneratedTokenResponse {
  id: string;
  token_number: string;
  qr_code_secret: string;
  status: TokenStatus;
  priority: TokenPriority;
  customer_display_name: string;
  location_id: string;
  location_name: string;
  location_address: string;
  service_id: string;
  service_name: string;
  service_category: ServiceCategory;
  counter_id: string | null;
  counter_name: string | null;
  queue_position: number;
  people_ahead: number;
  estimated_wait_minutes: number;
  current_serving_token: string | null;
  is_queue_paused: boolean;
  pause_reason: string | null;
  created_at: string;
}

export interface LiveTokenTracking {
  id: string;
  token_number: string;
  qr_code_secret: string | null;
  status: TokenStatus;
  priority: TokenPriority;
  customer_display_name: string;
  location_id: string;
  location_name: string;
  location_address: string;
  service_id: string;
  service_name: string;
  service_category: ServiceCategory;
  avg_service_minutes: number;
  counter_id: string | null;
  counter_name: string | null;
  counter_status: CounterStatus | null;
  queue_position: number;
  people_ahead: number;
  estimated_wait_minutes: number;
  current_serving_token: string | null;
  is_queue_paused: boolean;
  pause_reason: string | null;
  total_waiting_in_service: number;
  service_date: string;
  called_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TokenRecord {
  id: string;
  token_number: string;
  location_id: string;
  service_id: string;
  counter_id: string | null;
  customer_display_name: string;
  status: TokenStatus;
  priority: TokenPriority;
  queue_sequence: number;
  service_date: string;
  estimated_wait_minutes: number;
  skip_reason: string | null;
  called_at: string | null;
  completed_at: string | null;
  created_at: string;
  token_private_details?: {
    customer_full_name: string;
    customer_phone: string;
    qr_code_secret: string;
  } | null;
}

export interface QrVerificationResult {
  valid: boolean;
  reason: string;
  token_id?: string;
  token_number?: string;
  status?: TokenStatus;
  priority?: TokenPriority;
  customer_full_name?: string;
  customer_phone?: string;
  location_name?: string;
  service_name?: string;
  counter_name?: string | null;
  service_date?: string;
  created_at?: string;
}

export type GameType = 'tic_tac_toe' | 'rock_paper_scissors';

export type GameRoomStatus = 'waiting_for_opponent' | 'in_progress' | 'finished';

export interface GameRoom {
  id: string;
  room_code: string;
  location_id: string | null;
  game_type: GameType;
  status: GameRoomStatus;
  player_x_name: string;
  player_x_token: string | null;
  player_o_name: string | null;
  player_o_token: string | null;
  current_turn: 'X' | 'O';
  board: unknown;
  winner: 'X' | 'O' | 'draw' | null;
  created_at: string;
  updated_at: string;
}

export interface CreateGameRoomParams {
  gameType: GameType;
  playerName: string;
  playerToken?: string;
  locationId?: string;
}

export interface JoinGameRoomParams {
  roomId: string;
  playerName: string;
  playerToken?: string;
}

export interface PlayGameMoveParams {
  roomId: string;
  playerRole: 'X' | 'O';
  move: unknown;
}
