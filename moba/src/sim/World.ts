import { dcos, dsin } from '../core/dmath';
import { type Vec2, Rng, vdist2, vdist } from '../core/math';
import { NavGrid } from './nav/NavGrid';
import { Pathfinder } from './nav/Pathfinder';
import { Unit, resetUnitIds } from './Unit';
import { resetProjectileIds } from './Projectile';
import { Champion } from './Champion';
import { Minion, Monster, Structure, Ward } from './units';
import { Projectile, Zone } from './Projectile';
import type { FxEvent, GameEvent, Position, SoundName, SummonerId, Team } from './types';
import { BALANCE } from '../data/balance';
import { CHAMPIONS } from '../data/champions';
import { FOUNTAIN } from '../data/mapLayout';
import { updateBuffs, updateUnitCombat, updateProjectiles, updateZones } from './combat';
import { updateMovement, separateUnits } from './movement';
import { Spawner } from './spawner';
import { updateVision } from './vision';
import { updateChampionMeta } from './championSystem';
import { updateMinionAI } from './ai/minionAI';
import { updateTowerAI } from './ai/towerAI';
import { updateMonsterAI } from './ai/monsterAI';
import { BotBrain } from './ai/BotBrain';

export interface PlayerSlot {
  championId: string;
  team: 0 | 1;
  position: Position;
  summoners: [SummonerId, SummonerId];
  isPlayer?: boolean;
  botName?: string;
}

export interface MatchConfig {
  seed: number;
  slots: PlayerSlot[];
  difficulty: 'easy' | 'normal' | 'hard';
}

export interface TeamState {
  kills: number;
  towers: number;
  dragons: number;
  barons: number;
  inhibitors: number;
  gold: number;
}

interface Timer {
  at: number;
  fn: () => void;
}

/** Spatial hash ile hızlı yakınlık sorgusu. */
class SpatialHash {
  private cells = new Map<number, Unit[]>();
  constructor(private cellSize: number) {}
  clear(): void {
    this.cells.clear();
  }
  private key(cx: number, cy: number): number {
    return cx * 4096 + cy;
  }
  insert(u: Unit): void {
    const k = this.key(Math.floor(u.pos.x / this.cellSize), Math.floor(u.pos.y / this.cellSize));
    let arr = this.cells.get(k);
    if (!arr) {
      arr = [];
      this.cells.set(k, arr);
    }
    arr.push(u);
  }
  query(p: Vec2, r: number, out: Unit[]): Unit[] {
    const cs = this.cellSize;
    const x0 = Math.floor((p.x - r) / cs);
    const x1 = Math.floor((p.x + r) / cs);
    const y0 = Math.floor((p.y - r) / cs);
    const y1 = Math.floor((p.y + r) / cs);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const arr = this.cells.get(this.key(x, y));
        if (arr) for (const u of arr) out.push(u);
      }
    }
    return out;
  }
}

export class World {
  readonly dt = 1 / BALANCE.tickRate;
  time = 0;
  tick = 0;
  rng: Rng;
  nav: NavGrid;
  pf: Pathfinder;
  units: Unit[] = [];
  unitById = new Map<number, Unit>();
  champions: Champion[] = [];
  structures: Structure[] = [];
  projectiles: Projectile[] = [];
  zones: Zone[] = [];
  events: GameEvent[] = [];
  teams: [TeamState, TeamState] = [
    { kills: 0, towers: 0, dragons: 0, barons: 0, inhibitors: 0, gold: 0 },
    { kills: 0, towers: 0, dragons: 0, barons: 0, inhibitors: 0, gold: 0 },
  ];
  winner: 0 | 1 | null = null;
  firstBlood = false;
  spawner: Spawner;
  brains: BotBrain[] = [];
  config: MatchConfig;
  player: Champion | null = null;
  private timers: Timer[] = [];
  private hash = new SpatialHash(8);
  private scratch: Unit[] = [];

  constructor(config: MatchConfig, nav?: NavGrid) {
    resetUnitIds();
    resetProjectileIds();
    this.config = config;
    this.rng = new Rng(config.seed);
    this.nav = nav ?? new NavGrid();
    this.pf = new Pathfinder(this.nav);
    this.spawner = new Spawner(this);
    this.spawner.spawnStructures();
    this.spawnChampions();
  }

  private spawnChampions(): void {
    const perTeam = [0, 0];
    for (const slot of this.config.slots) {
      const def = CHAMPIONS.find((c) => c.id === slot.championId);
      if (!def) throw new Error(`Bilinmeyen şampiyon: ${slot.championId}`);
      const f = FOUNTAIN[slot.team];
      const idx = perTeam[slot.team]++;
      const ang = (idx / 5) * Math.PI * 0.5 + (slot.team === 0 ? -Math.PI / 2 : Math.PI / 2);
      const pos = { x: f.x + dcos(ang) * 3.5, y: f.y + dsin(ang) * 3.5 };
      const c = new Champion(def, slot.team, pos, slot.position, slot.summoners);
      c.gold = BALANCE.startGold;
      c.spawnPos = pos;
      if (slot.isPlayer) {
        c.isPlayer = true;
        c.isBot = false;
        this.player = c;
      }
      if (slot.isPlayer && slot.botName) c.name = slot.botName.slice(0, 16);
      c.rankUp(def.skillOrder[0]);
      this.addUnit(c);
      this.champions.push(c);
      if (c.isBot) this.brains.push(new BotBrain(this, c));
    }
  }

  addUnit(u: Unit): void {
    this.units.push(u);
    this.unitById.set(u.id, u);
  }

  getUnit(id: number | null | undefined): Unit | undefined {
    if (!id) return undefined;
    return this.unitById.get(id);
  }

  emit(e: GameEvent): void {
    this.events.push(e);
    if (this.events.length > 4000) this.events.splice(0, this.events.length - 4000);
  }
  fx(f: FxEvent): void {
    this.emit({ type: 'fx', fx: f });
  }
  sound(name: SoundName, pos?: Vec2): void {
    this.emit({ type: 'sound', name, pos });
  }
  announce(text: string, team: Team, sub?: string, important = false): void {
    this.emit({ type: 'announce', text, team, sub, important });
  }

  /** seconds saniye sonra fn'i çalıştır. */
  after(seconds: number, fn: () => void): void {
    this.timers.push({ at: this.time + seconds, fn });
  }

  addProjectile(p: Projectile): Projectile {
    this.projectiles.push(p);
    return p;
  }
  addZone(z: Zone): Zone {
    this.zones.push(z);
    return z;
  }

  /** p etrafında r yarıçaplı birimler (canlı). Birim yarıçapı da hesaba katılır. */
  unitsInRadius(p: Vec2, r: number, filter?: (u: Unit) => boolean): Unit[] {
    const out: Unit[] = [];
    this.scratch.length = 0;
    this.hash.query(p, r + 4, this.scratch);
    for (const u of this.scratch) {
      if (!u.alive) continue;
      const rr = r + u.radius;
      if (vdist2(u.pos, p) <= rr * rr && (!filter || filter(u))) out.push(u);
    }
    return out;
  }

  /** Belirli takıma göre düşman mı? */
  isEnemy(a: Team, b: Team): boolean {
    return a !== b;
  }

  /** observerTeam için u görünür mü? */
  isVisibleTo(u: Unit, observerTeam: Team): boolean {
    if (observerTeam === 2) return true;
    if (u.team === observerTeam) return true;
    return u.visible[observerTeam];
  }

  /** a, b'yi hedefleyebilir mi (düşman, canlı, görünür, hedeflenebilir)? */
  canTarget(a: Unit, b: Unit): boolean {
    if (!b.alive || b.team === a.team || !b.targetable) return false;
    if (!this.isVisibleTo(b, a.team)) return false;
    if (b.kind === 'ward') return a.kind === 'champion';
    return true;
  }

  nearestEnemy(u: Unit, r: number, filter?: (x: Unit) => boolean): Unit | null {
    let best: Unit | null = null;
    let bd = Infinity;
    for (const o of this.unitsInRadius(u.pos, r)) {
      if (!this.canTarget(u, o)) continue;
      if (filter && !filter(o)) continue;
      const d = vdist2(u.pos, o.pos);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  fountainOf(team: 0 | 1): Vec2 {
    return FOUNTAIN[team];
  }

  inFountain(u: Unit, team: 0 | 1 = u.team as 0 | 1): boolean {
    return vdist(u.pos, FOUNTAIN[team]) <= 13;
  }

  canShop(c: Champion): boolean {
    return !c.alive || vdist(c.pos, FOUNTAIN[c.team as 0 | 1]) <= BALANCE.shopRange;
  }

  get minutes(): number {
    return this.time / 60;
  }

  /** Simülasyonu bir adım ilerlet. */
  step(): void {
    if (this.winner !== null) return;
    const dt = this.dt;
    this.time += dt;
    this.tick++;

    // Uzamsal indeks
    this.hash.clear();
    for (const u of this.units) if (u.alive) this.hash.insert(u);

    // Zamanlayıcılar
    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= this.time);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.at > this.time);
        for (const t of due) t.fn();
      }
    }

    this.spawner.update(dt);

    // Bot beyinleri (her biri kendi aralığında karar verir)
    for (const b of this.brains) b.update(dt);

    for (const u of this.units) {
      if (!u.alive) continue;
      updateBuffs(this, u, dt);
    }
    for (const c of this.champions) updateChampionMeta(this, c, dt);

    for (const u of this.units) {
      if (!u.alive) continue;
      switch (u.kind) {
        case 'minion':
          updateMinionAI(this, u as Minion, dt);
          break;
        case 'tower':
          updateTowerAI(this, u as Structure, dt);
          break;
        case 'monster':
          updateMonsterAI(this, u as Monster, dt);
          break;
        case 'ward': {
          const w = u as Ward;
          w.life -= dt;
          if (w.life <= 0) {
            w.alive = false;
            w.deathTime = this.time;
          }
          break;
        }
      }
    }

    for (const u of this.units) {
      if (!u.alive) continue;
      updateUnitCombat(this, u, dt);
      updateMovement(this, u, dt);
    }
    separateUnits(this);

    updateProjectiles(this, dt);
    updateZones(this, dt);

    if (this.tick % 3 === 0) updateVision(this);

    // Ölü birimleri temizle (şampiyonlar ve yapılar kalır)
    if (this.tick % 15 === 0) {
      this.units = this.units.filter((u) => {
        if (u.alive || u.kind === 'champion' || u.isStructure) return true;
        if (this.time - u.deathTime < 2) return true;
        this.unitById.delete(u.id);
        return false;
      });
      this.projectiles = this.projectiles.filter((p) => p.alive);
      this.zones = this.zones.filter((z) => z.alive);
    }
  }

  /** Belirli süre kadar simüle et (testler için). */
  run(seconds: number): void {
    const steps = Math.round(seconds / this.dt);
    for (let i = 0; i < steps && this.winner === null; i++) this.step();
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  endGame(winner: 0 | 1): void {
    if (this.winner !== null) return;
    this.winner = winner;
    this.emit({ type: 'gameover', winner });
  }
}
