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
  distanceThreshold: number = 0.45,
  /** Minimum gap to the runner-up before we trust the match (avoids look-alike mix-ups). */
  ambiguityMargin: number = 0.06
): FaceMatchResult | null {
  const enrolledStudents = students.filter((s) => s.face_embedding !== null);
  if (enrolledStudents.length === 0) return null;

  let bestMatch: FaceMatchResult | null = null;
  let bestDistance = Infinity;
  let secondBestDistance = Infinity;

  for (const student of enrolledStudents) {
    // Supports both a single embedding and multi-capture enrollment (array of embeddings)
    const raw = student.face_embedding as number[] | number[][];
    if (!raw || !Array.isArray(raw) || raw.length === 0) continue;

    const embeddings: number[][] = Array.isArray(raw[0])
      ? (raw as number[][])
      : [raw as number[]];

    let studentDistance = Infinity;
    for (const emb of embeddings) {
      if (!Array.isArray(emb) || emb.length !== descriptor.length || !emb.every(Number.isFinite)) continue;
      const d = compareFaceDescriptors(descriptor, arrayToDescriptor(emb));
      if (d < studentDistance) studentDistance = d;
    }
    if (!isFinite(studentDistance)) continue;

    if (studentDistance < bestDistance) {
      secondBestDistance = bestDistance;
      bestDistance = studentDistance;
      bestMatch = {
        studentId: student.id,
        studentName: `${student.first_name} ${student.last_name}`,
        similarity: Math.max(0, 1 - studentDistance),
        distance: studentDistance,
        isMatch: false,
      };
    } else if (studentDistance < secondBestDistance) {
      secondBestDistance = studentDistance;
    }
  }

  if (!bestMatch) return null;

  const confidentEnough = bestDistance < distanceThreshold;
  const unambiguous =
    !isFinite(secondBestDistance) || secondBestDistance - bestDistance >= ambiguityMargin;

  bestMatch.isMatch = confidentEnough && unambiguous;
  return bestMatch.isMatch ? bestMatch : null;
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
