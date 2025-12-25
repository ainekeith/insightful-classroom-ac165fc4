import { cn } from '@/lib/utils';
import type { Emotion } from '@/types/database';

interface EmotionBadgeProps {
  emotion: Emotion;
  confidence?: number;
  size?: 'sm' | 'md' | 'lg';
}

const emotionConfig = {
  engagement: {
    label: 'Engagement',
    className: 'emotion-engagement',
    icon: '🎯',
  },
  confusion: {
    label: 'Confusion',
    className: 'emotion-confusion',
    icon: '🤔',
  },
  boredom: {
    label: 'Boredom',
    className: 'emotion-boredom',
    icon: '😴',
  },
  frustration: {
    label: 'Frustration',
    className: 'emotion-frustration',
    icon: '😤',
  },
};

export function EmotionBadge({ emotion, confidence, size = 'md' }: EmotionBadgeProps) {
  const config = emotionConfig[emotion];
  
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium",
        config.className,
        size === 'sm' && "px-2 py-0.5 text-xs",
        size === 'md' && "px-3 py-1 text-sm",
        size === 'lg' && "px-4 py-1.5 text-base"
      )}
    >
      <span>{config.icon}</span>
      <span>{config.label}</span>
      {confidence !== undefined && (
        <span className="opacity-70">({Math.round(confidence * 100)}%)</span>
      )}
    </span>
  );
}
