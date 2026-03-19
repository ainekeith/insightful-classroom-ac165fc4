import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface Classroom {
  id: string;
  name: string;
  department: string | null;
  building: string | null;
  room_number: string | null;
  capacity: number | null;
  created_at: string;
  updated_at: string;
}

export function useClassrooms() {
  const queryClient = useQueryClient();

  const { data: classrooms = [], isLoading } = useQuery({
    queryKey: ['classrooms'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('classrooms')
        .select('*')
        .order('name');
      if (error) throw error;
      return data as Classroom[];
    },
  });

  const createClassroom = useMutation({
    mutationFn: async (classroom: { name: string; department?: string; building?: string; room_number?: string; capacity?: number }) => {
      const { data, error } = await supabase.from('classrooms').insert(classroom).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      toast.success('Classroom created');
    },
    onError: (e) => toast.error(`Failed: ${e.message}`),
  });

  const deleteClassroom = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('classrooms').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classrooms'] });
      toast.success('Classroom deleted');
    },
    onError: (e) => toast.error(`Failed: ${e.message}`),
  });

  return { classrooms, isLoading, createClassroom, deleteClassroom };
}
