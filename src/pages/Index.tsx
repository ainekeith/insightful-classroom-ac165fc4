import { MainLayout } from '@/components/layout/MainLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { SessionCard } from '@/components/dashboard/SessionCard';
import { EmotionChart } from '@/components/dashboard/EmotionChart';
import { EmotionTimeline } from '@/components/dashboard/EmotionTimeline';
import { AttendanceList } from '@/components/dashboard/AttendanceList';
import { LiveEmotionFeed } from '@/components/dashboard/LiveEmotionFeed';
import { TeachingInsightsPanel } from '@/components/dashboard/TeachingInsightsPanel';
import { Button } from '@/components/ui/button';
import { useSessions } from '@/hooks/useSessions';
import { useStudents } from '@/hooks/useStudents';
import { useAttendance } from '@/hooks/useAttendance';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { useTeachingInsights } from '@/hooks/useTeachingInsights';
import { Users, CalendarDays, Activity, TrendingUp, Plus, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';

export default function Dashboard() {
  const { sessions, activeSession, startSession, endSession } = useSessions();
  const { students } = useStudents();
  const { attendance, isLoading: attendanceLoading } = useAttendance(activeSession?.id);
  const { emotionLogs, totalObservations, emotionDistribution, timelineData } = useEmotionLogs(activeSession?.id);
  const { insights, loading: insightsLoading, fetchInsights } = useTeachingInsights();
  // Track previous attendance count to detect new arrivals
  const [prevAttendanceCount, setPrevAttendanceCount] = useState(0);
  
  // Show toast when new attendance is marked
  useEffect(() => {
    if (attendance.length > prevAttendanceCount && prevAttendanceCount > 0) {
      const newRecord = attendance[0]; // Most recent
      if (newRecord?.student) {
        toast.success(`${newRecord.student.first_name} ${newRecord.student.last_name} marked present!`, {
          icon: <UserCheck className="h-4 w-4" />,
        });
      }
    }
    setPrevAttendanceCount(attendance.length);
  }, [attendance, prevAttendanceCount]);

  const recentSessions = sessions.slice(0, 3);
  const completedSessions = sessions.filter(s => s.status === 'completed').length;

  // Calculate engagement rate
  const totalEmotions = Object.values(emotionDistribution).reduce((a, b) => a + b, 0);
  const engagementRate = totalEmotions > 0 
    ? Math.round((emotionDistribution.engagement / totalEmotions) * 100) 
    : 0;

  const handleGenerateInsights = useCallback(() => {
    if (!activeSession) return;
    fetchInsights({
      sessionId: activeSession.id,
      sessionName: activeSession.session_name,
      courseName: activeSession.course_name,
      attendanceCount: attendance.length,
      totalStudents: students.length,
      emotionBreakdown: emotionDistribution,
      duration: activeSession.started_at,
    });
  }, [activeSession, attendance.length, students.length, emotionDistribution, fetchInsights]);
  return (
    <MainLayout>
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              SCASED - Smart Classroom Attendance System & Emotion Detection
            </p>
          </div>
          <Link to="/sessions">
            <Button variant="glow" size="lg">
              <Plus className="h-5 w-5" />
              New Session
            </Button>
          </Link>
        </div>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Registered Students"
          value={students.length}
          subtitle="Total enrolled"
          icon={Users}
        />
        <StatCard
          title="Present Today"
          value={attendance.length}
          subtitle={activeSession ? `Session: ${activeSession.session_name}` : 'No active session'}
          icon={UserCheck}
          trend={attendance.length > 0 ? { value: attendance.length, isPositive: true } : undefined}
        />
        <StatCard
          title="Engagement Rate"
          value={`${engagementRate}%`}
          subtitle="Current session"
          icon={TrendingUp}
          trend={engagementRate > 50 ? { value: 12, isPositive: true } : undefined}
        />
        <StatCard
          title="Live Detections"
          value={totalObservations}
          subtitle={activeSession ? 'This session' : 'No active session'}
          icon={Activity}
        />
      </div>

      {/* Active Session Banner */}
      {activeSession && (
        <div className="mb-8 slide-up">
          <div className="glass-card p-6 border-engagement/30 glow-effect">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-3 w-3 items-center justify-center">
                  <span className="h-3 w-3 rounded-full bg-engagement animate-pulse" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    Live Session: {activeSession.session_name}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {activeSession.course_name} • {attendance.length} students present
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Link to="/capture">
                  <Button variant="outline">Open Capture</Button>
                </Link>
                <Button 
                  variant="destructive" 
                  onClick={() => endSession.mutate(activeSession.id)}
                >
                  End Session
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Sessions & Attendance */}
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Sessions */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">Recent Sessions</h2>
              <Link to="/sessions" className="text-sm text-primary hover:underline">
                View all
              </Link>
            </div>
            <div className="space-y-3">
              {recentSessions.length > 0 ? (
                recentSessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onStart={() => startSession.mutate(session.id)}
                    onEnd={() => endSession.mutate(session.id)}
                  />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CalendarDays className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No sessions yet</p>
                  <Link to="/sessions">
                    <Button variant="link" className="mt-2">Create your first session</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Emotion Timeline */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Emotion Timeline
            </h2>
            <EmotionTimeline data={timelineData} />
          </div>

          {/* AI Teaching Insights */}
          <TeachingInsightsPanel
            insights={insights}
            loading={insightsLoading}
            onGenerate={handleGenerateInsights}
            hasActiveSession={!!activeSession}
          />
        </div>

        {/* Right Column - Live Feed & Charts */}
        <div className="space-y-6">
          {/* Emotion Distribution */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Emotion Distribution
            </h2>
            <EmotionChart data={emotionDistribution} />
          </div>

          {/* Live Attendance */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">
                Session Attendance
              </h2>
              <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-engagement/10 text-engagement text-sm font-medium">
                <UserCheck className="h-4 w-4" />
                {attendance.length} present
              </div>
            </div>
            <AttendanceList 
              attendance={attendance.slice(0, 10)} 
              className="max-h-[300px] overflow-y-auto scrollbar-thin"
            />
          </div>

          {/* Live Emotion Feed */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Live Emotion Feed
            </h2>
            <LiveEmotionFeed 
              logs={emotionLogs} 
              maxItems={8}
              className="max-h-[400px]"
            />
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
