import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Video, AlertCircle, CheckCircle, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { storeGuestSession } from '@/features/live/guestSession';

interface InviteInfo {
  session_id: string;
  session_name: string;
  course_name: string | null;
  instructor_name: string | null;
  session_status: string;
  livekit_configured: boolean;
}

export default function JoinSession() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'joining'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [studentCode, setStudentCode] = useState('');

  useEffect(() => {
    if (authLoading) return;
    validateInvite();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteCode, authLoading]);

  const validateInvite = async () => {
    setStatus('loading');
    setErrorMsg(null);
    setDiagnostic(null);

    if (!inviteCode) {
      setStatus('invalid');
      setErrorMsg('This link is missing its invite code.');
      setDiagnostic('code: missing_invite_code');
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('guest-token', {
        body: { action: 'validate', invite_code: inviteCode },
      });

      if (error && !data) {
        setStatus('invalid');
        setErrorMsg('We could not reach the classroom service.');
        setDiagnostic(`network: ${error.message}`);
        return;
      }

      if (data?.error) {
        setStatus('invalid');
        setErrorMsg(data.error);
        setDiagnostic(`code: ${data.code ?? 'unknown'}${data.details ? ` · ${data.details}` : ''}`);
        return;
      }

      setInvite({
        session_id: data.session_id,
        session_name: data.session_name,
        course_name: data.course_name,
        instructor_name: data.instructor_name,
        session_status: data.session_status,
        livekit_configured: data.livekit_configured,
      });
      if (!data.livekit_configured) {
        setDiagnostic('Live video is not configured on the server (code: livekit_not_configured).');
      }
      setStatus('valid');
    } catch (err) {
      setStatus('invalid');
      setErrorMsg('We could not verify this invite link.');
      setDiagnostic(`exception: ${String(err)}`);
    }
  };

  const joinAsMember = () => {
    if (!invite) return;
    setStatus('joining');
    navigate(`/live/${invite.session_id}`);
  };

  const joinAsGuest = async () => {
    if (displayName.trim().length < 2) {
      toast.error('Please enter your full name');
      return;
    }
    setStatus('joining');
    setErrorMsg(null);
    setDiagnostic(null);

    try {
      const { data, error } = await supabase.functions.invoke('guest-token', {
        body: {
          invite_code: inviteCode,
          display_name: displayName.trim(),
          student_code: studentCode.trim() || undefined,
        },
      });

      if ((error && !data) || data?.error) {
        setErrorMsg(data?.error || 'Could not join this session');
        setDiagnostic(
          data?.code
            ? `code: ${data.code}${data.details ? ` · ${data.details}` : ''}`
            : `network: ${error?.message ?? 'unknown'}`
        );
        setStatus('valid');
        return;
      }

      storeGuestSession(data);
      if (data.attendance_status === 'pending_review') {
        toast.info('Joined — your attendance will be confirmed by your instructor.');
      } else {
        toast.success(`Attendance marked for ${data.matched_student}`);
      }
      navigate(`/live/guest/${data.session_id}`);
    } catch (err) {
      setErrorMsg('Could not join this session');
      setDiagnostic(`exception: ${String(err)}`);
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
          <h2 className="text-xl font-semibold">Can't open this invite</h2>
          <p className="text-muted-foreground">
            {errorMsg ?? 'This invite link is no longer valid. Please ask the host for a new one.'}
          </p>
          {diagnostic && (
            <p className="text-xs text-muted-foreground font-mono break-all bg-secondary/50 rounded-md p-2">
              {diagnostic}
            </p>
          )}
          <div className="flex gap-2 justify-center">
            <Button variant="outline" onClick={validateInvite}>
              Try again
            </Button>
            <Button onClick={() => navigate('/')}>Go Home</Button>
          </div>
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
            Join the live class: <strong>{invite?.session_name}</strong>
            {invite?.instructor_name ? ` with ${invite.instructor_name}` : ''}
          </p>
          {invite?.session_status !== 'active' && (
            <p className="text-xs text-muted-foreground mt-2">
              The instructor hasn't started this class yet — you can still join and wait.
            </p>
          )}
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
                Helps us mark your attendance automatically. Without it, your instructor confirms
                you manually.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{errorMsg}</div>
        )}
        {diagnostic && (
          <div className="p-3 rounded-lg bg-secondary/60 text-xs font-mono text-muted-foreground flex gap-2 break-all">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{diagnostic}</span>
          </div>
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
