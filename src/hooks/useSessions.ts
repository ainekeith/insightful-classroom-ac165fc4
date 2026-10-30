import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Session } from '@/types/database';
import type { TablesInsert } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { useInstitution } from '@/contexts/InstitutionContext';
import { useAuth } from '@/hooks/useAuth';
import { buildSessionCreate, sessionCreationError } from '@/lib/sessionCreate';

export function useSessions() {
  const queryClient = useQueryClient();
  const { active } = useInstitution();
  const { user } = useAuth();

  const { data: sessions = [], isLoading, error } = useQuery({
    queryKey: ['sessions', active?.id, active?.role], enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sessions')
        .select('*')
        .eq('institution_id', active!.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Session[];
    },
  });

  const activeSession = sessions.find(s => s.status === 'active');

  const createSession = useMutation({
    mutationFn: async (session: TablesInsert<'sessions'>) => {
      const payload = buildSessionCreate(session, { institutionId: active?.id, userId: user?.id, role: active?.role });
      const { data, error } = await supabase
        .from('sessions')
        .insert(payload)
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
      toast.error(sessionCreationError(error));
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
      const { data: room, error: roomError } = await supabase.from('live_rooms')
        .select('id').eq('session_id', id).maybeSingle();
      if (roomError) throw roomError;
      if (room) {
        const { data, error } = await supabase.functions.invoke('end-class', { body: { room_id: room.id } });
        if (error || data?.error) throw error || new Error(data.error);
        return data;
      }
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
