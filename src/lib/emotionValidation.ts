import type { Emotion } from '@/types/database';

export const EMOTION_LABELS: readonly Emotion[] = ['engagement', 'confusion', 'boredom', 'frustration'];
export const EMOTION_MIN_CONFIDENCE = 0.65;
export const EMOTION_TTL_MS = 60_000;

export function isEmotion(value: unknown): value is Emotion {
  return typeof value === 'string' && EMOTION_LABELS.includes(value as Emotion);
}

export function isConfidence(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}
