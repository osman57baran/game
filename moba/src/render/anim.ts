import * as THREE from 'three';

/** Ortak iskelet hareketleri: tools/karakter/animasyon.py üretir. */
interface Clip {
  n: number;
  dur: number;
  loop: boolean;
  q: Int16Array;
  h: Float32Array;
}

interface AnimFile {
  bones: string[];
  clips: Record<string, { n: number; dur: number; loop: boolean; q: string; h: number[][] }>;
}

let bones: string[] = [];
let upperMask = new Float32Array(0);
const clips = new Map<string, Clip>();

export async function loadAnims(url: string): Promise<void> {
  const f = (await (await fetch(url)).json()) as AnimFile;
  bones = f.bones;
  // Yürürken yapılan saldırıda yalnızca üst gövde oynar
  upperMask = Float32Array.from(bones, (b) => (/^(hips|thigh|calf|foot|toe)/.test(b) ? 0 : b === 'spine' ? 0.6 : 1));
  for (const [k, c] of Object.entries(f.clips)) {
    const bin = atob(c.q);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    clips.set(k, { n: c.n, dur: c.dur, loop: c.loop, q: new Int16Array(u8.buffer), h: Float32Array.from(c.h.flat()) });
  }
}

export const clipDuration = (name: string): number => clips.get(name)?.dur ?? 1;

/** Klipten t anındaki pozu out'a yazar (kemik başına 4 + sonda kalça ötelemesi 3). */
function sample(c: Clip, t: number, out: Float32Array): void {
  const nb = bones.length;
  let u = c.loop ? (((t / c.dur) % 1) + 1) % 1 : Math.min(1, Math.max(0, t / c.dur));
  u *= c.n - 1;
  const a = Math.min(c.n - 1, Math.floor(u));
  const b = Math.min(c.n - 1, a + 1);
  const f = u - a;
  const g = (1 - f) / 32767;
  const e = f / 32767;
  const s = nb * 4;
  for (let i = 0; i < s; i++) out[i] = c.q[a * s + i] * g + c.q[b * s + i] * e;
  for (let i = 0; i < 3; i++) out[s + i] = c.h[a * 3 + i] * (1 - f) + c.h[b * 3 + i] * f;
}

function blend(a: Float32Array, b: Float32Array, w: number, mask: Float32Array | null): void {
  const nb = bones.length;
  for (let i = 0; i < nb; i++) {
    const k = mask ? w * mask[i] : w;
    if (k <= 0) continue;
    const o = i * 4;
    const d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3];
    const s = d < 0 ? -k : k;
    for (let j = 0; j < 4; j++) a[o + j] = a[o + j] * (1 - k) + b[o + j] * s;
  }
  const k = mask ? 0 : w;
  const o = nb * 4;
  for (let j = 0; j < 3; j++) a[o + j] = a[o + j] * (1 - k) + b[o + j] * k;
}

const tmp = new Float32Array(256);
const ease = (x: number) => x * x * (3 - 2 * x);

/** Bir karakterin poz durumu: temel döngü + üstüne binen tek seferlik hareket. */
export class CharAnim {
  private nodes: (THREE.Object3D | undefined)[];
  private hipY: number;
  private pose: Float32Array;
  private from: Float32Array;
  private base = 'idle';
  private baseT = Math.random() * 3;
  private mix = 1;
  private once: { clip: Clip; t: number; speed: number; full: boolean; hold: boolean } | null = null;
  private dyn: { b: THREE.Object3D; i: number; a: number; v: number; s: number }[] = [];
  private started = false;
  private phase = Math.random() * 10;

  constructor(root: THREE.Object3D) {
    const map = new Map<string, THREE.Object3D>();
    root.traverse((o) => map.set(o.name, o));
    this.nodes = bones.map((b) => map.get(b));
    this.hipY = this.nodes[0]?.position.y ?? 1;
    this.pose = new Float32Array(bones.length * 4 + 3);
    this.from = new Float32Array(this.pose.length);
    for (const [n, o] of map) {
      const m = /^(cape|tail)(\d)$/.exec(n);
      if (m) this.dyn.push({ b: o, i: Number(m[2]), a: 0, v: 0, s: 0 });
    }
  }

  setBase(name: string): void {
    if (name === this.base) return;
    this.from.set(this.pose);
    this.mix = this.started ? 0 : 1;
    this.base = name;
    this.baseT = 0;
  }

  /** Tek seferlik hareket. dur verilirse klip o süreye sığdırılır; hold sonda donar (ölüm). */
  play(name: string, dur?: number, full = false, hold = false): void {
    const clip = clips.get(name);
    if (!clip) return;
    this.once = { clip, t: 0, speed: dur ? clip.dur / dur : 1, full, hold };
  }

  stop(): void {
    this.once = null;
  }

  update(dt: number, speed = 1, lean = 0): void {
    const c = clips.get(this.base);
    if (!c) return;
    this.started = true;
    this.baseT += dt * speed;
    sample(c, this.baseT, this.pose);
    if (this.mix < 1) {
      this.mix = Math.min(1, this.mix + dt / 0.16);
      blend(this.pose, this.from, 1 - ease(this.mix), null);
    }
    const o = this.once;
    if (o) {
      o.t += dt * o.speed;
      const left = (o.clip.dur - o.t) / o.speed;
      if (left <= 0 && !o.hold) this.once = null;
      else {
        sample(o.clip, o.t, tmp);
        const w = Math.min(1, o.t / o.speed / 0.07) * (o.hold ? 1 : Math.min(1, left / 0.14));
        blend(this.pose, tmp, ease(w), o.full ? null : upperMask);
      }
    }
    const p = this.pose;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n) n.quaternion.set(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]).normalize();
    }
    const h = this.nodes[0];
    const k = this.nodes.length * 4;
    if (h) h.position.set(p[k] * this.hipY, p[k + 1] * this.hipY, p[k + 2] * this.hipY);
    // Pelerin / saç kuyruğu: yaylı ikincil hareket
    if (this.dyn.length) {
      this.phase += dt * (2 + lean * 5);
      const s = Math.min(dt, 0.05);
      for (const d of this.dyn) {
        const wave = Math.sin(this.phase * 1.3 - d.i * 1.1) * (0.03 + lean * 0.09);
        const target = (d.i === 1 ? 0.05 + lean * 0.3 : lean * 0.14) + wave;
        d.v += ((target - d.a) * 60 - d.v * 9) * s;
        d.a += d.v * s;
        d.b.rotation.set(d.a, 0, Math.sin(this.phase * 0.7 + d.i) * 0.03 * (1 + lean));
      }
    }
  }
}
