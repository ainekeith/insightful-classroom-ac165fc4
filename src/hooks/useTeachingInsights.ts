import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface TeachingInsight {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  type: 'warning' | 'suggestion' | 'positive';
}

interface SessionData {
  sessionId: string;
  sessionName: string;
  courseName: string | null;
  attendanceCount: number;
  totalStudents: number;
  emotionBreakdown: { engagement: number; confusion: number; boredom: number; frustration: number };
  duration: string | null;
}

export function useTeachingInsights() {
  const [insights, setInsights] = useState<TeachingInsight[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchInsights = useCallback(async (sessionData: SessionData) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('teaching-insights', {
        body: { session_id: sessionData.sessionId },
      });

      if (error) throw error;

      if (data?.error) {
        toast.error(data.error);
        return;
      }

      setInsights(data?.insights ?? []);
    } catch (err) {
      console.error('Failed to fetch teaching insights:', err);
      toast.error('Failed to generate teaching insights');
    } finally {
      setLoading(false);
    }
  }, []);

  return { insights, loading, fetchInsights };
}
