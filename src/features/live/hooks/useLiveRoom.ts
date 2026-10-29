import { useState, useCallback, useRef, useEffect } from 'react';
import { Room, RoomEvent, ConnectionState } from 'livekit-client';
import { supabase } from '@/integrations/supabase/client';
import type { LiveRoomToken } from '../types';
import { toast } from 'sonner';
import { functionErrorMessage } from '@/lib/functionError';
import type { JoinMediaOptions } from '../components/PreJoinDevices';

type TokenPayload = LiveRoomToken & { room_id: string; livekit_url: string };

interface UseLiveRoomOptions {
  sessionId: string;
  onDisconnected?: () => void;
  /** Pre-issued token for guests joining via an invite link (no account). */
  guestToken?: TokenPayload | null;
}

export function useLiveRoom({ sessionId, onDisconnected, guestToken }: UseLiveRoomOptions) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected);
  const [tokenData, setTokenData] = useState<LiveRoomToken & { room_id: string; livekit_url: string } | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const attemptRef = useRef(0);
  const connectingRef = useRef(false);

  const fetchToken = useCallback(async (): Promise<TokenPayload | null> => {
    if (guestToken) {
      setTokenData(guestToken);
      return guestToken;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setError('Not authenticated');
      return null;
    }

    const { data, error: fnError } = await supabase.functions.invoke('livekit-token', {
      body: { session_id: sessionId },
    });

    if (fnError || data?.error) {
      const msg = data?.error || await functionErrorMessage(fnError, 'Could not request classroom access');
      setError(msg);
      return null;
    }

    setTokenData(data);
    return data;
  }, [sessionId, guestToken]);

  const connect = useCallback(async (media: JoinMediaOptions) => {
    if (connectingRef.current || connectionState === ConnectionState.Connected) return;
    connectingRef.current = true;
    const attempt = ++attemptRef.current;
    let pendingRoom: Room | null = null;

    setIsConnecting(true);
    setError(null);

    try {
      const token = await fetchToken();
      if (attempt !== attemptRef.current) return;
      if (!token) {
        setIsConnecting(false);
        return;
      }

      const newRoom = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: media.cameraId ? { deviceId: media.cameraId } : undefined,
        audioCaptureDefaults: media.microphoneId ? { deviceId: media.microphoneId } : undefined,
      });
      pendingRoom = newRoom;
      roomRef.current = newRoom;

      newRoom.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        setConnectionState(state);
        if (state === ConnectionState.Disconnected) {
          onDisconnected?.();
        }
      });

      newRoom.on(RoomEvent.Disconnected, () => {
        setConnectionState(ConnectionState.Disconnected);
        onDisconnected?.();
      });

      // Guard against networks that block WebRTC media so the UI never hangs
      // on an endless "Connecting..." state.
      await newRoom.connect(token.livekit_url, token.token, { maxRetries: 2, websocketTimeout: 15_000, peerConnectionTimeout: 15_000 });
      if (attempt !== attemptRef.current) { await newRoom.disconnect(); return; }

      // Request devices independently: denying the microphone must not disable
      // a permitted camera, or prevent joining to receive the lesson.
      const results = await Promise.allSettled([
        media.camera ? newRoom.localParticipant.setCameraEnabled(true) : Promise.resolve(),
        media.microphone ? newRoom.localParticipant.setMicrophoneEnabled(true) : Promise.resolve(),
      ]);
      if (attempt !== attemptRef.current) { await newRoom.disconnect(); return; }
      if (results[0].status === 'rejected') toast.warning('Camera unavailable. You joined with your camera off.');
      if (results[1].status === 'rejected') toast.warning('Microphone unavailable. You joined muted.');

      roomRef.current = newRoom;
      if (attempt !== attemptRef.current) { await newRoom.disconnect(); return; }
      setRoom(newRoom);
      setConnectionState(newRoom.state);
      setIsConnecting(false);
      toast.success('Connected to live classroom');
    } catch (err) {
      await pendingRoom?.disconnect();
      if (roomRef.current === pendingRoom) roomRef.current = null;
      if (attempt !== attemptRef.current) return;
      const raw = err instanceof Error ? err.message : 'Failed to connect';
      const friendly = /pc connection|could not establish|timeout/i.test(raw)
        ? 'Could not establish a video connection. This network may be blocking video calls — try another network, disable VPN/firewall, then rejoin.'
        : raw;
      setError(friendly);
      setIsConnecting(false);
      toast.error('Failed to connect to live classroom');
    } finally {
      if (attempt === attemptRef.current) {
        connectingRef.current = false;
        setIsConnecting(false);
      }
    }

  }, [fetchToken, connectionState, onDisconnected]);

  const disconnect = useCallback(async () => {
    ++attemptRef.current;
    connectingRef.current = false;
    setIsConnecting(false);
    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
      setRoom(null);
      setConnectionState(ConnectionState.Disconnected);
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    if (!roomRef.current) return;
    const enabled = roomRef.current.localParticipant.isCameraEnabled;
    await roomRef.current.localParticipant.setCameraEnabled(!enabled);
  }, []);

  const toggleMicrophone = useCallback(async () => {
    if (!roomRef.current) return;
    const enabled = roomRef.current.localParticipant.isMicrophoneEnabled;
    await roomRef.current.localParticipant.setMicrophoneEnabled(!enabled);
  }, []);

  const toggleScreenShare = useCallback(async () => {
    if (!roomRef.current) return;
    const enabled = roomRef.current.localParticipant.isScreenShareEnabled;
    await roomRef.current.localParticipant.setScreenShareEnabled(!enabled);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      ++attemptRef.current;
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
    };
  }, []);

  return {
    room,
    connectionState,
    tokenData,
    isConnecting,
    error,
    connect,
    disconnect,
    toggleCamera,
    toggleMicrophone,
    toggleScreenShare,
    isConnected: connectionState === ConnectionState.Connected,
  };
}
