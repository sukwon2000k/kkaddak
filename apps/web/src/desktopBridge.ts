import type { SkillDisplayMode } from './skillStorage';

export type MacPermissionState = {
  camera: 'not-determined' | 'granted' | 'denied' | 'restricted' | 'unknown';
  accessibility: boolean;
};

export type DesktopCommand = { command: string; x?: number; y?: number; value?: number };
export type DesktopFeedback = {
  active: boolean;
  lost: boolean;
  mode: string;
  title: string;
  kind: 'opening' | 'menu' | 'skills' | 'windows' | '';
  labels: string[];
  selected: number;
  progress: number;
};
export type DesktopMedia = {
  id: string;
  video: string | null;
  audio: string | null;
  start: number;
  end: number;
  displayMode: SkillDisplayMode;
  volume: number;
};
export type MediaResult = 'complete' | 'error' | 'cancelled';

declare global {
  interface Window {
    kkaddakDesktop?: {
      platform?: string;
      macArmResult?(mode: 'guest' | 'account'): Promise<boolean | 'shortcut' | 'session' | 'accessibility' | 'helper'>;
      macPermissions?(): Promise<MacPermissionState | null>;
      macPermissionSettings?(name: 'camera' | 'accessibility'): Promise<boolean>;
      google(challenge: string): Promise<boolean>;
      arm(mode: 'guest' | 'account'): Promise<boolean>;
      stop(): void;
      input(event: DesktopCommand): void;
      minimize(): void;
      setTheme?(dark: boolean): void;
      overlay(state: DesktopFeedback & { hide: boolean }): void;
      playMedia(state: DesktopMedia): Promise<boolean>;
      stopMedia(): void;
      onMediaDone(handler: (id: string, result: MediaResult) => void): () => void;
      onPointerError?(handler: () => void): () => void;
      onStopped(handler: () => void): () => void;
    };
    kkaddakOverlay?: {
      ready(): void;
      onDraw(handler: (state: (DesktopFeedback & { x: number; y: number; clickResult?: 'sent' | 'rejected' | null }) | null) => void): () => void;
      onPlay(handler: (state: DesktopMedia) => void): () => void;
      onStop(handler: () => void): () => void;
      complete(id: string, result: 'complete' | 'error'): void;
    };
  }
}
