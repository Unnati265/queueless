import React, { createContext, useCallback, useContext, useState } from 'react';
import type { BotDifficulty } from '../lib/gameBot';

export interface UserPreferences {
  soundAlerts: boolean;
  browserAlerts: boolean;
  compactTickets: boolean;
  defaultBotDifficulty: BotDifficulty;
  activeTokenNumber: string | null;
}

interface PreferencesContextValue {
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  playAlertChime: () => void;
}

const STORAGE_KEY = 'queueless_ui_prefs_v1';

const DEFAULT_PREFS: UserPreferences = {
  soundAlerts: true,
  browserAlerts: false,
  compactTickets: false,
  defaultBotDifficulty: 'medium',
  activeTokenNumber: null,
};

function readInitialPrefs(): UserPreferences {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

const PreferencesContext = createContext<PreferencesContextValue | undefined>(
  undefined
);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(readInitialPrefs);

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const playAlertChime = useCallback(() => {
    if (!prefs.soundAlerts) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {
      // Ignore autoplay restrictions
    }
  }, [prefs.soundAlerts]);

  return (
    <PreferencesContext.Provider value={{ prefs, updatePrefs, playAlertChime }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider');
  }
  return ctx;
}
