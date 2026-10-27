import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { EmotionLog, Student, EmotionDistribution, Emotion } from '@/types/database';

interface EmotionSummary {
  distribution: EmotionDistribution;
  total: number;
  identifiedLearners: number;
  unknownObservations: number;
  timeline: { minute: string; engagement: number; confusion: number; boredom: number; frustration: number }[];
}
const FEED_LIMIT = 200;

export function useEmotionLogs(sessionId?: string) {
  const queryClient = useQueryClient();

  const { data: emotionLogs = [], isLoading, error } = useQuery({
    queryKey: ['emotion-logs', sessionId],
    queryFn: async () => {
      if (!sessionId) return [];
      
      const { data, error } = await supabase
        .from('emotion_logs')
        .select(`
          *,
          student:students(*)
        `)
        .eq('session_id', sessionId)
        .order('timestamp', { ascending: false })
        .limit(FEED_LIMIT);
      
      if (error) throw error;
      return data as (EmotionLog & { student: Student | null })[];
    },
    enabled: !!sessionId,
  });

  const summary = useQuery({
    queryKey: ['emotion-summary', sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('session_emotion_summary', { target: sessionId! });
      if (error) throw error;
      return data as unknown as EmotionSummary;
    },
    // Reconcile missed realtime events with bounded periodic refreshes.
    refetchInterval: 30_000,
  });

  // Set up realtime subscription
  useEffect(() => {
    if (!sessionId) return;

    const channel = supabase
      .channel(`emotions-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'emotion_logs',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as unknown as EmotionLog;
          queryClient.setQueryData<(EmotionLog & { student: Student | null })[]>(['emotion-logs', sessionId], prev => {
            if (!prev || prev.some(log => log.id === row.id)) return prev;
            return [{ ...row, student: null }, ...prev].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, FEED_LIMIT);
          });
          // Summaries refresh at most once per polling interval, not once per learner sample.
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, queryClient]);

  const logEmotion = useMutation({
    mutationFn: async ({ 
      sessionId, 
      studentId, 
      emotion, 
      confidence,
      faceImageUrl 
    }: { 
      sessionId: string; 
      studentId?: string | null; 
      emotion: Emotion;
      confidence: number;
      faceImageUrl?: string;
    }) => {
      const { data, error } = await supabase
        .from('emotion_logs')
        .insert({
          session_id: sessionId,
          student_id: studentId,
          emotion,
          confidence,
          face_image_url: faceImageUrl,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData<(EmotionLog & { student: Student | null })[]>(['emotion-logs', sessionId], prev => {
        if (!prev || prev.some(log => log.id === data.id)) return prev;
        return [{ ...data, student: null } as EmotionLog & { student: null }, ...prev].slice(0, FEED_LIMIT);
      });
      queryClient.invalidateQueries({ queryKey: ['emotion-summary', sessionId] });
    },
    onError: (error) => {
      console.error('Failed to log emotion:', error.message);
    },
  });

  const emotionDistribution = summary.data?.distribution ?? { engagement: 0, confusion: 0, boredom: 0, frustration: 0 };
  const timelineData = (summary.data?.timeline ?? []).map(({ minute, ...values }) => ({
    ...values, time: new Date(minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  }));

  return {
    emotionLogs,
    emotionDistribution,
    timelineData,
    totalObservations: summary.data?.total ?? 0,
    identifiedLearners: summary.data?.identifiedLearners ?? 0,
    unknownObservations: summary.data?.unknownObservations ?? 0,
    isLoading: isLoading || summary.isLoading,
    error: error || summary.error,
    logEmotion,
  };
}
