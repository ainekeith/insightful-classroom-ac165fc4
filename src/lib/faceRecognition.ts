import type { Student } from '@/types/database';
import { arrayToDescriptor, compareFaceDescriptors } from './faceApiService';

// Cosine similarity calculation (kept for backward compatibility)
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

export interface FaceMatchResult {
  studentId: string;
  studentName: string;
  similarity: number;
  distance: number;
  isMatch: boolean;
}

/**
 * Match a real face descriptor (Float32Array) against enrolled students
 * Uses Euclidean distance - lower is better. Threshold ~0.6 is standard.
 */
export function matchFaceDescriptorToStudent(
  descriptor: Float32Array,
  students: Student[],
  distanceThreshold: number = 0.6
): FaceMatchResult | null {
  const enrolledStudents = students.filter(s => s.face_embedding !== null);
  if (enrolledStudents.length === 0) return null;

  let bestMatch: FaceMatchResult | null = null;
  let bestDistance = Infinity;

  for (const student of enrolledStudents) {
    const storedEmbedding = student.face_embedding as number[];
    if (!storedEmbedding || !Array.isArray(storedEmbedding)) continue;

    const storedDescriptor = arrayToDescriptor(storedEmbedding);
    const distance = compareFaceDescriptors(descriptor, storedDescriptor);
    
    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = {
        studentId: student.id,
        studentName: `${student.first_name} ${student.last_name}`,
        similarity: Math.max(0, 1 - distance), // Convert distance to similarity score
        distance,
        isMatch: distance < distanceThreshold,
      };
    }
  }

  return bestMatch && bestMatch.isMatch ? bestMatch : null;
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
