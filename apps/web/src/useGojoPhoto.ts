import { useCallback, useEffect, useRef } from 'react';
import type { Hand, Pose } from '../../../packages/core/src/controller';
import { hasExtendedCrossingFinger } from '../../../packages/core/src/gojoCandidate';
import type { SkillImagePose } from '../../../packages/core/src/skillMenu';
import type { PhotoRequest, PhotoResponse } from './gojoImageProtocol';

const PHOTO_INTERVAL_MS = 135;
const MAX_RESULT_AGE_MS = 380;
type Run = {
  worker: Worker;
  ready: boolean;
  lastRequest: number;
  busy: boolean;
  version: number;
  sentVersion: number;
  side?: Hand['side'];
  crossed: number;
  resultAt: number;
};

/** 무량공처를 등록한 스킬 선택·연습에서만 사진 모델을 불러오고, 일반 제어 프레임에는 관여하지 않습니다. */
export function useGojoPhoto(enabled: boolean) {
  const run = useRef<Run | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./gojoImage.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return;
    }
    const current: Run = { worker, ready: false, lastRequest: -Infinity, busy: false, version: 0, sentVersion: 0, crossed: 0, resultAt: -Infinity };
    run.current = current;
    const close = () => {
      if (run.current === current) run.current = null;
      worker.terminate();
    };
    worker.onerror = close;
    worker.onmessage = ({ data }: MessageEvent<PhotoResponse>) => {
      if (run.current !== current) return;
      if (data.type === 'error') { close(); return; }
      if (data.type === 'ready') { current.ready = true; return; }
      current.busy = false;
      if (current.sentVersion !== current.version) return;
      const sample = data.prediction;
      if (!sample) { current.crossed = 0; current.resultAt = -Infinity; return; }
      const consecutive = sample.at - current.resultAt <= MAX_RESULT_AGE_MS;
      current.crossed = sample.label === 'crossed' ? (consecutive ? current.crossed : 0) + 1 : 0;
      current.resultAt = sample.at;
    };
    worker.postMessage({ type: 'init', root: new URL(import.meta.env.BASE_URL, location.href).href } satisfies PhotoRequest);
    return close;
  }, [enabled]);

  /** MediaPipe는 선택한 손의 위치만 제공합니다. 교차 확인은 영상의 손 영역으로 합니다. */
  return useCallback((video: HTMLVideoElement | null, hand: Hand | undefined, pose: Pose, at: number): SkillImagePose => {
    const current = run.current;
    if (!enabled || !current) return null;
    if (!video || !video.videoHeight || !hand || pose === 'fist' || pose === 'palm' ||
        !hasExtendedCrossingFinger(hand.points, video.videoWidth / video.videoHeight)) {
      if (current.side) current.version++;
      current.side = undefined;
      current.crossed = 0;
      current.resultAt = -Infinity;
      return null;
    }
    if (current.side !== hand.side) {
      current.version++;
      current.side = hand.side;
      current.crossed = 0;
      current.resultAt = -Infinity;
    }
    if (current.ready && !current.busy && at - current.lastRequest >= PHOTO_INTERVAL_MS) {
      current.busy = true;
      current.lastRequest = at;
      const version = current.version;
      void createImageBitmap(video).then(image => {
        if (run.current !== current || current.version !== version) {
          image.close();
          current.busy = false;
          return;
        }
        current.sentVersion = version;
        current.worker.postMessage({ type: 'classify', at, image, points: hand.points } satisfies PhotoRequest, [image]);
      }).catch(() => { current.busy = false; });
    }
    if (at - current.resultAt > MAX_RESULT_AGE_MS) return 'pending';
    return current.crossed >= 2 ? 'gojo' : current.crossed ? 'pending' : null;
  }, [enabled]);
}
