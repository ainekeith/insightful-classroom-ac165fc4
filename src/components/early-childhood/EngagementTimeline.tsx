import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface TimelinePoint {
  time: string;
  attention: number;
  engagement: number;
}

interface EngagementTimelineProps {
  data: TimelinePoint[];
}

export function ECEngagementTimeline({ data }: EngagementTimelineProps) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[250px] text-muted-foreground">
        <span className="text-4xl mb-2">📊</span>
        <p className="text-sm">No engagement data yet</p>
        <p className="text-xs mt-1">Start a session to begin tracking</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="ecAttentionGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(173, 80%, 40%)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="hsl(173, 80%, 40%)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="time"
          stroke="hsl(var(--muted-foreground))"
          fontSize={11}
          tickLine={false}
        />
        <YAxis
          stroke="hsl(var(--muted-foreground))"
          fontSize={11}
          tickLine={false}
          domain={[0, 100]}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
            color: 'hsl(var(--foreground))',
          }}
          formatter={(value: number) => [`${Math.round(value)}%`, '']}
        />
        <Area
          type="monotone"
          dataKey="attention"
          name="Attention"
          stroke="hsl(173, 80%, 40%)"
          fillOpacity={1}
          fill="url(#ecAttentionGrad)"
          strokeWidth={2.5}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
