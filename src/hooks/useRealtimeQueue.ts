import { useEffect, useRef } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface UseRealtimeQueueOptions {
  channelName: string;
  serviceId?: string;
  onUpdate: () => void;
  enabled?: boolean;
}

export function useRealtimeQueue({
  channelName,
  serviceId,
  onUpdate,
  enabled = true,
}: UseRealtimeQueueOptions) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!enabled || !isSupabaseConfigured || !supabase) return;

    const filter = serviceId ? `service_id=eq.${serviceId}` : undefined;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tokens',
          ...(filter ? { filter } : {}),
        },
        () => {
          onUpdateRef.current();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'counters',
          ...(filter ? { filter } : {}),
        },
        () => {
          onUpdateRef.current();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queue_settings',
          ...(filter ? { filter } : {}),
        },
        () => {
          onUpdateRef.current();
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [channelName, serviceId, enabled]);
}
