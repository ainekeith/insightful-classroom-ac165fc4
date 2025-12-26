import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Camera, CameraOff, Check, X, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface FaceEnrollmentProps {
  studentId: string;
  studentName: string;
  onComplete: (embedding: number[]) => void;
  onCancel: () => void;
  requiredCaptures?: number;
}

// Simulated face embedding extraction
// In production, this would call an edge function with a real face recognition model
function extractFaceEmbedding(imageData: string): number[] {
  // Generate a pseudo-random but consistent embedding based on image data
  const hash = imageData.split('').reduce((acc, char) => {
    return ((acc << 5) - acc) + char.charCodeAt(0);
  }, 0);
  
  // Create a 128-dimensional embedding (standard for face recognition)
  const embedding: number[] = [];
  let seed = Math.abs(hash);
  for (let i = 0; i < 128; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    embedding.push((seed / 0x7fffffff) * 2 - 1); // Normalize to [-1, 1]
  }
  
  // Normalize the embedding vector
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  return embedding.map(val => val / magnitude);
}

// Calculate cosine similarity between two embeddings
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function FaceEnrollment({
  studentId,
  studentName,
  onComplete,
  onCancel,
  requiredCaptures = 5,
}: FaceEnrollmentProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [captures, setCaptures] = useState<{ image: string; embedding: number[] }[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const progress = (captures.length / requiredCaptures) * 100;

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
    }
  };

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const captureFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isProcessing) return;

    setIsProcessing(true);
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setIsProcessing(false);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    
    // Extract face embedding
    const embedding = extractFaceEmbedding(imageData);
    
    // Check if embedding is distinct enough from previous captures
    const isDuplicate = captures.some(c => cosineSimilarity(c.embedding, embedding) > 0.95);
    
    if (isDuplicate) {
      toast.warning('Please move your face slightly for variety');
      setIsProcessing(false);
      return;
    }

    setCaptures(prev => [...prev, { image: imageData, embedding }]);
    toast.success(`Capture ${captures.length + 1}/${requiredCaptures} complete`);
    setIsProcessing(false);
  }, [captures, requiredCaptures, isProcessing]);

  const startCountdownCapture = () => {
    setCountdown(3);
  };

  useEffect(() => {
    if (countdown === null) return;
    
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      captureFrame();
      setCountdown(null);
    }
  }, [countdown, captureFrame]);

  const handleComplete = async () => {
    if (captures.length < requiredCaptures) return;

    setIsProcessing(true);
    
    // Average all embeddings to create a robust representation
    const avgEmbedding: number[] = [];
    for (let i = 0; i < 128; i++) {
      avgEmbedding[i] = captures.reduce((sum, c) => sum + c.embedding[i], 0) / captures.length;
    }
    
    // Normalize the average embedding
    const magnitude = Math.sqrt(avgEmbedding.reduce((sum, val) => sum + val * val, 0));
    const normalizedEmbedding = avgEmbedding.map(val => val / magnitude);

    // Upload first capture image as profile picture
    try {
      const imageBlob = await fetch(captures[0].image).then(r => r.blob());
      const fileName = `enrollments/${studentId}-${Date.now()}.jpg`;
      
      const { error: uploadError } = await supabase.storage
        .from('face-images')
        .upload(fileName, imageBlob, { contentType: 'image/jpeg' });

      if (uploadError) {
        console.error('Image upload error:', uploadError);
      }
    } catch (err) {
      console.error('Failed to upload enrollment image:', err);
    }

    stopCamera();
    onComplete(normalizedEmbedding);
    setIsProcessing(false);
  };

  const resetCaptures = () => {
    setCaptures([]);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="space-y-6">
      {/* Camera Preview */}
      <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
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

        {!isCameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
            <CameraOff className="h-12 w-12 mb-3 opacity-50" />
            <p className="text-sm">Camera is off</p>
          </div>
        )}

        {/* Countdown overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50">
            <span className="text-6xl font-bold text-primary animate-pulse">
              {countdown || 'Capturing...'}
            </span>
          </div>
        )}

        {/* Face guide overlay */}
        {isCameraActive && countdown === null && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-64 border-2 border-dashed border-primary/50 rounded-full" />
          </div>
        )}
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Enrollment Progress</span>
          <span className="font-medium text-foreground">{captures.length}/{requiredCaptures}</span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Capture Thumbnails */}
      {captures.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {captures.map((capture, idx) => (
            <div key={idx} className="relative shrink-0">
              <img
                src={capture.image}
                alt={`Capture ${idx + 1}`}
                className="h-16 w-16 rounded-lg object-cover border border-border"
              />
              <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-engagement flex items-center justify-center">
                <Check className="h-3 w-3 text-white" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Instructions */}
      <div className="text-sm text-muted-foreground bg-secondary/30 rounded-lg p-3">
        <p className="font-medium text-foreground mb-1">Enrollment Instructions:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Position your face within the oval guide</li>
          <li>Look directly at the camera</li>
          <li>Vary your angle slightly between captures</li>
          <li>Ensure good lighting on your face</li>
        </ul>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      {/* Controls */}
      <div className="flex gap-3">
        {!isCameraActive ? (
          <>
            <Button onClick={onCancel} variant="outline" className="flex-1">
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button onClick={startCamera} variant="glow" className="flex-1">
              <Camera className="h-4 w-4" />
              Start Camera
            </Button>
          </>
        ) : captures.length >= requiredCaptures ? (
          <>
            <Button onClick={resetCaptures} variant="outline" className="flex-1">
              <RotateCcw className="h-4 w-4" />
              Retake All
            </Button>
            <Button 
              onClick={handleComplete} 
              variant="success" 
              className="flex-1"
              disabled={isProcessing}
            >
              <Check className="h-4 w-4" />
              {isProcessing ? 'Saving...' : 'Complete Enrollment'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={stopCamera} variant="outline" className="flex-1">
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </Button>
            <Button 
              onClick={startCountdownCapture} 
              variant="glow" 
              className="flex-1"
              disabled={isProcessing || countdown !== null}
            >
              <Camera className="h-4 w-4" />
              {countdown !== null ? 'Get Ready...' : `Capture (${captures.length + 1}/${requiredCaptures})`}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
