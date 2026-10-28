import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Student } from '@/types/database';
import type { TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { useInstitution } from '@/contexts/InstitutionContext';

export function useStudents() {
  const queryClient = useQueryClient();
  const { active, isStaff } = useInstitution();

  const { data: students = [], isLoading, error } = useQuery({
    queryKey: ['students', active?.id, active?.role], enabled: !!active && isStaff,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('students')
        .select('*,biometric_preferences(allowed)')
        .eq('institution_id', active!.id)
        .order('last_name', { ascending: true });
      
      if (error) throw error;
      return data.map(row => ({ ...row, face_embedding: row.biometric_preferences?.allowed ? row.face_embedding : null,
        face_image_url: row.biometric_preferences?.allowed ? row.face_image_url : null })) as Student[];
    },
  });

  const createStudent = useMutation({
    mutationFn: async (student: TablesInsert<'students'>) => {
      const { data, error } = await supabase
        .from('students')
        .insert({ ...student, institution_id: active?.id })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Student registered successfully');
    },
    onError: (error) => {
      toast.error(`Failed to register student: ${error.message}`);
    },
  });

  const updateStudent = useMutation({
    mutationFn: async ({ id, ...updates }: TablesUpdate<'students'> & { id: string }) => {
      const { data, error } = await supabase
        .from('students')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Student updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update student: ${error.message}`);
    },
  });

  const deleteStudent = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Student removed successfully');
    },
    onError: (error) => {
      toast.error(`Failed to remove student: ${error.message}`);
    },
  });

  return {
    students,
    isLoading,
    error,
    createStudent,
    updateStudent,
    deleteStudent,
  };
}
