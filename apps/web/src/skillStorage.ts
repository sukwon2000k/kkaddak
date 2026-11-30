import { api } from './accountApi';
import { POSE_NAMES } from '../../../packages/core/src/controller';
import type { SkillGesture } from '../../../packages/core/src/skillMenu';

export const SKILL_POSES = ['victory', 'hook', 'point', 'fist', 'palm', 'pinch', 'gojo'] as const satisfies readonly SkillGesture[];
export type SkillPose = (typeof SKILL_POSES)[number];
export const SKILL_POSE_NAMES = { ...POSE_NAMES, gojo: '무량공처' };
export const SKILL_DISPLAY_LABELS = { original: '원본 크기', fullscreen: '전체 화면 채우기', contain: '비율 유지', corner: '모서리 작게', translucent: '반투명 오버레이' } as const;
export type SkillDisplayMode = keyof typeof SKILL_DISPLAY_LABELS;
export const MAX_SKILL_VOLUME = 150;

export function skillVolume(volume: number | undefined): number {
  return typeof volume === 'number' && Number.isFinite(volume) ? Math.min(MAX_SKILL_VOLUME, Math.max(0, Math.round(volume))) : 100;
}

function displayModeFor(mode: SkillDisplayMode): SkillDisplayMode {
  return Object.hasOwn(SKILL_DISPLAY_LABELS, mode) ? mode : 'original';
}
export type VideoClip = { start: number; end: number };

/** 이전 스킬과 새 영상은 앞 5초를 사용하고 파일 길이 안으로 보정합니다. */
export function videoClipFor(clip: VideoClip | undefined, duration = Infinity): VideoClip {
  if (clip && Number.isFinite(clip.start) && Number.isFinite(clip.end) &&
      clip.start >= 0 && clip.end > clip.start && clip.start < duration) {
    return {start: clip.start, end: Math.min(clip.end, duration)};
  }
  return {start: 0, end: Math.min(5, duration)};
}

export type Skill = { id: string; name: string; gesture: SkillPose; video: File | null; audio: File | null; displayMode: SkillDisplayMode; videoClip?: VideoClip; videoDuration?: number; volume?: number; scrollFallback?: boolean };

const DATABASE = 'kkaddak.skill-effects';
const STORE = 'skills';

/** 영상과 음향을 브라우저에 함께 저장합니다. 연결 수정이나 삭제는 한 트랜잭션으로 처리합니다. */
function openSkills(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
      // 탭 두 개에서 같은 동작을 동시에 저장해도 한 스킬에만 연결합니다.
      store.createIndex('gesture', 'gesture', { unique: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** 저장 완료까지 기다리고, 중간 오류가 생기면 이전 데이터가 유지되도록 합니다. */
async function useStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openSkills();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(request.error ?? transaction.error);
    });
  } finally {
    database.close();
  }
}

/** 이 브라우저에서 앞서 등록한 스킬과 파일을 복구합니다. */
export async function loadSkills(): Promise<Skill[]> {
  const skills = await useStore<Skill[]>('readonly', store => store.getAll());
  // 이전 브라우저에 저장된 스킬은 파일과 연결을 유지하고 원본 크기로 표시합니다.
  return skills.map(skill => ({ ...skill, displayMode: displayModeFor(skill.displayMode), volume: skillVolume(skill.volume), scrollFallback: skill.gesture === 'gojo' && skill.scrollFallback === true }));
}

/** 같은 ID는 수정하고 새 ID는 추가합니다. 중복 제스처는 IndexedDB가 거부합니다. */
export function saveSkill(skill: Skill): Promise<IDBValidKey> {
  return useStore('readwrite', store => store.put(skill));
}

/** 지정한 스킬의 연결 정보와 저장한 두 파일을 함께 삭제합니다. */
export function deleteSkill(id: string): Promise<undefined> {
  return useStore('readwrite', store => store.delete(id));
}

type ServerSkill = Omit<Skill, 'video' | 'audio' | 'videoClip'> & {
  videoId: string | null; audioId: string | null; videoName: string | null; audioName: string | null; videoClip: VideoClip | null;
};

export type SkillSummary = Pick<ServerSkill, 'id' | 'name' | 'gesture' | 'videoId' | 'audioId'>;

/** 내 정보에서는 미디어 파일을 다운로드하지 않고 계정에 등록된 목록만 읽는다. */
export function listAccountSkills(signal?: AbortSignal) {
  return api<ServerSkill[]>('/skills', {signal});
}

const storedMedia = new WeakMap<File, string>();

async function downloadMedia(id: string | null, name: string | null): Promise<File | null> {
  if (!id) return null;
  const response = await fetch(`/api/media/${id}`);
  if (!response.ok) throw new Error('저장한 효과 파일을 불러오지 못했어요.');
  const blob = await response.blob();
  const file = new File([blob], name ?? id, { type: blob.type });
  storedMedia.set(file, id);
  return file;
}

/** 재생기는 기존 File 인터페이스를 사용합니다. 이미 내려받은 파일은 다시 내려받지 않습니다. */
export async function loadAccountSkills(previous: Skill[] = []): Promise<Skill[]> {
  const rows = await listAccountSkills();
  const existing = new Map(previous.flatMap(skill => [skill.video, skill.audio]).flatMap(file => {
    const id = file && storedMedia.get(file);
    return id && file ? [[id, file] as const] : [];
  }));
  return Promise.all(rows.map(async row => {
    const [video, audio] = await Promise.all([
      (row.videoId && existing.get(row.videoId)) || downloadMedia(row.videoId, row.videoName),
      (row.audioId && existing.get(row.audioId)) || downloadMedia(row.audioId, row.audioName),
    ]);
    return {id: row.id, name: row.name, gesture: row.gesture, displayMode: displayModeFor(row.displayMode), volume: skillVolume(row.volume), scrollFallback: row.gesture === 'gojo' && row.scrollFallback === true, video, audio, videoClip: row.videoClip ?? undefined};
  }));
}

/** 같은 계정의 기존 파일은 ID로 연결하고, 새 파일과 편집 정보는 한 요청으로 저장합니다. */
export async function saveAccountSkill(skill: Skill): Promise<ServerSkill> {
  const body = new FormData();
  const videoId = skill.video && storedMedia.get(skill.video);
  const audioId = skill.audio && storedMedia.get(skill.audio);
  if (skill.video && !videoId) body.set('video', skill.video);
  if (skill.audio && !audioId) body.set('audio', skill.audio);
  body.set('metadata', JSON.stringify({
    name: skill.name, gesture: skill.gesture, displayMode: skill.displayMode, volume: skillVolume(skill.volume),
    scrollFallback: skill.gesture === 'gojo' && skill.scrollFallback === true,
    videoId, audioId, start: skill.videoClip?.start, end: skill.videoClip?.end, duration: skill.videoDuration,
  }));
  const result = await api<ServerSkill>(`/skills/${encodeURIComponent(skill.id)}`, { method:'PUT', body });
  if (skill.video && result.videoId) storedMedia.set(skill.video, result.videoId);
  if (skill.audio && result.audioId) storedMedia.set(skill.audio, result.audioId);
  return result;
}
