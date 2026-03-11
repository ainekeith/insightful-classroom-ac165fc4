import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from 'recharts';

interface CourseEngagementChartProps {
  data: { courseName: string; avgEngagement: number; avgConfusion: number; avgBoredom: number; avgFrustration: number; sessionCount: number }[];
}

export function CourseEngagementChart({ data }: CourseEngagementChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No course data available
      </div>
    );
  }

  const chartData = data.map(d => ({
    name: d.courseName.length > 20 ? d.courseName.substring(0, 20) + '...' : d.courseName,
    Engagement: d.avgEngagement,
    Confusion: d.avgConfusion,
    Boredom: d.avgBoredom,
    Frustration: d.avgFrustration,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" className="[&_line]:stroke-border" />
        <XAxis dataKey="name" className="[&_text]:fill-foreground" fontSize={11} tickLine={false} />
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
        <Legend formatter={(value) => <span className="text-foreground">{value}</span>} />
        <Bar dataKey="Engagement" fill="hsl(173, 80%, 40%)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Confusion" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Boredom" fill="hsl(215, 25%, 45%)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Frustration" fill="hsl(0, 72%, 55%)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
