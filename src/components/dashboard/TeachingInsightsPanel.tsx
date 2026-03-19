import { Lightbulb, AlertTriangle, CheckCircle, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TeachingInsight } from '@/hooks/useTeachingInsights';

interface Props {
  insights: TeachingInsight[];
  loading: boolean;
  onGenerate: () => void;
  hasActiveSession: boolean;
}

const typeConfig = {
  warning: { icon: AlertTriangle, color: 'text-destructive', bg: 'bg-destructive/10', border: 'border-destructive/20' },
  suggestion: { icon: Lightbulb, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20' },
  positive: { icon: CheckCircle, color: 'text-engagement', bg: 'bg-engagement/10', border: 'border-engagement/20' },
};

const priorityBadge = {
  high: 'bg-destructive/15 text-destructive',
  medium: 'bg-warning/15 text-warning',
  low: 'bg-muted text-muted-foreground',
};

export function TeachingInsightsPanel({ insights, loading, onGenerate, hasActiveSession }: Props) {
  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">AI Teaching Insights</h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onGenerate}
          disabled={loading || !hasActiveSession}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Sparkles className="h-4 w-4 mr-1" />}
          {loading ? 'Analyzing...' : 'Generate'}
        </Button>
      </div>

      {!hasActiveSession && insights.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          Start a session to get AI-powered teaching recommendations.
        </p>
      )}

      {insights.length > 0 && (
        <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-thin">
          {insights.map((insight, i) => {
            const config = typeConfig[insight.type];
            const Icon = config.icon;
            return (
              <div
                key={i}
                className={cn(
                  "rounded-lg border p-3 transition-all",
                  config.bg,
                  config.border
                )}
              >
                <div className="flex items-start gap-3">
                  <Icon className={cn("h-5 w-5 mt-0.5 shrink-0", config.color)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm text-foreground">{insight.title}</span>
                      <span className={cn("text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded", priorityBadge[insight.priority])}>
                        {insight.priority}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{insight.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
