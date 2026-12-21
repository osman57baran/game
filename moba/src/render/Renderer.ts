import { isProbablyMobile } from '../settings';
import * as THREE from 'three';
import type { World } from '../sim/World';
import type { Unit } from '../sim/Unit';
import { Champion } from '../sim/Champion';
import { Minion, Monster, Structure } from '../sim/units';
import type { Projectile, Zone } from '../sim/Projectile';
import type { GameEvent, Team } from '../sim/types';
import { MAP_SIZE } from '../data/mapLayout';
import { buildChampion, buildMinion, buildMonster, buildStructure, buildWard, cloneMaterials, type Rig } from './models';
import { buildTerrain, type TerrainResult } from './terrain';
import { FxManager } from './fx';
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
}

const ZONE_COLORS: Record<string, string> = {};

export interface Settings {
  quality: 'high' | 'low';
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
  private perfT = 0;
  private perfFrames = 0;
  private blobGeo = new THREE.CircleGeometry(1, 24);
  private blobMat: THREE.MeshBasicMaterial;

  constructor(private canvas: HTMLCanvasElement, private world: World, settings: Settings) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    // Keskin görüntü: cihazın piksel yoğunluğunu kullan (FPS düşerse otomatik azaltılır).
    this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, settings.quality === 'high' ? 2 : 1.5);
    this.pixelRatio = this.maxPixelRatio;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = settings.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 400);
    this.scene.background = new THREE.Color('#0b1410');
    this.scene.fog = new THREE.Fog('#0b1410', 70, 140);

    const hemi = new THREE.HemisphereLight('#cfe6ff', '#2a3a20', 1.15);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight('#fff1d6', 2.1);
    this.sun.castShadow = settings.quality === 'high';
    const sm = isProbablyMobile() ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera;
    sc.left = -40;
    sc.right = 40;
    sc.top = 40;
    sc.bottom = -40;
    sc.near = 1;
    sc.far = 120;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);

    this.terrain = buildTerrain(world.nav, settings.quality);
    this.scene.add(this.terrain.group);
    this.scene.add(this.fx.group);

    // Savaş sisi katmanı
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = 160;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogTex = new THREE.CanvasTexture(this.fogCanvas);
    this.fogTex.colorSpace = THREE.SRGBColorSpace;
    const fogMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE),
      new THREE.MeshBasicMaterial({ map: this.fogTex, transparent: true, depthWrite: false }),
    );
    fogMesh.rotation.x = -Math.PI / 2;
    fogMesh.position.set(MAP_SIZE / 2, 0.25, MAP_SIZE / 2);
    fogMesh.renderOrder = 2;
    this.scene.add(fogMesh);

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
    this.hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), indMat('#ff4040', 0.8));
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
    this.camera.aspect = w / h;
    // Dar ekranlarda daha geniş görüş
    this.camera.fov = this.camera.aspect < 1 ? 55 : 38;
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
    if (u instanceof Champion) {
      rig = buildChampion(u.def.model, u.id);
      cloneMaterials(rig);
    } else if (u instanceof Minion) rig = buildMinion(u.team, u.minionType);
    else if (u instanceof Structure) rig = buildStructure(u.def.kind, u.team, u.def.tier);
    else if (u instanceof Monster) rig = buildMonster(u.monsterType, u.radius);
    else rig = buildWard(u.team);
    let ring: THREE.Mesh | null = null;
    if (u.kind === 'champion' || u.kind === 'monster') {
      const color = this.relationColor(u);
      ring = new THREE.Mesh(new THREE.RingGeometry(u.radius * 1.05, u.radius * 1.3, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      rig.root.add(ring);
    }
    // Görsel ölçek: modeller okunur olsun diye simülasyon yarıçapından biraz iri çizilir.
    const vs = u.kind === 'champion' ? 1.45 : u.kind === 'minion' ? 1.2 : u.kind === 'monster' ? 1.15 : 1;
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
    if (u.isStructure) {
      rig.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
      });
    }
    this.scene.add(rig.root);
    const v: UnitView = { unit: u, rig, ring, prev: { ...u.pos }, cur: { ...u.pos }, shown: true, deathT: 0, hitFlash: 0, fade: 1, yaw: -u.facing + Math.PI / 2 };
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
    this.renderer.render(this.scene, this.camera);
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

    // Ölüm animasyonu
    if (!u.alive) {
      v.deathT += dt;
      if (u.isStructure) {
        if (v.rig.top) v.rig.top.visible = false;
        v.rig.body.position.y = Math.max(-1.2, -v.deathT * 1.5);
        root.visible = true;
        return;
      }
      if (u.kind === 'champion') {
        root.visible = visible || u.team === this.viewTeam;
        v.rig.body.rotation.x = Math.min(Math.PI / 2, v.deathT * 4) * -1;
        v.rig.body.position.y = -Math.min(0.6, v.deathT * 0.3);
        for (const m of v.rig.materials) {
          const mm = m as THREE.MeshStandardMaterial;
          mm.transparent = true;
          mm.opacity = Math.max(0.25, 1 - v.deathT);
        }
        if (v.ring) v.ring.visible = false;
        return;
      }
      root.visible = v.deathT < 1 && visible;
      v.rig.body.rotation.x = -Math.min(Math.PI / 2, v.deathT * 5);
      v.rig.body.position.y = -v.deathT * 0.8;
      return;
    }
    if (v.deathT > 0) {
      v.deathT = 0;
      v.rig.body.rotation.x = 0;
      v.rig.body.position.y = 0;
      if (v.rig.top) v.rig.top.visible = true;
      if (v.ring) v.ring.visible = true;
      for (const m of v.rig.materials) {
        const mm = m as THREE.MeshStandardMaterial;
        mm.opacity = 1;
        mm.transparent = false;
      }
    }
    root.visible = visible;
    if (!visible) return;

    // Görünmezlik (dost için yarı saydam)
    const stealth = u.hasFlag('stealth');
    if (u instanceof Champion) {
      const target = stealth ? 0.4 : 1;
      if (Math.abs(v.fade - target) > 0.01) {
        v.fade += (target - v.fade) * Math.min(1, dt * 8);
        for (const m of v.rig.materials) {
          const mm = m as THREE.MeshStandardMaterial;
          mm.transparent = v.fade < 0.99;
          mm.opacity = v.fade;
        }
      }
    }

    if (u.isStructure) {
      if (v.rig.top) {
        v.rig.top.rotation.y += dt * 0.4;
        v.rig.top.position.y = Math.sin(this.time * 1.5) * 0.15;
      }
      for (const g of v.rig.glow ?? []) {
        const m = (g as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = u.invulnerable ? 0.6 : 1.4 + Math.sin(this.time * 3) * 0.3;
      }
      return;
    }

    // Yön (yumuşak dönüş)
    const targetYaw = -u.facing + Math.PI / 2;
    let d = targetYaw - v.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    v.yaw += d * Math.min(1, dt * 14);
    root.rotation.y = v.yaw;

    // Havaya kalkma
    const knock = u.hasFlag('knockup');
    const targetY = knock ? 1.4 : 0;
    v.rig.body.position.y += (targetY - v.rig.body.position.y) * Math.min(1, dt * 10);

    const t = this.time;
    const moving = u.moving;
    const rig = v.rig;
    const swing = moving ? Math.sin(t * 11 + u.id) * 0.7 : 0;
    if (rig.legL && rig.legR) {
      rig.legL.rotation.x = swing;
      rig.legR.rotation.x = -swing;
    }
    const sinceAtk = this.world.time - u.lastAttackAnim;
    const sinceCast = this.world.time - u.lastCastAnim;
    if (rig.armR) {
      let a = moving ? -swing * 0.6 : Math.sin(t * 2 + u.id) * 0.05;
      if (sinceAtk < 0.35) a = -Math.sin((sinceAtk / 0.35) * Math.PI) * 1.8;
      if (sinceCast < 0.4) a = -Math.sin((sinceCast / 0.4) * Math.PI) * 2.4;
      rig.armR.rotation.x = a;
    }
    if (rig.armL) {
      let a = moving ? swing * 0.6 : 0;
      if (sinceCast < 0.4) a = -Math.sin((sinceCast / 0.4) * Math.PI) * 2.0;
      rig.armL.rotation.x = a;
    }
    // Nefes alma
    if (!moving) rig.body.scale.y = (u.kind === 'champion' ? ((u as Champion).def.model.scale ?? 1) : 1) * (1 + Math.sin(t * 2.2 + u.id) * 0.015);
    // Kanat ve diğer parçalar
    if (rig.extra) {
      if (u instanceof Monster) {
        rig.extra.forEach((e, i) => {
          if (u.monsterType === 'stoneBird' || u.monsterType === 'dragon') e.rotation.z = Math.sin(t * (u.monsterType === 'dragon' ? 3 : 9) + i) * 0.5 * (i % 2 ? 1 : -1);
          else if (u.monsterType === 'sageGolem') {
            e.position.set(Math.cos(t * 2 + i * 2.1) * 1.4, 2.9 + Math.sin(t * 3 + i) * 0.2, Math.sin(t * 2 + i * 2.1) * 1.4);
          } else if (u.monsterType === 'voidLord') e.rotation.y = Math.sin(t + i) * 0.3;
          else e.rotation.x = moving ? Math.sin(t * 12 + i * Math.PI) * 0.6 : 0;
        });
      }
    }
    // Parlama nabzı
    if (rig.glow) {
      for (const g of rig.glow) {
        const m = (g as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m.emissiveIntensity !== undefined) m.emissiveIntensity = 0.9 + Math.sin(t * 4 + u.id) * 0.35 + (sinceCast < 0.4 ? 1 : 0);
      }
    }
    // Vuruş parlaması
    if (v.hitFlash > 0 && u.kind === 'champion') {
      v.hitFlash = Math.max(0, v.hitFlash - dt * 6);
    }
    if (v.ring) {
      const m = v.ring.material as THREE.MeshBasicMaterial;
      m.color.set(this.relationColor(u));
    }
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
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9 * s, 10, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.add(halo);
      }
    }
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
      const fm = fill.material as THREE.MeshBasicMaterial;
      if (!z.triggered) {
        const total = z.age + Math.max(0, z.delay);
        const k = total > 0 ? Math.min(1, z.age / total) : 1;
        fill.scale.setScalar(Math.max(0.01, z.radius * k));
        fm.opacity = 0.35;
      } else {
        fill.scale.setScalar(z.radius);
        fm.opacity = 0.22 + Math.sin(this.time * 6) * 0.06;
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
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: enemy ? '#ff5050' : c, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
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
    }
  }

  private drawFog(): void {
    const g = this.fogCtx;
    const N = this.fogCanvas.width;
    const s = N / MAP_SIZE;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, N, N);
    g.fillStyle = 'rgba(4,8,18,0.62)';
    g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'destination-out';
    for (const u of this.world.units) {
      if (!u.alive || u.team !== this.viewTeam) continue;
      const r = u.sightRange * s;
      const grd = g.createRadialGradient(u.pos.x * s, u.pos.y * s, r * 0.55, u.pos.x * s, u.pos.y * s, r);
      grd.addColorStop(0, 'rgba(0,0,0,1)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(u.pos.x * s, u.pos.y * s, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    this.fogTex.needsUpdate = true;
  }

  private updateCamera(): void {
    const dist = 25 * this.zoom;
    const height = dist * 1.0;
    const back = dist * 0.74;
    const sign = this.flip ? -1 : 1;
    const t = this.camTarget;
    this.camera.position.set(t.x, height, t.z + back * sign);
    this.camera.lookAt(t.x, 0, t.z - 2 * sign);
    this.sun.position.set(t.x - 25, 50, t.z + 15);
    this.sun.target.position.set(t.x, 0, t.z);
    if (this.scene.fog) {
      (this.scene.fog as THREE.Fog).near = 48 * this.zoom;
      (this.scene.fog as THREE.Fog).far = 105 * this.zoom;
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
    this.hoverRing.scale.setScalar(u.radius + 0.5);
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
  showIndicator(opts: null | { from: Vec2; to: Vec2; type: 'line' | 'area' | 'cone' | 'self' | 'unit'; range: number; radius?: number; width?: number; color?: string }): void {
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
    this.indRing.visible = opts.type !== 'self' || !!opts.radius;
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

  dispose(): void {
    this.renderer.dispose();
  }
}
