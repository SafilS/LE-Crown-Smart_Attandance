import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';
import { loadLiteRt, loadAndCompile, Tensor } from '@litertjs/core';
import { l2Normalize } from '@shared';

const SELFIE_MAX_SIZE = 1024;
const CROP_MARGIN = 0.1;

export class FaceError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FaceError';
  }
}

let detectorPromise = null;
let modelPromise = null;
let modelLoadFailed = false;
let modelLoadError = null;

async function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/wasm/mediapipe');
      return FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/blaze_face_short_range.tflite',
        },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });
    })().catch((err) => {
      detectorPromise = null;
      throw err;
    });
  }
  return detectorPromise;
}

async function getModel() {
  if (modelLoadFailed) return null;
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadLiteRt('/wasm/litert/');
      return loadAndCompile('/models/mobilefacenet.tflite', { accelerator: 'wasm' });
    })().catch((err) => {
      modelLoadFailed = true;
      modelLoadError = err;
      console.error('MobileFaceNet model failed to load:', err);
      return null;
    });
  }
  return modelPromise;
}

function normaliseCanvas(sourceCanvas) {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const longest = Math.max(srcW, srcH);
  const scale = longest > SELFIE_MAX_SIZE ? SELFIE_MAX_SIZE / longest : 1;
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0, width, height);
  return canvas;
}

function canvasToJpegBlob(canvas, quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new FaceError('Could not encode selfie JPEG.'))),
      'image/jpeg',
      quality,
    );
  });
}

function buildFaceFloat32(canvas, bbox, size) {
  const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(bbox.originX - bbox.width * CROP_MARGIN)));
  const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(bbox.originY - bbox.height * CROP_MARGIN)));
  const w = Math.max(1, Math.min(canvas.width - x, Math.floor(bbox.width * (1 + 2 * CROP_MARGIN))));
  const h = Math.max(1, Math.min(canvas.height - y, Math.floor(bbox.height * (1 + 2 * CROP_MARGIN))));

  const crop = document.createElement('canvas');
  crop.width = size;
  crop.height = size;
  const ctx = crop.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, x, y, w, h, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const floatData = new Float32Array(size * size * 3);
  let out = 0;
  for (let i = 0; i < data.length; i += 4) {
    floatData[out++] = (data[i] - 127.5) / 128.0;
    floatData[out++] = (data[i + 1] - 127.5) / 128.0;
    floatData[out++] = (data[i + 2] - 127.5) / 128.0;
  }
  return floatData;
}

/**
 * Validates that [sourceCanvas] contains exactly one face (MediaPipe),
 * computes the L2-normalised MobileFaceNet embedding (LiteRT WASM),
 * and returns { blob, embedding, modelError }.
 */
export async function processSelfie(sourceCanvas) {
  const norm = normaliseCanvas(sourceCanvas);
  const blob = await canvasToJpegBlob(norm, 0.85);

  const [detector, model] = await Promise.all([getDetector(), getModel()]);
  const result = detector.detect(norm);
  const detections = result?.detections ?? [];

  if (detections.length === 0) {
    throw new FaceError('No face found. Hold the phone at eye level in good light.');
  }
  if (detections.length > 1) {
    throw new FaceError('More than one face found. Only you should be in the photo.');
  }

  if (!model) {
    return {
      blob,
      embedding: null,
      modelError: modelLoadError?.message || 'Face recognition model is unavailable.',
    };
  }

  const bbox = detections[0].boundingBox;
  const inputDetails = model.getInputDetails();
  const shape = Array.from(inputDetails[0].shape);
  const size = shape[1] || 112;
  const floatData = buildFaceFloat32(norm, bbox, size);

  let inputTensor = null;
  let outputs = null;
  try {
    inputTensor = new Tensor(floatData, [1, size, size, 3]);
    outputs = await model.run(inputTensor);
    const outTensor = Array.isArray(outputs) ? outputs[0] : Object.values(outputs)[0];
    const raw = outTensor.toTypedArray();
    const embedding = l2Normalize(Array.from(raw));
    return { blob, embedding, modelError: null };
  } finally {
    inputTensor?.delete();
    if (outputs) {
      const list = Array.isArray(outputs) ? outputs : Object.values(outputs);
      for (const t of list) t?.delete();
    }
  }
}
