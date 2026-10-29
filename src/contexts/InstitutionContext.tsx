import { createContext, Fragment, useContext, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export type InstitutionRole = 'admin' | 'instructor' | 'student';
interface Membership { id: string; name: string; role: InstitutionRole }
interface InstitutionState {
  institutions: Membership[]; active: Membership | null; loading: boolean;
  select: (id: string) => void; refresh: () => void; isAdmin: boolean; isStaff: boolean;
}
const InstitutionContext = createContext<InstitutionState | null>(null);

export function InstitutionProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const cache = useQueryClient();
  const [selection, setSelection] = useState<{ userId: string; id: string } | null>(null);
  const memberships = useQuery({
    queryKey: ['my-institutions', user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_institutions');
      if (error) throw error;
      return data as Membership[];
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const institutions = useMemo(() => memberships.data ?? [], [memberships.data]);
  let saved = '';
  try { saved = user ? localStorage.getItem(`scased_institution_${user.id}`) ?? '' : ''; } catch { /* optional preference */ }
  const selectedId = selection?.userId === user?.id ? selection?.id : saved;
  const active = institutions.find(item => item.id === selectedId) ?? institutions[0] ?? null;
  const select = (id: string) => {
    if (!user || !institutions.some(item => item.id === id)) return;
    void cache.cancelQueries();
    cache.removeQueries({ predicate: query => query.queryKey[0] !== 'my-institutions' });
    try { localStorage.setItem(`scased_institution_${user.id}`, id); } catch { /* optional preference */ }
    setSelection({ userId: user.id, id });
  };
  return <InstitutionContext.Provider value={{ institutions, active, select,
    loading: authLoading || (!!user && memberships.isLoading), refresh: () => { void memberships.refetch(); },
    isAdmin: active?.role === 'admin', isStaff: active?.role === 'admin' || active?.role === 'instructor',
  }}><Fragment key={`${user?.id ?? 'guest'}:${active?.id ?? 'none'}:${active?.role ?? 'pending'}`}>{children}</Fragment></InstitutionContext.Provider>;
}

export function useInstitution() {
  const context = useContext(InstitutionContext);
  if (!context) throw new Error('InstitutionProvider is required');
  return context;
}
