import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Prevent a subsequent login from inheriting the previous account's cached records. */
export function AuthCacheBoundary() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let identity: string | null | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (identity !== undefined && next !== identity) queryClient.clear();
      identity = next;
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);
  return null;
}
