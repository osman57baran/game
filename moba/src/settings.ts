export type Quality = 'ultra' | 'high' | 'low';

export interface GameSettings {
  volume: number;
  music: number;
  quality: Quality;
  showDamage: boolean;
  castMode: 'indicator' | 'quick';
  cameraLocked: boolean;
  /** Kamera yüksekliği çarpanı. */
  cameraHeight: number;
  touchControls: 'auto' | 'on' | 'off';
}

const KEY = 'kristal-vadisi-settings-v2';

const DEFAULTS: GameSettings = {
  volume: 0.6,
  music: 0.4,
  quality: 'high',
  showDamage: true,
  castMode: 'indicator',
  cameraLocked: true,
  cameraHeight: 1,
  touchControls: 'auto',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    const base = { ...DEFAULTS, quality: (isProbablyMobile() ? 'high' : 'ultra') as Quality };
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* depolama yok */
  }
}

export function isProbablyMobile(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
}

export function useTouch(s: GameSettings): boolean {
  if (s.touchControls === 'on') return true;
  if (s.touchControls === 'off') return false;
  return isProbablyMobile();
}
