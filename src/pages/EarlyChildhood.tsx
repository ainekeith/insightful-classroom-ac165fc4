import { MainLayout } from '@/components/layout/MainLayout';
import { AttentionGauge } from '@/components/early-childhood/AttentionGauge';
import { ECEngagementTimeline } from '@/components/early-childhood/EngagementTimeline';
import { ClassroomOverview } from '@/components/early-childhood/ClassroomOverview';
import { useSessions } from '@/hooks/useSessions';
import { useStudents } from '@/hooks/useStudents';
import { useAttendance } from '@/hooks/useAttendance';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { Baby, Sparkles, AlertTriangle } from 'lucide-react';
import { useMemo } from 'react';

export default function EarlyChildhood() {
  const { activeSession } = useSessions();
  const { students } = useStudents();
  const { attendance } = useAttendance(activeSession?.id);
  const { emotionLogs, emotionDistribution, timelineData } = useEmotionLogs(activeSession?.id);

  // Calculate simplified attention level from emotion distribution
  const totalEmotions = Object.values(emotionDistribution).reduce((a, b) => a + b, 0);
  const attentionLevel = totalEmotions > 0
    ? Math.round((emotionDistribution.engagement / totalEmotions) * 100)
    : 0;

  // Attention loss = confusion + boredom + frustration percentage
  const attentionLossLevel = totalEmotions > 0
    ? Math.round(((emotionDistribution.confusion + emotionDistribution.boredom + emotionDistribution.frustration) / totalEmotions) * 100)
    : 0;

  // Convert timeline data to simplified attention format
  const attentionTimeline = useMemo(() => {
    return timelineData.map(point => ({
      time: point.time,
      attention: Math.round(point.engagement),
      engagement: Math.round(point.engagement),
    }));
  }, [timelineData]);

  // Count students needing attention
  const needsAttentionCount = useMemo(() => {
    const studentEmotions = new Map<string, { engaged: number; total: number }>();
    emotionLogs.forEach(log => {
      if (!log.student_id) return;
      const existing = studentEmotions.get(log.student_id) || { engaged: 0, total: 0 };
      existing.total++;
      if (log.emotion === 'engagement') existing.engaged++;
      studentEmotions.set(log.student_id, existing);
    });
    let count = 0;
    studentEmotions.forEach(v => {
      if (v.total > 0 && (v.engaged / v.total) < 0.4) count++;
    });
    return count;
  }, [emotionLogs]);

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
            <Baby className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Early Childhood Mode</h1>
            <p className="text-muted-foreground mt-0.5">
              {activeSession 
                ? `Monitoring: ${activeSession.session_name}`
                : 'Simplified engagement tracking for younger learners'
              }
            </p>
          </div>
        </div>
      </header>

      {!activeSession ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
          <span className="text-6xl mb-4">🧒</span>
          <h2 className="text-xl font-semibold text-foreground mb-2">No Active Session</h2>
          <p className="text-muted-foreground max-w-md">
            Start a learning session to begin tracking attention and engagement levels for your classroom.
          </p>
        </div>
      ) : (
        <>
          {/* Simplified Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <AttentionGauge
              level={attentionLevel}
              label="Class Attention"
            />
            <AttentionGauge
              level={100 - attentionLossLevel}
              label="Focus Level"
            />
            <div className="glass-card p-5 text-center space-y-4">
              <p className="text-sm font-medium text-muted-foreground">Quick Summary</p>
              <div className="space-y-3">
                <div className="flex items-center justify-between px-2">
                  <span className="text-sm text-muted-foreground">👧 Present</span>
                  <span className="text-lg font-bold text-foreground">{attendance.length}</span>
                </div>
                <div className="flex items-center justify-between px-2">
                  <span className="text-sm text-muted-foreground">🌟 Engaged</span>
                  <span className="text-lg font-bold text-engagement">{emotionDistribution.engagement}</span>
                </div>
                <div className="flex items-center justify-between px-2">
                  <span className="text-sm text-muted-foreground">😕 Confused</span>
                  <span className="text-lg font-bold text-confusion">{emotionDistribution.confusion}</span>
                </div>
                <div className="flex items-center justify-between px-2">
                  <span className="text-sm text-muted-foreground">😴 Bored</span>
                  <span className="text-lg font-bold text-boredom">{emotionDistribution.boredom}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Alert for attention loss */}
          {needsAttentionCount > 0 && (
            <div className="mb-6 p-4 rounded-lg bg-frustration/10 border border-frustration/20 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-frustration shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {needsAttentionCount} learner{needsAttentionCount > 1 ? 's' : ''} may need attention
                </p>
                <p className="text-xs text-muted-foreground">
                  Attention levels are below 40% — consider an interactive activity
                </p>
              </div>
              <Sparkles className="h-5 w-5 text-frustration shrink-0 ml-auto" />
            </div>
          )}

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Engagement Timeline */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                📈 Attention Over Time
              </h2>
              <ECEngagementTimeline data={attentionTimeline} />
            </div>

            {/* Classroom Overview */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                👶 Learner Overview
              </h2>
              <ClassroomOverview
                logs={emotionLogs}
                studentCount={students.length}
                presentCount={attendance.length}
              />
            </div>
          </div>
        </>
      )}
    </MainLayout>
  );
}
