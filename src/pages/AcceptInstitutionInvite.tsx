import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export default function AcceptInstitutionInvite() {
  const { token } = useParams();
  const { user, loading } = useAuth();
  const { refresh } = useInstitution();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const redirect = `/institution/join/${token ?? ''}`;
  const accept = async () => {
    setBusy(true); setError('');
    const { error } = await supabase.rpc('accept_institution_invitation', { invite_token: token ?? '' });
    setBusy(false);
    if (error) { setError(error.message); return; }
    await cache.invalidateQueries(); refresh(); navigate('/');
  };
  return <main className="flex min-h-screen items-center justify-center p-6"><div className="glass-card max-w-lg space-y-4 p-8">
    <h1 className="text-2xl font-semibold">Join your institution</h1>
    <p>Accept using the verified email account invited by your administrator. Your institution assigns your role; this link does not create a meeting.</p>
    {loading ? <p>Loading account...</p> : !user ? <Button asChild><Link to={`/auth?redirect=${encodeURIComponent(redirect)}`}>Sign in or create an account</Link></Button> : <>
      <p>Signed in as {user.email}</p><Button disabled={busy} onClick={accept}>{busy ? 'Accepting...' : 'Accept invitation'}</Button>
    </>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div></main>;
}
