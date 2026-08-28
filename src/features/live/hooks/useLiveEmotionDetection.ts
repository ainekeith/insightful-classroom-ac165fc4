import { useEffect, useRef, useState } from 'react';
import { Room, Track } from 'livekit-client';
import { supabase } from '@/integrations/supabase/client';
import { analyzeFaceEmotion } from '@/lib/emotionService';
import { EMOTION_TOPIC } from './useParticipantEmotions';

import type { Emotion } from '@/types/database';

interface Options {
  room: Room | null;
  sessionId?: string;
  /** Optional student to attribute the logs to (null for guests). */
  studentId?: string | null;
  enabled?: boolean;
  /** Seconds between captures. */
  intervalSeconds?: number;
}

/**
 * Samples the local camera every few seconds during a live session, classifies
 * the learner's state with the server-side vision model and logs it against the
 * session. Silently no-ops when the camera is off or no face is visible.
 */
export function useLiveEmotionDetection({
  room,
  sessionId,
  studentId = null,
  enabled = true,
  intervalSeconds = 5,
}: Options) {
  const [lastEmotion, setLastEmotion] = useState<{ emotion: Emotion; confidence: number } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!room || !sessionId || !enabled) return;

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    videoRef.current = video;

    let attached: Track | null = null;

    const attach = () => {
      const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      if (pub?.track && attached !== pub.track) {
        attached?.detach(video);
        pub.track.attach(video);
        attached = pub.track;
      }
      return !!attached;
    };

    const tick = async () => {
      if (busyRef.current) return;
      if (!room.localParticipant.isCameraEnabled) return;
      if (!attach()) return;
      if (!video.videoWidth) return;

      busyRef.current = true;
      setIsAnalyzing(true);
      try {
        const result = await analyzeFaceEmotion(video);
        if (result) {
          setLastEmotion({ emotion: result.emotion, confidence: result.confidence });
          // Share with other participants so their tiles show a live overlay.
          try {
            await room.localParticipant.publishData(
              new TextEncoder().encode(
                JSON.stringify({ emotion: result.emotion, confidence: result.confidence })
              ),
              { reliable: true, topic: EMOTION_TOPIC }
            );
          } catch {
            /* data channel unavailable */
          }
          await supabase.from('emotion_logs').insert({
            session_id: sessionId,
            student_id: studentId,
            emotion: result.emotion,
            confidence: result.confidence,
          });
        }

      } catch (err) {
        console.warn('Live emotion detection failed', err);
      } finally {
        busyRef.current = false;
        setIsAnalyzing(false);
      }
    };

    attach();
    const id = window.setInterval(tick, Math.max(3, intervalSeconds) * 1000);
    const warmup = window.setTimeout(tick, 2000);

    return () => {
      window.clearInterval(id);
      window.clearTimeout(warmup);
      attached?.detach(video);
      videoRef.current = null;
    };
  }, [room, sessionId, studentId, enabled, intervalSeconds]);

  return { lastEmotion, isAnalyzing };
}
