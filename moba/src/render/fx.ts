import * as THREE from 'three';
import type { FxEvent } from '../sim/types';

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

const ringGeo = new THREE.RingGeometry(0.85, 1, 48);
const discGeo = new THREE.CircleGeometry(1, 40);
const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);

function addMat(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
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
        const m = new THREE.Mesh(ringGeo, addMat(color, 0.9));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.15, z);
        const r = e.radius ?? 2;
        const dur = Math.min(e.duration ?? 0.5, 1.2);
        this.push({ obj: m, t: 0, dur, kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.setScalar(r * (0.3 + 0.7 * Math.min(1, k * 2)));
          (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
        } });
        break;
      }
      case 'burst': {
        const r = e.radius ?? 1.5;
        p.burst(x, 1, z, c, Math.min(80, 12 + r * 12), 4 + r * 2.5, 0.5 + r * 0.12, 0.7);
        const m = new THREE.Mesh(sphereGeo, addMat(color, 0.7));
        m.position.set(x, 0.6, z);
        this.push({ obj: m, t: 0, dur: 0.35, kind: e.kind, update: (k) => {
          m.scale.setScalar(r * (0.3 + k * 0.9));
          (m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
        } });
        break;
      }
      case 'pillar': {
        const r = e.radius ?? 2;
        const m = new THREE.Mesh(cylGeo, addMat(color, 0.8));
        m.position.set(x, 3, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 0.8, kind: e.kind, update: (k) => {
          const s = r * (k < 0.2 ? k * 5 : 1) * (1 - k * 0.3);
          m.scale.set(s, 6 + k * 4, s);
          m.position.y = 3 + k * 2;
          (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k);
        } });
        p.burst(x, 0.5, z, c, 30, r * 2, 0.7, 1, 2);
        break;
      }
      case 'beam': {
        const to = e.to ?? e.pos;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6, 1, true), addMat(color, 0.95));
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
          (m.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - k * 0.7);
        } });
        break;
      }
      case 'slash': {
        const r = e.radius ?? 1.6;
        const g = new THREE.RingGeometry(r * 0.7, r, 24, 1, -Math.PI / 2, Math.PI);
        const m = new THREE.Mesh(g, addMat(color, 0.95));
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = -(e.angle ?? 0);
        m.position.set(x, 1.1, z);
        this.push({ obj: m, t: 0, dur: 0.25, kind: e.kind, update: (k) => {
          (m.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - k);
          m.scale.setScalar(0.7 + k * 0.5);
        } });
        break;
      }
      case 'cone': {
        const r = e.radius ?? 5;
        const arc = e.arc ?? Math.PI / 3;
        const g = new THREE.CircleGeometry(r, 24, -arc / 2, arc);
        const m = new THREE.Mesh(g, addMat(color, 0.55));
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = -(e.angle ?? 0);
        m.position.set(x, 0.2, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 0.35, kind: e.kind, update: (k) => {
          (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
          m.scale.setScalar(0.5 + 0.5 * Math.min(1, k * 3));
        } });
        break;
      }
      case 'heal': {
        for (let i = 0; i < 14; i++) p.emit(x + (Math.random() - 0.5) * 1.6, 0.3 + Math.random(), z + (Math.random() - 0.5) * 1.6, 0, 2 + Math.random() * 2, 0, c, 0.45, 0.9);
        break;
      }
      case 'shield': {
        const m = new THREE.Mesh(sphereGeo, addMat(color, 0.25));
        m.position.set(x, 1.2, z);
        this.push({ obj: m, t: 0, dur: Math.min(e.duration ?? 1.5, 4), kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.setScalar(1.6 + Math.sin(k * 20) * 0.05);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.25 * (k > 0.85 ? (1 - k) / 0.15 : 1);
        } });
        break;
      }
      case 'blink': {
        p.burst(x, 1, z, c, 26, 5, 0.6, 0.5);
        const m = new THREE.Mesh(sphereGeo, addMat(color, 0.8));
        m.position.set(x, 1, z);
        this.push({ obj: m, t: 0, dur: 0.3, kind: e.kind, update: (k) => {
          m.scale.setScalar(1.2 * (1 - k));
          (m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
        } });
        break;
      }
      case 'levelup': {
        const m = new THREE.Mesh(ringGeo, addMat(color, 0.9));
        m.rotation.x = -Math.PI / 2;
        this.push({ obj: m, t: 0, dur: 1.0, kind: e.kind, followId: e.followId, update: (k) => {
          m.position.y = 0.2 + k * 3;
          m.scale.setScalar(1.5 - k * 0.5);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
        } });
        m.position.set(x, 0.2, z);
        p.burst(x, 0.5, z, c, 20, 2, 0.5, 1, 3);
        break;
      }
      case 'recall': {
        const m = new THREE.Mesh(cylGeo, addMat(color, 0.35));
        m.position.set(x, 1.5, z);
        const dur = e.duration ?? 6;
        this.push({ obj: m, t: 0, dur, kind: e.kind, followId: e.followId, update: (k) => {
          m.scale.set(1.2, 3 + k * 2, 1.2);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.15 + k * 0.4;
          if (Math.random() < 0.5) p.emit(m.position.x + (Math.random() - 0.5) * 2, 0.2, m.position.z + (Math.random() - 0.5) * 2, 0, 3, 0, this.tmpColor.set(color), 0.4, 0.8);
        } });
        m.userData.recall = true;
        break;
      }
      case 'zone': {
        const r = e.radius ?? 3;
        const m = new THREE.Mesh(discGeo, addMat(color, 0.6));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.12, z);
        this.push({ obj: m, t: 0, dur: e.duration ?? 1, kind: e.kind, update: (k) => {
          m.scale.setScalar(r * (1 - k * 0.8));
          (m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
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
