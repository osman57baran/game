import { type Vec2, vcopy } from '../core/math';
import { Buff } from './Buff';
import { type BuffFlags, type BuffSpec, type Stats, type Team, type UnitKind, ZERO_STATS, type StatKey } from './types';

export type Order =
  | { type: 'idle' }
  | { type: 'move'; dest: Vec2 }
  | { type: 'attack'; targetId: number }
  | { type: 'attackMove'; dest: Vec2 }
  | { type: 'cast'; slot: number; point?: Vec2; targetId?: number };

export interface ForcedMove {
  to: Vec2;
  speed: number;
  /** Dokunulan birimlere bir kez uygulanacak geri çağırma. */
  onPass?: (u: Unit) => void;
  passRadius?: number;
  passed?: Set<number>;
  onEnd?: () => void;
  /** Duvarların içinden geçebilir mi (sıçrama)? */
  ignoreWalls?: boolean;
  /** Bu bir savrulma mı (kontrol kaybı)? */
  displacement?: boolean;
}

let nextId = 1;
export const resetUnitIds = () => {
  nextId = 1;
};

/** Tüm oyun birimlerinin ortak tabanı. */
export class Unit {
  readonly id = nextId++;
  kind: UnitKind;
  team: Team;
  name: string;
  pos: Vec2;
  /** Bakış yönü (radyan). */
  facing = 0;
  radius: number;
  hp = 1;
  mana = 0;
  alive = true;
  level = 1;

  base: Stats = ZERO_STATS();
  /** Seviye başına büyüme. */
  growth: Stats = ZERO_STATS();
  /** Hesaplanmış son istatistikler. */
  stats: Stats = ZERO_STATS();

  buffs: Buff[] = [];
  order: Order = { type: 'idle' };
  path: Vec2[] = [];
  pathTarget: Vec2 | null = null;
  pathAge = 0;
  forced: ForcedMove | null = null;

  /** Saldırı bekleme süresi (saniye). */
  attackCd = 0;
  /** Saldırı hazırlık sayacı; >0 ise saldırı animasyonunda. */
  windup = 0;
  windupTargetId = 0;
  /** Yetenek hazırlık sayacı. */
  castLock = 0;
  isMelee = true;
  /** Merminin hızı (menzilli birimler). */
  projectileSpeed = 40;
  sightRange = 12;

  /** Her takıma görünürlük. */
  visible: [boolean, boolean] = [true, true];
  brush = 0;
  /** Son saldırının/hasarın zamanı (eve dönüş iptali, savaş durumu vb). */
  lastDamagedAt = -100;
  lastAttackedChampionAt = -100;
  lastDamagedById = 0;
  /** Asist takibi: şampiyon id -> son hasar zamanı. */
  damagers = new Map<number, number>();
  /** Yapılar/kristal yıkılamaz durumda mı? */
  protected_ = false;
  /** Hareket ediyor mu (render animasyonu için). */
  moving = false;
  /** Son saldırı anı (animasyon için). */
  lastAttackAnim = -100;
  lastCastAnim = -100;
  /** Ölü birimler ne zaman kaldırılacak. */
  deathTime = -1;

  constructor(kind: UnitKind, team: Team, name: string, pos: Vec2, radius: number) {
    this.kind = kind;
    this.team = team;
    this.name = name;
    this.pos = vcopy(pos);
    this.radius = radius;
  }

  get isChampion(): boolean {
    return this.kind === 'champion';
  }
  get isStructure(): boolean {
    return this.kind === 'tower' || this.kind === 'inhibitor' || this.kind === 'nexus';
  }

  /** İstatistikleri temel + büyüme + ekstra kaynaklar + bufflardan yeniden hesapla. */
  recomputeStats(extraFlat?: Partial<Stats>, extraPct?: Partial<Stats>): void {
    const s = this.stats;
    const lvl = this.level - 1;
    const keys = Object.keys(this.base) as StatKey[];
    for (const k of keys) s[k] = this.base[k] + this.growth[k] * lvl;
    // Saldırı hızı büyümesi yüzdeseldir.
    s.attackSpeed = this.base.attackSpeed * (1 + this.growth.attackSpeed * lvl);
    const pct: Partial<Record<StatKey, number>> = {};
    if (extraFlat) for (const k in extraFlat) s[k as StatKey] += extraFlat[k as StatKey] ?? 0;
    if (extraPct) for (const k in extraPct) pct[k as StatKey] = (pct[k as StatKey] ?? 0) + (extraPct[k as StatKey] ?? 0);
    let slow = 0;
    for (const b of this.buffs) {
      const st = b.stacks;
      if (b.spec.flat) for (const k in b.spec.flat) s[k as StatKey] += (b.spec.flat[k as StatKey] ?? 0) * st;
      if (b.spec.pct) for (const k in b.spec.pct) pct[k as StatKey] = (pct[k as StatKey] ?? 0) + (b.spec.pct[k as StatKey] ?? 0) * st;
      if (b.spec.flags?.slow) slow = Math.max(slow, b.spec.flags.slow * (1 - s.tenacity * 0.5));
    }
    for (const k in pct) {
      const key = k as StatKey;
      if (key === 'attackSpeed') s.attackSpeed *= 1 + (pct[key] ?? 0);
      else s[key] *= 1 + (pct[key] ?? 0);
    }
    s.moveSpeed *= 1 - Math.min(0.9, slow);
    s.attackSpeed = Math.min(2.5, Math.max(0.2, s.attackSpeed));
    s.crit = Math.min(1, s.crit);
    s.moveSpeed = Math.max(1.2, s.moveSpeed);
    s.tenacity = Math.min(0.8, s.tenacity);
    if (this.hp > s.maxHp) this.hp = s.maxHp;
    if (this.mana > s.maxMana) this.mana = s.maxMana;
  }

  hasFlag(flag: keyof BuffFlags): boolean {
    for (const b of this.buffs) if (b.spec.flags?.[flag]) return true;
    return false;
  }

  get canMove(): boolean {
    return this.alive && !this.forced && !this.hasFlag('stun') && !this.hasFlag('root') && !this.hasFlag('knockup');
  }
  get canAct(): boolean {
    return this.alive && !this.forced && !this.hasFlag('stun') && !this.hasFlag('knockup');
  }
  get canAttack(): boolean {
    return this.canAct && !this.hasFlag('disarm');
  }
  get canCast(): boolean {
    return this.canAct && !this.hasFlag('silence');
  }
  get targetable(): boolean {
    return this.alive && !this.hasFlag('untargetable');
  }
  get invulnerable(): boolean {
    return this.protected_ || this.hasFlag('invulnerable');
  }

  getBuff(id: string): Buff | undefined {
    return this.buffs.find((b) => b.spec.id === id);
  }

  /** Buff uygular. Kitle kontrol etkilerine dirençler uygulanır. */
  addBuff(spec: BuffSpec, sourceId: number): Buff | null {
    if (!this.alive) return null;
    const isHardCC = !!(spec.flags && (spec.flags.stun || spec.flags.root || spec.flags.knockup || spec.flags.silence || spec.flags.slow));
    if (isHardCC && spec.debuff !== false && this.hasFlag('unstoppable')) return null;
    let duration = spec.duration;
    if (spec.cc || (isHardCC && !spec.flags?.knockup)) duration *= 1 - this.stats.tenacity;
    const existing = this.getBuff(spec.id);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, duration);
      if (spec.maxStacks && existing.stacks < spec.maxStacks) existing.stacks++;
      if (spec.shield !== undefined) existing.shield = Math.max(existing.shield, spec.shield);
      return existing;
    }
    const b = new Buff(spec, sourceId, duration);
    this.buffs.push(b);
    return b;
  }

  removeBuff(id: string): void {
    const i = this.buffs.findIndex((b) => b.spec.id === id);
    if (i >= 0) {
      const [b] = this.buffs.splice(i, 1);
      b.spec.onExpire?.(this, b);
    }
  }

  /** Olumsuz kitle kontrol etkilerini temizle. */
  cleanse(): void {
    this.buffs = this.buffs.filter((b) => !(b.spec.debuff && b.isCC));
  }

  get totalShield(): number {
    let s = 0;
    for (const b of this.buffs) s += b.shield;
    return s;
  }

  stopMoving(): void {
    this.path = [];
    this.pathTarget = null;
  }
}
