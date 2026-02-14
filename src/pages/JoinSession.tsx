import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Loader2, Video, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function JoinSession() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'joining'>('loading');
  const [sessionInfo, setSessionInfo] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      // Redirect to auth with return URL
      navigate(`/auth?redirect=/join/${inviteCode}`);
      return;
    }
    validateInvite();
  }, [inviteCode, user, authLoading]);

  const validateInvite = async () => {
    if (!inviteCode) { setStatus('invalid'); return; }

    const { data, error } = await (supabase
      .from('session_invites' as any)
      .select('id, session_id, expires_at, used_at')
      .eq('invite_code', inviteCode)
      .maybeSingle() as any);

    if (error || !data) {
      setStatus('invalid');
      return;
    }

    if (new Date(data.expires_at) < new Date()) {
      setStatus('invalid');
      return;
    }

    // Get session info
    const { data: session } = await supabase
      .from('sessions')
      .select('id, session_name')
      .eq('id', data.session_id)
      .single();

    if (!session) {
      setStatus('invalid');
      return;
    }

    setSessionInfo({ id: session.id, name: session.session_name });
    setStatus('valid');
  };

  const joinSession = async () => {
    if (!sessionInfo || !inviteCode) return;
    setStatus('joining');

    try {
      // Mark invite as used
      await (supabase
        .from('session_invites' as any)
        .update({ used_at: new Date().toISOString() } as any)
        .eq('invite_code', inviteCode) as any);

      toast.success('Joining session...');
      navigate(`/live/${sessionInfo.id}`);
    } catch {
      toast.error('Failed to join session');
      setStatus('valid');
    }
  };

  if (authLoading || status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (status === 'invalid') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="h-16 w-16 text-destructive mx-auto" />
          <h2 className="text-xl font-semibold">Invalid or Expired Invite</h2>
          <p className="text-muted-foreground">
            This invite link is no longer valid. Please ask the host for a new one.
          </p>
          <Button onClick={() => navigate('/')}>Go Home</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="glass-card p-8 max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Video className="h-8 w-8 text-primary" />
          </div>
        </div>
        <div>
          <h2 className="text-xl font-semibold">You've been invited!</h2>
          <p className="text-muted-foreground mt-2">
            Join the live session: <strong>{sessionInfo?.name}</strong>
          </p>
        </div>
        <Button
          className="w-full"
          size="lg"
          onClick={joinSession}
          disabled={status === 'joining'}
        >
          {status === 'joining' ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Joining...
            </>
          ) : (
            <>
              <CheckCircle className="h-4 w-4 mr-2" />
              Join Session
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
