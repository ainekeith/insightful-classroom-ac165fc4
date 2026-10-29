import { Users, Mic, MicOff, Video, VideoOff, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ParticipantInfo {
  identity: string;
  name: string;
  sid: string;
  isSpeaking: boolean;
  isCameraEnabled: boolean;
  isMicrophoneEnabled: boolean;
  isLocal: boolean;
  metadata: { userId?: string; role?: string } | null;
}

interface ParticipantSidebarProps {
  participants: ParticipantInfo[];
  activeSpeaker: string | null;
}

export function ParticipantSidebar({ participants, activeSpeaker }: ParticipantSidebarProps) {
  return (
    <div className="w-60 border-l border-border bg-card/50 flex flex-col">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Participants</h3>
          <span className="text-xs text-muted-foreground">({participants.length})</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin">
        {participants.map((p) => (
          <div
            key={p.sid}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
              activeSpeaker === p.identity && 'bg-primary/10'
            )}
          >
            <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center shrink-0">
              <span className="text-xs font-medium">
                {p.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-sm truncate">
                  {p.name}
                  {p.isLocal && ' (You)'}
                </span>
                {p.metadata?.role === 'host' && (
                  <Crown className="h-3 w-3 text-primary shrink-0" />
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {p.isMicrophoneEnabled ? (
                <Mic className="h-3 w-3 text-muted-foreground" />
              ) : (
                <MicOff className="h-3 w-3 text-destructive" />
              )}
              {p.isCameraEnabled ? (
                <Video className="h-3 w-3 text-muted-foreground" />
              ) : (
                <VideoOff className="h-3 w-3 text-destructive" />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
