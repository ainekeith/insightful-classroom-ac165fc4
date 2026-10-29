import { useState, useEffect, useCallback } from 'react';
import { Room, RoomEvent, RemoteParticipant, LocalParticipant, Participant } from 'livekit-client';

interface ParticipantInfo {
  identity: string;
  name: string;
  sid: string;
  isSpeaking: boolean;
  isCameraEnabled: boolean;
  isMicrophoneEnabled: boolean;
  isScreenShareEnabled: boolean;
  isLocal: boolean;
  metadata: { userId?: string; role?: string } | null;
}

function parseMetadata(metadata?: string): { userId?: string; role?: string } | null {
  if (!metadata) return null;
  try {
    return JSON.parse(metadata);
  } catch {
    return null;
  }
}

function participantToInfo(p: Participant, isLocal: boolean): ParticipantInfo {
  return {
    identity: p.identity,
    name: p.name || (isLocal ? 'You' : 'Participant'),
    sid: p.sid,
    isSpeaking: p.isSpeaking,
    isCameraEnabled: p.isCameraEnabled,
    isMicrophoneEnabled: p.isMicrophoneEnabled,
    isScreenShareEnabled: p.isScreenShareEnabled,
    isLocal,
    metadata: parseMetadata(p.metadata),
  };
}

export function useParticipants(room: Room | null) {
  const [participants, setParticipants] = useState<ParticipantInfo[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);

  const updateParticipants = useCallback(() => {
    if (!room) {
      setParticipants([]);
      return;
    }

    const all: ParticipantInfo[] = [];
    all.push(participantToInfo(room.localParticipant, true));

    room.remoteParticipants.forEach((p) => {
      all.push(participantToInfo(p, false));
    });

    setParticipants(all);
  }, [room]);

  useEffect(() => {
    if (!room) { setParticipants([]); setActiveSpeaker(null); return; }

    updateParticipants();

    const events = [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.ParticipantNameChanged,
      RoomEvent.ParticipantMetadataChanged,
    ];

    const handler = () => updateParticipants();
    events.forEach((event) => room.on(event, handler));

    const onActiveSpeakers = (speakers: Participant[]) => {
      setActiveSpeaker(speakers[0]?.identity ?? null);
      updateParticipants();
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers);

    return () => {
      events.forEach((event) => room.off(event, handler));
      room.off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers);
    };
  }, [room, updateParticipants]);

  const isHost = useCallback(
    (identity?: string) => {
      const target = identity
        ? participants.find((p) => p.identity === identity)
        : participants.find((p) => p.isLocal);
      return target?.metadata?.role === 'host';
    },
    [participants]
  );

  const localParticipant = participants.find((p) => p.isLocal) ?? null;
  const remoteParticipants = participants.filter((p) => !p.isLocal);

  return {
    participants,
    localParticipant,
    remoteParticipants,
    activeSpeaker,
    isHost,
    participantCount: participants.length,
  };
}
