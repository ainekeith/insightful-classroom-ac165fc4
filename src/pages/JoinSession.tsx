import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Video, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { storeGuestSession } from '@/features/live/guestSession';

export default function JoinSession() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'joining'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<{ id: string; name: string } | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [studentCode, setStudentCode] = useState('');

  useEffect(() => {
    if (authLoading) return;
    validateInvite();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteCode, user, authLoading]);

  const validateInvite = async () => {
    if (!inviteCode) {
      setStatus('invalid');
      return;
    }

    // Signed-in users (instructors/admins) resolve the invite directly.
    if (user) {
      const { data } = await supabase
        .from('session_invites')
        .select('id, session_id, expires_at')
        .eq('invite_code', inviteCode)
        .maybeSingle();

      if (!data || new Date(data.expires_at) < new Date()) {
        setStatus('invalid');
        return;
      }

      const { data: session } = await supabase
        .from('sessions')
        .select('id, session_name')
        .eq('id', data.session_id)
        .maybeSingle();

      if (!session) {
        setStatus('invalid');
        return;
      }

      setSessionInfo({ id: session.id, name: session.session_name });
      setStatus('valid');
      return;
    }

    // Guests: no account required, they just provide a name.
    setStatus('valid');
  };

  const joinAsMember = () => {
    if (!sessionInfo) return;
    setStatus('joining');
    navigate(`/live/${sessionInfo.id}`);
  };

  const joinAsGuest = async () => {
    if (displayName.trim().length < 2) {
      toast.error('Please enter your full name');
      return;
    }
    setStatus('joining');
    setErrorMsg(null);

    try {
      const { data, error } = await supabase.functions.invoke('guest-token', {
        body: {
          invite_code: inviteCode,
          display_name: displayName.trim(),
          student_code: studentCode.trim() || undefined,
        },
      });

      if (error || data?.error) {
        setErrorMsg(data?.error || 'Could not join this session');
        setStatus('valid');
        return;
      }

      storeGuestSession(data);
      toast.success('Joining live session...');
      navigate(`/live/guest/${data.session_id}`);
    } catch {
      setErrorMsg('Could not join this session');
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
      <div className="glass-card p-8 max-w-md w-full space-y-6">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Video className="h-8 w-8 text-primary" />
          </div>
        </div>
        <div className="text-center">
          <h2 className="text-xl font-semibold">You've been invited!</h2>
          <p className="text-muted-foreground mt-2">
            {user && sessionInfo ? (
              <>
                Join the live session: <strong>{sessionInfo.name}</strong>
              </>
            ) : (
              'Enter your name to join the live class — no account needed.'
            )}
          </p>
        </div>

        {!user && (
          <div className="space-y-3 text-left">
            <div className="space-y-1.5">
              <Label htmlFor="guest-name">Full name</Label>
              <Input
                id="guest-name"
                placeholder="Jane Doe"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guest-code">Student ID (optional)</Label>
              <Input
                id="guest-code"
                placeholder="e.g. STU-2024-001"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Helps us mark your attendance automatically.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{errorMsg}</div>
        )}

        <Button
          className="w-full"
          size="lg"
          onClick={user ? joinAsMember : joinAsGuest}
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
