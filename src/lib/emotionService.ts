import { supabase } from '@/integrations/supabase/client';
import type { Emotion } from '@/types/database';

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
 * Server-side emotion classification via the Lovable AI vision model.
 * Returns null when the model can't be reached or no face was visible, so the
 * caller can simply skip logging rather than invent a value.
 */
export async function analyzeEmotion(imageDataUrl: string): Promise<EmotionResult | null> {
  try {
    const { data, error } = await supabase.functions.invoke('analyze-emotion', {
      body: { image: imageDataUrl },
    });

    if (error || !data?.emotion) {
      console.warn('Emotion analysis unavailable', error ?? data);
      return null;
    }
    if (data.face_present === false) return null;

    return {
      emotion: data.emotion as Emotion,
      confidence: Number(data.confidence) || 0.5,
      facePresent: true,
    };
  } catch (err) {
    console.warn('Emotion analysis failed', err);
    return null;
  }
}

/**
 * Convenience helper: crop then analyze in one step.
 */
export async function analyzeFaceEmotion(
  source: HTMLVideoElement | HTMLCanvasElement,
  box?: Box,
): Promise<EmotionResult | null> {
  const image = cropFaceToDataUrl(source, box);
  if (!image) return null;
  return analyzeEmotion(image);
}
