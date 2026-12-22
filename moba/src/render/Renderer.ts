import { isProbablyMobile } from '../settings';
import * as THREE from 'three';
import type { World } from '../sim/World';
import type { Unit } from '../sim/Unit';
import { Champion } from '../sim/Champion';
import { Minion, Monster, Structure } from '../sim/units';
import type { Projectile, Zone } from '../sim/Projectile';
import type { GameEvent, Team } from '../sim/types';
import { MAP_SIZE } from '../data/mapLayout';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeChampion, makeEnvironment, makeMinion, makeMonster, makeStructure, makeWard, type Rig } from './assets';
import { world as worldUniforms } from './shaders';
import type { Quality } from '../settings';
import { buildTerrain, type TerrainResult } from './terrain';
import { FxManager, fxMat, glowSprite } from './fx';
import type { Vec2 } from '../core/math';

export interface UnitView {
  unit: Unit;
  rig: Rig;
  ring: THREE.Mesh | null;
  prev: Vec2;
  cur: Vec2;
  shown: boolean;
  deathT: number;
  hitFlash: number;
  fade: number;
  yaw: number;
  /** Son oynatılan saldırı/yetenek zamanları ve sıra sayacı. */
  atkT: number;
  castT: number;
  combo: number;
  speed: number;
}

const ZONE_COLORS: Record<string, string> = {};

export interface Settings {
  quality: Quality;
}

/** Hedef nişanı: halka ve dört içe bakan ok. */
function reticle(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    parts.push(new THREE.RingGeometry(0.93, 1.03, 12, 1, i * (Math.PI / 2) + 0.28, Math.PI / 2 - 0.56));
    parts.push(new THREE.CircleGeometry(0.17, 3).rotateZ(Math.PI).translate(1.06, 0, 0).rotateZ(i * (Math.PI / 2)));
  }
  return mergeGeometries(parts);
}

/** Three.js sahnesi, kamera ve tüm görsel senkronizasyon. */
export class Renderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly fx = new FxManager();
  views = new Map<number, UnitView>();
  private projViews = new Map<number, THREE.Object3D>();
  private zoneViews = new Map<number, THREE.Group>();
  private terrain: TerrainResult;
  private sun: THREE.DirectionalLight;
  private fogCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;
  private fogTex: THREE.CanvasTexture;
  private fogTimer = 0;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** Kamera hedefi (dünya koordinatı). */
  camTarget = new THREE.Vector3(30, 0, 200);
  zoom = 1;
  /** Ayarlardaki kamera yüksekliği çarpanı. */
  camHeight = 1;
  /** Oyuncunun takımı (görüş). */
  viewTeam: Team = 0;
  flip = false;
  time = 0;
  /** Gösterge (yetenek nişanı) nesneleri. */
  readonly indicator = new THREE.Group();
  private indRing: THREE.Mesh;
  private indArea: THREE.Mesh;
  private indLine: THREE.Mesh;
  private indCone: THREE.Mesh;
  private rangeRing: THREE.Mesh;
  private hoverRing: THREE.Mesh;
  private moveMarker: THREE.Mesh;
  private moveMarkerT = 1;
  /** Bu istemcinin oyuncusu (çevrimiçi modda her istemcide farklı). */
  localPlayerId = 0;
  private pixelRatio = 1;
  private maxPixelRatio = 1;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private motes: THREE.Points | null = null;
  private shadowTick = false;
  private perfT = 0;
  private perfFrames = 0;
  private blobGeo = new THREE.CircleGeometry(1, 24);
  private blobMat: THREE.MeshBasicMaterial;

  constructor(private canvas: HTMLCanvasElement, private world: World, settings: Settings) {
    const q = settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'ultra', powerPreference: 'high-performance' });
    // Keskin görüntü: cihazın piksel yoğunluğunu kullan (FPS düşerse otomatik azaltılır).
    this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.25 : 2);
    this.pixelRatio = this.maxPixelRatio;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.camera = new THREE.PerspectiveCamera(34, 1, 4, 260);
    this.scene.background = new THREE.Color('#0a1512');
    this.scene.fog = new THREE.Fog('#16283a', 70, 140);
    this.scene.environment = makeEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.55;

    this.scene.add(new THREE.HemisphereLight('#bcd4ff', '#3a4a28', 0.7));
    this.sun = new THREE.DirectionalLight('#ffe6bd', 3.1);
    this.sun.castShadow = q !== 'low';
    const sm = q === 'ultra' ? 4096 : isProbablyMobile() ? 1536 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.intensity = 0.82;
    this.scene.add(this.sun, this.sun.target);
    if (q === 'ultra') {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 1.15);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.terrain = buildTerrain(world.nav, q);
    this.scene.add(this.terrain.group);
    this.scene.add(this.fx.group);

    // Savaş sisi katmanı
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = 160;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogTex = new THREE.CanvasTexture(this.fogCanvas);
    worldUniforms.fogMap.value = this.fogTex;
    if (q !== 'low') this.motes = this.makeMotes();

    // Göstergeler
    const indMat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
    this.indRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), indMat('#7fd3ff', 0.6));
    this.indArea = new THREE.Mesh(new THREE.CircleGeometry(1, 40), indMat('#7fd3ff', 0.25));
    this.indLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), indMat('#7fd3ff', 0.3));
    this.indCone = new THREE.Mesh(new THREE.CircleGeometry(1, 24, -Math.PI / 5.2, (Math.PI / 5.2) * 2), indMat('#7fd3ff', 0.28));
    for (const m of [this.indRing, this.indArea, this.indLine, this.indCone]) {
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 6;
      this.indicator.add(m);
    }
    this.indicator.visible = false;
    this.scene.add(this.indicator);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), indMat('#ffffff', 0.25));
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);
    this.hoverRing = new THREE.Mesh(reticle(), indMat('#ff4040', 0.95));
    this.hoverRing.renderOrder = 6;
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
    this.moveMarker = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 24), indMat('#7dff9a', 0.9));
    this.moveMarker.rotation.x = -Math.PI / 2;
    this.moveMarker.visible = false;
    this.scene.add(this.moveMarker);

    // Birimlerin altındaki yumuşak gölge lekesi (gölgeler kapalıyken de zemine oturtur)
    const bc = document.createElement('canvas');
    bc.width = bc.height = 64;
    const bg = bc.getContext('2d')!;
    const grd = bg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(0.6, 'rgba(0,0,0,0.3)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    bg.fillStyle = grd;
    bg.fillRect(0, 0, 64, 64);
    this.blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false });

    this.resize();
  }

  /** FPS'e göre çözünürlüğü ayarla: akıcılık için düşür, rahatsa yeniden yükselt. */
  private adaptResolution(dt: number): void {
    this.perfT += dt;
    this.perfFrames++;
    if (this.perfT < 2) return;
    const fps = this.perfFrames / this.perfT;
    this.perfT = 0;
    this.perfFrames = 0;
    // En düşük çözünürlük de yetmiyorsa gölgelerden vazgeç (hafif gölge lekeleri kalır)
    if (fps < 28 && this.pixelRatio <= 0.75 && this.sun.castShadow && !document.hidden) this.sun.castShadow = false;
    let next = this.pixelRatio;
    if (fps < 40 && this.pixelRatio > 0.75) next = Math.max(0.75, this.pixelRatio - 0.25);
    else if (fps > 57 && this.pixelRatio < this.maxPixelRatio) next = Math.min(this.maxPixelRatio, this.pixelRatio + 0.25);
    if (next !== this.pixelRatio) {
      this.pixelRatio = next;
      this.renderer.setPixelRatio(next);
      this.resize();
    }
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
    }
    this.camera.aspect = w / h;
    // Dar ekranlarda daha geniş görüş
    this.camera.fov = this.camera.aspect < 1 ? 50 : 34;
    this.camera.updateProjectionMatrix();
    this.fx.particles.setScale(h * 0.9);
  }

  setPlayerTeam(team: Team): void {
    this.viewTeam = team;
    this.flip = team === 1;
  }

  // ───────────────────────── Birim görünümleri ─────────────────────────

  private createView(u: Unit): UnitView {
    let rig: Rig;
    if (u instanceof Champion) rig = makeChampion(u.def.id);
    else if (u instanceof Minion) rig = makeMinion(u.team, u.minionType);
    else if (u instanceof Structure) rig = makeStructure(u.def.kind, u.team);
    else if (u instanceof Monster) rig = makeMonster(u.monsterType, u.radius);
    else rig = makeWard(u.team);
    let ring: THREE.Mesh | null = null;
    if (u.kind === 'champion' || u.kind === 'monster') {
      const color = this.relationColor(u);
      ring = new THREE.Mesh(new THREE.RingGeometry(u.radius * 0.98, u.radius * 1.07, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      rig.root.add(ring);
    }
    // Görsel ölçek: modeller okunur olsun diye simülasyon yarıçapından biraz iri çizilir.
    const vs = u.kind === 'champion' ? 1.7 : u.kind === 'minion' ? 1.35 : u.kind === 'monster' ? 1.15 : 1;
    if (vs !== 1) {
      rig.root.scale.setScalar(vs);
      rig.height *= vs;
    }
    if (!u.isStructure) {
      const blob = new THREE.Mesh(this.blobGeo, this.blobMat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.05;
      blob.scale.setScalar(u.radius * 1.5);
      blob.renderOrder = 1;
      rig.root.add(blob);
    }
    rig.root.traverse((o) => {
      o.userData.unitId = u.id;
    });
    this.scene.add(rig.root);
    const v: UnitView = { unit: u, rig, ring, prev: { ...u.pos }, cur: { ...u.pos }, shown: true, deathT: 0, hitFlash: 0, fade: 1, yaw: -u.facing + Math.PI / 2, atkT: u.lastAttackAnim, castT: u.lastCastAnim, combo: 0, speed: 0 };
    rig.root.position.set(u.pos.x, 0, u.pos.y);
    this.views.set(u.id, v);
    return v;
  }

  relationColor(u: Unit): string {
    if (u.team === 2) return '#ffb84d';
    if (u.id === this.localPlayerId) return '#ffe066';
    return u.team === this.viewTeam ? '#4fb4ff' : '#ff4a4a';
  }

  /** Simülasyon adımı öncesinde konumları kaydet (ara değerleme için). */
  beforeStep(): void {
    for (const v of this.views.values()) v.prev = { ...v.unit.pos };
  }
  afterStep(): void {
    for (const v of this.views.values()) v.cur = { ...v.unit.pos };
  }

  handleEvents(events: GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'fx') {
        const f = e.fx;
        // Sis altındaki düşman efektlerini gizle
        if (f.followId) {
          const u = this.world.getUnit(f.followId);
          if (u && !this.world.isVisibleTo(u, this.viewTeam)) continue;
        } else if (!this.pointVisible(f.pos)) continue;
        this.fx.spawn(f, (id) => this.unitWorldPos(id));
      } else if (e.type === 'damage') {
        const v = this.views.get(e.targetId);
        if (v) v.hitFlash = 1;
      } else if (e.type === 'death') {
        const v = this.views.get(e.unitId);
        if (v && this.world.isVisibleTo(v.unit, this.viewTeam)) {
          const c = new THREE.Color(v.unit.team === this.viewTeam ? '#7fd3ff' : v.unit.team === 2 ? '#ffb84d' : '#ff6a6a');
          this.fx.particles.burst(e.pos.x, 1, e.pos.y, c, v.unit.isStructure ? 120 : 20, v.unit.isStructure ? 10 : 4, v.unit.isStructure ? 1.2 : 0.5, 1);
        }
      }
    }
  }

  unitWorldPos(id: number): THREE.Vector3 | null {
    const v = this.views.get(id);
    if (!v || !v.unit.alive) return null;
    return v.rig.root.position;
  }

  /** Görüş sisi: bir nokta oyuncunun takımına görünür mü? */
  pointVisible(p: Vec2): boolean {
    for (const u of this.world.units) {
      if (!u.alive || u.team !== this.viewTeam) continue;
      const dx = u.pos.x - p.x;
      const dy = u.pos.y - p.y;
      if (dx * dx + dy * dy <= u.sightRange * u.sightRange) return true;
    }
    return false;
  }

  /** Her karede: alpha = ara değerleme oranı. */
  render(dt: number, alpha: number): void {
    this.time += dt;
    this.adaptResolution(dt);
    const w = this.world;
    const seen = new Set<number>();
    for (const u of w.units) {
      seen.add(u.id);
      let v = this.views.get(u.id);
      if (!v) v = this.createView(u);
      this.updateView(v, dt, alpha);
    }
    for (const [id, v] of this.views) {
      if (!seen.has(id)) {
        this.scene.remove(v.rig.root);
        this.views.delete(id);
      }
    }
    this.syncProjectiles();
    this.syncZones(dt);
    this.fx.update(dt, (id) => this.unitWorldPos(id), (id) => {
      const u = this.world.getUnit(id);
      return !!u && u instanceof Champion && u.isRecalling;
    });
    this.terrain.update(this.time);
    if (this.motes) this.motes.position.set(this.camTarget.x, 0, this.camTarget.z);
    this.updateBrushes();

    this.fogTimer -= dt;
    if (this.fogTimer <= 0) {
      this.fogTimer = 0.1;
      this.drawFog();
    }
    // Hareket işareti
    if (this.moveMarker.visible) {
      this.moveMarkerT += dt * 2.5;
      const k = this.moveMarkerT;
      this.moveMarker.scale.setScalar(1.2 - k * 0.6);
      (this.moveMarker.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      if (k >= 1) this.moveMarker.visible = false;
    }
    this.updateCamera();
    // Ultra dışında gölgeler iki karede bir yenilenir
    if (!this.composer) {
      this.renderer.shadowMap.autoUpdate = false;
      this.shadowTick = !this.shadowTick;
      this.renderer.shadowMap.needsUpdate = this.shadowTick;
    }
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  showMoveMarker(p: Vec2, attack = false): void {
    this.moveMarker.position.set(p.x, 0.12, p.y);
    (this.moveMarker.material as THREE.MeshBasicMaterial).color.set(attack ? '#ff5a5a' : '#7dff9a');
    this.moveMarker.visible = true;
    this.moveMarkerT = 0;
  }

  private updateView(v: UnitView, dt: number, alpha: number): void {
    const u = v.unit;
    const root = v.rig.root;
    const visible = this.world.isVisibleTo(u, this.viewTeam);
    const px = v.prev.x + (v.cur.x - v.prev.x) * alpha;
    const pz = v.prev.y + (v.cur.y - v.prev.y) * alpha;
    // Uzun mesafe sıçramalarda (ışınlanma) ara değer kullanma
    if (Math.abs(v.cur.x - v.prev.x) + Math.abs(v.cur.y - v.prev.y) > 4) root.position.set(v.cur.x, 0, v.cur.y);
    else root.position.set(px, 0, pz);

    const rig = v.rig;
    // Ölüm
    if (!u.alive) {
      const first = v.deathT === 0;
      v.deathT += dt;
      if (u.isStructure) {
        if (rig.top) rig.top.visible = false;
        rig.body.position.y = -Math.min(rig.height * 0.42, v.deathT * 1.6);
        rig.body.rotation.z = Math.min(0.07, v.deathT * 0.05);
        root.visible = true;
        return;
      }
      if (first) rig.anim?.play('death', undefined, true, true);
      if (v.ring) v.ring.visible = false;
      const hero = u.kind === 'champion';
      root.visible = (visible || (hero && u.team === this.viewTeam)) && (hero || v.deathT < 1.6);
      if (!root.visible) return;
      if (rig.anim) {
        rig.anim.update(dt);
        rig.body.position.y = -Math.max(0, v.deathT - (hero ? 2.5 : 1.1)) * 0.9;
      } else {
        rig.body.rotation.z = Math.min(Math.PI / 2, v.deathT * 4) * 0.95;
        rig.body.position.y = -Math.max(0, v.deathT - 0.8) * 1.4;
      }
      if (hero && v.deathT > 5) root.visible = false;
      return;
    }
    if (v.deathT > 0) {
      v.deathT = 0;
      rig.body.rotation.set(0, 0, 0);
      rig.body.position.y = 0;
      rig.anim?.stop();
      if (rig.top) rig.top.visible = true;
      if (v.ring) v.ring.visible = true;
    }
    root.visible = visible;
    if (!visible) return;
    // Ekran dışındaki birimin gövdesini ne çiz ne de canlandır
    const reach = (u.isStructure ? 50 : 41) * this.zoom * this.camHeight * Math.max(1, this.camera.aspect * 0.62);
    rig.body.visible = Math.abs(root.position.x - this.camTarget.x) < reach && Math.abs(root.position.z - this.camTarget.z) < reach;

    // Görünmezlik (dost için yarı saydam) ve vuruş parlaması
    if (u instanceof Champion) {
      const target = u.hasFlag('stealth') ? 0.4 : 1;
      if (Math.abs(v.fade - target) > 0.005) {
        v.fade += (target - v.fade) * Math.min(1, dt * 8);
        if (Math.abs(v.fade - target) <= 0.005) v.fade = target;
        for (const m of rig.materials) {
          m.transparent = v.fade < 1;
          m.opacity = v.fade;
        }
      }
      if (v.hitFlash > 0) {
        v.hitFlash = Math.max(0, v.hitFlash - dt * 6);
        for (const m of rig.materials) (m.userData.flash as { value: number }).value = v.hitFlash * 0.7;
      }
    }

    if (u.isStructure) {
      if (rig.top) {
        rig.top.rotation.y += dt * (u.invulnerable ? 0.2 : 0.55);
        rig.top.position.y = (rig.top.userData.y ??= rig.top.position.y) + Math.sin(this.time * 1.5 + u.id) * 0.14;
      }
      for (const m of rig.materials) m.emissiveIntensity = u.invulnerable ? 0.7 : 1.5 + Math.sin(this.time * 2.6 + u.id) * 0.35;
      return;
    }

    // Yön (yumuşak dönüş)
    let d = -u.facing + Math.PI / 2 - v.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    v.yaw += d * Math.min(1, dt * 14);
    root.rotation.y = v.yaw;

    // Havaya kalkma
    const targetY = u.hasFlag('knockup') ? 1.4 : 0;
    rig.body.position.y += (targetY - rig.body.position.y) * Math.min(1, dt * 10);
    if (v.ring) (v.ring.material as THREE.MeshBasicMaterial).color.set(this.relationColor(u));

    const newAtk = u.lastAttackAnim !== v.atkT;
    const newCast = u.lastCastAnim !== v.castT;
    v.atkT = u.lastAttackAnim;
    v.castT = u.lastCastAnim;
    const real = dt > 0 ? Math.hypot(v.cur.x - v.prev.x, v.cur.y - v.prev.y) / this.world.dt : 0;
    v.speed += ((u.moving ? Math.min(12, real) : 0) - v.speed) * Math.min(1, dt * 10);
    if (!rig.body.visible) return;
    if (rig.anim && rig.style) {
      const a = rig.anim;
      const st = rig.style;
      const recalling = u instanceof Champion && u.isRecalling;
      const vs = root.scale.x;
      const run = u.moving && !recalling;
      const fast = u.kind === 'champion';
      a.setBase(recalling ? 'recall' : run ? (fast ? 'run' : 'walk') + st.carry : 'idle' + st.carry);
      if (newCast && st.cast.length) a.play(st.cast[v.combo++ % st.cast.length], 0.55, !run);
      else if (newAtk && st.attack.length) a.play(st.attack[v.combo++ % st.attack.length], Math.max(0.3, Math.min(0.8, u.windup * 2.4)), !run);
      a.update(dt, run ? Math.max(0.5, v.speed / vs / (fast ? 3.9 : 1.75)) : 1, Math.min(1, v.speed / 7));
    }
    if (rig.creature) {
      const since = this.world.time - u.lastAttackAnim;
      rig.creature.update(dt, { moving: u.moving, attack: since < 0.7 ? since / 0.7 : -1, speed: v.speed });
    }
    if (rig.top) rig.top.rotation.y += dt * 1.5;
  }

  private syncProjectiles(): void {
    const w = this.world;
    const live = new Set<number>();
    for (const p of w.projectiles) {
      if (!p.alive) continue;
      const visible = p.team === this.viewTeam || this.pointVisible(p.pos);
      live.add(p.id);
      let o = this.projViews.get(p.id);
      if (!o) {
        o = this.makeProjectile(p);
        this.projViews.set(p.id, o);
        this.scene.add(o);
      }
      o.visible = visible;
      o.position.set(p.pos.x, p.height, p.pos.y);
      o.rotation.y = Math.atan2(p.dir.x, p.dir.y);
      if (p.visual.trail && visible && Math.random() < 0.7) {
        const c = new THREE.Color(p.visual.color);
        this.fx.particles.emit(p.pos.x, p.height, p.pos.y, (Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5, c, p.visual.size * 0.9, 0.35);
      }
    }
    for (const [id, o] of this.projViews) {
      if (!live.has(id)) {
        this.scene.remove(o);
        this.projViews.delete(id);
      }
    }
  }

  private makeProjectile(p: Projectile): THREE.Object3D {
    const g = new THREE.Group();
    const c = p.visual.color;
    const em = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.3 });
    const s = p.visual.size;
    switch (p.visual.style) {
      case 'arrow':
      case 'spear': {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s * 2, 0.05 * s * 2, 1.4 * s * 1.5, 5), em);
        shaft.rotation.x = Math.PI / 2;
        g.add(shaft);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s * 1.5, 0.4 * s * 1.5, 5), em);
        tip.rotation.x = Math.PI / 2;
        tip.position.z = 1.0 * s * 1.5;
        g.add(tip);
        break;
      }
      case 'shard': {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 * s * 1.5), em);
        m.scale.z = 2.2;
        g.add(m);
        break;
      }
      case 'tower': {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), em);
        g.add(m);
        break;
      }
      case 'minion': {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), em);
        g.add(m);
        break;
      }
      default: {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * s, 1), em);
        g.add(m);
      }
    }
    g.add(glowSprite(c, p.visual.style === 'minion' ? 0.9 : p.visual.style === 'tower' ? 3 : 1.4 + s * 1.6));
    return g;
  }

  private syncZones(_dt: number): void {
    const w = this.world;
    const live = new Set<number>();
    for (const z of w.zones) {
      if (!z.alive) continue;
      if (z.hiddenFromEnemies && z.team !== this.viewTeam) continue;
      live.add(z.id);
      let g = this.zoneViews.get(z.id);
      if (!g) {
        g = this.makeZone(z);
        this.zoneViews.set(z.id, g);
        this.scene.add(g);
      }
      g.position.set(z.pos.x, 0.1, z.pos.y);
      g.visible = z.team === this.viewTeam || this.pointVisible(z.pos);
      const [ring, fill] = g.children as THREE.Mesh[];
      const fm = fill.material as THREE.ShaderMaterial;
      if (!z.triggered) {
        const total = z.age + Math.max(0, z.delay);
        const k = total > 0 ? Math.min(1, z.age / total) : 1;
        fill.scale.setScalar(Math.max(0.01, z.radius * k));
        fm.opacity = 0.45;
      } else {
        fill.scale.setScalar(z.radius);
        fm.opacity = 0.62 + Math.sin(this.time * 6) * 0.1;
        g.rotation.y += 0.02;
      }
      ring.scale.setScalar(z.radius);
    }
    for (const [id, g] of this.zoneViews) {
      if (!live.has(id)) {
        this.scene.remove(g);
        this.zoneViews.delete(id);
      }
    }
  }

  private makeZone(z: Zone): THREE.Group {
    const g = new THREE.Group();
    const enemy = z.team !== this.viewTeam;
    const c = ZONE_COLORS[z.style] ?? z.color;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 64), fxMat(enemy ? '#ff4040' : c, 0.9, 'ring'));
    ring.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), fxMat(c, 0.5, 'disc'));
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.02;
    ring.renderOrder = 4;
    fill.renderOrder = 3;
    g.add(ring, fill);
    return g;
  }

  private updateBrushes(): void {
    const p = this.world.getUnit(this.localPlayerId) as Champion | undefined;
    const inBrush = p && p.alive ? p.brush : 0;
    for (const im of this.terrain.brushMeshes) {
      const m = im.material as THREE.MeshStandardMaterial;
      const target = im.userData.brushIndex === inBrush ? 0.45 : 1;
      m.opacity += (target - m.opacity) * 0.2;
      m.depthWrite = m.opacity > 0.9;
    }
  }

  private drawFog(): void {
    const g = this.fogCtx;
    const N = this.fogCanvas.width;
    const s = N / MAP_SIZE;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'lighten';
    for (const u of this.world.units) {
      if (!u.alive || u.team !== this.viewTeam) continue;
      const r = u.sightRange * s;
      const grd = g.createRadialGradient(u.pos.x * s, u.pos.y * s, r * 0.7, u.pos.x * s, u.pos.y * s, r);
      grd.addColorStop(0, '#fff');
      grd.addColorStop(1, '#000');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(u.pos.x * s, u.pos.y * s, r, 0, Math.PI * 2);
      g.fill();
    }
    this.fogTex.needsUpdate = true;
  }

  private updateCamera(): void {
    const zoom = this.zoom * this.camHeight;
    const dist = 27 * zoom;
    const height = dist * 1.0;
    const back = dist * 0.74;
    const sign = this.flip ? -1 : 1;
    const t = this.camTarget;
    this.camera.position.set(t.x, height, t.z + back * sign);
    this.camera.lookAt(t.x, 0, t.z - 2 * sign);
    // Gölge haritasını doku adımına kilitle: kamera kayarken gölgeler titremez
    const span = 33 * zoom * Math.max(1, Math.min(1.35, this.camera.aspect * 0.62));
    const sc = this.sun.shadow.camera;
    if (sc.right !== span) {
      sc.left = sc.bottom = -span;
      sc.right = sc.top = span;
      sc.near = 1;
      sc.far = 130;
      sc.updateProjectionMatrix();
    }
    const snap = (span * 2) / this.sun.shadow.mapSize.x * 8;
    const sx = Math.round(t.x / snap) * snap;
    const sz = Math.round((t.z - 4 * sign) / snap) * snap;
    this.sun.position.set(sx - 30, 52, sz + 24);
    this.sun.target.position.set(sx, 0, sz);
    if (this.scene.fog) {
      (this.scene.fog as THREE.Fog).near = 50 * zoom;
      (this.scene.fog as THREE.Fog).far = 125 * zoom;
    }
  }

  /** Ekran koordinatını zemin noktasına çevir. */
  screenToWorld(sx: number, sy: number): Vec2 | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((sx - rect.left) / rect.width) * 2 - 1, -((sy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    return { x: hit.x, y: hit.z };
  }

  /** Dünya noktasını ekran pikseline çevir. */
  worldToScreen(x: number, y: number, z: number, out: { x: number; y: number; behind: boolean }): void {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    out.x = (v.x * 0.5 + 0.5) * rect.width;
    out.y = (-v.y * 0.5 + 0.5) * rect.height;
    out.behind = v.z > 1;
  }

  /** İmlecin altındaki birim (ekran uzayında hoşgörülü seçim). */
  pickUnit(sx: number, sy: number, filter: (u: Unit) => boolean): Unit | null {
    const rect = this.canvas.getBoundingClientRect();
    const lx = sx - rect.left;
    const ly = sy - rect.top;
    let best: Unit | null = null;
    let bestD = Infinity;
    const tmp = { x: 0, y: 0, behind: false };
    for (const v of this.views.values()) {
      const u = v.unit;
      if (!u.alive || !filter(u) || !this.world.isVisibleTo(u, this.viewTeam)) continue;
      const h = v.rig.height * 0.5;
      this.worldToScreen(v.rig.root.position.x, h, v.rig.root.position.z, tmp);
      const dx = tmp.x - lx;
      const dy = tmp.y - ly;
      const d = Math.hypot(dx, dy);
      const tol = 26 + u.radius * 14;
      if (d < tol && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  setHover(u: Unit | null): void {
    if (!u) {
      this.hoverRing.visible = false;
      return;
    }
    this.hoverRing.visible = true;
    const v = this.views.get(u.id);
    const p = v ? v.rig.root.position : new THREE.Vector3(u.pos.x, 0, u.pos.y);
    this.hoverRing.position.set(p.x, 0.15, p.z);
    this.hoverRing.scale.setScalar((u.radius + 0.55) * (1 + Math.sin(this.time * 6) * 0.05));
    this.hoverRing.rotation.z = this.time * 0.9;
    (this.hoverRing.material as THREE.MeshBasicMaterial).color.set(u.team === this.viewTeam ? '#4fb4ff' : '#ff4040');
  }

  showRange(center: Vec2 | null, r = 0): void {
    if (!center) {
      this.rangeRing.visible = false;
      return;
    }
    this.rangeRing.visible = true;
    this.rangeRing.position.set(center.x, 0.14, center.y);
    this.rangeRing.scale.setScalar(r);
  }

  /** Yetenek göstergesi. */
  showIndicator(opts: null | { from: Vec2; to: Vec2; type: 'line' | 'area' | 'cone' | 'self' | 'unit'; range: number; radius?: number; width?: number; color?: string; noRing?: boolean }): void {
    if (!opts) {
      this.indicator.visible = false;
      return;
    }
    this.indicator.visible = true;
    const col = opts.color ?? '#7fd3ff';
    for (const m of [this.indRing, this.indArea, this.indLine, this.indCone]) (m.material as THREE.MeshBasicMaterial).color.set(col);
    const { from, to } = opts;
    this.indRing.position.set(from.x, 0.13, from.y);
    this.indRing.scale.setScalar(opts.range);
    this.indRing.visible = !opts.noRing && (opts.type !== 'self' || !!opts.radius);
    if (opts.type === 'self' && opts.radius) this.indRing.scale.setScalar(opts.radius);
    this.indArea.visible = opts.type === 'area' || (opts.type === 'self' && !!opts.radius);
    this.indLine.visible = opts.type === 'line';
    this.indCone.visible = opts.type === 'cone';
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    if (opts.type === 'area') {
      this.indArea.position.set(to.x, 0.14, to.y);
      this.indArea.scale.setScalar(opts.radius ?? 2);
    } else if (opts.type === 'self') {
      this.indArea.position.set(from.x, 0.14, from.y);
      this.indArea.scale.setScalar(opts.radius ?? 2);
    } else if (opts.type === 'line') {
      const len = opts.range;
      const wdt = (opts.width ?? 1) * 2;
      this.indLine.position.set(from.x + Math.cos(ang) * len * 0.5, 0.14, from.y + Math.sin(ang) * len * 0.5);
      this.indLine.scale.set(len, wdt, 1);
      this.indLine.rotation.set(-Math.PI / 2, 0, -ang);
    } else if (opts.type === 'cone') {
      this.indCone.position.set(from.x, 0.14, from.y);
      this.indCone.scale.setScalar(opts.radius ?? opts.range);
      this.indCone.rotation.set(-Math.PI / 2, 0, -ang);
    }
  }

  /** Havada süzülen ışık tozları (kamerayla gezer). */
  private makeMotes(): THREE.Points {
    const n = 140;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 60, Math.random() * 9 + 0.5, (Math.random() - 0.5) * 50], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: worldUniforms.time },
      vertexShader: `uniform float uTime; varying float a;
        void main(){ vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; vec3 c = modelMatrix[3].xyz;
          float id = position.x * 7.3 + position.z * 3.1;
          vec2 b = vec2(60.0, 50.0); vec2 q = position.xz + vec2(sin(uTime * 0.2 + id), cos(uTime * 0.17 + id)) * 3.0; q = c.xz + mod(q - c.xz + b * 0.5, b) - b * 0.5;
          w = vec3(q.x, position.y + sin(uTime * 0.5 + id) * 0.8, q.y);
          a = 0.35 + 0.35 * sin(uTime * 1.4 + id * 3.0);
          vec4 mv = viewMatrix * vec4(w, 1.0); gl_PointSize = 95.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.88, 0.55) * a * smoothstep(0.5, 0.0, d), 1.0); }',
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  }

  dispose(): void {
    this.scene.environment?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
