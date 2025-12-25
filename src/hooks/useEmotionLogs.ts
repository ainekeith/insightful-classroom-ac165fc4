import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { EmotionLog, Student, EmotionDistribution, Emotion } from '@/types/database';
import { toast } from 'sonner';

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
        .order('timestamp', { ascending: false });
      
      if (error) throw error;
      return data as (EmotionLog & { student: Student | null })[];
    },
    enabled: !!sessionId,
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
        () => {
          queryClient.invalidateQueries({ queryKey: ['emotion-logs', sessionId] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emotion-logs', sessionId] });
    },
    onError: (error) => {
      console.error('Failed to log emotion:', error.message);
    },
  });

  // Calculate emotion distribution
  const emotionDistribution: EmotionDistribution = emotionLogs.reduce(
    (acc, log) => {
      acc[log.emotion]++;
      return acc;
    },
    { engagement: 0, confusion: 0, boredom: 0, frustration: 0 }
  );

  // Calculate timeline data (grouped by minute)
  const timelineData = Object.values(
    emotionLogs.reduce((acc, log) => {
      const minute = new Date(log.timestamp).toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
      });
      
      if (!acc[minute]) {
        acc[minute] = {
          time: minute,
          engagement: 0,
          confusion: 0,
          boredom: 0,
          frustration: 0,
          total: 0,
        };
      }
      
      acc[minute][log.emotion]++;
      acc[minute].total++;
      
      return acc;
    }, {} as Record<string, any>)
  ).map((item: any) => ({
    time: item.time,
    engagement: item.total > 0 ? (item.engagement / item.total) * 100 : 0,
    confusion: item.total > 0 ? (item.confusion / item.total) * 100 : 0,
    boredom: item.total > 0 ? (item.boredom / item.total) * 100 : 0,
    frustration: item.total > 0 ? (item.frustration / item.total) * 100 : 0,
  })).reverse();

  return {
    emotionLogs,
    emotionDistribution,
    timelineData,
    isLoading,
    error,
    logEmotion,
  };
}
