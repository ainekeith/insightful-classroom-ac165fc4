import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import type { EmotionDistribution } from '@/types/database';

interface EmotionChartProps {
  data: EmotionDistribution;
}

const COLORS = {
  engagement: 'hsl(173, 80%, 40%)',
  confusion: 'hsl(38, 92%, 50%)',
  boredom: 'hsl(215, 25%, 45%)',
  frustration: 'hsl(0, 72%, 55%)',
};

const LABELS = {
  engagement: 'Engagement',
  confusion: 'Confusion',
  boredom: 'Boredom',
  frustration: 'Frustration',
};

export function EmotionChart({ data }: EmotionChartProps) {
  const chartData = Object.entries(data).map(([key, value]) => ({
    name: LABELS[key as keyof typeof LABELS],
    value,
    color: COLORS[key as keyof typeof COLORS],
  }));

  const total = chartData.reduce((sum, item) => sum + item.value, 0);
  
  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No emotion data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={4}
          dataKey="value"
        >
          {chartData.map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={entry.color}
              stroke="transparent"
            />
          ))}
        </Pie>
        <Tooltip 
          contentStyle={{
            backgroundColor: 'var(--color-tooltip-bg, hsl(var(--card)))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
            color: 'hsl(var(--foreground))',
          }}
          formatter={(value: number) => [`${Math.round((value / total) * 100)}%`, '']}
        />
        <Legend 
          verticalAlign="bottom"
          iconType="circle"
          formatter={(value) => (
            <span className="text-foreground">{value}</span>
          )}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
