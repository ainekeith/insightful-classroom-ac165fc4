import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { AlertTriangle, Copy, Link2, Mail, Share2 } from 'lucide-react';
import { getPublicBaseUrl, isPrivateOrigin } from '@/lib/publicAppUrl';

interface InviteDialogProps {
  sessionId: string;
  sessionName: string;
}

export function InviteDialog({ sessionId, sessionName }: InviteDialogProps) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Preview/sandbox origins are only reachable by the project owner, so links
  // shared from there will 404 for students until the app is published.
  const origin = getPublicBaseUrl();
  const isPreviewOrigin = isPrivateOrigin(origin);

  const createInvite = async (targetEmail?: string) => {
    if (!user) return;
    setIsCreating(true);

    try {
      const { data, error } = await supabase
        .from('session_invites')
        .insert({
          session_id: sessionId,
          created_by: user.id,
          invited_email: targetEmail || null,
        })
        .select('invite_code')
        .single();

      if (error) throw error;

      const link = `${origin}/join/${data.invite_code}`;
      setInviteLink(link);
      toast.success('Invite link created!');
    } catch (err) {
      toast.error(`Failed to create invite: ${err instanceof Error ? err.message : 'Please try again'}`);
    } finally {
      setIsCreating(false);
    }
  };

  const copyLink = async () => {
    if (inviteLink) {
      try { await navigator.clipboard.writeText(inviteLink);toast.success('Link copied to clipboard!'); }
      catch {toast.error('Copy the meeting address from the link field.');}
    }
  };

  const handleEmailInvite = async () => {
    if (!email.trim()) return;
    await createInvite(email.trim());
    setEmail('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) setInviteLink(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Share2 className="h-4 w-4" />
          Invite
        </Button>
      </DialogTrigger>
      <DialogContent className="glass-card border-border">
        <DialogHeader>
          <DialogTitle>Invite to Session</DialogTitle>
          <DialogDescription>
            Share an invite link for "{sessionName}"
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {isPreviewOrigin && (
            <div className="flex gap-3 rounded-lg border border-frustration/40 bg-frustration/10 p-3 text-frustration">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Preview links cannot be shared with students</p>
                <p className="text-xs leading-relaxed">
                  This preview is private and will show a 404 to other people. Publish SCASED,
                  open the published app, then generate a new invite link there.
                </p>
              </div>
            </div>
          )}

          {/* Generate general link */}
          <div className="space-y-2">
            <Label>General Invite Link</Label>
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => createInvite()}
              disabled={isCreating}
            >
              <Link2 className="h-4 w-4" />
              {isCreating ? 'Creating...' : 'Generate Link'}
            </Button>
          </div>

          {/* Email-specific invite */}
          <div className="space-y-2">
            <Label>Create link with an email reference</Label>
            <p className="text-xs text-muted-foreground">Creates a link for you to send. No email is sent automatically.</p>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button onClick={handleEmailInvite} disabled={isCreating || !email.trim()}>
                <Mail className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Show generated link */}
          {inviteLink && (
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 space-y-2">
              <p className="text-sm font-medium text-primary">Invite Link Ready!</p>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={inviteLink}
                  className="text-xs"
                />
                <Button variant="outline" size="icon" onClick={copyLink}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {isPreviewOrigin
                  ? 'For testing in this preview only. Do not send this link to students.'
                  : 'Share this link with participants. It expires in 7 days.'}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
