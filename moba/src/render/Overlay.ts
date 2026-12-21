import type { Renderer } from './Renderer';
import type { World } from '../sim/World';
import type { GameEvent } from '../sim/types';
import { Champion } from '../sim/Champion';
import type { Unit } from '../sim/Unit';
import { Monster } from '../sim/units';

interface FloatText {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  size: number;
  t: number;
  dur: number;
  vx: number;
}

/** 2D kaplama: can çubukları, isimler ve uçan sayılar. */
export class Overlay {
  private ctx: CanvasRenderingContext2D;
  private texts: FloatText[] = [];
  private tmp = { x: 0, y: 0, behind: false };
  showDamage = true;
  private dpr = 1;
  /** Bu cihazın oyuncusu. */
  player: Champion | null = null;

  constructor(private canvas: HTMLCanvasElement, private r: Renderer, private w: World) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.canvas.clientWidth * this.dpr;
    this.canvas.height = this.canvas.clientHeight * this.dpr;
  }

  handleEvents(events: GameEvent[]): void {
    const player = this.player;
    const team = this.r.viewTeam;
    for (const e of events) {
      if (e.type === 'damage' && this.showDamage) {
        const tgt = this.w.getUnit(e.targetId);
        if (!tgt || !this.w.isVisibleTo(tgt, team)) continue;
        const involvesPlayer = player && (e.sourceId === player.id || e.targetId === player.id);
        if (!involvesPlayer && tgt.kind !== 'champion') continue;
        if (e.amount < 2) continue;
        const color = e.targetId === player?.id ? '#ff5050' : e.dmgType === 'magic' ? '#b48cff' : e.dmgType === 'true' ? '#ffffff' : e.crit ? '#ffb030' : '#ffe9c0';
        this.add(e.pos.x, 2.6, e.pos.y, (e.crit ? '' : '') + e.amount + (e.crit ? '!' : ''), color, e.crit ? 22 : involvesPlayer ? 16 : 13, 0.9);
      } else if (e.type === 'heal') {
        const tgt = this.w.getUnit(e.targetId);
        if (!tgt || tgt.team !== team || tgt.kind !== 'champion') continue;
        this.add(e.pos.x, 2.8, e.pos.y, '+' + e.amount, '#6dff9a', 15, 1);
      } else if (e.type === 'gold' && player && e.unitId === player.id) {
        this.add(e.pos.x, 3.2, e.pos.y, '+' + e.amount + 'g', '#ffd24a', 15, 1.1);
      } else if (e.type === 'levelup' && player && e.unitId === player.id) {
        this.add(player.pos.x, 3.6, player.pos.y, 'SEVİYE ' + e.level, '#ffe27a', 20, 1.6);
      }
    }
  }

  add(x: number, y: number, z: number, text: string, color: string, size: number, dur: number): void {
    if (this.texts.length > 120) this.texts.shift();
    this.texts.push({ x, y, z, text, color, size, t: 0, dur, vx: (Math.random() - 0.5) * 1.2 });
  }

  draw(dt: number): void {
    const g = this.ctx;
    const dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const team = this.r.viewTeam;
    const player = this.player;
    // Can çubukları
    for (const v of this.r.views.values()) {
      const u = v.unit;
      if (!u.alive || !v.rig.root.visible) continue;
      if (u.kind === 'ward') continue;
      if (u.kind === 'monster' && (u as Monster).aggroTargetId === 0 && u.hp >= u.stats.maxHp && !(u as Monster).isEpic) continue;
      const p = v.rig.root.position;
      this.r.worldToScreen(p.x, v.rig.height + 0.6 + v.rig.body.position.y, p.z, this.tmp);
      if (this.tmp.behind || this.tmp.x < -80 || this.tmp.y < -40 || this.tmp.x > this.canvas.clientWidth + 80 || this.tmp.y > this.canvas.clientHeight + 40) continue;
      this.drawBar(u, this.tmp.x, this.tmp.y, u === player, u.team === team);
    }
    // Uçan yazılar
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of this.texts) {
      t.t += dt;
      const k = t.t / t.dur;
      this.r.worldToScreen(t.x + t.vx * k, t.y + k * 1.6, t.z, this.tmp);
      if (this.tmp.behind) continue;
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const scale = k < 0.12 ? 0.6 + (k / 0.12) * 0.6 : 1.2 - Math.min(0.2, (k - 0.12) * 0.5);
      g.globalAlpha = Math.max(0, a);
      g.font = `800 ${Math.round(t.size * scale)}px "Segoe UI", system-ui, sans-serif`;
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.strokeText(t.text, this.tmp.x, this.tmp.y);
      g.fillStyle = t.color;
      g.fillText(t.text, this.tmp.x, this.tmp.y);
    }
    g.globalAlpha = 1;
    this.texts = this.texts.filter((t) => t.t < t.dur);
  }

  private drawBar(u: Unit, x: number, y: number, isPlayer: boolean, ally: boolean): void {
    const g = this.ctx;
    const hpPct = Math.max(0, u.hp / u.stats.maxHp);
    const shield = u.totalShield;
    if (u instanceof Champion) {
      const w = 92;
      const h = 11;
      const bx = x - w / 2;
      const by = y - 6;
      g.fillStyle = 'rgba(8,10,16,0.85)';
      roundRect(g, bx - 20, by - 2, w + 22, h + 9, 3);
      g.fill();
      // Seviye kutusu
      g.fillStyle = isPlayer ? '#5a4a10' : ally ? '#10304a' : '#4a1010';
      g.fillRect(bx - 18, by, 16, h + 5);
      g.fillStyle = '#fff';
      g.font = '700 11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(u.level), bx - 10, by + (h + 5) / 2);
      // Can
      const total = u.stats.maxHp + shield;
      const hpW = (u.hp / Math.max(total, u.stats.maxHp)) * w;
      g.fillStyle = '#1a1a1a';
      g.fillRect(bx, by, w, h);
      g.fillStyle = isPlayer ? '#3ccf4e' : ally ? '#3a9cf0' : '#e8423a';
      g.fillRect(bx, by, Math.max(0, hpW), h);
      if (shield > 0) {
        g.fillStyle = '#e8e8e8';
        g.fillRect(bx + hpW, by, (shield / Math.max(total, u.stats.maxHp)) * w, h);
      }
      // 100 canlık çentikler
      g.fillStyle = 'rgba(0,0,0,0.55)';
      const per = 100 / Math.max(total, u.stats.maxHp);
      for (let i = 1; i * per < 1; i++) {
        const tx = bx + i * per * w;
        g.fillRect(tx, by, i % 10 === 0 ? 1.5 : 1, i % 10 === 0 ? h : h * 0.45);
      }
      // Mana
      if (u.stats.maxMana > 0) {
        g.fillStyle = '#123';
        g.fillRect(bx, by + h + 1, w, 3);
        g.fillStyle = '#4a8cff';
        g.fillRect(bx, by + h + 1, (u.mana / u.stats.maxMana) * w, 3);
      }
      // İsim
      g.font = '600 11px system-ui, sans-serif';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.9)';
      const name = u.name + (isPlayer ? ' (Sen)' : '');
      g.strokeText(name, x, by - 9);
      g.fillStyle = isPlayer ? '#ffe27a' : ally ? '#bfe4ff' : '#ffc0c0';
      g.fillText(name, x, by - 9);
      // Durum etkileri
      const cc = u.hasFlag('stun') ? 'SERSEM' : u.hasFlag('knockup') ? 'HAVADA' : u.hasFlag('root') ? 'KÖK' : u.hasFlag('silence') ? 'SUSTURULDU' : null;
      if (cc) {
        g.font = '800 10px system-ui, sans-serif';
        g.fillStyle = '#ffe066';
        g.strokeText(cc, x, by + h + 14);
        g.fillText(cc, x, by + h + 14);
      }
      if ((u as Champion).isRecalling) {
        const c = u as Champion;
        g.fillStyle = '#9fe8ff';
        g.font = '700 10px system-ui, sans-serif';
        g.strokeText(`Eve dönüş ${c.recallTimer.toFixed(1)}`, x, by + h + 14);
        g.fillText(`Eve dönüş ${c.recallTimer.toFixed(1)}`, x, by + h + 14);
      }
      return;
    }
    // Diğer birimler
    let w = 34;
    let h = 4;
    if (u.isStructure) {
      w = u.kind === 'nexus' ? 120 : 90;
      h = 7;
    } else if (u instanceof Monster) {
      w = u.isEpic ? 120 : 50;
      h = u.isEpic ? 8 : 5;
    } else if (u.kind === 'minion' && u.radius > 0.7) w = 44;
    const bx = x - w / 2;
    g.fillStyle = 'rgba(0,0,0,0.8)';
    g.fillRect(bx - 1, y - 1, w + 2, h + 2);
    g.fillStyle = u.team === 2 ? '#e0a030' : ally ? '#3a9cf0' : '#e8423a';
    if (u.isStructure && u.invulnerable) g.fillStyle = ally ? '#5a7a9a' : '#8a5a5a';
    g.fillRect(bx, y, w * hpPct, h);
    if (shield > 0) {
      g.fillStyle = '#ddd';
      g.fillRect(bx + w * hpPct, y, Math.min(w * (1 - hpPct), (shield / u.stats.maxHp) * w), h);
    }
    if (u.isStructure || (u instanceof Monster && u.isEpic)) {
      g.font = '600 10px system-ui, sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.9)';
      const label = u.name + (u.isStructure && u.invulnerable ? ' 🛡' : '');
      g.strokeText(label, x, y - 7);
      g.fillStyle = '#eee';
      g.fillText(label, x, y - 7);
    }
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
