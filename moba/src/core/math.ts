import { dhypot, dcos, dsin, datan2 } from './dmath';
// Basit 2D vektör yardımcıları. Simülasyon tamamen 2D (x, y) düzlemde çalışır;
// render katmanı y'yi 3D'de z eksenine eşler.

export interface Vec2 {
  x: number;
  y: number;
}

export const v2 = (x = 0, y = 0): Vec2 => ({ x, y });
export const vcopy = (a: Vec2): Vec2 => ({ x: a.x, y: a.y });
export const vadd = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const vsub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const vscale = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s });
export const vlen = (a: Vec2): number => dhypot(a.x, a.y);
export const vdist = (a: Vec2, b: Vec2): number => dhypot(a.x - b.x, a.y - b.y);
export const vdist2 = (a: Vec2, b: Vec2): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};
export const vnorm = (a: Vec2): Vec2 => {
  const l = dhypot(a.x, a.y);
  return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};
export const vdir = (from: Vec2, to: Vec2): Vec2 => vnorm(vsub(to, from));
export const vlerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const vangle = (a: Vec2): number => datan2(a.y, a.x);
export const vfromAngle = (ang: number, len = 1): Vec2 => ({ x: dcos(ang) * len, y: dsin(ang) * len });
export const vdot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;

/** a'dan b'ye en fazla maxDist kadar ilerlenmiş nokta. */
export const vtoward = (a: Vec2, b: Vec2, maxDist: number): Vec2 => {
  const d = vdist(a, b);
  if (d <= maxDist || d < 1e-9) return vcopy(b);
  return vlerp(a, b, maxDist / d);
};

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** p noktasının [a,b] doğru parçasına uzaklığı. */
export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-9) return vdist(p, a);
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / len2, 0, 1);
  return dhypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/** İki açının en kısa farkı (-PI..PI). */
export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Deterministik, tohumlanabilir RNG (mulberry32). */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
  int(lo: number, hiInclusive: number): number {
    return Math.floor(this.range(lo, hiInclusive + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m.toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}
