import type { Vec2 } from '../core/math';
import { Unit } from './Unit';
import type { LaneId, StructureDef, CampKind } from '../data/mapLayout';
import type { Stats, Team } from './types';

export type MinionType = 'melee' | 'caster' | 'siege' | 'super';

export class Minion extends Unit {
  lane: LaneId;
  minionType: MinionType;
  waypoints: Vec2[];
  wpIndex = 1;
  retarget = 0;
  /** Bu minyonu kim en son öldürdü (son vuruş). */
  constructor(team: 0 | 1, lane: LaneId, type: MinionType, pos: Vec2, waypoints: Vec2[], stats: Partial<Stats>) {
    super('minion', team, minionName(type), pos, type === 'siege' || type === 'super' ? 0.85 : 0.6);
    this.lane = lane;
    this.minionType = type;
    this.waypoints = waypoints;
    this.isMelee = type === 'melee' || type === 'super';
    this.projectileSpeed = type === 'siege' ? 32 : 38;
    this.sightRange = 10;
    Object.assign(this.base, stats);
    this.recomputeStats();
    this.hp = this.stats.maxHp;
  }
}

function minionName(t: MinionType): string {
  switch (t) {
    case 'melee':
      return 'Muhafız Minyon';
    case 'caster':
      return 'Büyücü Minyon';
    case 'siege':
      return 'Kuşatma Golemi';
    case 'super':
      return 'Dev Golem';
  }
}

export class Structure extends Unit {
  def: StructureDef;
  /** Aynı şampiyona art arda yapılan atış sayısı (hasar artışı). */
  heat = 0;
  heatTargetId = 0;
  respawnTimer = 0;

  constructor(def: StructureDef, stats: Partial<Stats>, radius: number) {
    super(def.kind === 'tower' ? 'tower' : def.kind, def.team, structureName(def), def.pos, radius);
    this.def = def;
    this.isMelee = false;
    this.projectileSpeed = 34;
    this.sightRange = def.kind === 'tower' ? 16 : 10;
    Object.assign(this.base, stats);
    this.recomputeStats();
    this.hp = this.stats.maxHp;
  }
}

function structureName(d: StructureDef): string {
  if (d.kind === 'nexus') return 'Kalp Kristali';
  if (d.kind === 'inhibitor') return 'Mühür Taşı';
  if (d.tier === 4) return 'Çekirdek Muhafızı';
  return ['Dış Kule', 'İç Kule', 'Üs Kulesi'][d.tier - 1];
}

export type MonsterType =
  | 'sageGolem'
  | 'emberWolf'
  | 'shadowWolf'
  | 'stoneBird'
  | 'swampToad'
  | 'rockling'
  | 'dragon'
  | 'voidLord';

export class Monster extends Unit {
  campId: string;
  campKind: CampKind;
  monsterType: MonsterType;
  home: Vec2;
  aggroTargetId = 0;
  resetting = false;
  leash = 16;
  outOfRangeTimer = 0;
  bounty: number;
  xpValue: number;
  isEpic: boolean;

  constructor(campId: string, kind: CampKind, mtype: MonsterType, name: string, pos: Vec2, radius: number, stats: Partial<Stats>, bounty: number, xp: number) {
    super('monster', 2, name, pos, radius);
    this.campId = campId;
    this.campKind = kind;
    this.monsterType = mtype;
    this.home = { ...pos };
    this.bounty = bounty;
    this.xpValue = xp;
    this.isEpic = mtype === 'dragon' || mtype === 'voidLord';
    this.isMelee = !(mtype === 'dragon' || mtype === 'stoneBird');
    this.projectileSpeed = 30;
    this.sightRange = 8;
    Object.assign(this.base, stats);
    this.recomputeStats();
    this.hp = this.stats.maxHp;
  }
}

export class Ward extends Unit {
  ownerId: number;
  life: number;
  constructor(team: Team, ownerId: number, pos: Vec2, life: number) {
    super('ward', team, 'Gözcü Totemi', pos, 0.4);
    this.ownerId = ownerId;
    this.life = life;
    this.sightRange = 11;
    this.base.maxHp = 3;
    this.recomputeStats();
    this.hp = 3;
  }
}
