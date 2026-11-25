/// <reference lib="webworker" />
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import { HAND_PHOTO_LABELS, type HandPhotoPrediction, type PhotoRequest, type PhotoResponse } from './gojoImageProtocol';

const SIZE = 128;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const canvas = new OffscreenCanvas(SIZE, SIZE);
const context = canvas.getContext('2d', { willReadFrequently: true });
const worker = self as DedicatedWorkerGlobalScope;
let model: InferenceSession | undefined;
let threshold = 1;

/** 내장 ONNX와 CPU 런타임을 같은 사이트에서 불러옵니다. */
async function initialize(root: string): Promise<void> {
  env.wasm.numThreads = 1;
  const files = new URL('gesture-image-model-multiview/', root);
  const metadata = await fetch(new URL('model-info.json', files));
  if (!metadata.ok) throw Error('모델 정보를 불러오지 못했어요.');
  const info = await metadata.json();
  if (info.size !== SIZE || listKey(info.labels) !== listKey(HAND_PHOTO_LABELS) ||
      typeof info.threshold !== 'number' || info.threshold <= 0 || info.threshold > 1) {
    throw Error('사진 모델 정보가 현재 실험 화면과 맞지 않아요.');
  }
  model = await InferenceSession.create(new URL('hand-image.onnx', files).href, { executionProviders: ['wasm'] });
  threshold = info.threshold;
}

function listKey(value: unknown): string {
  return Array.isArray(value) ? value.join('|') : '';
}

/** 관절은 손을 자를 범위에만 사용하고, 손끝이 잘리지 않도록 그 주위에 여백을 둡니다. */
async function classify({ at, image, points }: Extract<PhotoRequest, { type: 'classify' }>): Promise<HandPhotoPrediction | null> {
  const bitmap = image;
  try {
    if (!model || !context || points.length !== 21) return null;
    const xs = points.map(p => p.x * bitmap.width);
    const ys = points.map(p => p.y * bitmap.height);
    const left = Math.min(...xs), top = Math.min(...ys);
    const right = Math.max(...xs), bottom = Math.max(...ys);
    const side = Math.max(right - left, bottom - top) * 1.4;
    if (!Number.isFinite(side) || side < 24 || side > Math.max(bitmap.width, bitmap.height) * 1.3) return null;
    const x = (left + right - side) / 2, y = (top + bottom - side) / 2;
    context.fillStyle = '#999';
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(bitmap, x, y, side, side, 0, 0, SIZE, SIZE);
  } finally {
    bitmap.close();
  }

  const rgba = context.getImageData(0, 0, SIZE, SIZE).data;
  const pixels = SIZE * SIZE;
  const rgb = new Float32Array(pixels * 3);
  for (let channel = 0; channel < 3; channel++) {
    for (let i = 0; i < pixels; i++) {
      rgb[channel * pixels + i] = (rgba[i * 4 + channel] / 255 - MEAN[channel]) / STD[channel];
    }
  }

  const start = performance.now();
  const output = await model.run({ image: new Tensor('float32', rgb, [1, 3, SIZE, SIZE]) });
  const logits = output.logits.data as Float32Array;
  let best = 0;
  for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
  // 큰 로짓을 먼저 빼서 지수 계산이 범위를 벗어나지 않게 합니다.
  const exponential = Array.from(logits, value => Math.exp(value - logits[best]));
  const total = exponential.reduce((sum, value) => sum + value, 0);
  const crossedScore = exponential[0] / total;
  const label = best === 0 && crossedScore < threshold ? null : HAND_PHOTO_LABELS[best];
  return { at, label, crossedScore, confidence: exponential[best] / total, duration: performance.now() - start };
}

worker.onmessage = async ({ data }: MessageEvent<PhotoRequest>) => {
  function post(result: PhotoResponse) { worker.postMessage(result); }
  try {
    if (data.type === 'init') {
      await initialize(data.root);
      post({ type: 'ready' });
    } else {
      post({ type: 'prediction', prediction: await classify(data) });
    }
  } catch (error) {
    post({ type: 'error', message: String(error) });
  }
};
