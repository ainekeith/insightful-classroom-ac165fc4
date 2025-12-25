import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Attendance, Student } from '@/types/database';
import { toast } from 'sonner';

export function useAttendance(sessionId?: string) {
  const queryClient = useQueryClient();

  const { data: attendance = [], isLoading, error } = useQuery({
    queryKey: ['attendance', sessionId],
    queryFn: async () => {
      if (!sessionId) return [];
      
      const { data, error } = await supabase
        .from('attendance')
        .select(`
          *,
          student:students(*)
        `)
        .eq('session_id', sessionId)
        .order('marked_at', { ascending: false });
      
      if (error) throw error;
      return data as (Attendance & { student: Student })[];
    },
    enabled: !!sessionId,
  });

  // Set up realtime subscription
  useEffect(() => {
    if (!sessionId) return;

    const channel = supabase
      .channel(`attendance-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['attendance', sessionId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, queryClient]);

  const markAttendance = useMutation({
    mutationFn: async ({ 
      sessionId, 
      studentId, 
      confidenceScore 
    }: { 
      sessionId: string; 
      studentId: string; 
      confidenceScore?: number 
    }) => {
      const { data, error } = await supabase
        .from('attendance')
        .insert({
          session_id: sessionId,
          student_id: studentId,
          confidence_score: confidenceScore,
        })
        .select()
        .single();
      
      if (error) {
        // Check if it's a unique constraint violation (already marked)
        if (error.code === '23505') {
          return null; // Already marked, silently ignore
        }
        throw error;
      }
      return data;
    },
    onSuccess: (data) => {
      if (data) {
        queryClient.invalidateQueries({ queryKey: ['attendance', sessionId] });
      }
    },
    onError: (error) => {
      toast.error(`Failed to mark attendance: ${error.message}`);
    },
  });

  return {
    attendance,
    isLoading,
    error,
    markAttendance,
  };
}
