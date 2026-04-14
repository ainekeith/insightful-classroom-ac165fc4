import { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { loadFaceApiModels, areModelsLoaded, detectAndExtractFromVideo, mapExpressionsToEmotion } from '@/lib/faceApiService';
import { matchFaceDescriptorToStudent, createLogEntry, type RecognitionLog } from '@/lib/faceRecognition';
import type { Student, Emotion } from '@/types/database';

interface UseLiveDetectionOptions {
  sessionId: string | undefined;
  enabled: boolean;
  captureIntervalMs?: number;
  distanceThreshold?: number;
}

export interface DetectionResult {
  participantIdentity: string;
  studentName: string | null;
  emotion: Emotion | null;
  confidence: number;
  timestamp: Date;
}

export function useLiveDetection({
  sessionId,
  enabled,
  captureIntervalMs = 5000,
  distanceThreshold = 0.6,
}: UseLiveDetectionOptions) {
  const [modelsReady, setModelsReady] = useState(areModelsLoaded());
  const [modelsLoading, setModelsLoading] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<RecognitionLog[]>([]);
  const [detections, setDetections] = useState<Map<string, DetectionResult>>(new Map());
  const [stats, setStats] = useState({ facesDetected: 0, studentsIdentified: 0, emotionsLogged: 0 });

  const videoRefsMap = useRef<Map<string, HTMLVideoElement>>(new Map());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const markedStudentsRef = useRef<Set<string>>(new Set());
  const studentsRef = useRef<Student[]>([]);

  const addLog = useCallback((log: RecognitionLog) => {
    setLogs((prev) => [log, ...prev].slice(0, 30));
  }, []);

  // Load models
  useEffect(() => {
    if (modelsReady || !enabled) return;
    setModelsLoading(true);
    loadFaceApiModels()
      .then(() => {
        setModelsReady(true);
        setModelsLoading(false);
        addLog(createLogEntry('detection', 'Face recognition models loaded'));
      })
      .catch((err) => {
        setModelsLoading(false);
        addLog(createLogEntry('detection', `Failed to load models: ${err.message}`));
      });
  }, [enabled, modelsReady, addLog]);

  // Fetch enrolled students
  useEffect(() => {
    if (!enabled) return;
    supabase
      .from('students')
      .select('*')
      .not('face_embedding', 'is', null)
      .then(({ data }) => {
        if (data) studentsRef.current = data as Student[];
      });
  }, [enabled]);

  // Register / unregister video elements
  const registerVideo = useCallback((identity: string, el: HTMLVideoElement | null) => {
    if (el) {
      videoRefsMap.current.set(identity, el);
    } else {
      videoRefsMap.current.delete(identity);
    }
  }, []);

  // Process a single video element
  const processVideo = useCallback(
    async (identity: string, video: HTMLVideoElement) => {
      if (!sessionId || video.readyState < 2 || video.videoWidth === 0) return;

      try {
        const faceDetections = await detectAndExtractFromVideo(video);
        if (faceDetections.length === 0) return;

        setStats((prev) => ({ ...prev, facesDetected: prev.facesDetected + faceDetections.length }));

        for (const detection of faceDetections) {
          const match = matchFaceDescriptorToStudent(detection.descriptor, studentsRef.current, distanceThreshold);

          // Use real expression data from face-api.js
          const { emotion, confidence: emotionConfidence } = detection.expressions
            ? mapExpressionsToEmotion(detection.expressions)
            : { emotion: 'engagement' as const, confidence: 0.5 };

          if (match) {
            const isAlreadyMarked = markedStudentsRef.current.has(match.studentId);

            if (!isAlreadyMarked) {
              // Mark attendance
              markedStudentsRef.current.add(match.studentId);
              setStats((prev) => ({ ...prev, studentsIdentified: prev.studentsIdentified + 1 }));

              await supabase.from('attendance').insert({
                session_id: sessionId,
                student_id: match.studentId,
                confidence_score: match.similarity,
              });

              addLog(
                createLogEntry('attendance', `✓ ${match.studentName} marked present (${(match.similarity * 100).toFixed(0)}%)`, {
                  studentId: match.studentId,
                  studentName: match.studentName,
                  confidence: match.similarity,
                })
              );
            }

            // Log emotion
            await supabase.from('emotion_logs').insert({
              session_id: sessionId,
              student_id: match.studentId,
              emotion,
              confidence: emotionConfidence,
            });

            setStats((prev) => ({ ...prev, emotionsLogged: prev.emotionsLogged + 1 }));

            setDetections((prev) => {
              const next = new Map(prev);
              next.set(identity, {
                participantIdentity: identity,
                studentName: match.studentName,
                emotion,
                confidence: emotionConfidence,
                timestamp: new Date(),
              });
              return next;
            });

            addLog(
              createLogEntry('emotion', `${match.studentName}: ${emotion} (${(emotionConfidence * 100).toFixed(0)}%)`, {
                studentId: match.studentId,
                studentName: match.studentName,
                emotion,
                confidence: emotionConfidence,
              })
            );
          } else {
            // Unknown face — still log emotion
            await supabase.from('emotion_logs').insert({
              session_id: sessionId,
              student_id: null,
              emotion,
              confidence: emotionConfidence,
            });

            setDetections((prev) => {
              const next = new Map(prev);
              next.set(identity, {
                participantIdentity: identity,
                studentName: null,
                emotion,
                confidence: emotionConfidence,
                timestamp: new Date(),
              });
              return next;
            });
          }
        }
      } catch (err) {
        console.error('Detection error for', identity, err);
      }
    },
    [sessionId, distanceThreshold, addLog]
  );

  // Run detection loop
  const runDetectionCycle = useCallback(async () => {
    const entries = Array.from(videoRefsMap.current.entries());
    // Process sequentially to avoid GPU contention
    for (const [identity, video] of entries) {
      await processVideo(identity, video);
    }
  }, [processVideo]);

  // Start / stop interval
  useEffect(() => {
    if (enabled && modelsReady && sessionId && isRunning) {
      runDetectionCycle(); // immediate first run
      intervalRef.current = setInterval(runDetectionCycle, captureIntervalMs);
      addLog(createLogEntry('detection', `Auto-detection started (${captureIntervalMs / 1000}s interval)`));
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, modelsReady, sessionId, isRunning, captureIntervalMs, runDetectionCycle, addLog]);

  const start = useCallback(() => setIsRunning(true), []);
  const stop = useCallback(() => {
    setIsRunning(false);
    addLog(createLogEntry('detection', 'Auto-detection stopped'));
  }, [addLog]);

  return {
    modelsReady,
    modelsLoading,
    isRunning,
    logs,
    detections,
    stats,
    registerVideo,
    start,
    stop,
  };
}
