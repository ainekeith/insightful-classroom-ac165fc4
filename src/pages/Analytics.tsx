import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { EmotionChart } from '@/components/dashboard/EmotionChart';
import { EmotionTimeline } from '@/components/dashboard/EmotionTimeline';
import { StatCard } from '@/components/dashboard/StatCard';
import { EngagementTrendChart } from '@/components/analytics/EngagementTrendChart';
import { CourseEngagementChart } from '@/components/analytics/CourseEngagementChart';
import { AttendanceConsistencyList } from '@/components/analytics/AttendanceConsistencyList';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useAnalyticsData } from '@/hooks/useAnalyticsData';
import { supabase } from '@/integrations/supabase/client';
import { 
  BarChart3, Users, TrendingUp, Activity, Download, Calendar, BookOpen, GraduationCap
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { format } from 'date-fns';

export default function Analytics() {
  const { sessions } = useSessions();
  const { students } = useStudents();
  const completedSessions = sessions.filter(s => s.status === 'completed');
  const activeSessions = sessions.filter(s => s.status === 'active');
  const viewableSessions = [...activeSessions, ...completedSessions];
  const { courseStats, attendanceConsistency, engagementTrend, loading: analyticsLoading } = useAnalyticsData();
  
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    viewableSessions[0]?.id || ''
  );

  const { emotionLogs, emotionDistribution, timelineData } = useEmotionLogs(selectedSessionId);
  const { attendance } = useAttendance(selectedSessionId);
  const isLiveSession = activeSessions.some(s => s.id === selectedSessionId);

  const selectedSession = sessions.find(s => s.id === selectedSessionId);

  const totalEmotions = Object.values(emotionDistribution).reduce((a, b) => a + b, 0);
  const engagementRate = totalEmotions > 0 
    ? Math.round((emotionDistribution.engagement / totalEmotions) * 100) 
    : 0;
  const attendanceRate = students.length > 0 
    ? Math.round((attendance.length / students.length) * 100)
    : 0;

  // Session comparison data
  const [sessionComparisonData, setSessionComparisonData] = useState<
    { name: string; attendance: number; engagement: number }[]
  >([]);

  useEffect(() => {
    async function fetchSessionStats() {
      const recentSessions = completedSessions.slice(0, 6);
      if (recentSessions.length === 0) { setSessionComparisonData([]); return; }
      const sessionIds = recentSessions.map(s => s.id);
      const { data: attendanceData } = await supabase.from('attendance').select('session_id').in('session_id', sessionIds);
      const { data: emotionData } = await supabase.from('emotion_logs').select('session_id, emotion').in('session_id', sessionIds);
      const attendanceCounts: Record<string, number> = {};
      (attendanceData || []).forEach(a => { attendanceCounts[a.session_id] = (attendanceCounts[a.session_id] || 0) + 1; });
      const engagementRates: Record<string, number> = {};
      const emotionTotals: Record<string, number> = {};
      const engagementCounts: Record<string, number> = {};
      (emotionData || []).forEach(e => {
        emotionTotals[e.session_id] = (emotionTotals[e.session_id] || 0) + 1;
        if (e.emotion === 'engagement') engagementCounts[e.session_id] = (engagementCounts[e.session_id] || 0) + 1;
      });
      Object.keys(emotionTotals).forEach(sid => {
        engagementRates[sid] = emotionTotals[sid] > 0 ? Math.round((engagementCounts[sid] || 0) / emotionTotals[sid] * 100) : 0;
      });
      setSessionComparisonData(recentSessions.map(session => ({
        name: session.session_name.substring(0, 15) + (session.session_name.length > 15 ? '...' : ''),
        attendance: attendanceCounts[session.id] || 0,
        engagement: engagementRates[session.id] || 0,
      })).reverse());
    }
    fetchSessionStats();
  }, [completedSessions.length]);

  const exportData = () => {
    const data = {
      session: selectedSession,
      attendance: attendance.length,
      emotionDistribution,
      emotionLogs: emotionLogs.map(log => ({
        timestamp: log.timestamp, emotion: log.emotion, confidence: log.confidence, studentId: log.student_id,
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
            <p className="text-muted-foreground mt-1">Insights and trends from classroom sessions</p>
          </div>
          <Button variant="outline" onClick={exportData} disabled={!selectedSessionId}>
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </header>

      <Tabs defaultValue="session" className="space-y-6">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="session" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Session
          </TabsTrigger>
          <TabsTrigger value="trends" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Trends
          </TabsTrigger>
          <TabsTrigger value="courses" className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Courses
          </TabsTrigger>
        </TabsList>

        {/* Session Analytics (existing) */}
        <TabsContent value="session" className="space-y-6">
          <div className="flex items-center gap-4">
            <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
              <SelectTrigger className="w-[320px]">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Select a session" />
              </SelectTrigger>
              <SelectContent>
                {viewableSessions.length === 0 ? (
                  <SelectItem value="none" disabled>No sessions available</SelectItem>
                ) : (
                  <>
                    {activeSessions.length > 0 && (
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Live Sessions</div>
                    )}
                    {activeSessions.map((session) => (
                      <SelectItem key={session.id} value={session.id}>
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-engagement animate-pulse" />
                          {session.session_name}
                        </span>
                      </SelectItem>
                    ))}
                    {completedSessions.length > 0 && (
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Completed Sessions</div>
                    )}
                    {completedSessions.map((session) => (
                      <SelectItem key={session.id} value={session.id}>{session.session_name}</SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
            {isLiveSession && (
              <Badge className="bg-engagement text-white animate-pulse gap-1.5">
                <Activity className="h-3 w-3" />
                Live
              </Badge>
            )}
          </div>

          {!selectedSessionId ? (
            <div className="glass-card p-12 text-center">
              <BarChart3 className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No Session Selected</h3>
              <p className="text-muted-foreground">Complete a session to view analytics data</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Attendance Rate" value={`${attendanceRate}%`} subtitle={`${attendance.length} of ${students.length} students`} icon={Users} />
                <StatCard title="Engagement Rate" value={`${engagementRate}%`} subtitle="Average engagement" icon={TrendingUp} trend={engagementRate > 50 ? { value: 8, isPositive: true } : undefined} />
                <StatCard title="Total Detections" value={emotionLogs.length} subtitle="Emotion captures" icon={Activity} />
                <StatCard
                  title="Session Duration"
                  value={selectedSession?.started_at && selectedSession?.ended_at
                    ? `${Math.round((new Date(selectedSession.ended_at).getTime() - new Date(selectedSession.started_at).getTime()) / 60000)} min`
                    : '-'}
                  subtitle={selectedSession?.started_at ? format(new Date(selectedSession.started_at), 'MMM d, h:mm a') : ''}
                  icon={Calendar}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-card p-6">
                  <h2 className="text-lg font-semibold text-foreground mb-4">Emotion Distribution</h2>
                  <EmotionChart data={emotionDistribution} />
                </div>
                <div className="glass-card p-6">
                  <h2 className="text-lg font-semibold text-foreground mb-4">Session Comparison</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={sessionComparisonData}>
                      <CartesianGrid strokeDasharray="3 3" className="[&_line]:stroke-border" />
                      <XAxis dataKey="name" className="[&_text]:fill-foreground" fontSize={11} tickLine={false} />
                      <YAxis className="[&_text]:fill-foreground" fontSize={12} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: 'var(--color-tooltip-bg, hsl(var(--card)))', border: '1px solid hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }} />
                      <Legend formatter={(value) => <span className="text-foreground capitalize">{value}</span>} />
                      <Bar dataKey="attendance" fill="hsl(173, 80%, 40%)" radius={[4, 4, 0, 0]} name="Attendance" />
                      <Bar dataKey="engagement" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} name="Engagement %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4">Emotion Timeline</h2>
                <EmotionTimeline data={timelineData} />
              </div>
            </>
          )}
        </TabsContent>

        {/* Engagement Trends */}
        <TabsContent value="trends" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard title="Total Sessions" value={completedSessions.length} subtitle="Completed" icon={Calendar} />
            <StatCard title="Total Students" value={students.length} subtitle="Enrolled" icon={Users} />
            <StatCard title="Courses Tracked" value={courseStats.length} subtitle="Active courses" icon={BookOpen} />
          </div>

          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">Engagement Trends Across Lectures</h2>
            <EngagementTrendChart data={engagementTrend} />
          </div>

          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">Attendance Consistency</h2>
            <p className="text-sm text-muted-foreground mb-4">Student attendance rates across all completed sessions</p>
            <AttendanceConsistencyList data={attendanceConsistency} />
          </div>
        </TabsContent>

        {/* Course Analytics */}
        <TabsContent value="courses" className="space-y-6">
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">Course-Level Engagement Reports</h2>
            <CourseEngagementChart data={courseStats} />
          </div>

          <div className="glass-card overflow-hidden">
            <div className="p-6 pb-4">
              <h2 className="text-lg font-semibold text-foreground">Course Summary</h2>
            </div>
            {courseStats.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <GraduationCap className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No course data available yet</p>
              </div>
            ) : (
              <div className="px-6 pb-6 space-y-3">
                {courseStats.map(course => (
                  <div key={course.courseName} className="flex items-center justify-between p-4 rounded-lg bg-secondary/30">
                    <div>
                      <p className="font-medium text-foreground">{course.courseName}</p>
                      <p className="text-xs text-muted-foreground">{course.sessionCount} sessions • Avg {course.avgAttendance} students</p>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-engagement font-semibold">{course.avgEngagement}% engaged</span>
                      <span className="text-confusion">{course.avgConfusion}% confused</span>
                      <span className="text-frustration">{course.avgFrustration}% frustrated</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
}
