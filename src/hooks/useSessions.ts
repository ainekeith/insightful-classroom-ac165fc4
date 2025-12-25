import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Session } from '@/types/database';
import { toast } from 'sonner';

export function useSessions() {
  const queryClient = useQueryClient();

  const { data: sessions = [], isLoading, error } = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sessions')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Session[];
    },
  });

  const activeSession = sessions.find(s => s.status === 'active');

  const createSession = useMutation({
    mutationFn: async (session: Omit<Session, 'id' | 'created_at' | 'status' | 'started_at' | 'ended_at'>) => {
      const { data, error } = await supabase
        .from('sessions')
        .insert(session)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Session created successfully');
    },
    onError: (error) => {
      toast.error(`Failed to create session: ${error.message}`);
    },
  });

  const startSession = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('sessions')
        .update({ 
          status: 'active' as const, 
          started_at: new Date().toISOString() 
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Session started');
    },
    onError: (error) => {
      toast.error(`Failed to start session: ${error.message}`);
    },
  });

  const endSession = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('sessions')
        .update({ 
          status: 'completed' as const, 
          ended_at: new Date().toISOString() 
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Session ended');
    },
    onError: (error) => {
      toast.error(`Failed to end session: ${error.message}`);
    },
  });

  const deleteSession = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sessions')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.success('Session deleted');
    },
    onError: (error) => {
      toast.error(`Failed to delete session: ${error.message}`);
    },
  });

  return {
    sessions,
    activeSession,
    isLoading,
    error,
    createSession,
    startSession,
    endSession,
    deleteSession,
  };
}
