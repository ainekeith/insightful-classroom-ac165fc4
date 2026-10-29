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
export async function detectAndExtractFromVideo(
  video: HTMLVideoElement
): Promise<faceapi.WithFaceDescriptor<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }>>[]> {
  if (!modelsLoaded) {
    await loadFaceApiModels();
  }

  const detections = await faceapi
    .detectAllFaces(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors();

  return detections;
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
  if (detections.length !== 1 || detections[0].detection.box.width < 80 || detections[0].detection.box.height < 80) return null;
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
