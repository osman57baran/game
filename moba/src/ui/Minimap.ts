import type { Game } from '../game/Game';
import { BASES, JUNGLE_PATHS, LANES, LANE_WIDTH, MAP_SIZE, RIVER, RIVER_WIDTH, CAMPS, laneWaypoints, JUNGLE_PATH_WIDTH } from '../data/mapLayout';
import { Monster } from '../sim/units';
import { portrait } from '../render/portraits';
import type { Vec2 } from '../core/math';

/** Mini harita: arazi, yapılar, görünür birimler ve kamera alanı. */
export class Minimap {
  readonly el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;
  private imgs = new Map<string, HTMLImageElement>();
  private pings: { p: Vec2; t: number; color: string }[] = [];

  constructor(private game: Game) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.canvas = document.createElement('canvas');
    this.el.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.bg = this.paintBackground();
    this.resize();
    const handle = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      let p = { x: nx * MAP_SIZE, y: ny * MAP_SIZE };
      if (this.game.renderer.flip) p = { x: MAP_SIZE - p.x, y: MAP_SIZE - p.y };
      this.game.controls.minimapClick(p, e.button);
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      handle(e);
      if (e.button === 0) {
        this.canvas.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => handle(ev);
        const up = () => {
          this.canvas.removeEventListener('pointermove', move);
          this.canvas.removeEventListener('pointerup', up);
          if (this.game.controls.touch) this.game.controls.cameraLocked = true;
        };
        this.canvas.addEventListener('pointermove', move);
        this.canvas.addEventListener('pointerup', up);
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  resize(): void {
    const minSize = this.game.controls.touch ? 100 : 140;
    const css = Math.round(Math.min(220, Math.max(minSize, Math.min(window.innerWidth, window.innerHeight) * 0.3)));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.style.width = this.canvas.style.height = `${css}px`;
    this.canvas.width = this.canvas.height = css * dpr;
  }

  ping(p: Vec2, color: string): void {
    this.pings.push({ p: { ...p }, t: 0, color });
  }

  private paintBackground(): HTMLCanvasElement {
    const N = 440;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d')!;
    const s = N / MAP_SIZE;
    g.fillStyle = '#16281a';
    g.fillRect(0, 0, N, N);
    const stroke = (pts: Vec2[], w: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = w * s;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p.x * s, p.y * s) : g.moveTo(p.x * s, p.y * s)));
      g.stroke();
    };
    for (const p of JUNGLE_PATHS) stroke(p, JUNGLE_PATH_WIDTH, '#2f4a2c');
    for (const c of CAMPS) {
      g.fillStyle = '#2f4a2c';
      g.beginPath();
      g.arc(c.pos.x * s, c.pos.y * s, c.clearing * s, 0, Math.PI * 2);
      g.fill();
    }
    stroke(RIVER, RIVER_WIDTH, '#1f5a78');
    for (const l of LANES) stroke(laneWaypoints(0, l), LANE_WIDTH, '#6a5a40');
    BASES.forEach((b, i) => {
      g.fillStyle = i === 0 ? '#3a5470' : '#5a3048';
      g.beginPath();
      g.arc(b.x * s, b.y * s, b.r * s, 0, Math.PI * 2);
      g.fill();
    });
    return cv;
  }

  private img(id: string): HTMLImageElement | null {
    let im = this.imgs.get(id);
    if (!im) {
      const src = portrait(id);
      if (!src) return null;
      im = new Image();
      im.src = src;
      this.imgs.set(id, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  draw(dt: number): void {
    const g = this.ctx;
    const W = this.canvas.width;
    const s = W / MAP_SIZE;
    const w = this.game.world;
    const team = this.game.player.team;
    const flip = this.game.renderer.flip;
    g.save();
    g.clearRect(0, 0, W, W);
    if (flip) {
      g.translate(W, W);
      g.rotate(Math.PI);
    }
    g.drawImage(this.bg, 0, 0, W, W);
    // Sis
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.fillRect(0, 0, W, W);
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(40,50,40,0.5)';
    for (const u of w.units) {
      if (!u.alive || u.team !== team) continue;
      g.beginPath();
      g.arc(u.pos.x * s, u.pos.y * s, u.sightRange * s, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const counter = (x: number, y: number) => {
      // Çevrilmiş haritada metinler düz kalsın
      g.save();
      g.translate(x, y);
      if (flip) g.rotate(Math.PI);
    };
    // Yapılar
    for (const st of w.structures) {
      const ally = st.team === team;
      const x = st.pos.x * s;
      const y = st.pos.y * s;
      g.fillStyle = !st.alive ? '#444' : ally ? '#4fb4ff' : '#ff4a4a';
      g.strokeStyle = '#000';
      g.lineWidth = 1.5;
      g.beginPath();
      if (st.kind === 'nexus') g.arc(x, y, 6 * (W / 440) * 1.6, 0, Math.PI * 2);
      else if (st.kind === 'inhibitor') g.arc(x, y, 3.5 * (W / 440) * 1.6, 0, Math.PI * 2);
      else g.rect(x - 3.5 * (W / 440) * 1.6, y - 3.5 * (W / 440) * 1.6, 7 * (W / 440) * 1.6, 7 * (W / 440) * 1.6);
      g.fill();
      g.stroke();
    }
    // Kamplar
    for (const st of w.spawner.camps) {
      const alive = w.units.some((u) => u instanceof Monster && u.alive && u.campId === st.def.id && w.isVisibleTo(u, team));
      if (!alive && !(st.def.kind === 'dragon' || st.def.kind === 'baron')) continue;
      const x = st.def.pos.x * s;
      const y = st.def.pos.y * s;
      const epic = st.def.kind === 'dragon' || st.def.kind === 'baron';
      g.fillStyle = epic ? (st.alive ? (st.def.kind === 'dragon' ? '#ff8a3a' : '#b07aff') : '#555') : '#ffc04a';
      g.beginPath();
      g.arc(x, y, (epic ? 4.5 : 2.5) * (W / 440) * 1.6, 0, Math.PI * 2);
      g.fill();
      if (epic && st.alive === 0 && st.respawnAt > w.time) {
        counter(x, y);
        g.fillStyle = '#fff';
        g.font = `${Math.round(9 * (W / 220))}px system-ui`;
        g.textAlign = 'center';
        g.fillText(String(Math.ceil(st.respawnAt - w.time)), 0, -8 * (W / 220));
        g.restore();
      }
    }
    // Minyonlar ve gözcüler
    for (const u of w.units) {
      if (!u.alive || (u.kind !== 'minion' && u.kind !== 'ward')) continue;
      if (!w.isVisibleTo(u, team)) continue;
      g.fillStyle = u.kind === 'ward' ? '#ffe066' : u.team === team ? '#7fc8ff' : '#ff7a7a';
      const r = (u.kind === 'ward' ? 2 : 1.6) * (W / 440) * 1.6;
      g.fillRect(u.pos.x * s - r / 2, u.pos.y * s - r / 2, r, r);
    }
    // Şampiyonlar
    const R = 9 * (W / 440) * 1.6;
    for (const c of w.champions) {
      if (!c.alive || !w.isVisibleTo(c, team)) continue;
      const x = c.pos.x * s;
      const y = c.pos.y * s;
      const isP = c === this.game.player;
      g.save();
      g.beginPath();
      g.arc(x, y, R, 0, Math.PI * 2);
      g.closePath();
      g.fillStyle = '#000';
      g.fill();
      const im = this.img(c.def.id);
      if (im) {
        g.clip();
        counter(x, y);
        g.drawImage(im, -R * 1.25, -R * 1.1, R * 2.5, R * 2.5);
        g.restore();
      }
      g.restore();
      g.lineWidth = isP ? 3 : 2;
      g.strokeStyle = isP ? '#ffe066' : c.team === team ? '#4fb4ff' : '#ff4a4a';
      g.beginPath();
      g.arc(x, y, R, 0, Math.PI * 2);
      g.stroke();
    }
    // Pingler
    for (const p of this.pings) {
      p.t += dt;
      g.strokeStyle = p.color;
      g.globalAlpha = Math.max(0, 1 - p.t / 2);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.p.x * s, p.p.y * s, (6 + p.t * 14) * (W / 220), 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    this.pings = this.pings.filter((p) => p.t < 2);
    // Kamera alanı
    const r = this.game.renderer;
    const corners = [
      [0, 0],
      [window.innerWidth, 0],
      [window.innerWidth, window.innerHeight],
      [0, window.innerHeight],
    ].map(([x, y]) => r.screenToWorld(x, y));
    if (corners.every(Boolean)) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      corners.forEach((c, i) => (i ? g.lineTo(c!.x * s, c!.y * s) : g.moveTo(c!.x * s, c!.y * s)));
      g.closePath();
      g.stroke();
    }
    g.restore();
  }
}
