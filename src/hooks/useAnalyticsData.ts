import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useInstitution } from '@/contexts/InstitutionContext';

interface SessionStats {
  sessionId: string;
  sessionName: string;
  courseName: string | null;
  attendanceCount: number;
  totalStudents: number;
  engagementRate: number;
  confusionRate: number;
  boredomRate: number;
  frustrationRate: number;
  date: string;
}

interface CourseStats {
  courseName: string;
  sessionCount: number;
  avgAttendance: number;
  avgEngagement: number;
  avgConfusion: number;
  avgBoredom: number;
  avgFrustration: number;
}

interface AttendanceConsistency {
  studentId: string;
  studentName: string;
  sessionsAttended: number;
  totalSessions: number;
  consistencyRate: number;
}

export function useAnalyticsData() {
  const { active } = useInstitution();
  const [sessionStats, setSessionStats] = useState<SessionStats[]>([]);
  const [courseStats, setCourseStats] = useState<CourseStats[]>([]);
  const [attendanceConsistency, setAttendanceConsistency] = useState<AttendanceConsistency[]>([]);
  const [engagementTrend, setEngagementTrend] = useState<{ date: string; engagement: number; confusion: number; boredom: number; frustration: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAllData = useCallback(async () => {
    if (!active?.id) { setLoading(false); return; }
    setLoading(true);
    try {
      const [sessionsRes, studentsRes, attendanceRes, emotionsRes] = await Promise.all([
        supabase.from('sessions').select('*').eq('institution_id',active.id).eq('status', 'completed').order('created_at', { ascending: false }),
        supabase.from('students').select('id, first_name, last_name').eq('institution_id',active.id),
        supabase.from('attendance').select('session_id, student_id,sessions!inner(institution_id)').eq('sessions.institution_id',active.id),
        supabase.from('emotion_logs').select('session_id, emotion,sessions!inner(institution_id)').eq('sessions.institution_id',active.id),
      ]);

      const sessions = sessionsRes.data ?? [];
      const queryError = [sessionsRes.error, studentsRes.error, attendanceRes.error, emotionsRes.error].find(Boolean);
      if (queryError) throw queryError;
      const students = studentsRes.data ?? [];
      const allAttendance = attendanceRes.data ?? [];
      const allEmotions = emotionsRes.data ?? [];

      // Session-level stats
      const stats: SessionStats[] = sessions.map(s => {
        const sessionAttendance = allAttendance.filter(a => a.session_id === s.id);
        const sessionEmotions = allEmotions.filter(e => e.session_id === s.id);
        const total = sessionEmotions.length || 1;
        const engagement = sessionEmotions.filter(e => e.emotion === 'engagement').length;
        const confusion = sessionEmotions.filter(e => e.emotion === 'confusion').length;
        const boredom = sessionEmotions.filter(e => e.emotion === 'boredom').length;
        const frustration = sessionEmotions.filter(e => e.emotion === 'frustration').length;

        return {
          sessionId: s.id,
          sessionName: s.session_name,
          courseName: s.course_name,
          attendanceCount: sessionAttendance.length,
          totalStudents: students.length,
          engagementRate: Math.round((engagement / total) * 100),
          confusionRate: Math.round((confusion / total) * 100),
          boredomRate: Math.round((boredom / total) * 100),
          frustrationRate: Math.round((frustration / total) * 100),
          date: s.started_at ?? s.created_at,
        };
      });
      setSessionStats(stats);

      // Course-level stats
      const courseMap = new Map<string, SessionStats[]>();
      stats.forEach(s => {
        const name = s.courseName || 'Uncategorized';
        const arr = courseMap.get(name) ?? [];
        arr.push(s);
        courseMap.set(name, arr);
      });
      const courses: CourseStats[] = Array.from(courseMap.entries()).map(([name, items]) => ({
        courseName: name,
        sessionCount: items.length,
        avgAttendance: Math.round(items.reduce((sum, i) => sum + i.attendanceCount, 0) / items.length),
        avgEngagement: Math.round(items.reduce((sum, i) => sum + i.engagementRate, 0) / items.length),
        avgConfusion: Math.round(items.reduce((sum, i) => sum + i.confusionRate, 0) / items.length),
        avgBoredom: Math.round(items.reduce((sum, i) => sum + i.boredomRate, 0) / items.length),
        avgFrustration: Math.round(items.reduce((sum, i) => sum + i.frustrationRate, 0) / items.length),
      }));
      setCourseStats(courses);

      // Engagement trend (chronological)
      const trend = stats.slice().reverse().map(s => ({
        date: new Date(s.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        engagement: s.engagementRate,
        confusion: s.confusionRate,
        boredom: s.boredomRate,
        frustration: s.frustrationRate,
      }));
      setEngagementTrend(trend);

      // Attendance consistency per student
      const completedSessionIds = new Set(sessions.map(s => s.id));
      const totalCompletedSessions = sessions.length;
      const studentAttendanceMap = new Map<string, number>();
      allAttendance
        .filter(a => completedSessionIds.has(a.session_id))
        .forEach(a => {
          studentAttendanceMap.set(a.student_id, (studentAttendanceMap.get(a.student_id) ?? 0) + 1);
        });

      const consistency: AttendanceConsistency[] = students.map(s => {
        const attended = studentAttendanceMap.get(s.id) ?? 0;
        return {
          studentId: s.id,
          studentName: `${s.first_name} ${s.last_name}`,
          sessionsAttended: attended,
          totalSessions: totalCompletedSessions,
          consistencyRate: totalCompletedSessions > 0 ? Math.round((attended / totalCompletedSessions) * 100) : 0,
        };
      }).sort((a, b) => b.consistencyRate - a.consistencyRate);
      setAttendanceConsistency(consistency);
    } catch (err) {
      console.error('Failed to fetch analytics data:', err);
    } finally {
      setLoading(false);
    }
  },[active?.id]);
  useEffect(()=>{void fetchAllData();},[fetchAllData]);

  return { sessionStats, courseStats, attendanceConsistency, engagementTrend, loading };
}
