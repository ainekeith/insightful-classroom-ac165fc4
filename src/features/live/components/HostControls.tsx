import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  PhoneOff,
  Monitor,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorOff,
} from 'lucide-react';
import { Room } from 'livekit-client';
import { useState } from 'react';
import { functionErrorMessage } from '@/lib/functionError';

interface HostControlsProps {
  room: Room | null;
  roomId: string | null;
  isHost: boolean;
  isCameraEnabled: boolean;
  isMicEnabled: boolean;
  isScreenSharing: boolean;
  onToggleCamera: () => Promise<void>;
  onToggleMic: () => Promise<void>;
  onToggleScreenShare: () => Promise<void>;
  onEndSession: () => Promise<void>;
}

export function HostControls({
  room,
  roomId,
  isHost,
  isCameraEnabled,
  isMicEnabled,
  isScreenSharing,
  onToggleCamera,
  onToggleMic,
  onToggleScreenShare,
  onEndSession,
}: HostControlsProps) {
  const [busy, setBusy] = useState(false);
  const changeDevice = async (action: () => Promise<void>, message: string) => {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch { toast.error(message); }
    finally { setBusy(false); }
  };
  const handleEndSession = async () => {
    if (!roomId || busy) return;
    setBusy(true);

    try {
      const { data, error } = await supabase.functions.invoke('end-class', {
        body: { room_id: roomId },
      });

      if (error || data?.error) {
        toast.error(data?.error || await functionErrorMessage(error, 'Could not end session'));
        return;
      }

      await onEndSession();
      toast.success('Session ended');
    } catch {
      toast.error('Failed to end session');
    } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 p-4 bg-card/80 border-t border-border">
      <Button
        variant={isMicEnabled ? 'outline' : 'destructive'}
        size="icon"
        onClick={() => changeDevice(onToggleMic, 'Could not change the microphone. Check browser permissions and your selected device.')}
        disabled={busy || !room}
        aria-label={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
        aria-pressed={isMicEnabled}
        title={isMicEnabled ? 'Mute' : 'Unmute'}
      >
        {isMicEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      </Button>

      <Button
        variant={isCameraEnabled ? 'outline' : 'destructive'}
        size="icon"
        onClick={() => changeDevice(onToggleCamera, 'Could not change the camera. Check browser permissions and your selected device.')}
        disabled={busy || !room}
        aria-label={isCameraEnabled ? 'Turn off camera' : 'Turn on camera'}
        aria-pressed={isCameraEnabled}
        title={isCameraEnabled ? 'Turn off camera' : 'Turn on camera'}
      >
        {isCameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
      </Button>

      <Button
        variant={isScreenSharing ? 'default' : 'outline'}
        size="icon"
        onClick={() => changeDevice(onToggleScreenShare, 'Screen sharing did not start or was cancelled. You can try again.')}
        disabled={busy || !room}
        aria-label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
        aria-pressed={isScreenSharing}
        title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
      >
        {isScreenSharing ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
      </Button>

      {isHost && (
        <Button
          variant="destructive"
          size="icon"
          onClick={handleEndSession}
          disabled={busy || !roomId}
          aria-label="End session for everyone"
          title="End session for all"
          className="ml-4"
        >
          <PhoneOff className="h-4 w-4" />
        </Button>
      )}

      <Button
        variant="destructive"
        size="icon"
        onClick={onEndSession}
        aria-label="Leave session"
        title="Leave session"
        className="ml-4"
      >
        <PhoneOff className="h-4 w-4" />
      </Button>
    </div>
  );
}
