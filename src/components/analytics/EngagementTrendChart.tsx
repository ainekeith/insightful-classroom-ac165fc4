import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from 'recharts';

interface EngagementTrendChartProps {
  data: { date: string; engagement: number; confusion: number; boredom: number; frustration: number }[];
}

export function EngagementTrendChart({ data }: EngagementTrendChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No trend data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" className="[&_line]:stroke-border" />
        <XAxis dataKey="date" className="[&_text]:fill-foreground" fontSize={11} tickLine={false} />
        <YAxis className="[&_text]:fill-foreground" fontSize={12} tickLine={false} unit="%" />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--color-tooltip-bg, hsl(var(--card)))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
            color: 'hsl(var(--foreground))',
          }}
          formatter={(value: number) => [`${value}%`, '']}
        />
        <Legend formatter={(value) => <span className="text-foreground capitalize">{value}</span>} />
        <Line type="monotone" dataKey="engagement" stroke="hsl(173, 80%, 40%)" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="confusion" stroke="hsl(38, 92%, 50%)" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="boredom" stroke="hsl(215, 25%, 45%)" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="frustration" stroke="hsl(0, 72%, 55%)" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
