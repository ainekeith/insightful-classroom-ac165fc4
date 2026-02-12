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

interface HostControlsProps {
  room: Room | null;
  roomId: string | null;
  isHost: boolean;
  isCameraEnabled: boolean;
  isMicEnabled: boolean;
  isScreenSharing: boolean;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onToggleScreenShare: () => void;
  onEndSession: () => void;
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
  const handleEndSession = async () => {
    if (!roomId) return;

    try {
      const { error } = await supabase.functions.invoke('livekit-recording', {
        body: { action: 'stop', room_id: roomId },
      });

      if (error) {
        toast.error('Failed to end session');
        return;
      }

      onEndSession();
      toast.success('Session ended');
    } catch {
      toast.error('Failed to end session');
    }
  };

  return (
    <div className="flex items-center justify-center gap-3 p-4 bg-card/80 border-t border-border">
      <Button
        variant={isMicEnabled ? 'outline' : 'destructive'}
        size="icon"
        onClick={onToggleMic}
        title={isMicEnabled ? 'Mute' : 'Unmute'}
      >
        {isMicEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      </Button>

      <Button
        variant={isCameraEnabled ? 'outline' : 'destructive'}
        size="icon"
        onClick={onToggleCamera}
        title={isCameraEnabled ? 'Turn off camera' : 'Turn on camera'}
      >
        {isCameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
      </Button>

      <Button
        variant={isScreenSharing ? 'default' : 'outline'}
        size="icon"
        onClick={onToggleScreenShare}
        title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
      >
        {isScreenSharing ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
      </Button>

      {isHost && (
        <Button
          variant="destructive"
          size="icon"
          onClick={handleEndSession}
          title="End session for all"
          className="ml-4"
        >
          <PhoneOff className="h-4 w-4" />
        </Button>
      )}

      {!isHost && (
        <Button
          variant="destructive"
          size="icon"
          onClick={onEndSession}
          title="Leave session"
          className="ml-4"
        >
          <PhoneOff className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
