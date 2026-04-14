import * as faceapi from 'face-api.js';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';

let modelsLoaded = false;
let loadingPromise: Promise<void> | null = null;

export async function loadFaceApiModels(): Promise<void> {
  if (modelsLoaded) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
      ]);
      modelsLoaded = true;
      console.log('Face-api.js models loaded successfully');
    } catch (err) {
      loadingPromise = null;
      throw err;
    }
  })();

  return loadingPromise;
}

export function areModelsLoaded(): boolean {
  return modelsLoaded;
}

/**
 * Detect faces in a video element and return face descriptors (128-dim embeddings)
 */
export type FaceDetectionWithExpression = faceapi.WithFaceDescriptor<
  faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }>
> & { expressions?: faceapi.FaceExpressions };

export async function detectAndExtractFromVideo(
  video: HTMLVideoElement
): Promise<FaceDetectionWithExpression[]> {
  if (!modelsLoaded) {
    await loadFaceApiModels();
  }

  const detections = await faceapi
    .detectAllFaces(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors()
    .withFaceExpressions();

  return detections as unknown as FaceDetectionWithExpression[];
}

/**
 * Map face-api.js expressions to our 4 emotion classes
 */
export function mapExpressionsToEmotion(
  expressions: faceapi.FaceExpressions
): { emotion: 'engagement' | 'confusion' | 'boredom' | 'frustration'; confidence: number } {
  const expr = expressions as unknown as Record<string, number>;
  
  // Map face-api expressions → our 4 emotion classes
  const engagement = (expr.happy ?? 0) * 0.7 + (expr.surprised ?? 0) * 0.3;
  const confusion = (expr.surprised ?? 0) * 0.4 + (expr.fearful ?? 0) * 0.3 + (expr.sad ?? 0) * 0.3;
  const boredom = (expr.neutral ?? 0) * 0.8 + (expr.sad ?? 0) * 0.2;
  const frustration = (expr.angry ?? 0) * 0.6 + (expr.disgusted ?? 0) * 0.3 + (expr.sad ?? 0) * 0.1;

  const scores = { engagement, confusion, boredom, frustration } as const;
  let best: keyof typeof scores = 'engagement';
  let bestScore = 0;
  for (const [key, val] of Object.entries(scores)) {
    if (val > bestScore) {
      bestScore = val;
      best = key as keyof typeof scores;
    }
  }

  return { emotion: best, confidence: Math.min(1, Math.max(0.1, bestScore)) };
}

/**
 * Detect faces in an image element and return face descriptors
 */
export async function detectAndExtractFromImage(
  image: HTMLImageElement | HTMLCanvasElement
): Promise<faceapi.WithFaceDescriptor<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }>>[]> {
  if (!modelsLoaded) {
    await loadFaceApiModels();
  }

  const detections = await faceapi
    .detectAllFaces(image, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors();

  return detections;
}

/**
 * Extract a single face embedding from a canvas/image, returns null if no face found
 */
export async function extractEmbeddingFromCanvas(
  canvas: HTMLCanvasElement
): Promise<Float32Array | null> {
  const detections = await detectAndExtractFromImage(canvas);
  if (detections.length === 0) return null;
  return detections[0].descriptor;
}

/**
 * Compare two face descriptors using Euclidean distance
 * face-api.js uses Euclidean distance; < 0.6 is typically a match
 */
export function compareFaceDescriptors(a: Float32Array, b: Float32Array): number {
  return faceapi.euclideanDistance(a, b);
}

/**
 * Convert a Float32Array descriptor to a regular number array for storage
 */
export function descriptorToArray(descriptor: Float32Array): number[] {
  return Array.from(descriptor);
}

/**
 * Convert a stored number array back to Float32Array for comparison
 */
export function arrayToDescriptor(arr: number[]): Float32Array {
  return new Float32Array(arr);
}
