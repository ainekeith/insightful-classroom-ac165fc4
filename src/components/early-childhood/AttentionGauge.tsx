import { cn } from '@/lib/utils';

interface AttentionGaugeProps {
  level: number; // 0-100
  label: string;
  className?: string;
}

function getAttentionColor(level: number) {
  if (level >= 70) return 'bg-engagement text-engagement';
  if (level >= 40) return 'bg-confusion text-confusion';
  return 'bg-frustration text-frustration';
}

function getAttentionLabel(level: number) {
  if (level >= 70) return '😊 Focused';
  if (level >= 40) return '😐 Drifting';
  return '😴 Attention Lost';
}

function getAttentionEmoji(level: number) {
  if (level >= 80) return '🌟';
  if (level >= 60) return '😊';
  if (level >= 40) return '😐';
  if (level >= 20) return '😕';
  return '😴';
}

export function AttentionGauge({ level, label, className }: AttentionGaugeProps) {
  const colorClass = getAttentionColor(level);
  const statusLabel = getAttentionLabel(level);
  const emoji = getAttentionEmoji(level);

  return (
    <div className={cn("glass-card p-5 text-center space-y-3", className)}>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      
      {/* Large emoji indicator */}
      <div className="text-5xl">{emoji}</div>
      
      {/* Circular progress visual */}
      <div className="relative mx-auto w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50" cy="50" r="42"
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth="8"
          />
          <circle
            cx="50" cy="50" r="42"
            fill="none"
            className={cn("transition-all duration-1000", colorClass.split(' ')[0])}
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${level * 2.64} ${264 - level * 2.64}`}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-2xl font-bold text-foreground">{Math.round(level)}%</span>
        </div>
      </div>

      {/* Status label */}
      <div className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium",
        level >= 70 && "bg-engagement/15 text-engagement",
        level >= 40 && level < 70 && "bg-confusion/15 text-confusion",
        level < 40 && "bg-frustration/15 text-frustration",
      )}>
        {statusLabel}
      </div>
    </div>
  );
}
