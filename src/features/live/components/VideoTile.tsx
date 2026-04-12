import { useRef, useEffect, useCallback } from 'react';
import { Track, Participant } from 'livekit-client';
import { cn } from '@/lib/utils';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import type { DetectionResult } from '../hooks/useLiveDetection';

interface VideoTileProps {
  participant: Participant;
  isActiveSpeaker: boolean;
  isLocal: boolean;
  className?: string;
  detection?: DetectionResult;
  onVideoRef?: (identity: string, el: HTMLVideoElement | null) => void;
}

const emotionColors: Record<string, string> = {
  engagement: 'bg-engagement text-white',
  confusion: 'bg-confusion text-white',
  boredom: 'bg-boredom text-white',
  frustration: 'bg-frustration text-white',
};

export function VideoTile({ participant, isActiveSpeaker, isLocal, className, detection, onVideoRef }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  // Report video ref to parent for detection
  const refCallback = useCallback(
    (el: HTMLVideoElement | null) => {
      (videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = el;
      onVideoRef?.(participant.identity, el);
    },
    [participant.identity, onVideoRef]
  );

  useEffect(() => {
    if (!videoRef.current) return;

    const cameraPublication = participant.getTrackPublication(Track.Source.Camera);
    const screenPublication = participant.getTrackPublication(Track.Source.ScreenShare);
    const publication = screenPublication?.isSubscribed ? screenPublication : cameraPublication;

    if (publication?.track) {
      publication.track.attach(videoRef.current);
    }

    return () => {
      if (publication?.track && videoRef.current) {
        publication.track.detach(videoRef.current);
      }
    };
  }, [participant, participant.isCameraEnabled, participant.isScreenShareEnabled]);

  // Cleanup ref on unmount
  useEffect(() => {
    return () => {
      onVideoRef?.(participant.identity, null);
    };
  }, [participant.identity, onVideoRef]);

  const metadata = participant.metadata ? JSON.parse(participant.metadata) : null;
  const role = metadata?.role ?? 'student';
  const displayName = participant.identity;

  return (
    <div
      className={cn(
        'relative rounded-xl overflow-hidden bg-muted aspect-video transition-all duration-300',
        isActiveSpeaker && 'ring-2 ring-primary shadow-[var(--shadow-glow)]',
        className
      )}
    >
      <video
        ref={refCallback}
        autoPlay
        playsInline
        muted={isLocal}
        className={cn(
          'w-full h-full object-cover',
          isLocal && 'transform scale-x-[-1]',
          !participant.isCameraEnabled && 'hidden'
        )}
      />

      {/* Camera off placeholder */}
      {!participant.isCameraEnabled && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-2xl font-semibold text-primary">
              {displayName.charAt(0).toUpperCase()}
            </span>
          </div>
        </div>
      )}

      {/* Emotion detection badge */}
      {detection?.emotion && (
        <div className="absolute top-2 left-2 flex items-center gap-1.5">
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide',
              emotionColors[detection.emotion] ?? 'bg-muted text-foreground'
            )}
          >
            {detection.emotion}
          </span>
          {detection.studentName && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/80 text-primary-foreground">
              {detection.studentName}
            </span>
          )}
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
