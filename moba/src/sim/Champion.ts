import type { Vec2 } from '../core/math';
import { Unit } from './Unit';
import type { ChampionDef, ItemDef, Hooks } from './defs';
import type { Position, Stats, SummonerId, Team, StatKey } from './types';

export const MAX_LEVEL = 15;
export const MAX_ITEMS = 6;
export const BASIC_MAX_RANK = 4;
export const ULT_MAX_RANK = 3;
export const ULT_LEVELS = [5, 9, 13];
export const WARD_MAX_CHARGES = 2;
export const WARD_RECHARGE = 60;

/** Seviye N'den N+1'e geçmek için gereken deneyim. */
export const xpToNext = (level: number): number => 220 + 90 * (level - 1);

export interface ChampionStatsRecord {
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  damageToChamps: number;
  damageTaken: number;
  healing: number;
  goldEarned: number;
  towers: number;
  wardsPlaced: number;
}

export class Champion extends Unit {
  readonly def: ChampionDef;
  position: Position;
  isPlayer = false;
  isBot = true;
  xp = 0;
  gold = 500;
  items: (ItemDef | null)[] = [null, null, null, null, null, null];
  abilityRanks: [number, number, number, number] = [0, 0, 0, 0];
  cooldowns: [number, number, number, number] = [0, 0, 0, 0];
  summoners: [SummonerId, SummonerId];
  summonerCd: [number, number] = [0, 0];
  wardCharges = 1;
  wardTimer = 0;
  respawnTimer = 0;
  recallTimer = 0; // >0 iken eve dönüş kanalı
  killStreak = 0;
  multiKill = 0;
  multiKillTimer = 0;
  record: ChampionStatsRecord = {
    kills: 0,
    deaths: 0,
    assists: 0,
    cs: 0,
    damageToChamps: 0,
    damageTaken: 0,
    healing: 0,
    goldEarned: 0,
    towers: 0,
    wardsPlaced: 0,
  };
  /** Pasif ve yeteneklerin serbest durum alanı. */
  state: Record<string, number> = {};
  /** Botlar için: son nişan noktası vb. */
  spawnPos: Vec2;
  /** Saldırıyı bekleyen yetenek (cast emri) zaman aşımı. */
  pendingCastAge = 0;

  constructor(def: ChampionDef, team: Team, pos: Vec2, position: Position, summoners: [SummonerId, SummonerId]) {
    super('champion', team, def.name, pos, 0.9 * (def.model.scale ?? 1));
    this.def = def;
    this.position = position;
    this.summoners = summoners;
    this.spawnPos = { ...pos };
    this.isMelee = !def.ranged;
    this.projectileSpeed = def.projectileSpeed ?? 45;
    this.sightRange = 13;
    const defaults: Partial<Stats> = {
      critDamage: 1.75,
      hpRegen: 1.5,
      manaRegen: 1.6,
    };
    Object.assign(this.base, defaults, def.base);
    Object.assign(this.growth, def.growth);
    this.recomputeAll();
    this.hp = this.stats.maxHp;
    this.mana = this.stats.maxMana;
  }

  /** Eşyalar + pasif + bufflardan tüm istatistikleri yeniden hesapla. */
  recomputeAll(): void {
    const flat: Partial<Stats> = {};
    const pct: Partial<Stats> = {};
    const seen = new Set<string>();
    const add = (src: Partial<Stats> | undefined, into: Partial<Stats>) => {
      if (!src) return;
      for (const k in src) {
        const key = k as StatKey;
        into[key] = (into[key] ?? 0) + (src[key] ?? 0);
      }
    };
    for (const it of this.items) {
      if (!it) continue;
      add(it.stats, flat);
      if (it.uniqueGroup) {
        if (seen.has(it.uniqueGroup)) continue;
        seen.add(it.uniqueGroup);
      }
      add(it.pct, pct);
    }
    for (const h of this.hookSources) if (h.dynamicStats) add(h.dynamicStats(this), flat);
    this.recomputeStats(flat, pct);
    // Hareket hızı yumuşak sınırı
    const ms = this.stats.moveSpeed;
    if (ms > 9.5) this.stats.moveSpeed = 9.5 + (ms - 9.5) * 0.5;
  }

  /** Bonus saldırı gücü (temel + seviye büyümesi dışındaki). */
  get bonusAd(): number {
    return this.stats.ad - (this.base.ad + this.growth.ad * (this.level - 1));
  }
  get bonusHp(): number {
    return this.stats.maxHp - (this.base.maxHp + this.growth.maxHp * (this.level - 1));
  }

  /** Tüm kanca kaynakları: pasif + eşyalar (benzersiz gruplar bir kez). */
  get hookSources(): Hooks[] {
    const out: Hooks[] = [this.def.passive];
    const seen = new Set<string>();
    for (const it of this.items) {
      if (!it) continue;
      if (it.uniqueGroup) {
        if (seen.has(it.uniqueGroup)) continue;
        seen.add(it.uniqueGroup);
      }
      out.push(it);
    }
    return out;
  }

  get skillPoints(): number {
    const spent = this.abilityRanks[0] + this.abilityRanks[1] + this.abilityRanks[2] + this.abilityRanks[3];
    return this.level - spent;
  }

  canRankUp(slot: number): boolean {
    if (this.skillPoints <= 0) return false;
    const r = this.abilityRanks[slot];
    if (slot === 3) {
      const allowed = ULT_LEVELS.filter((l) => this.level >= l).length;
      return r < allowed;
    }
    // Temel yetenek rütbesi seviyenin yarısını (yukarı yuvarlanmış) geçemez.
    return r < BASIC_MAX_RANK && r < Math.ceil(this.level / 2);
  }

  rankUp(slot: number): boolean {
    if (!this.canRankUp(slot)) return false;
    this.abilityRanks[slot]++;
    return true;
  }

  /** Yetenek bekleme süresi (yetenek hızlandırma uygulanmış). */
  abilityCooldown(slot: number): number {
    const a = this.def.abilities[slot];
    const r = Math.max(1, this.abilityRanks[slot]);
    const base = a.cooldown[Math.min(r, a.cooldown.length) - 1];
    return base * (100 / (100 + this.stats.abilityHaste));
  }

  abilityCost(slot: number): number {
    const a = this.def.abilities[slot];
    const r = Math.max(1, this.abilityRanks[slot]);
    if (a.noCostIf?.(this)) return 0;
    return a.cost[Math.min(r, a.cost.length) - 1];
  }

  get itemCount(): number {
    return this.items.filter(Boolean).length;
  }

  get isRecalling(): boolean {
    return this.recallTimer > 0;
  }
}
