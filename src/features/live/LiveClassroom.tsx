import { useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getGuestSession, clearGuestSession } from './guestSession';
import { ConnectionState } from 'livekit-client';
import { useLiveRoom } from './hooks/useLiveRoom';
import { useParticipants } from './hooks/useParticipants';
import { useLiveEmotionDetection } from './hooks/useLiveEmotionDetection';
import { useParticipantEmotions } from './hooks/useParticipantEmotions';

import { VideoTile } from './components/VideoTile';
import { ChatPanel } from './components/ChatPanel';
import { HostControls } from './components/HostControls';
import { ParticipantSidebar } from './components/ParticipantSidebar';
import { Button } from '@/components/ui/button';
import { AlertCircle, Loader2, Video, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RoomAudio } from './components/RoomAudio';
import { PreJoinDevices } from './components/PreJoinDevices';
import { ClassroomDiagnostics } from './components/ClassroomDiagnostics';

export default function LiveClassroom() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [analysisConsent, setAnalysisConsent] = useState(false);

  // Guests join via an invite link and have no account.
  const isGuestRoute = location.pathname.startsWith('/live/guest/');
  const guest = useMemo(() => isGuestRoute ? getGuestSession(sessionId) : null, [sessionId, isGuestRoute]);
  const isGuest = !!guest;

  const handleDisconnected = useCallback(() => {
    // Could navigate back or show reconnect UI
  }, []);

  const {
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
    isConnected,
  } = useLiveRoom({
    sessionId: sessionId ?? '',
    onDisconnected: handleDisconnected,
    guestToken: guest
      ? {
          token: guest.token,
          room_name: guest.room_name,
          room_id: guest.room_id,
          role: guest.role,
          livekit_url: guest.livekit_url,
        }
      : null,
  });

  const {
    participants,
    localParticipant,
    activeSpeaker,
    isHost,
  } = useParticipants(room);

  // Live emotion analysis of the local camera feed during the session.
  const host = !isGuest && isHost();
  const participantEmotions = useParticipantEmotions(room, sessionId, host);
  const { lastEmotion, isAnalyzing, status: analysisStatus } = useLiveEmotionDetection({
    room,
    sessionId,
    accessToken: isGuest ? guest?.token : undefined,
    enabled: isConnected && analysisConsent && !host,
  });

  const handleEndSession = useCallback(async () => {
    setSessionEnded(true);
    await disconnect();
    if (isGuest) {
      clearGuestSession();
      navigate('/');
      return;
    }
    navigate('/sessions');
  }, [disconnect, navigate, isGuest]);

  if (!sessionId || (isGuestRoute && !guest)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="h-14 w-14 text-frustration mx-auto" />
          <h2 className="text-xl font-semibold">Guest access expired</h2>
          <p className="text-sm text-muted-foreground">
            Open the original invite link again to request fresh classroom access.
          </p>
          <Button onClick={() => navigate('/')}>Leave classroom</Button>
        </div>
      </div>
    );
  }

  // Pre-join screen
  const reconnecting = connectionState === ConnectionState.Reconnecting || connectionState === ConnectionState.SignalReconnecting;
  if (!isConnected && !isConnecting && !reconnecting) {
    return (
      <div className="min-h-screen bg-background bg-grid flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-md w-full text-center space-y-6">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Video className="h-8 w-8 text-primary" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-semibold">
              {isGuest ? guest?.session_name || 'Join Live Classroom' : 'Join Live Classroom'}
            </h2>
            <p className="text-sm text-muted-foreground mt-2">
              Choose your devices before joining. You can also join with camera and microphone off.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}

          <PreJoinDevices onJoin={connect} />
          {!isGuest && <ClassroomDiagnostics sessionId={sessionId} />}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Connecting state
  if (isConnecting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm px-6">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">Connecting to live classroom...</p>
          <p className="text-xs text-muted-foreground">
            This can take a few seconds. If it doesn't connect, your network may be blocking video
            calls.
          </p>
          <Button variant="outline" size="sm" onClick={handleEndSession}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }


  // Main classroom view
  const allParticipants = room
    ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())]
    : [];

  // Grid columns based on participant count
  const gridClass =
    allParticipants.length <= 1
      ? 'grid-cols-1'
      : allParticipants.length <= 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : allParticipants.length <= 9
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="h-screen flex flex-col bg-background">
      <RoomAudio room={room} />
      <div className="flex flex-wrap justify-end gap-2 border-b p-2">
        <Button variant="outline" size="sm" aria-expanded={showParticipants} onClick={() => { setShowParticipants(value => !value); setShowChat(false); }}>Participants ({participants.length})</Button>
        {!isGuest && <Button variant="outline" size="sm" aria-expanded={showChat} onClick={() => { setShowChat(value => !value); setShowParticipants(false); }}>Class chat</Button>}
      </div>
      {reconnecting && <p role="status" className="p-2 text-center">Connection interrupted. Reconnecting to your class…</p>}
      {!host && <label className="flex items-start gap-2 p-3 text-sm border-b">
        <input type="checkbox" checked={analysisConsent} onChange={event => setAnalysisConsent(event.target.checked)} />
        <span>Allow expression analysis for this class. Face crops are sent to the configured AI provider;
          estimates are shared with instructors and stored in class reports. You can switch this off at any time.
          These estimates do not determine attendance or grades.</span>
      </label>}
      {/* Video Grid */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 p-4 overflow-y-auto space-y-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn('h-2 w-2 rounded-full', isAnalyzing ? 'bg-primary animate-pulse' : 'bg-muted-foreground/40')} />
            {lastEmotion
              ? `Live state: ${lastEmotion.emotion} (${Math.round(lastEmotion.confidence * 100)}%)`
              : analysisStatus}
          </div>
          <div className={cn('grid gap-3 h-full auto-rows-fr', gridClass)}>
            {allParticipants.map((p) => (
              <VideoTile
                key={p.sid}
                participant={p}
                isActiveSpeaker={activeSpeaker === p.identity}
                isLocal={p === room?.localParticipant}
                emotion={p === room?.localParticipant ? lastEmotion : host ? participantEmotions[p.identity] : null}
              />
            ))}
          </div>
        </div>

        {/* Participant Sidebar */}
        {showParticipants && (
          <ParticipantSidebar
            participants={participants}
            activeSpeaker={activeSpeaker}
          />
        )}

        {/* Chat Panel */}
        {showChat && !isGuest && (
          <div className="w-72">
            <ChatPanel
              roomId={tokenData?.room_id ?? null}
              isSessionEnded={sessionEnded}
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <HostControls
        room={room}
        roomId={tokenData?.room_id ?? null}
        isHost={!isGuest && isHost()}
        isCameraEnabled={localParticipant?.isCameraEnabled ?? false}
        isMicEnabled={localParticipant?.isMicrophoneEnabled ?? false}
        isScreenSharing={localParticipant?.isScreenShareEnabled ?? false}
        onToggleCamera={toggleCamera}
        onToggleMic={toggleMicrophone}
        onToggleScreenShare={toggleScreenShare}
        onEndSession={handleEndSession}
      />
    </div>
  );
}
