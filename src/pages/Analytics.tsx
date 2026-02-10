import { useState, useMemo, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { EmotionChart } from '@/components/dashboard/EmotionChart';
import { EmotionTimeline } from '@/components/dashboard/EmotionTimeline';
import { StatCard } from '@/components/dashboard/StatCard';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSessions } from '@/hooks/useSessions';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { useAttendance } from '@/hooks/useAttendance';
import { useStudents } from '@/hooks/useStudents';
import { supabase } from '@/integrations/supabase/client';
import { 
  BarChart3, 
  Users, 
  TrendingUp, 
  Activity,
  Download,
  Calendar
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { format } from 'date-fns';

export default function Analytics() {
  const { sessions } = useSessions();
  const { students } = useStudents();
  const completedSessions = sessions.filter(s => s.status === 'completed');
  
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    completedSessions[0]?.id || ''
  );

  const { emotionLogs, emotionDistribution, timelineData } = useEmotionLogs(selectedSessionId);
  const { attendance } = useAttendance(selectedSessionId);

  const selectedSession = sessions.find(s => s.id === selectedSessionId);

  // Calculate metrics
  const totalEmotions = Object.values(emotionDistribution).reduce((a, b) => a + b, 0);
  const engagementRate = totalEmotions > 0 
    ? Math.round((emotionDistribution.engagement / totalEmotions) * 100) 
    : 0;
  const attendanceRate = students.length > 0 
    ? Math.round((attendance.length / students.length) * 100)
    : 0;

  // Fetch actual attendance and engagement data for session comparison
  const [sessionComparisonData, setSessionComparisonData] = useState<
    { name: string; attendance: number; engagement: number }[]
  >([]);

  useEffect(() => {
    async function fetchSessionStats() {
      const recentSessions = completedSessions.slice(0, 6);
      if (recentSessions.length === 0) {
        setSessionComparisonData([]);
        return;
      }

      const sessionIds = recentSessions.map(s => s.id);
      
      // Fetch attendance counts per session
      const { data: attendanceData } = await supabase
        .from('attendance')
        .select('session_id')
        .in('session_id', sessionIds);

      // Fetch emotion logs for engagement calculation
      const { data: emotionData } = await supabase
        .from('emotion_logs')
        .select('session_id, emotion')
        .in('session_id', sessionIds);

      const attendanceCounts: Record<string, number> = {};
      (attendanceData || []).forEach(a => {
        attendanceCounts[a.session_id] = (attendanceCounts[a.session_id] || 0) + 1;
      });

      const engagementRates: Record<string, number> = {};
      const emotionTotals: Record<string, number> = {};
      const engagementCounts: Record<string, number> = {};
      (emotionData || []).forEach(e => {
        emotionTotals[e.session_id] = (emotionTotals[e.session_id] || 0) + 1;
        if (e.emotion === 'engagement') {
          engagementCounts[e.session_id] = (engagementCounts[e.session_id] || 0) + 1;
        }
      });

      Object.keys(emotionTotals).forEach(sid => {
        engagementRates[sid] = emotionTotals[sid] > 0
          ? Math.round((engagementCounts[sid] || 0) / emotionTotals[sid] * 100)
          : 0;
      });

      const result = recentSessions.map(session => ({
        name: session.session_name.substring(0, 15) + (session.session_name.length > 15 ? '...' : ''),
        attendance: attendanceCounts[session.id] || 0,
        engagement: engagementRates[session.id] || 0,
      })).reverse();

      setSessionComparisonData(result);
    }

    fetchSessionStats();
  }, [completedSessions.length]);

  // Export data
  const exportData = () => {
    const data = {
      session: selectedSession,
      attendance: attendance.length,
      emotionDistribution,
      emotionLogs: emotionLogs.map(log => ({
        timestamp: log.timestamp,
        emotion: log.emotion,
        confidence: log.confidence,
        studentId: log.student_id,
      })),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-${selectedSession?.session_name || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Analytics</h1>
            <p className="text-muted-foreground mt-1">
              Insights and trends from classroom sessions
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
              <SelectTrigger className="w-[280px]">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Select a session" />
              </SelectTrigger>
              <SelectContent>
                {completedSessions.length === 0 ? (
                  <SelectItem value="none" disabled>
                    No completed sessions
                  </SelectItem>
                ) : (
                  completedSessions.map((session) => (
                    <SelectItem key={session.id} value={session.id}>
                      {session.session_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportData} disabled={!selectedSessionId}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
      </header>

      {!selectedSessionId ? (
        <div className="glass-card p-12 text-center">
          <BarChart3 className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-lg font-semibold text-foreground mb-2">No Session Selected</h3>
          <p className="text-muted-foreground">
            Complete a session to view analytics data
          </p>
        </div>
      ) : (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatCard
              title="Attendance Rate"
              value={`${attendanceRate}%`}
              subtitle={`${attendance.length} of ${students.length} students`}
              icon={Users}
            />
            <StatCard
              title="Engagement Rate"
              value={`${engagementRate}%`}
              subtitle="Average engagement"
              icon={TrendingUp}
              trend={engagementRate > 50 ? { value: 8, isPositive: true } : undefined}
            />
            <StatCard
              title="Total Detections"
              value={emotionLogs.length}
              subtitle="Emotion captures"
              icon={Activity}
            />
            <StatCard
              title="Session Duration"
              value={
                selectedSession?.started_at && selectedSession?.ended_at
                  ? `${Math.round((new Date(selectedSession.ended_at).getTime() - new Date(selectedSession.started_at).getTime()) / 60000)} min`
                  : '-'
              }
              subtitle={selectedSession?.started_at ? format(new Date(selectedSession.started_at), 'MMM d, h:mm a') : ''}
              icon={Calendar}
            />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Emotion Distribution */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Emotion Distribution
              </h2>
              <EmotionChart data={emotionDistribution} />
            </div>

            {/* Session Comparison */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Session Comparison
              </h2>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={sessionComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" className="[&_line]:stroke-border" />
                  <XAxis 
                    dataKey="name" 
                    className="[&_text]:fill-foreground"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis 
                    className="[&_text]:fill-foreground"
                    fontSize={12}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'var(--color-tooltip-bg, hsl(var(--card)))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--foreground))',
                    }}
                  />
                  <Legend 
                    formatter={(value) => (
                      <span className="text-foreground" style={{ textTransform: 'capitalize' }}>{value}</span>
                    )}
                  />
                  <Bar 
                    dataKey="attendance" 
                    fill="hsl(173, 80%, 40%)" 
                    radius={[4, 4, 0, 0]}
                    name="Attendance"
                  />
                  <Bar 
                    dataKey="engagement" 
                    fill="hsl(38, 92%, 50%)" 
                    radius={[4, 4, 0, 0]}
                    name="Engagement %"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Timeline */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Emotion Timeline
            </h2>
            <EmotionTimeline data={timelineData} />
          </div>
        </>
      )}
    </MainLayout>
  );
}
