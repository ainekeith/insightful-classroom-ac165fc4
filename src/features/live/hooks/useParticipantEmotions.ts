import { useEffect, useState } from 'react';
import { Room } from 'livekit-client';
import { supabase } from '@/integrations/supabase/client';
import type { Emotion } from '@/types/database';
import { isEmotion, isConfidence, EMOTION_TTL_MS, EMOTION_MIN_CONFIDENCE } from '@/lib/emotionValidation';

export interface LiveEmotionState {
  emotion: Emotion;
  confidence: number;
  at: number;
}
interface Observation {
  participant_identity: string | null;
  emotion: unknown;
  confidence: unknown;
  timestamp: string;
}

/** Instructor overlays come from persisted AI results, not learner-controlled data messages. */
export function useParticipantEmotions(room: Room | null, sessionId?: string, enabled = false) {
  const [emotions, setEmotions] = useState<Record<string, LiveEmotionState>>({});
  useEffect(() => {
    setEmotions({});
    if (!room || !sessionId || !enabled) return;
    let stopped = false;
    const receive = (row: Observation) => {
      const at = Date.parse(row.timestamp);
      const identity = row.participant_identity;
      const emotion = row.emotion;
      const confidence = row.confidence;
      if (stopped || !identity || !Number.isFinite(at) || Date.now() - at >= EMOTION_TTL_MS ||
          !isEmotion(emotion) || !isConfidence(confidence) || confidence < EMOTION_MIN_CONFIDENCE) return;
      setEmotions(prev => prev[identity]?.at >= at ? prev : { ...prev, [identity]: { emotion, confidence, at } });
    };
    const refresh = async () => {
      const { data, error } = await supabase.from('emotion_logs').select('*')
        .eq('session_id', sessionId).gte('timestamp', new Date(Date.now() - EMOTION_TTL_MS).toISOString())
        .order('timestamp', { ascending: false }).limit(200);
      if (!error) (data as unknown as Observation[] | null)?.forEach(receive);
    };
    void refresh();
    const channel = supabase.channel(`participant-emotions-${sessionId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'emotion_logs', filter: `session_id=eq.${sessionId}` }, payload => receive(payload.new as Observation))
      .subscribe();
    const expiry = window.setInterval(() => {
      setEmotions(prev => Object.fromEntries(Object.entries(prev).filter(([identity, state]) =>
        room.remoteParticipants.has(identity) && Date.now() - state.at < EMOTION_TTL_MS)));
    }, 5000);
    const reconciliation = window.setInterval(refresh, 30_000);
    return () => {
      stopped = true;
      window.clearInterval(expiry);
      window.clearInterval(reconciliation);
      void supabase.removeChannel(channel);
    };
  }, [room, sessionId, enabled]);
  return emotions;
}
