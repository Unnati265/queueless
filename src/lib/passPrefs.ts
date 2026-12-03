import type { TokenStatus } from '../types/queue';

const HISTORY_KEY = 'queueless_pass_history_v1';
const CHECKIN_PREFIX = 'queueless_checkin_';
const SNOOZE_PREFIX = 'queueless_snooze_';

export interface VisitHistoryEntry {
  tokenNumber: string;
  locationName: string;
  serviceName: string;
  status: TokenStatus | 'released';
  savedAt: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode / quota)
  }
}

export function readPassHistory(): VisitHistoryEntry[] {
  const entries = readJson<VisitHistoryEntry[]>(HISTORY_KEY, []);
  return Array.isArray(entries) ? entries.slice(0, 12) : [];
}

export function addPassHistory(entry: VisitHistoryEntry) {
  const existing = readPassHistory().filter(
    (item) => item.tokenNumber !== entry.tokenNumber
  );
  writeJson(HISTORY_KEY, [entry, ...existing].slice(0, 12));
}

export function clearPassHistory() {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function readCheckIn(tokenNumber: string): boolean {
  return readJson<boolean>(`${CHECKIN_PREFIX}${tokenNumber}`, false);
}

export function markCheckIn(tokenNumber: string, value = true) {
  writeJson(`${CHECKIN_PREFIX}${tokenNumber}`, value);
}

export function readSnoozeMinutes(tokenNumber: string): number {
  const value = readJson<number>(`${SNOOZE_PREFIX}${tokenNumber}`, 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function addSnoozeMinutes(tokenNumber: string, minutes: number): number {
  const next = Math.min(60, readSnoozeMinutes(tokenNumber) + minutes);
  writeJson(`${SNOOZE_PREFIX}${tokenNumber}`, next);
  return next;
}

export function clearSnooze(tokenNumber: string) {
  try {
    window.localStorage.removeItem(`${SNOOZE_PREFIX}${tokenNumber}`);
  } catch {
    // Ignore
  }
}
