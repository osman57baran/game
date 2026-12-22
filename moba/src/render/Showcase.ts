import * as THREE from 'three';
import { CHAMPION_BY_ID } from '../data/champions';
import { makeChampion, makeEnvironment, type Rig } from './assets';

export interface StageLight {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
}

/** Stüdyo ışığı: ana ışık, dolgu ve arkadan iki renkli kenar ışığı. */
export function makeStage(renderer: THREE.WebGLRenderer, shadows: boolean): THREE.Scene {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = shadows;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight('#ffe9cc', 2.8);
  key.position.set(-2.2, 4.2, 4);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.015;
  Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3, bottom: -2.4, near: 0.5, far: 14 });
  const cool = new THREE.DirectionalLight('#6aa8ff', 2.6);
  cool.position.set(3.5, 3, -3.5);
  const warm = new THREE.DirectionalLight('#ff9a5a', 1.3);
  warm.position.set(-4, 1.5, -3);
  scene.add(key, cool, warm, new THREE.HemisphereLight('#c8d8ff', '#3a3040', 0.55));
  return scene;
}

export interface Hero {
  id: string;
  x: number;
  yaw: number;
}

interface Slot {
  rig: Rig;
  group: THREE.Group;
  ring: THREE.Mesh;
}

/** Menülerdeki canlı 3B kahraman sahnesi (tek WebGL bağlamı paylaşılır). */
export class Showcase {
  readonly canvas = document.createElement('canvas');
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  private slots: Slot[] = [];
  private raf = 0;
  private last = 0;
  private spin = 0;
  private spinV = 0;
  private wide = false;
  private size = '';

  constructor() {
    this.canvas.className = 'showcase';
    let px: number | null = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      px = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (px === null) return;
      this.spinV = (e.clientX - px) * 0.012;
      this.spin += this.spinV;
      px = e.clientX;
    });
    const up = (): void => {
      px = null;
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  /** Sahneyi bir kutuya yerleştir. wide: ana menüde iki kahraman yan yana. */
  show(host: HTMLElement, heroes: Hero[], wide = false): void {
    host.prepend(this.canvas);
    this.wide = wide;
    if (!this.renderer) {
      try {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
      } catch {
        return;
      }
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.scene = makeStage(this.renderer, true);
    }
    this.size = '';
    this.setHeroes(heroes);
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  setHeroes(heroes: Hero[]): void {
    const scene = this.scene;
    if (!scene) return;
    for (const s of this.slots) {
      scene.remove(s.group);
      s.rig.materials.forEach((m) => m.dispose());
    }
    this.spin = this.spinV = 0;
    this.slots = heroes.map((h) => {
      const rig = makeChampion(h.id);
      const accent = new THREE.Color(CHAMPION_BY_ID[h.id].model.accent);
      const group = new THREE.Group();
      group.position.x = h.x;
      rig.root.rotation.y = h.yaw;
      group.add(rig.root);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.12, 64), new THREE.MeshStandardMaterial({ color: '#2a3048', roughness: 0.38, metalness: 0.6 }));
      plate.position.y = -0.06;
      plate.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.014, 8, 96), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.5) }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;
      group.add(plate, ring);
      scene.add(group);
      const cast = rig.style!.cast;
      rig.anim!.play(cast[0], 1.1, true);
      return { rig, group, ring };
    });
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const r = this.renderer;
    if (!r || !this.scene || !this.canvas.isConnected) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.size !== `${w}x${h}`) {
      this.size = `${w}x${h}`;
      r.setSize(w, h, false);
      const a = (this.camera.aspect = w / h);
      const half = Math.tan((this.camera.fov * Math.PI) / 360);
      // Kahraman hem boyca hem enine sığsın
      const dist = this.wide ? Math.max(6.4, 1.62 / half) : Math.max(1.28 / half, 1.12 / half / a);
      this.camera.position.set(0, 1.45, dist);
      this.camera.lookAt(0, this.wide ? 1.0 : 1.02, 0);
      this.camera.updateProjectionMatrix();
      if (this.wide) this.slots.forEach((s, i) => (s.group.position.x = (i ? 1 : -1) * Math.max(1.05, dist * half * a * 0.68)));
    }
    this.spin += this.spinV;
    this.spinV *= 0.92;
    for (const s of this.slots) {
      s.rig.body.rotation.y = this.spin;
      s.rig.anim!.update(dt);
      s.ring.scale.setScalar(1 + Math.sin(now * 0.002) * 0.012);
    }
    r.render(this.scene, this.camera);
  };

  /** Oyun başlarken belleği boşalt. */
  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.canvas.remove();
    for (const s of this.slots) s.rig.materials.forEach((m) => m.dispose());
    this.slots = [];
    this.scene?.environment?.dispose();
    this.scene = null;
    this.renderer?.dispose();
    this.renderer = null;
  }
}
