import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveRoom } from './hooks/useLiveRoom';
import { useParticipants } from './hooks/useParticipants';
import { useLiveDetection } from './hooks/useLiveDetection';
import { VideoTile } from './components/VideoTile';
import { ChatPanel } from './components/ChatPanel';
import { HostControls } from './components/HostControls';
import { ParticipantSidebar } from './components/ParticipantSidebar';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Loader2, Video, ArrowLeft, ScanFace, Eye, EyeOff, Users, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function LiveClassroom() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [showChat, setShowChat] = useState(true);
  const [showParticipants, setShowParticipants] = useState(true);
  const [showDetectionLog, setShowDetectionLog] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [detectionEnabled, setDetectionEnabled] = useState(false);

  const handleDisconnected = useCallback(() => {}, []);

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
    sessionId: sessionId!,
    onDisconnected: handleDisconnected,
  });

  const { participants, localParticipant, activeSpeaker, isHost } = useParticipants(room);

  const {
    modelsReady,
    modelsLoading,
    isRunning,
    logs,
    detections,
    stats,
    registerVideo,
    start: startDetection,
    stop: stopDetection,
  } = useLiveDetection({
    sessionId,
    enabled: detectionEnabled,
    captureIntervalMs: 5000,
  });

  // Auto-enable and start detection for host when connected
  useEffect(() => {
    if (isConnected && isHost() && !detectionEnabled) {
      setDetectionEnabled(true);
    }
  }, [isConnected, isHost, detectionEnabled]);

  // Auto-start detection when models are ready (for auto-enabled hosts)
  useEffect(() => {
    if (detectionEnabled && modelsReady && !isRunning && isHost()) {
      startDetection();
    }
  }, [detectionEnabled, modelsReady, isRunning, isHost, startDetection]);

  const handleEndSession = useCallback(async () => {
    setSessionEnded(true);
    stopDetection();
    await disconnect();
    navigate('/sessions');
  }, [disconnect, navigate, stopDetection]);

  const toggleDetection = useCallback(() => {
    if (!detectionEnabled) {
      setDetectionEnabled(true);
      // Models will load, then user can press start
    } else {
      if (isRunning) {
        stopDetection();
      } else {
        startDetection();
      }
    }
  }, [detectionEnabled, isRunning, startDetection, stopDetection]);

  // Pre-join screen
  if (!isConnected && !isConnecting) {
    return (
      <div className="min-h-screen bg-background bg-grid flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-md w-full text-center space-y-6">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Video className="h-8 w-8 text-primary" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-semibold">Join Live Classroom</h2>
            <p className="text-sm text-muted-foreground mt-2">
              You're about to join a live session. Your camera and microphone will be enabled.
            </p>
          </div>
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
          )}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <Button className="flex-1" onClick={connect} disabled={isConnecting}>
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Join Session'
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isConnecting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">Connecting to live classroom...</p>
        </div>
      </div>
    );
  }

  const allParticipants = room
    ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())]
    : [];

  const gridClass =
    allParticipants.length <= 1
      ? 'grid-cols-1'
      : allParticipants.length <= 4
      ? 'grid-cols-2'
      : allParticipants.length <= 9
      ? 'grid-cols-3'
      : 'grid-cols-4';

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Detection status bar */}
      {detectionEnabled && (
        <div className="px-4 py-2 border-b border-border bg-card/50 flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <ScanFace className="h-4 w-4 text-primary" />
            <span className="font-medium">AI Detection</span>
            {modelsLoading && (
              <Badge variant="secondary" className="text-[10px]">
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                Loading models…
              </Badge>
            )}
            {modelsReady && !isRunning && (
              <Badge variant="outline" className="text-[10px]">Ready</Badge>
            )}
            {isRunning && (
              <Badge className="text-[10px] bg-engagement text-white">
                <Activity className="h-3 w-3 mr-1" />
                Running
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span><Users className="h-3 w-3 inline mr-1" />{stats.studentsIdentified} identified</span>
            <span>{stats.facesDetected} faces detected</span>
            <span>{stats.emotionsLogged} emotions logged</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowDetectionLog(!showDetectionLog)}
              className="text-xs h-7"
            >
              {showDetectionLog ? <EyeOff className="h-3 w-3 mr-1" /> : <Eye className="h-3 w-3 mr-1" />}
              Logs
            </Button>
            <Button
              size="sm"
              variant={isRunning ? 'destructive' : 'default'}
              onClick={toggleDetection}
              disabled={modelsLoading || !modelsReady}
              className="text-xs h-7"
            >
              {isRunning ? 'Stop' : 'Start'} Detection
            </Button>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Video grid */}
        <div className="flex-1 p-4 overflow-y-auto">
          <div className={cn('grid gap-3 h-full auto-rows-fr', gridClass)}>
            {allParticipants.map((p) => (
              <VideoTile
                key={p.sid}
                participant={p}
                isActiveSpeaker={activeSpeaker === p.identity}
                isLocal={p === room?.localParticipant}
                detection={detections.get(p.identity)}
                onVideoRef={detectionEnabled ? registerVideo : undefined}
              />
            ))}
          </div>
        </div>

        {/* Detection log panel */}
        {showDetectionLog && detectionEnabled && (
          <div className="w-64 border-l border-border bg-card/50 flex flex-col">
            <div className="px-3 py-2 border-b border-border">
              <h3 className="text-xs font-semibold flex items-center gap-1.5">
                <ScanFace className="h-3.5 w-3.5 text-primary" />
                Detection Log
              </h3>
            </div>
            <ScrollArea className="flex-1 px-3 py-2">
              {logs.length === 0 ? (
                <p className="text-[10px] text-muted-foreground text-center py-4">No detections yet</p>
              ) : (
                <div className="space-y-1.5">
                  {logs.map((log, i) => (
                    <div key={i} className="text-[10px] leading-snug">
                      <span className="text-muted-foreground">
                        {log.timestamp.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                      </span>
                      {' '}
                      <span
                        className={cn(
                          'font-medium',
                          log.action === 'attendance' && 'text-engagement',
                          log.action === 'emotion' && 'text-primary',
                          log.action === 'recognition' && 'text-foreground',
                          log.action === 'detection' && 'text-muted-foreground'
                        )}
                      >
                        {log.details}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        )}

        {/* Participant sidebar */}
        {showParticipants && (
          <ParticipantSidebar participants={participants} activeSpeaker={activeSpeaker} />
        )}

        {/* Chat panel */}
        {showChat && (
          <div className="w-72">
            <ChatPanel roomId={tokenData?.room_id ?? null} isSessionEnded={sessionEnded} />
          </div>
        )}
      </div>

      {/* Controls - add detection toggle */}
      <div className="flex items-center justify-center gap-2 border-t border-border bg-card/50 py-1 px-2">
        <Button
          size="sm"
          variant={detectionEnabled ? 'default' : 'outline'}
          onClick={() => {
            if (!detectionEnabled) {
              setDetectionEnabled(true);
            } else {
              setDetectionEnabled(false);
              stopDetection();
              setShowDetectionLog(false);
            }
          }}
          className="text-xs h-8 gap-1.5"
        >
          <ScanFace className="h-3.5 w-3.5" />
          {detectionEnabled ? 'Detection On' : 'Detection Off'}
        </Button>
      </div>

      <HostControls
        room={room}
        roomId={tokenData?.room_id ?? null}
        isHost={isHost()}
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
