import { useEffect, useRef, useState } from 'react';
import { Room, Track } from 'livekit-client';
import { analyzeFaceEmotion } from '@/lib/emotionService';
import { detectAndExtractFromVideo } from '@/lib/faceApiService';
import { type LiveEmotionState } from './useParticipantEmotions';
import { EMOTION_TTL_MS } from '@/lib/emotionValidation';

interface Options {
  room: Room | null;
  sessionId?: string;
  accessToken?: string;
  enabled?: boolean;
  intervalSeconds?: number;
}

export function useLiveEmotionDetection({ room, sessionId, accessToken, enabled = false, intervalSeconds = 15 }: Options) {
  const [lastEmotion, setLastEmotion] = useState<LiveEmotionState | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState('Expression analysis is off');

  useEffect(() => {
    setLastEmotion(null);
    if (!room || !sessionId || !enabled) {
      setStatus('Expression analysis is off');
      setIsAnalyzing(false);
      return;
    }
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    let attached: Track | null = null;
    let stopped = false;
    let busy = false;
    let failures = 0;
    let nextAt = 0;
    const abort = new AbortController();
    const tick = async () => {
      if (stopped || busy || Date.now() < nextAt || document.hidden) return;
      if (!room.localParticipant.isCameraEnabled) {
        setLastEmotion(null);
        setStatus('Camera is off; no observation available');
        return;
      }
      const track = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
      if (!track) return;
      if (track !== attached) {
        attached?.detach(video);
        track.attach(video);
        attached = track;
      }
      if (!video.videoWidth) return;
      busy = true;
      setIsAnalyzing(true);
      try {
        const detections = await detectAndExtractFromVideo(video);
        if (stopped) return;
        if (detections.length !== 1 || detections[0].detection.box.width < 80 || detections[0].detection.box.height < 80) {
          setLastEmotion(null);
          setStatus('One clearly visible face is needed');
          return;
        }
        const result = await analyzeFaceEmotion(video, detections[0].detection.box, {
          sessionId, accessToken, persist: true, consent: true, signal: abort.signal,
        });
        if (stopped) return;
        failures = 0;
        nextAt = 0;
        if (!result) {
          setLastEmotion(null);
          setStatus('Expression uncertain; no classification recorded');
          return;
        }
        const state = { emotion: result.emotion, confidence: result.confidence, at: Date.now() };
        setLastEmotion(state);
        setStatus('Recent expression estimate');
      } catch (error) {
        if (stopped) return;
        failures += 1;
        nextAt = Date.now() + Math.min(120_000, 15_000 * 2 ** failures);
        setLastEmotion(null);
        const message=error instanceof Error?error.message:'';
        setStatus(/provider.*(key|required|configured|credentials)|Configure GEMINI_API_KEY/i.test(message)
          ? 'Expression analysis needs administrator provider setup. Your video lesson can continue.'
          : 'Analysis unavailable; retrying automatically');
      } finally {
        busy = false;
        if (!stopped) setIsAnalyzing(false);
      }
    };
    setStatus('Waiting for a usable camera frame');
    const id = window.setInterval(tick, Math.max(15, intervalSeconds) * 1000);
    const warmup = window.setTimeout(tick, 2000);
    const expiry = window.setInterval(() => {
      setLastEmotion(prev => prev && Date.now() - prev.at >= EMOTION_TTL_MS ? null : prev);
    }, 5000);
    return () => {
      stopped = true;
      abort.abort();
      window.clearInterval(id);
      window.clearInterval(expiry);
      window.clearTimeout(warmup);
      attached?.detach(video);
    };
  }, [room, sessionId, accessToken, enabled, intervalSeconds]);

  return { lastEmotion, isAnalyzing, status };
}
