import * as THREE from 'three';
import type { FxEvent } from '../sim/types';
import { world } from './shaders';

const MAX_P = 3000;

/** GPU noktaları ile hafif parçacık sistemi. */
export class Particles {
  readonly points: THREE.Points;
  private pos = new Float32Array(MAX_P * 3);
  private col = new Float32Array(MAX_P * 3);
  private size = new Float32Array(MAX_P);
  private vel = new Float32Array(MAX_P * 3);
  private life = new Float32Array(MAX_P);
  private maxLife = new Float32Array(MAX_P);
  private baseSize = new Float32Array(MAX_P);
  private gravity = new Float32Array(MAX_P);
  private cursor = 0;
  private geo: THREE.BufferGeometry;

  constructor() {
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: { scale: { value: 400 } },
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        uniform float scale;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vColor * a, a);
        }`,
    });
    this.points = new THREE.Points(this.geo, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  setScale(s: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms.scale.value = s;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, size: number, life: number, gravity = 0): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_P;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = color.r;
    this.col[i * 3 + 1] = color.g;
    this.col[i * 3 + 2] = color.b;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.baseSize[i] = size;
    this.size[i] = size;
    this.gravity[i] = gravity;
  }

  burst(x: number, y: number, z: number, color: THREE.Color, count: number, speed: number, size: number, life: number, up = 1): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.emit(x, y, z, Math.cos(a) * s, (Math.random() * 1.5 + 0.3) * up * speed * 0.6, Math.sin(a) * s, color, size * (0.6 + Math.random() * 0.6), life * (0.6 + Math.random() * 0.5), -6);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < MAX_P; i++) {
      if (this.life[i] <= 0) {
        if (this.size[i] !== 0) this.size[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const k = i * 3;
      this.vel[k + 1] += this.gravity[i] * dt;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < 0.05) {
        this.pos[k + 1] = 0.05;
        this.vel[k + 1] *= -0.3;
      }
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.size[i] = this.baseSize[i] * (0.3 + 0.7 * t);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

interface ActiveFx {
  obj: THREE.Object3D;
  t: number;
  dur: number;
  kind: FxEvent['kind'];
  followId?: number;
  update?: (k: number, dt: number) => void;
}

const ringGeo = new THREE.RingGeometry(0.5, 1, 64, 1);
const discGeo = new THREE.CircleGeometry(1, 40);
const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);

export type FxMode = 'ring' | 'disc' | 'shell' | 'column' | 'slash' | 'beam';
const MODES: Record<FxMode, string> = {
  // İnce parlak kenar, içeri doğru sönen enerji
  ring: 'float e = smoothstep(1.0, 0.95, r) * pow(smoothstep(0.5, 0.97, r), 3.0); a = e * (0.45 + 0.9 * n(vec2(ang * 5.0, r * 5.0 - uTime * 3.0))); hot = pow(e, 5.0);',
  disc: 'float s = n(vec2(ang * 3.0 + r * 5.0 - uTime * 0.9, r * 4.0 - uTime)); a = smoothstep(1.0, 0.93, r) * (0.3 + 0.75 * s * s + pow(r, 7.0) * 1.1); hot = pow(r, 14.0) * 0.6 + s * s * s * 0.35;',
  shell: 'float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); a = pow(f, 2.2) * (0.7 + 0.8 * n(vUv * vec2(14.0, 9.0) + uTime)) + 0.07; hot = pow(f, 7.0);',
  column: 'float s = n(vec2(vUv.x * 26.0, vUv.y * 3.5 - uTime * 2.6)); a = pow(1.0 - vUv.y, 1.4) * (0.2 + 1.25 * s * s) * smoothstep(0.0, 0.05, vUv.y); hot = pow(1.0 - vUv.y, 5.0) * s;',
  slash: 'float t = clamp(0.5 + ang / 3.1416, 0.0, 1.0); float w = sin(t * 3.1416); float q = (r - 0.55) / 0.45; a = w * smoothstep(1.0 - w * 0.95, 1.0, q) * smoothstep(1.0, 0.94, r) * (0.7 + 0.6 * n(vec2(ang * 3.0, r * 26.0))); hot = pow(max(q, 0.0), 5.0) * w;',
  beam: 'float f = abs(dot(normalize(vN), normalize(vV))); a = f * (0.6 + 0.8 * n(vec2(vUv.x * 8.0, vUv.y * 14.0 - uTime * 9.0))); hot = f * f * 0.9;',
};

/** Desenli, ışıldayan efekt malzemesi; opacity doğrudan ayarlanabilir. */
export function fxMat(color: string, opacity: number, mode: FxMode): THREE.ShaderMaterial {
  const op = { value: opacity };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: world.time, uColor: { value: new THREE.Color(color) }, uOp: op },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime, uOp; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN, vV;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 c = vUv * 2.0 - 1.0; float r = length(c), ang = atan(c.y, c.x), a = 0.0, hot = 0.0; ${MODES[mode]}
        gl_FragColor = vec4((uColor * 1.5 + vec3(1.2) * clamp(hot, 0.0, 1.0)) * a * uOp, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  Object.defineProperty(m, 'opacity', { get: () => op.value, set: (v: number) => (op.value = v) });
  return m;
}

const glowTex = ((): THREE.Texture | null => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

/** Her kalitede çalışan yumuşak parıltı. */
export function glowSprite(color: string, size: number, opacity = 0.8): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

/** Olay tabanlı görsel efektler. */
export class FxManager {
  readonly group = new THREE.Group();
  readonly particles = new Particles();
  private active: ActiveFx[] = [];
  private tmpColor = new THREE.Color();

  constructor() {
    this.group.add(this.particles.points);
  }

  spawn(e: FxEvent, getPos: (id: number) => THREE.Vector3 | null): void {
    const color = e.color ?? '#ffffff';
    const c = this.tmpColor.set(color);
    const x = e.pos.x;
    const z = e.pos.y;
    const p = this.particles;
    switch (e.kind) {
      case 'ring': {
        const m = new THREE.Mesh(ringGeo, fxMat(color, 0.9, 'ring'));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.15, z);
        const r = e.radius ?? 2;
        const dur = Math.min(e.duration ?? 0.5, 1.2);
        this.push({ obj: m, t: 0, dur, kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.setScalar(r * (0.3 + 0.7 * Math.min(1, k * 2)));
          (m.material as THREE.Material).opacity = 0.9 * (1 - k);
        } });
        break;
      }
      case 'burst': {
        const r = e.radius ?? 1.5;
        p.burst(x, 1, z, c, Math.min(80, 12 + r * 12), 4 + r * 2.5, 0.5 + r * 0.12, 0.7);
        const m = new THREE.Mesh(sphereGeo, fxMat(color, 0.7, 'shell'));
        m.position.set(x, 0.6, z);
        this.push({ obj: m, t: 0, dur: 0.35, kind: e.kind, update: (k) => {
          m.scale.setScalar(r * (0.3 + k * 0.9));
          (m.material as THREE.Material).opacity = 0.6 * (1 - k);
        } });
        break;
      }
      case 'pillar': {
        const r = e.radius ?? 2;
        const m = new THREE.Mesh(cylGeo, fxMat(color, 0.8, 'column'));
        m.position.set(x, 3, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 0.8, kind: e.kind, update: (k) => {
          const s = r * (k < 0.2 ? k * 5 : 1) * (1 - k * 0.3);
          m.scale.set(s, 6 + k * 4, s);
          m.position.y = 3 + k * 2;
          (m.material as THREE.Material).opacity = 0.75 * (1 - k);
        } });
        p.burst(x, 0.5, z, c, 30, r * 2, 0.7, 1, 2);
        break;
      }
      case 'beam': {
        const to = e.to ?? e.pos;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 10, 1, true), fxMat(color, 0.95, 'beam'));
        const vertical = Math.hypot(to.x - x, to.y - z) < 0.1;
        this.push({ obj: m, t: 0, dur: e.duration ?? 0.3, kind: e.kind, update: (k) => {
          let tx = to.x;
          let tz = to.y;
          if (e.followId) {
            const fp = getPos(e.followId);
            if (fp) {
              tx = fp.x;
              tz = fp.z;
            }
          }
          if (vertical) {
            m.position.set(tx, 6, tz);
            m.scale.set(1.5 * (1 - k), 12, 1.5 * (1 - k));
            m.rotation.set(0, 0, 0);
          } else {
            const dx = tx - x;
            const dz = tz - z;
            const len = Math.hypot(dx, dz);
            m.position.set((x + tx) / 2, 1.3, (z + tz) / 2);
            m.scale.set(1 - k * 0.5, len, 1 - k * 0.5);
            m.rotation.set(Math.PI / 2, 0, -Math.atan2(dx, dz));
            m.rotation.order = 'YXZ';
            m.rotation.set(Math.PI / 2, Math.atan2(dx, dz), 0);
          }
          (m.material as THREE.Material).opacity = 0.95 * (1 - k * 0.7);
        } });
        break;
      }
      case 'slash': {
        const r = e.radius ?? 1.6;
        const g = new THREE.RingGeometry(r * 0.55, r, 40, 1, -Math.PI / 2, Math.PI);
        const m = new THREE.Mesh(g, fxMat(color, 1.5, 'slash'));
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = -(e.angle ?? 0);
        m.position.set(x, 1.1, z);
        this.push({ obj: m, t: 0, dur: 0.25, kind: e.kind, update: (k) => {
          (m.material as THREE.Material).opacity = 1.6 * (1 - k);
          m.scale.setScalar(0.85 + k * 0.4);
        } });
        break;
      }
      case 'cone': {
        const r = e.radius ?? 5;
        const arc = e.arc ?? Math.PI / 3;
        const g = new THREE.CircleGeometry(r, 24, -arc / 2, arc);
        const m = new THREE.Mesh(g, fxMat(color, 0.55, 'disc'));
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = -(e.angle ?? 0);
        m.position.set(x, 0.2, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 0.35, kind: e.kind, update: (k) => {
          (m.material as THREE.Material).opacity = 1.1 * (1 - k);
          m.scale.setScalar(0.5 + 0.5 * Math.min(1, k * 3));
        } });
        break;
      }
      case 'heal': {
        for (let i = 0; i < 14; i++) p.emit(x + (Math.random() - 0.5) * 1.6, 0.3 + Math.random(), z + (Math.random() - 0.5) * 1.6, 0, 2 + Math.random() * 2, 0, c, 0.45, 0.9);
        break;
      }
      case 'shield': {
        const m = new THREE.Mesh(sphereGeo, fxMat(color, 0.25, 'shell'));
        m.position.set(x, 1.5, z);
        this.push({ obj: m, t: 0, dur: Math.min(e.duration ?? 1.5, 4), kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.setScalar(1.9 + Math.sin(k * 20) * 0.04);
          (m.material as THREE.Material).opacity = 0.9 * (k > 0.85 ? (1 - k) / 0.15 : 1);
        } });
        break;
      }
      case 'blink': {
        p.burst(x, 1, z, c, 26, 5, 0.6, 0.5);
        const m = new THREE.Mesh(sphereGeo, fxMat(color, 0.8, 'shell'));
        m.position.set(x, 1, z);
        this.push({ obj: m, t: 0, dur: 0.3, kind: e.kind, update: (k) => {
          m.scale.setScalar(1.2 * (1 - k));
          (m.material as THREE.Material).opacity = 0.8 * (1 - k);
        } });
        break;
      }
      case 'levelup': {
        const m = new THREE.Mesh(ringGeo, fxMat(color, 0.9, 'ring'));
        m.rotation.x = -Math.PI / 2;
        this.push({ obj: m, t: 0, dur: 1.0, kind: e.kind, followId: e.followId, update: (k) => {
          m.position.y = 0.2 + k * 3;
          m.scale.setScalar(1.5 - k * 0.5);
          (m.material as THREE.Material).opacity = 0.9 * (1 - k);
        } });
        m.position.set(x, 0.2, z);
        p.burst(x, 0.5, z, c, 20, 2, 0.5, 1, 3);
        break;
      }
      case 'recall': {
        const m = new THREE.Mesh(cylGeo, fxMat(color, 0.35, 'column'));
        m.position.set(x, 1.5, z);
        const dur = e.duration ?? 6;
        this.push({ obj: m, t: 0, dur, kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.set(1.5, 4 + k * 2.5, 1.5);
          m.position.y = 2 + k * 1.25;
          (m.material as THREE.Material).opacity = 0.7 + k * 0.8;
          if (Math.random() < 0.5) p.emit(m.position.x + (Math.random() - 0.5) * 2, 0.2, m.position.z + (Math.random() - 0.5) * 2, 0, 3, 0, this.tmpColor.set(color), 0.4, 0.8);
        } });
        m.userData.recall = true;
        break;
      }
      case 'zone': {
        const r = e.radius ?? 3;
        const m = new THREE.Mesh(discGeo, fxMat(color, 0.6, 'disc'));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.12, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 1, kind: e.kind, update: (k) => {
          m.scale.setScalar(r * (1 - k * 0.8));
          (m.material as THREE.Material).opacity = 0.6 * (1 - k);
        } });
        break;
      }
      case 'telegraph':
      case 'gold':
        break;
    }
  }

  private push(f: ActiveFx): void {
    this.active.push(f);
    this.group.add(f.obj);
    f.update?.(0, 0);
  }

  /** Bir birime bağlı süreli efektleri (eve dönüş) iptal et. */
  cancelFollow(id: number, kind: FxEvent['kind']): void {
    for (const f of this.active) if (f.followId === id && f.kind === kind) f.t = f.dur;
  }

  update(dt: number, getPos: (id: number) => THREE.Vector3 | null, isRecalling: (id: number) => boolean): void {
    this.particles.update(dt);
    for (const f of this.active) {
      f.t += dt;
      if (f.followId) {
        const fp = getPos(f.followId);
        if (fp) {
          f.obj.position.x = fp.x;
          f.obj.position.z = fp.z;
        } else f.t = f.dur;
        if (f.kind === 'recall' && !isRecalling(f.followId)) f.t = f.dur;
      }
      const k = Math.min(1, f.t / f.dur);
      f.update?.(k, dt);
    }
    const done = this.active.filter((f) => f.t >= f.dur);
    if (done.length) {
      for (const f of done) {
        this.group.remove(f.obj);
        const m = f.obj as THREE.Mesh;
        if (m.geometry && m.geometry !== ringGeo && m.geometry !== discGeo && m.geometry !== sphereGeo && m.geometry !== cylGeo) m.geometry.dispose();
        if (m.material) (m.material as THREE.Material).dispose();
      }
      this.active = this.active.filter((f) => f.t < f.dur);
    }
  }
}
