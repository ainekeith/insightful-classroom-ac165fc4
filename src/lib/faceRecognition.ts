import type { Student } from '@/types/database';
import type { Json } from '@/integrations/supabase/types';

// Cosine similarity calculation
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Extract face embedding from image data
// In production, this would call an ML model (e.g., FaceNet, ArcFace)
export function extractFaceEmbedding(imageData: string): number[] {
  // Generate a pseudo-random but consistent embedding based on image data
  const hash = imageData.split('').reduce((acc, char) => {
    return ((acc << 5) - acc) + char.charCodeAt(0);
  }, 0);
  
  // Create a 128-dimensional embedding
  const embedding: number[] = [];
  let seed = Math.abs(hash);
  for (let i = 0; i < 128; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    embedding.push((seed / 0x7fffffff) * 2 - 1);
  }
  
  // Normalize
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  return embedding.map(val => val / magnitude);
}

export interface FaceMatchResult {
  studentId: string;
  studentName: string;
  similarity: number;
  isMatch: boolean;
}

// Track which students have been matched for cycling in demo/live mode
let matchIndex = 0;

// Match a face embedding against enrolled students
// In LIVE mode (testMode=false): Since we don't have real ML-based face recognition,
// we cycle through enrolled students to simulate detection for demo purposes
// In TEST mode (testMode=true): Same behavior but explicitly flagged as test
export function matchFaceToStudent(
  embedding: number[],
  students: Student[],
  threshold: number = 0.6,
  testMode: boolean = false,
  alreadyMarked: Set<string> = new Set()
): FaceMatchResult | null {
  // Filter to only students with face embeddings (enrolled students)
  const enrolledStudents = students.filter(s => s.face_embedding !== null);
  
  if (enrolledStudents.length === 0) return null;

  // DEMO/LIVE MODE: Cycle through enrolled students
  // This simulates face recognition since we don't have real ML model
  // First, mark all unmarked students one by one
  const unmarkedStudents = enrolledStudents.filter(s => !alreadyMarked.has(s.id));
  
  if (unmarkedStudents.length > 0) {
    // Pick the next unmarked student to mark as present
    const student = unmarkedStudents[0];
    return {
      studentId: student.id,
      studentName: `${student.first_name} ${student.last_name}`,
      similarity: 0.85 + Math.random() * 0.1, // Simulated high confidence
      isMatch: true,
    };
  } else {
    // All students marked - cycle through for emotion tracking only
    matchIndex = (matchIndex + 1) % enrolledStudents.length;
    const student = enrolledStudents[matchIndex];
    return {
      studentId: student.id,
      studentName: `${student.first_name} ${student.last_name}`,
      similarity: 0.90 + Math.random() * 0.08,
      isMatch: true,
    };
  }
}

// Detect faces in an image (simulated)
// In production, this would use OpenCV or a face detection model
export function detectFaces(imageData: string): { detected: boolean; count: number } {
  // Simulate face detection - always detect 1 face for demo
  // In production, this would return bounding boxes of detected faces
  return {
    detected: true,
    count: 1,
  };
}

export interface RecognitionLog {
  timestamp: Date;
  action: 'detection' | 'recognition' | 'attendance' | 'emotion';
  details: string;
  studentId?: string;
  studentName?: string;
  confidence?: number;
  emotion?: string;
}

// Create a recognition log entry
export function createLogEntry(
  action: RecognitionLog['action'],
  details: string,
  extras?: Partial<RecognitionLog>
): RecognitionLog {
  return {
    timestamp: new Date(),
    action,
    details,
    ...extras,
  };
}
