import type { Vec2 } from '../core/math';

export type Team = 0 | 1 | 2; // 0: Şafak Düzeni, 1: Gece Lejyonu, 2: Tarafsız
export type UnitKind = 'champion' | 'minion' | 'tower' | 'inhibitor' | 'nexus' | 'monster' | 'ward';
export type DamageType = 'physical' | 'magic' | 'true';
export type Role = 'tank' | 'fighter' | 'assassin' | 'mage' | 'marksman' | 'support';
export type Position = 'top' | 'jungle' | 'mid' | 'bot' | 'support';

export interface Stats {
  maxHp: number;
  maxMana: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number; // saldırı / saniye
  moveSpeed: number; // birim / saniye
  range: number;
  hpRegen: number; // / saniye
  manaRegen: number; // / saniye
  crit: number; // 0..1
  critDamage: number; // kritik çarpanı (ör. 1.75)
  lifesteal: number; // 0..1 (temel saldırılar)
  omnivamp: number; // 0..1 (tüm hasar)
  abilityHaste: number;
  armorPen: number; // 0..1 yüzde zırh delme
  magicPen: number; // 0..1 yüzde büyü direnci delme
  lethality: number; // sabit zırh delme
  tenacity: number; // 0..1 kitle kontrol süresi azaltma
}

export const ZERO_STATS = (): Stats => ({
  maxHp: 0,
  maxMana: 0,
  ad: 0,
  ap: 0,
  armor: 0,
  mr: 0,
  attackSpeed: 0,
  moveSpeed: 0,
  range: 0,
  hpRegen: 0,
  manaRegen: 0,
  crit: 0,
  critDamage: 0,
  lifesteal: 0,
  omnivamp: 0,
  abilityHaste: 0,
  armorPen: 0,
  magicPen: 0,
  lethality: 0,
  tenacity: 0,
});

export type StatKey = keyof Stats;

export interface BuffFlags {
  stun?: boolean;
  root?: boolean;
  silence?: boolean;
  disarm?: boolean;
  knockup?: boolean;
  untargetable?: boolean;
  invulnerable?: boolean;
  /** 0..1 yavaşlatma; aynı anda en güçlüsü uygulanır. */
  slow?: number;
  /** Kitle kontrol bağışıklığı. */
  unstoppable?: boolean;
  /** Görüşe açık (sisten bağımsız). */
  revealed?: boolean;
  /** Görünmezlik (yalnızca kuleler ve çok yakın birimler görür). */
  stealth?: boolean;
}

export interface BuffSpec {
  id: string;
  name?: string;
  duration: number;
  /** Aynı id tekrar uygulanırsa: süre yenilenir; stackable ise yığın artar. */
  maxStacks?: number;
  flat?: Partial<Stats>;
  /** Yüzdesel çarpanlar, ör. moveSpeed: 0.3 => +%30. */
  pct?: Partial<Stats>;
  flags?: BuffFlags;
  shield?: number;
  /** Arayüzde gösterilsin mi (simge rengi)? */
  icon?: string;
  color?: string;
  debuff?: boolean;
  /** Periyodik etki. */
  tickInterval?: number;
  onTick?: (owner: any, buff: any) => void;
  onExpire?: (owner: any, buff: any) => void;
  /** Kitle kontrol mü (direnç uygulanır)? */
  cc?: boolean;
  data?: Record<string, number>;
}

export type FxKind =
  | 'ring' // genişleyen halka
  | 'burst' // patlama parçacıkları
  | 'telegraph' // gecikmeli alan uyarısı
  | 'beam' // iki nokta arası ışın
  | 'slash' // yay şeklinde kesik
  | 'heal'
  | 'shield'
  | 'blink'
  | 'levelup'
  | 'recall'
  | 'gold'
  | 'zone' // süreli alan
  | 'cone'
  | 'pillar';

export interface FxEvent {
  kind: FxKind;
  pos: Vec2;
  to?: Vec2;
  radius?: number;
  color?: string;
  duration?: number;
  angle?: number;
  arc?: number;
  followId?: number;
  team?: Team;
}

export type GameEvent =
  | { type: 'damage'; targetId: number; sourceId: number; amount: number; dmgType: DamageType; crit: boolean; pos: Vec2 }
  | { type: 'heal'; targetId: number; amount: number; pos: Vec2 }
  | { type: 'gold'; unitId: number; amount: number; pos: Vec2 }
  | { type: 'death'; unitId: number; killerId: number | null; pos: Vec2; kind: UnitKind }
  | { type: 'kill'; killerId: number | null; victimId: number; assistIds: number[]; gold: number; label?: string }
  | { type: 'announce'; text: string; team: Team; sub?: string; important?: boolean }
  | { type: 'fx'; fx: FxEvent }
  | { type: 'levelup'; unitId: number; level: number }
  | { type: 'cast'; unitId: number; slot: number; abilityId: string }
  | { type: 'attack'; unitId: number; targetId: number; ranged: boolean }
  | { type: 'sound'; name: SoundName; pos?: Vec2 }
  | { type: 'gameover'; winner: 0 | 1 };

export type SoundName =
  | 'hit'
  | 'shoot'
  | 'cast'
  | 'explode'
  | 'death'
  | 'levelup'
  | 'gold'
  | 'buy'
  | 'tower'
  | 'announce'
  | 'recall'
  | 'heal'
  | 'blink'
  | 'victory'
  | 'defeat'
  | 'error';

export type SummonerId = 'flash' | 'heal' | 'ignite' | 'smite' | 'barrier' | 'ghost';

export interface CastInput {
  point?: Vec2;
  targetId?: number;
}
