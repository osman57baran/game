export interface GameSettings {
  volume: number;
  music: number;
  quality: 'high' | 'low';
  showDamage: boolean;
  castMode: 'indicator' | 'quick';
  cameraLocked: boolean;
  touchControls: 'auto' | 'on' | 'off';
}

const KEY = 'kristal-vadisi-settings-v1';

const DEFAULTS: GameSettings = {
  volume: 0.6,
  music: 0.4,
  quality: 'high',
  showDamage: true,
  castMode: 'indicator',
  cameraLocked: true,
  touchControls: 'auto',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, quality: isProbablyMobile() ? 'low' : 'high' };
    return { ...DEFAULTS, ...JSON.parse(raw) };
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
