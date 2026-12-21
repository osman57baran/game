import type { Vec2 } from '../core/math';
import type { Stats, Role, Position, DamageType } from './types';
import type { Unit } from './Unit';
import type { World } from './World';
import type { Champion } from './Champion';

/** Ölçeklenen değer: rütbe başına temel + oranlar. */
export interface Scal {
  base: number[];
  ap?: number;
  ad?: number;
  bonusAd?: number;
  maxHp?: number;
  bonusHp?: number;
  armor?: number;
  /** Hedefin maksimum canının yüzdesi (açıklama için; hesap yetenek içinde). */
  label?: string;
}

export type Targeting = 'direction' | 'point' | 'unit' | 'self' | 'ally';

export type AiTag = 'damage' | 'cc' | 'mobility' | 'heal' | 'shield' | 'buff' | 'aoe' | 'execute' | 'farm' | 'engage' | 'escape';

export interface CastContext {
  world: World;
  caster: Champion;
  rank: number;
  /** Nişan noktası (menzile kırpılmış). */
  point: Vec2;
  /** Nişan yönü (normalize). */
  dir: Vec2;
  /** Ham (kırpılmamış) nişan noktası. */
  rawPoint: Vec2;
  target: Unit | null;
  /** Ölçeklenen değeri hesapla. */
  v: (key: string) => number;
}

export interface AbilityDef {
  id: string;
  name: string;
  /** Açıklama: {anahtar} yer tutucuları values'tan doldurulur. */
  desc: string;
  icon: string;
  color: string;
  targeting: Targeting;
  /** Nişan menzili. */
  range: number;
  /** Gösterge yarıçapı (alan) veya genişliği (çizgi). */
  radius?: number;
  width?: number;
  /** Hedeflenebilir birimler (unit hedefleme için). */
  targetFilter?: 'enemy' | 'ally' | 'any';
  cooldown: number[];
  cost: number[];
  castTime?: number;
  values: Record<string, Scal>;
  ai: { tags: AiTag[]; range?: number; minEnemies?: number };
  /** Yetenek kullanımı; false döndürürse yetenek kullanılmamış sayılır. */
  cast: (ctx: CastContext) => boolean | void;
  /** Yeniden kullanılabilir mi (ikinci basış) - yetenek kendi yönetir. */
  noCostIf?: (c: Champion) => boolean;
}

export interface Hooks {
  /** Temel saldırı isabet ettiğinde (hasar uygulanmadan önce ek hasar döndürebilir). */
  onAttackHit?: (w: World, c: Champion, target: Unit, crit: boolean) => void;
  /** Temel saldırı hasarını değiştir. */
  modifyAttack?: (w: World, c: Champion, target: Unit, dmg: number) => number;
  /** Bu şampiyon herhangi bir hasar verdiğinde. */
  onDealDamage?: (w: World, c: Champion, target: Unit, amount: number, type: DamageType, isAbility: boolean) => void;
  /** Hasar almadan önce: değiştirilmiş hasarı döndür. */
  onTakeDamage?: (w: World, c: Champion, source: Unit | null, amount: number) => number;
  onTick?: (w: World, c: Champion, dt: number) => void;
  onKill?: (w: World, c: Champion, victim: Unit) => void;
  onCast?: (w: World, c: Champion, slot: number) => void;
  /** Dinamik istatistik katkısı. */
  dynamicStats?: (c: Champion) => Partial<Stats>;
}

export interface PassiveDef extends Hooks {
  name: string;
  desc: string;
  icon: string;
}

export interface ModelSpec {
  body: 'armored' | 'robed' | 'slim' | 'bulky' | 'beast';
  primary: string;
  secondary: string;
  accent: string;
  weapon: 'sword' | 'staff' | 'bow' | 'axe' | 'shield' | 'spear' | 'orb' | 'daggers' | 'hammer' | 'gauntlet';
  head: 'helm' | 'hood' | 'hair' | 'horns' | 'crown' | 'mask';
  scale?: number;
}

export interface ChampionDef {
  id: string;
  name: string;
  title: string;
  role: Role;
  positions: Position[];
  difficulty: 1 | 2 | 3;
  lore: string;
  quote: string;
  ranged: boolean;
  projectileSpeed?: number;
  base: Partial<Stats>;
  growth: Partial<Stats>;
  passive: PassiveDef;
  abilities: [AbilityDef, AbilityDef, AbilityDef, AbilityDef];
  model: ModelSpec;
  build: string[];
  /** Rütbe yükseltme önceliği (0=1. yetenek, 1=2. yetenek, 2=3. yetenek). */
  skillOrder: [number, number, number];
}

export type ItemCategory = 'attack' | 'magic' | 'defense' | 'boots' | 'basic';

export interface ItemDef extends Hooks {
  id: string;
  name: string;
  icon: string;
  color: string;
  cost: number;
  from?: string[];
  category: ItemCategory;
  tier: 'basic' | 'epic' | 'legendary' | 'boots';
  stats: Partial<Stats>;
  pct?: Partial<Stats>;
  passive?: string;
  /** Aynı türden yalnızca biri etkili olur. */
  uniqueGroup?: string;
}
