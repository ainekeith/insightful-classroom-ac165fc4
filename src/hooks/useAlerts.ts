import { useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import type { Emotion } from '@/types/database';

export interface AlertSettings {
  attendanceMarked: boolean;
  lowEngagement: boolean;
  highConfusion: boolean;
  sessionStart: boolean;
  sessionEnd: boolean;
  unknownFace: boolean;
  soundEnabled: boolean;
  engagementThreshold: number;
  confusionThreshold: number;
}

export interface AlertEvent {
  type: 'attendance' | 'emotion' | 'session' | 'recognition';
  message: string;
  data?: Record<string, unknown>;
  timestamp: Date;
}

const defaultSettings: AlertSettings = {
  attendanceMarked: true,
  lowEngagement: true,
  highConfusion: true,
  sessionStart: true,
  sessionEnd: true,
  unknownFace: false,
  soundEnabled: true,
  engagementThreshold: 0.3,
  confusionThreshold: 0.5,
};

export function useAlerts(settings: Partial<AlertSettings> = {}) {
  const alertSettings = { ...defaultSettings, ...settings };
  const alertHistory = useRef<AlertEvent[]>([]);
  const recentEmotions = useRef<{ emotion: Emotion; confidence: number; timestamp: Date }[]>([]);

  const playSound = useCallback((type: 'success' | 'warning' | 'info') => {
    if (!alertSettings.soundEnabled) return;
    
    // Create a simple beep sound using Web Audio API
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const audioContext = new AudioContextClass();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      // Different frequencies for different alert types
      const frequencies = { success: 880, warning: 440, info: 660 };
      oscillator.frequency.value = frequencies[type];
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (e) {
      // Audio not supported, ignore
    }
  }, [alertSettings.soundEnabled]);

  const addAlert = useCallback((event: AlertEvent) => {
    alertHistory.current = [event, ...alertHistory.current].slice(0, 100);
  }, []);

  const alertAttendanceMarked = useCallback((studentName: string, confidence: number) => {
    if (!alertSettings.attendanceMarked) return;
    
    const event: AlertEvent = {
      type: 'attendance',
      message: `${studentName} marked present`,
      data: { studentName, confidence },
      timestamp: new Date(),
    };
    
    addAlert(event);
    playSound('success');
    
    toast.success(
      `✓ Attendance Marked`,
      {
        description: `${studentName} (${(confidence * 100).toFixed(0)}% confidence)`,
        duration: 4000,
      }
    );
  }, [alertSettings.attendanceMarked, addAlert, playSound]);

  const alertUnknownFace = useCallback(() => {
    if (!alertSettings.unknownFace) return;
    
    const event: AlertEvent = {
      type: 'recognition',
      message: 'Unknown face detected',
      timestamp: new Date(),
    };
    
    addAlert(event);
    
    toast.info('Unknown Face Detected', {
      description: 'Face does not match any enrolled student',
      duration: 3000,
    });
  }, [alertSettings.unknownFace, addAlert]);

  const trackEmotion = useCallback((emotion: Emotion, confidence: number) => {
    const now = new Date();
    
    // Keep last 30 seconds of emotions
    recentEmotions.current = [
      { emotion, confidence, timestamp: now },
      ...recentEmotions.current.filter(e => 
        now.getTime() - e.timestamp.getTime() < 30000
      )
    ].slice(0, 50);

    // Check for low engagement alert
    if (alertSettings.lowEngagement) {
      const recentEngagement = recentEmotions.current
        .filter(e => e.emotion === 'engagement')
        .slice(0, 10);
      
      if (recentEngagement.length >= 5) {
        const avgEngagement = recentEngagement.reduce((sum, e) => sum + e.confidence, 0) / recentEngagement.length;
        
        if (avgEngagement < alertSettings.engagementThreshold) {
          // Check if we already alerted recently (within 30 seconds)
          const recentAlert = alertHistory.current.find(
            a => a.type === 'emotion' && 
            a.message.includes('Low engagement') && 
            now.getTime() - a.timestamp.getTime() < 30000
          );
          
          if (!recentAlert) {
            const event: AlertEvent = {
              type: 'emotion',
              message: 'Low engagement detected',
              data: { avgEngagement },
              timestamp: now,
            };
            addAlert(event);
            playSound('warning');
            
            toast.warning('⚠️ Low Engagement Alert', {
              description: `Class engagement is below ${(alertSettings.engagementThreshold * 100).toFixed(0)}%`,
              duration: 5000,
            });
          }
        }
      }
    }

    // Check for high confusion alert
    if (alertSettings.highConfusion) {
      const recentConfusion = recentEmotions.current
        .filter(e => e.emotion === 'confusion')
        .slice(0, 10);
      
      if (recentConfusion.length >= 5) {
        const confusionRate = recentConfusion.length / Math.min(10, recentEmotions.current.length);
        
        if (confusionRate > alertSettings.confusionThreshold) {
          const recentAlert = alertHistory.current.find(
            a => a.type === 'emotion' && 
            a.message.includes('High confusion') && 
            now.getTime() - a.timestamp.getTime() < 30000
          );
          
          if (!recentAlert) {
            const event: AlertEvent = {
              type: 'emotion',
              message: 'High confusion detected',
              data: { confusionRate },
              timestamp: now,
            };
            addAlert(event);
            playSound('warning');
            
            toast.warning('⚠️ High Confusion Alert', {
              description: 'Multiple students showing signs of confusion',
              duration: 5000,
            });
          }
        }
      }
    }
  }, [alertSettings, addAlert, playSound]);

  const alertSessionStart = useCallback((sessionName: string) => {
    if (!alertSettings.sessionStart) return;
    
    const event: AlertEvent = {
      type: 'session',
      message: `Session started: ${sessionName}`,
      timestamp: new Date(),
    };
    
    addAlert(event);
    playSound('info');
    
    toast.success('🎓 Session Started', {
      description: sessionName,
      duration: 4000,
    });
  }, [alertSettings.sessionStart, addAlert, playSound]);

  const alertSessionEnd = useCallback((sessionName: string, attendanceCount: number) => {
    if (!alertSettings.sessionEnd) return;
    
    const event: AlertEvent = {
      type: 'session',
      message: `Session ended: ${sessionName}`,
      data: { attendanceCount },
      timestamp: new Date(),
    };
    
    addAlert(event);
    playSound('info');
    
    toast.success('✓ Session Completed', {
      description: `${sessionName} - ${attendanceCount} students attended`,
      duration: 5000,
    });
  }, [alertSettings.sessionEnd, addAlert, playSound]);

  const getAlertHistory = useCallback(() => {
    return [...alertHistory.current];
  }, []);

  const clearAlertHistory = useCallback(() => {
    alertHistory.current = [];
    recentEmotions.current = [];
  }, []);

  return {
    alertAttendanceMarked,
    alertUnknownFace,
    alertSessionStart,
    alertSessionEnd,
    trackEmotion,
    getAlertHistory,
    clearAlertHistory,
  };
}
