import { supabase } from '@/integrations/supabase/client';
import type { Emotion } from '@/types/database';
import { isEmotion, isConfidence, EMOTION_MIN_CONFIDENCE } from './emotionValidation';
import { functionErrorMessage } from './functionError';

export interface AnalysisOptions {
  sessionId: string;
  accessToken?: string;
  persist?: boolean;
  consent?: boolean;
  signal?: AbortSignal;
}

export interface EmotionResult {
  emotion: Emotion;
  confidence: number;
  facePresent: boolean;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Crop a face region (with padding) out of a video/canvas source and return it
 * as a compact JPEG data URL suitable for the vision model.
 */
export function cropFaceToDataUrl(
  source: HTMLVideoElement | HTMLCanvasElement,
  box?: Box,
  size = 256,
): string | null {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!sw || !sh) return null;

  let { x, y, width, height } = box ?? { x: 0, y: 0, width: sw, height: sh };

  // Pad the crop so the model sees the whole face, not just the tight box.
  const pad = 0.3;
  x = Math.max(0, x - width * pad);
  y = Math.max(0, y - height * pad);
  width = Math.min(sw - x, width * (1 + pad * 2));
  height = Math.min(sh - y, height * (1 + pad * 2));

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, x, y, width, height, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.7);
}

/**
 * Server-side classification through the institution's configured provider.
 * Uncertain observations return null; availability errors are surfaced to callers.
 */
export async function analyzeEmotion(imageDataUrl: string, options?: AnalysisOptions): Promise<EmotionResult | null> {
  if (!options?.sessionId) throw new Error('A session is required for analysis');
    const { data, error } = await supabase.functions.invoke('analyze-emotion', {
      body: { image: imageDataUrl, session_id: options.sessionId,
        persist: options.persist ?? false, consent: options.consent ?? false, request_id: crypto.randomUUID() },
      headers: options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : undefined,
      signal: options.signal,
    });

    if (error || !data?.emotion) {
      if (!error && data?.status === 'uncertain') return null;
      throw new Error(data?.error || await functionErrorMessage(error, 'Expression analysis is temporarily unavailable'));
    }
    if (data.face_present !== true || !isEmotion(data.emotion) || !isConfidence(data.confidence) || data.confidence < EMOTION_MIN_CONFIDENCE) return null;

    return {
      emotion: data.emotion,
      confidence: data.confidence,
      facePresent: true,
    };
}

/**
 * Convenience helper: crop then analyze in one step.
 */
export async function analyzeFaceEmotion(
  source: HTMLVideoElement | HTMLCanvasElement,
  box?: Box,
  options?: AnalysisOptions,
): Promise<EmotionResult | null> {
  const image = cropFaceToDataUrl(source, box);
  if (!image) return null;
  return analyzeEmotion(image, options);
}
