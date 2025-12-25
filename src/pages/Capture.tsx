import { useState, useRef, useCallback, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { AttendanceList } from '@/components/dashboard/AttendanceList';
import { LiveEmotionFeed } from '@/components/dashboard/LiveEmotionFeed';
import { EmotionChart } from '@/components/dashboard/EmotionChart';
import { useSessions } from '@/hooks/useSessions';
import { useAttendance } from '@/hooks/useAttendance';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { 
  Camera, 
  CameraOff, 
  Play, 
  Square, 
  AlertCircle,
  Activity,
  Users,
  Pause,
  RefreshCw
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import type { Emotion } from '@/types/database';

export default function Capture() {
  const { activeSession, endSession } = useSessions();
  const { attendance } = useAttendance(activeSession?.id);
  const { emotionLogs, emotionDistribution, logEmotion } = useEmotionLogs(activeSession?.id);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureInterval, setCaptureInterval] = useState(3); // seconds
  const [lastCapture, setLastCapture] = useState<string | null>(null);
  const [captureCount, setCaptureCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Start camera
  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraActive(true);
      }
    } catch (err: any) {
      setError(`Camera access denied: ${err.message}`);
      setIsCameraActive(false);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    stopCapturing();
  };

  // Capture frame
  const captureFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !activeSession) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL('image/jpeg', 0.8);
    setLastCapture(imageData);
    setCaptureCount((prev) => prev + 1);

    // Simulate emotion detection (in production, this would call your ML model API)
    // The actual implementation would send the image to an edge function
    // that processes it with OpenCV and your emotion model
    const emotions: Emotion[] = ['engagement', 'confusion', 'boredom', 'frustration'];
    const randomEmotion = emotions[Math.floor(Math.random() * emotions.length)];
    const randomConfidence = 0.6 + Math.random() * 0.4;

    await logEmotion.mutateAsync({
      sessionId: activeSession.id,
      studentId: null, // Would be set after face recognition
      emotion: randomEmotion,
      confidence: randomConfidence,
    });
  }, [activeSession, logEmotion]);

  // Start capturing
  const startCapturing = () => {
    if (!activeSession) return;
    
    setIsCapturing(true);
    captureFrame();
    captureIntervalRef.current = setInterval(captureFrame, captureInterval * 1000);
  };

  // Stop capturing
  const stopCapturing = () => {
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    setIsCapturing(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  if (!activeSession) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <AlertCircle className="h-16 w-16 text-muted-foreground/50 mb-4" />
          <h2 className="text-2xl font-bold text-foreground mb-2">No Active Session</h2>
          <p className="text-muted-foreground mb-6 max-w-md">
            Start a session first to begin capturing attendance and emotion data.
          </p>
          <Link to="/sessions">
            <Button variant="glow" size="lg">
              <Play className="h-5 w-5" />
              Go to Sessions
            </Button>
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <header className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Live Capture</h1>
            <p className="text-muted-foreground mt-1">
              Session: {activeSession.session_name}
            </p>
          </div>
          <Button 
            variant="destructive" 
            onClick={() => {
              stopCamera();
              endSession.mutate(activeSession.id);
            }}
          >
            <Square className="h-4 w-4" />
            End Session
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camera Feed */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card overflow-hidden">
            {/* Video Container */}
            <div className="relative aspect-video bg-muted">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "w-full h-full object-cover",
                  !isCameraActive && "hidden"
                )}
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Overlay when camera is off */}
              {!isCameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
                  <CameraOff className="h-16 w-16 mb-4 opacity-50" />
                  <p className="text-lg font-medium">Camera is off</p>
                  <p className="text-sm">Click "Start Camera" to begin</p>
                </div>
              )}

              {/* Capture indicator */}
              {isCapturing && (
                <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-destructive/90 text-destructive-foreground text-sm font-medium">
                  <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                  REC
                </div>
              )}

              {/* Stats overlay */}
              {isCameraActive && (
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                  <div className="flex gap-3">
                    <div className="px-3 py-1.5 rounded-lg bg-background/80 backdrop-blur-sm text-sm">
                      <span className="text-muted-foreground">Captures:</span>{' '}
                      <span className="font-medium text-foreground">{captureCount}</span>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-background/80 backdrop-blur-sm text-sm">
                      <span className="text-muted-foreground">Interval:</span>{' '}
                      <span className="font-medium text-foreground">{captureInterval}s</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="p-4 border-t border-border">
              {error && (
                <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                {!isCameraActive ? (
                  <Button onClick={startCamera} variant="glow" className="flex-1">
                    <Camera className="h-4 w-4" />
                    Start Camera
                  </Button>
                ) : (
                  <>
                    <Button onClick={stopCamera} variant="outline" className="flex-1">
                      <CameraOff className="h-4 w-4" />
                      Stop Camera
                    </Button>
                    {!isCapturing ? (
                      <Button onClick={startCapturing} variant="glow" className="flex-1">
                        <Play className="h-4 w-4" />
                        Start Capture
                      </Button>
                    ) : (
                      <Button onClick={stopCapturing} variant="secondary" className="flex-1">
                        <Pause className="h-4 w-4" />
                        Pause Capture
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Last Capture Preview */}
          {lastCapture && (
            <div className="glass-card p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Last Captured Frame</h3>
              <img
                src={lastCapture}
                alt="Last capture"
                className="w-full max-w-sm rounded-lg border border-border"
              />
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          {/* Session Stats */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Session Stats</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-secondary/30 text-center">
                <Users className="h-6 w-6 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold text-foreground">{attendance.length}</p>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/30 text-center">
                <Activity className="h-6 w-6 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold text-foreground">{emotionLogs.length}</p>
                <p className="text-xs text-muted-foreground">Detections</p>
              </div>
            </div>
          </div>

          {/* Emotion Distribution */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Live Emotions
            </h3>
            <EmotionChart data={emotionDistribution} />
          </div>

          {/* Attendance */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Attendance ({attendance.length})
            </h3>
            <AttendanceList
              attendance={attendance.slice(0, 5)}
              className="max-h-[250px] overflow-y-auto scrollbar-thin"
            />
          </div>

          {/* Live Feed */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Recent Detections
            </h3>
            <LiveEmotionFeed
              logs={emotionLogs}
              maxItems={5}
              className="max-h-[300px]"
            />
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
