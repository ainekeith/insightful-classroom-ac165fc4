import { useEffect, useState } from 'react';
import { Room, RoomEvent, RemoteParticipant } from 'livekit-client';
import type { Emotion } from '@/types/database';

export interface LiveEmotionState {
  emotion: Emotion;
  confidence: number;
  at: number;
}

export const EMOTION_TOPIC = 'scased-emotion';

/**
 * Collects emotion states broadcast by other participants over the LiveKit
 * data channel, keyed by participant identity.
 */
export function useParticipantEmotions(room: Room | null) {
  const [emotions, setEmotions] = useState<Record<string, LiveEmotionState>>({});

  useEffect(() => {
    if (!room) return;

    const decoder = new TextDecoder();

    const onData = (payload: Uint8Array, participant?: RemoteParticipant, _kind?: unknown, topic?: string) => {
      if (topic && topic !== EMOTION_TOPIC) return;
      if (!participant) return;
      try {
        const parsed = JSON.parse(decoder.decode(payload));
        if (!parsed?.emotion) return;
        setEmotions((prev) => ({
          ...prev,
          [participant.identity]: {
            emotion: parsed.emotion as Emotion,
            confidence: Number(parsed.confidence) || 0,
            at: Date.now(),
          },
        }));
      } catch {
        /* ignore malformed payloads */
      }
    };

    const onLeft = (participant: RemoteParticipant) => {
      setEmotions((prev) => {
        const next = { ...prev };
        delete next[participant.identity];
        return next;
      });
    };

    room.on(RoomEvent.DataReceived, onData as never);
    room.on(RoomEvent.ParticipantDisconnected, onLeft);

    return () => {
      room.off(RoomEvent.DataReceived, onData as never);
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
    };
  }, [room]);

  return emotions;
}
