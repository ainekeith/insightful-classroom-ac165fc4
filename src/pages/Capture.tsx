import { useState, useRef, useCallback, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AttendanceList } from '@/components/dashboard/AttendanceList';
import { AttendanceExport } from '@/components/attendance/AttendanceExport';
import { ManualAttendance } from '@/components/attendance/ManualAttendance';
import { AttendanceAnalytics } from '@/components/attendance/AttendanceAnalytics';
import { AttendancePDFExport } from '@/components/attendance/AttendancePDFExport';
import { LiveEmotionFeed } from '@/components/dashboard/LiveEmotionFeed';
import { EmotionChart } from '@/components/dashboard/EmotionChart';
import { useSessions } from '@/hooks/useSessions';
import { useStudents } from '@/hooks/useStudents';
import { useAttendance } from '@/hooks/useAttendance';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { useAlerts } from '@/hooks/useAlerts';
import { 
  matchFaceDescriptorToStudent,
  createLogEntry,
  type RecognitionLog 
} from '@/lib/faceRecognition';
import { 
  loadFaceApiModels, 
  areModelsLoaded, 
  detectAndExtractFromVideo,
  descriptorToArray,
} from '@/lib/faceApiService';
import { 
  Camera, 
  CameraOff, 
  Play, 
  Square, 
  AlertCircle,
  Activity,
  Users,
  Pause,
  CheckCircle,
  UserCheck,
  FileText,
  Settings,
  Bell,
  BellOff,
  BarChart3
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import type { Emotion } from '@/types/database';
import { supabase } from '@/integrations/supabase/client';
import { analyzeFaceEmotion } from '@/lib/emotionService';

export default function Capture() {
  const { activeSession, endSession } = useSessions();
  const { students } = useStudents();
  const { attendance, markAttendance } = useAttendance(activeSession?.id);
  const { emotionLogs, totalObservations, emotionDistribution, logEmotion } = useEmotionLogs(activeSession?.id);

  // Alert system
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const { 
    alertAttendanceMarked, 
    alertUnknownFace, 
    alertSessionEnd,
    trackEmotion 
  } = useAlerts({
    attendanceMarked: alertsEnabled,
    lowEngagement: alertsEnabled,
    highConfusion: alertsEnabled,
    unknownFace: alertsEnabled,
    soundEnabled: alertsEnabled,
  });

  // Track which students have been marked this session (local cache for immediate checks)
  const markedStudentsRef = useRef<Set<string>>(new Set());
  const lastUnknownQueuedAtRef = useRef(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const captureBusyRef = useRef(false);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureInterval, setCaptureInterval] = useState(3);
  const [lastCapture, setLastCapture] = useState<string | null>(null);
  const [captureCount, setCaptureCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  
  // Recognition state
  const [recognitionLogs, setRecognitionLogs] = useState<RecognitionLog[]>([]);
  const [lastRecognizedStudent, setLastRecognizedStudent] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [showLogs, setShowLogs] = useState(true);
  const [distanceThreshold, setDistanceThreshold] = useState(0.45);
  const [recentlyMarked, setRecentlyMarked] = useState<string[]>([]);

  // Get enrolled students
  const enrolledStudents = students.filter(s => s.face_embedding !== null);

  // Sync marked students from attendance data
  useEffect(() => {
    const marked = new Set(attendance.map(a => a.student_id));
    markedStudentsRef.current = marked;
  }, [attendance]);

  const addLog = useCallback((log: RecognitionLog) => {
    setRecognitionLogs(prev => [log, ...prev].slice(0, 50));
  }, []);

  // Load face-api.js models
  useEffect(() => {
    if (areModelsLoaded()) {
      setModelsReady(true);
      return;
    }
    setModelsLoading(true);
    loadFaceApiModels()
      .then(() => {
        setModelsReady(true);
        setModelsLoading(false);
        addLog(createLogEntry('detection', 'Face recognition ML models loaded'));
      })
      .catch((err) => {
        setModelsLoading(false);
        setError(`Failed to load face recognition models: ${err.message}`);
      });
  }, [addLog]);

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
        addLog(createLogEntry('detection', 'Camera started successfully'));
      }
    } catch (err) {
      setError(`Camera access denied: ${err instanceof Error ? err.message : 'Check your device permissions'}`);
      setIsCameraActive(false);
    }
  };

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    setIsCapturing(false);
    addLog(createLogEntry('detection', 'Camera stopped'));
  }, [addLog]);

  // Capture and process frame using real face-api.js ML detection
  const captureFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !activeSession || !modelsReady) return;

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

    // Step 1: Real face detection + embedding extraction using face-api.js
    const detections = await detectAndExtractFromVideo(video);
    addLog(createLogEntry('detection', `Face detection: ${detections.length} face(s) found`));

    if (detections.length === 0) return;

    // Process each detected face
    for (const detection of detections) {
      const descriptor = detection.descriptor;
      
      // Step 2: Match against enrolled students using real Euclidean distance
      const match = matchFaceDescriptorToStudent(descriptor, enrolledStudents, distanceThreshold);

      if (match) {
        const isAlreadyMarked = markedStudentsRef.current.has(match.studentId);
        
        if (isAlreadyMarked) {
          setLastRecognizedStudent(match.studentName);
          
          // Emotion tracking for already-marked student (server-side AI vision)
          const result = await analyzeFaceEmotion(video, detection.detection.box, { sessionId: activeSession.id }).catch(() => null);
          if (result) {
            trackEmotion(result.emotion, result.confidence);

            await logEmotion.mutateAsync({
              sessionId: activeSession.id,
              studentId: match.studentId,
              emotion: result.emotion,
              confidence: result.confidence,
            });

            addLog(createLogEntry('emotion',
              `${match.studentName}: ${result.emotion} (${(result.confidence * 100).toFixed(0)}%)`,
              { studentId: match.studentId, studentName: match.studentName, emotion: result.emotion, confidence: result.confidence }
            ));
          }
        } else {
          // FIRST DETECTION: Mark attendance
          setLastRecognizedStudent(match.studentName);
          
          addLog(createLogEntry('recognition', 
            `✓ Identified: ${match.studentName} (distance: ${match.distance.toFixed(3)}, similarity: ${(match.similarity * 100).toFixed(1)}%)`,
            { studentId: match.studentId, studentName: match.studentName, confidence: match.similarity }
          ));

          markedStudentsRef.current.add(match.studentId);
          
          try {
            await markAttendance.mutateAsync({
              sessionId: activeSession.id,
              studentId: match.studentId,
              confidenceScore: match.similarity,
            });
            
            addLog(createLogEntry('attendance', 
              `✓ ATTENDANCE CONFIRMED: ${match.studentName}`,
              { studentId: match.studentId, studentName: match.studentName }
            ));
            
            alertAttendanceMarked(match.studentName, match.similarity);
            
            setRecentlyMarked(prev => [match.studentName, ...prev].slice(0, 5));
            setTimeout(() => {
              setRecentlyMarked(prev => prev.filter(name => name !== match.studentName));
            }, 5000);
            
          } catch (err) {
            markedStudentsRef.current.delete(match.studentId);
            addLog(createLogEntry('attendance', `Failed to mark attendance for ${match.studentName}`));
          }

          // Emotion detection (server-side AI vision)
          const result = await analyzeFaceEmotion(video, detection.detection.box, { sessionId: activeSession.id }).catch(() => null);
          if (result) {
            trackEmotion(result.emotion, result.confidence);

            await logEmotion.mutateAsync({
              sessionId: activeSession.id,
              studentId: match.studentId,
              emotion: result.emotion,
              confidence: result.confidence,
            });

            addLog(createLogEntry('emotion',
              `${match.studentName}: ${result.emotion} (${(result.confidence * 100).toFixed(0)}%)`,
              { studentId: match.studentId, studentName: match.studentName, emotion: result.emotion, confidence: result.confidence }
            ));
          }
        }
      } else {
        setLastRecognizedStudent(null);
        addLog(createLogEntry('recognition', 'Face detected but no matching enrolled student'));
        alertUnknownFace();

        // Queue one unresolved face for instructor review, without creating a new
        // row on every 3–5 second capture cycle.
        if (Date.now() - lastUnknownQueuedAtRef.current >= 60_000) {
          const { data: existingUnknown } = await supabase
            .from('pending_attendance')
            .select('id')
            .eq('session_id', activeSession.id)
            .eq('source', 'face_detection')
            .eq('status', 'pending')
            .limit(1);

          if (!existingUnknown?.length) {
            const { error: queueError } = await supabase
              .from('pending_attendance')
              .insert({
                session_id: activeSession.id,
                display_name: 'Unknown face',
                source: 'face_detection',
              });
            if (!queueError) lastUnknownQueuedAtRef.current = Date.now();
          } else {
            lastUnknownQueuedAtRef.current = Date.now();
          }
        }

        const result = await analyzeFaceEmotion(video, detection.detection.box, { sessionId: activeSession.id }).catch(() => null);
        if (result) {
          trackEmotion(result.emotion, result.confidence);

          await logEmotion.mutateAsync({
            sessionId: activeSession.id,
            studentId: null,
            emotion: result.emotion,
            confidence: result.confidence,
          });

          addLog(createLogEntry('emotion',
            `Emotion (unknown): ${result.emotion} (${(result.confidence * 100).toFixed(0)}%)`,
            { emotion: result.emotion, confidence: result.confidence }
          ));
        }
      }
    }
  }, [activeSession, enrolledStudents, markAttendance, logEmotion, addLog, distanceThreshold, alertAttendanceMarked, alertUnknownFace, trackEmotion, modelsReady]);

  // Start capturing
  const startCapturing = () => {
    if (!activeSession) return;
    
    setIsCapturing(true);
    addLog(createLogEntry('detection', `Started automatic capture (${captureInterval}s interval)`));
    const runCapture = async () => {
      if (captureBusyRef.current) return;
      captureBusyRef.current = true;
      try { await captureFrame(); }
      catch { setError('Capture could not be processed. Check the connection and try again.'); }
      finally { captureBusyRef.current = false; }
    };
    void runCapture();
    captureIntervalRef.current = setInterval(runCapture, captureInterval * 1000);
  };

  // Stop capturing
  const stopCapturing = () => {
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    setIsCapturing(false);
    addLog(createLogEntry('detection', 'Stopped automatic capture'));
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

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
          <div className="flex items-center gap-4">
            {/* Alerts Toggle */}
            <Button
              variant={alertsEnabled ? "outline" : "ghost"}
              size="sm"
              onClick={() => setAlertsEnabled(!alertsEnabled)}
              className={cn(
                "gap-2",
                alertsEnabled && "text-engagement border-engagement/50"
              )}
            >
              {alertsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              {alertsEnabled ? "Alerts On" : "Alerts Off"}
            </Button>
            {/* Test Mode Toggle */}
            <div className="flex items-center gap-2">
              <Switch 
                id="test-mode" 
                checked={testMode} 
                onCheckedChange={setTestMode}
              />
              <Label htmlFor="test-mode" className="text-sm text-muted-foreground">
                Test Mode
              </Label>
            </div>
            <Button 
              variant="destructive" 
              onClick={() => {
                stopCamera();
                alertSessionEnd(activeSession.session_name, attendance.length);
                endSession.mutate(activeSession.id);
              }}
            >
              <Square className="h-4 w-4" />
              End Session
            </Button>
          </div>
        </div>
      </header>

      {/* Model Loading Status */}
      {modelsLoading && (
        <div className="mb-6 p-4 rounded-lg bg-primary/10 border border-primary/30 text-primary">
          <div className="flex items-center gap-3">
            <Activity className="h-5 w-5 animate-spin" />
            <div>
              <p className="font-medium">Loading face recognition ML models...</p>
              <p className="text-sm opacity-80">This may take a moment on first load.</p>
            </div>
          </div>
        </div>
      )}

      {/* Enrollment Warning */}
      {enrolledStudents.length === 0 && (
        <div className="mb-6 p-4 rounded-lg bg-frustration/10 border border-frustration/30 text-frustration">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5" />
            <div>
              <p className="font-medium">No students enrolled for face recognition</p>
              <p className="text-sm opacity-80">
                <Link to="/students" className="underline">Enroll students</Link> first to enable automatic attendance marking.
              </p>
            </div>
          </div>
        </div>
      )}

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

              {/* Recognition overlay */}
              {lastRecognizedStudent && isCameraActive && (
                <div className="absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-engagement/90 text-white text-sm font-medium flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  {lastRecognizedStudent}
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
                    <div className="px-3 py-1.5 rounded-lg bg-background/80 backdrop-blur-sm text-sm">
                      <span className="text-muted-foreground">Enrolled:</span>{' '}
                      <span className="font-medium text-foreground">{enrolledStudents.length}</span>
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
                    <Button 
                      onClick={captureFrame} 
                      variant="outline" 
                      disabled={isCapturing}
                    >
                      Single Capture
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Recognition Logs */}
          {showLogs && (
            <div className="glass-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Recognition Logs
                </h3>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setRecognitionLogs([])}
                >
                  Clear
                </Button>
              </div>
              <div className="max-h-[200px] overflow-y-auto space-y-1 font-mono text-xs">
                {recognitionLogs.length === 0 ? (
                  <p className="text-muted-foreground">No logs yet. Start capturing to see recognition events.</p>
                ) : (
                  recognitionLogs.map((log, idx) => (
                    <div 
                      key={idx} 
                      className={cn(
                        "p-2 rounded",
                        log.action === 'attendance' && "bg-engagement/10 text-engagement",
                        log.action === 'recognition' && log.studentId && "bg-primary/10 text-primary",
                        log.action === 'recognition' && !log.studentId && "bg-muted text-muted-foreground",
                        log.action === 'emotion' && "bg-secondary text-foreground",
                        log.action === 'detection' && "bg-muted text-muted-foreground"
                      )}
                    >
                      <span className="opacity-60">
                        [{log.timestamp.toLocaleTimeString()}]
                      </span>{' '}
                      <Badge variant="outline" className="text-[10px] px-1 py-0 uppercase">
                        {log.action}
                      </Badge>{' '}
                      {log.details}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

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
              <div className="p-4 rounded-lg bg-engagement/10 text-center">
                <Users className="h-6 w-6 text-engagement mx-auto mb-2" />
                <p className="text-2xl font-bold text-foreground">{attendance.length}</p>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
              <div className="p-4 rounded-lg bg-primary/10 text-center">
                <Activity className="h-6 w-6 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold text-foreground">{totalObservations}</p>
                <p className="text-xs text-muted-foreground">Detections</p>
              </div>
            </div>
          </div>

          {/* Settings (Test Mode) */}
          {testMode && (
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Test Settings
              </h3>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm text-muted-foreground">
                    Distance Threshold: {distanceThreshold.toFixed(2)}
                  </Label>
                  <input
                    type="range"
                    min="0.3"
                    max="0.9"
                    step="0.05"
                    value={distanceThreshold}
                    onChange={(e) => setDistanceThreshold(parseFloat(e.target.value))}
                    className="w-full mt-2"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Show Logs</Label>
                  <Switch checked={showLogs} onCheckedChange={setShowLogs} />
                </div>
              </div>
            </div>
          )}

          {/* Emotion Distribution */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Live Emotions
            </h3>
            <EmotionChart data={emotionDistribution} />
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-engagement" />
                Attendance ({attendance.length})
              </h3>
              <div className="flex items-center gap-2">
                <ManualAttendance
                  students={students}
                  attendance={attendance}
                  sessionId={activeSession.id}
                  onMarkAttendance={async (studentId) => {
                    await markAttendance.mutateAsync({
                      sessionId: activeSession.id,
                      studentId,
                      confidenceScore: 0, // Manual entry has 0 confidence
                    });
                  }}
                />
                <AttendanceExport 
                  attendance={attendance} 
                  session={activeSession} 
                  totalStudents={students.length}
                />
                <AttendancePDFExport
                  attendance={attendance}
                  students={students}
                  session={activeSession}
                />
              </div>
            </div>
            
            <Tabs defaultValue="list" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="list" className="gap-2">
                  <Users className="h-4 w-4" />
                  List
                </TabsTrigger>
                <TabsTrigger value="analytics" className="gap-2">
                  <BarChart3 className="h-4 w-4" />
                  Analytics
                </TabsTrigger>
              </TabsList>
              <TabsContent value="list">
                <AttendanceList
                  attendance={attendance.slice(0, 5)}
                  className="max-h-[250px] overflow-y-auto scrollbar-thin"
                />
              </TabsContent>
              <TabsContent value="analytics">
                <AttendanceAnalytics
                  attendance={attendance}
                  students={students}
                  session={activeSession}
                  className="max-h-[400px] overflow-y-auto scrollbar-thin"
                />
              </TabsContent>
            </Tabs>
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
