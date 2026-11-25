import type { Hand } from '../../../packages/core/src/controller';

export const HAND_PHOTO_LABELS = ['crossed', 'v', 'two-together', 'pinch-like', 'other'] as const;
export type HandPhotoLabel = typeof HAND_PHOTO_LABELS[number];
export type HandPhotoPrediction = {
  at: number;
  label: HandPhotoLabel | null;
  crossedScore: number;
  confidence: number;
  duration: number;
};

export type PhotoRequest =
  | { type: 'init'; root: string }
  | { type: 'classify'; at: number; image: ImageBitmap; points: Hand['points'] };

export type PhotoResponse =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'prediction'; prediction: HandPhotoPrediction | null };
