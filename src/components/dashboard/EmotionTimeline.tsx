import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend 
} from 'recharts';

interface TimelineData {
  time: string;
  engagement: number;
  confusion: number;
  boredom: number;
  frustration: number;
}

interface EmotionTimelineProps {
  data: TimelineData[];
}

const COLORS = {
  engagement: 'hsl(173, 80%, 40%)',
  confusion: 'hsl(38, 92%, 50%)',
  boredom: 'hsl(215, 25%, 45%)',
  frustration: 'hsl(0, 72%, 55%)',
};

export function EmotionTimeline({ data }: EmotionTimelineProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No timeline data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="engagementGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.engagement} stopOpacity={0.4}/>
            <stop offset="95%" stopColor={COLORS.engagement} stopOpacity={0}/>
          </linearGradient>
          <linearGradient id="confusionGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.confusion} stopOpacity={0.4}/>
            <stop offset="95%" stopColor={COLORS.confusion} stopOpacity={0}/>
          </linearGradient>
          <linearGradient id="boredomGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.boredom} stopOpacity={0.4}/>
            <stop offset="95%" stopColor={COLORS.boredom} stopOpacity={0}/>
          </linearGradient>
          <linearGradient id="frustrationGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={COLORS.frustration} stopOpacity={0.4}/>
            <stop offset="95%" stopColor={COLORS.frustration} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 47%, 25%)" />
        <XAxis 
          dataKey="time" 
          stroke="hsl(215, 20%, 65%)"
          fontSize={12}
          tickLine={false}
        />
        <YAxis 
          stroke="hsl(215, 20%, 65%)"
          fontSize={12}
          tickLine={false}
          tickFormatter={(value) => `${value}%`}
        />
        <Tooltip 
          contentStyle={{
            backgroundColor: 'hsl(222, 47%, 14%)',
            border: '1px solid hsl(222, 47%, 25%)',
            borderRadius: '8px',
            color: 'hsl(210, 40%, 98%)',
          }}
          formatter={(value: number) => [`${Math.round(value)}%`, '']}
        />
        <Legend 
          verticalAlign="top"
          height={36}
          iconType="circle"
          formatter={(value) => (
            <span style={{ color: 'hsl(210, 40%, 98%)', textTransform: 'capitalize' }}>{value}</span>
          )}
        />
        <Area
          type="monotone"
          dataKey="engagement"
          stroke={COLORS.engagement}
          fillOpacity={1}
          fill="url(#engagementGradient)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="confusion"
          stroke={COLORS.confusion}
          fillOpacity={1}
          fill="url(#confusionGradient)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="boredom"
          stroke={COLORS.boredom}
          fillOpacity={1}
          fill="url(#boredomGradient)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="frustration"
          stroke={COLORS.frustration}
          fillOpacity={1}
          fill="url(#frustrationGradient)"
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
