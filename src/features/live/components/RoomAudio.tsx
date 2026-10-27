import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, Track } from 'livekit-client';
import { Button } from '@/components/ui/button';

/** Subscribe independently of the video grid, including off-screen participants. */
export function RoomAudio({ room }: { room: Room | null }) {
  const container = useRef<HTMLDivElement>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!room || !container.current) return;
    const elements = new Map<Track, HTMLMediaElement>();
    const attach = (track: Track) => {
      if (track.kind !== Track.Kind.Audio || elements.has(track)) return;
      const element = track.attach();
      elements.set(track, element);
      container.current?.appendChild(element);
    };
    const detach = (track: Track) => {
      const element = elements.get(track);
      if (element) {
        track.detach(element);
        element.remove();
        elements.delete(track);
      }
    };
    const updatePlayback = () => setBlocked(!room.canPlaybackAudio);
    room.remoteParticipants.forEach((participant) => {
      participant.audioTrackPublications.forEach((publication) => {
        if (publication.track) attach(publication.track);
      });
    });
    room.on(RoomEvent.TrackSubscribed, attach);
    room.on(RoomEvent.TrackUnsubscribed, detach);
    room.on(RoomEvent.AudioPlaybackStatusChanged, updatePlayback);
    updatePlayback();
    return () => {
      room.off(RoomEvent.TrackSubscribed, attach);
      room.off(RoomEvent.TrackUnsubscribed, detach);
      room.off(RoomEvent.AudioPlaybackStatusChanged, updatePlayback);
      Array.from(elements.keys()).forEach(detach);
    };
  }, [room]);

  return <>
    <div ref={container} hidden />
    {blocked && <Button variant="outline" onClick={() => {
      void room?.startAudio().catch(() => setBlocked(true));
    }}>Enable classroom audio</Button>}
  </>;
}
