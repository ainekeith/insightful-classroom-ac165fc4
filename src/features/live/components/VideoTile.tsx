import { useRef, useEffect, useState } from 'react';
import { Track, Participant, ParticipantEvent } from 'livekit-client';
import { cn } from '@/lib/utils';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import type { Emotion } from '@/types/database';

const emotionMeta: Record<Emotion, { label: string; icon: string; className: string }> = {
  engagement: { label: 'Engaged', icon: '🎯', className: 'emotion-engagement' },
  confusion: { label: 'Confused', icon: '🤔', className: 'emotion-confusion' },
  boredom: { label: 'Bored', icon: '😴', className: 'emotion-boredom' },
  frustration: { label: 'Frustrated', icon: '😤', className: 'emotion-frustration' },
};

interface VideoTileProps {
  participant: Participant;
  isActiveSpeaker: boolean;
  isLocal: boolean;
  className?: string;
  /** Latest AI-detected emotion for this participant, if any. */
  emotion?: { emotion: Emotion; confidence: number } | null;
}

export function VideoTile({ participant, isActiveSpeaker, isLocal, className, emotion }: VideoTileProps) {

  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasVideo, setHasVideo] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null); // Future emotion detection overlay

  useEffect(() => {
    if (!videoRef.current) return;

    const element = videoRef.current;
    let attached: Track | undefined;
    const attach = () => {
      const screen = participant.getTrackPublication(Track.Source.ScreenShare);
      const camera = participant.getTrackPublication(Track.Source.Camera);
      const track = screen?.track && !screen.isMuted ? screen.track : camera?.track && !camera.isMuted ? camera.track : undefined;
      if (track !== attached) {
        attached?.detach(element);
        track?.attach(element);
        attached = track;
      }
      setHasVideo(!!track);
    };
    const events = [ParticipantEvent.TrackSubscribed, ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted, ParticipantEvent.TrackUnmuted,
      ParticipantEvent.LocalTrackPublished, ParticipantEvent.LocalTrackUnpublished] as const;
    events.forEach(event => participant.on(event, attach));
    attach();
    return () => {
      events.forEach(event => participant.off(event, attach));
      attached?.detach(element);
    };
  }, [participant, participant.isCameraEnabled, participant.isScreenShareEnabled]);

  let metadata: { role?: string; displayName?: string } | null = null;
  try { metadata = JSON.parse(participant.metadata || 'null'); } catch { /* Unknown metadata is not fatal. */ }
  const role = metadata?.role ?? 'student';
  const displayName = participant.name || metadata?.displayName || participant.identity;

  return (
    <div
      className={cn(
        'relative rounded-xl overflow-hidden bg-muted aspect-video transition-all duration-300',
        isActiveSpeaker && 'ring-2 ring-primary shadow-[var(--shadow-glow)]',
        className
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        data-local={isLocal}
        aria-label={`${displayName}${isLocal ? ' (You)' : ''} video`}
        className={cn(
          'w-full h-full object-cover',
          isLocal && !participant.isScreenShareEnabled && 'transform scale-x-[-1]',
          !hasVideo && 'hidden'
        )}
      />

      {/* Emotion detection overlay canvas (future use) */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ display: 'none' }}
      />

      {/* Latest detected emotion overlay */}
      {emotion && (
        <div
          className={cn(
            'absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur-sm',
            emotionMeta[emotion.emotion].className
          )}
        >
          <span>{emotionMeta[emotion.emotion].icon}</span>
          <span>{emotionMeta[emotion.emotion].label}</span>
          <span className="opacity-70">{Math.round(emotion.confidence * 100)}%</span>
        </div>
      )}

      {/* Camera off placeholder */}
      {!hasVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-2xl font-semibold text-primary">
              {displayName.charAt(0).toUpperCase()}
            </span>
          </div>
        </div>
      )}


      {/* Overlay info */}
      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-white truncate max-w-[120px]">
              {displayName}
              {isLocal && ' (You)'}
            </span>
            {role === 'host' && (
              <span className="text-[10px] bg-primary/80 text-primary-foreground px-1.5 py-0.5 rounded-full">
                Host
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {participant.isMicrophoneEnabled ? (
              <Mic className="h-3 w-3 text-white" />
            ) : (
              <MicOff className="h-3 w-3 text-destructive" />
            )}
            {participant.isCameraEnabled ? (
              <Video className="h-3 w-3 text-white" />
            ) : (
              <VideoOff className="h-3 w-3 text-destructive" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
