import type { Stats } from '../sim/types';
import type { MinionType, MonsterType } from '../sim/units';
import type { CampKind } from './mapLayout';

/** Oyun temposu ve ekonomi ayarları (yaklaşık 15-25 dakikalık maçlar için). */
export const BALANCE = {
  tickRate: 30,
  startGold: 500,
  passiveGoldPerSec: 2.6,
  passiveGoldStart: 20,
  firstWaveAt: 20,
  waveInterval: 26,
  campSpawnAt: 45,
  dragonSpawnAt: 150,
  dragonRespawn: 210,
  baronSpawnAt: 600,
  baronRespawn: 300,
  inhibitorRespawn: 180,
  recallTime: 6,
  recallTimeBaron: 3.5,
  xpShareRange: 16,
  assistWindow: 10,
  championKillGold: 300,
  assistGoldShare: 0.5,
  firstBloodBonus: 100,
  towerGoldKiller: 150,
  towerGoldTeam: 100,
  inhibitorGoldTeam: 50,
  fountainHealPct: 0.12,
  fountainDps: 1500,
  minionXp: { melee: 32, caster: 26, siege: 60, super: 60 } as Record<MinionType, number>,
  minionGold: { melee: 21, caster: 15, siege: 50, super: 40 } as Record<MinionType, number>,
  dragonTeamBonus: 0.06,
  baronDuration: 150,
  respawnBase: 5,
  respawnPerLevel: 2.2,
  shopRange: 18,
};

/** Dakikaya göre minyon istatistiği. */
export function minionStats(type: MinionType, minutes: number): Partial<Stats> {
  const scale = Math.floor(minutes / 1.5);
  switch (type) {
    case 'melee':
      return { maxHp: 450 + 22 * scale, ad: 12 + 1.2 * scale, armor: 0 + scale, mr: 0, attackSpeed: 1.25, moveSpeed: 6.0, range: 1.2 };
    case 'caster':
      return { maxHp: 290 + 14 * scale, ad: 23 + 1.6 * scale, armor: 0, mr: 0, attackSpeed: 0.67, moveSpeed: 6.0, range: 6.5 };
    case 'siege':
      return { maxHp: 900 + 50 * scale, ad: 40 + 3 * scale, armor: 30, mr: 0, attackSpeed: 1.0, moveSpeed: 6.0, range: 8 };
    case 'super':
      return { maxHp: 1600 + 100 * scale, ad: 190 + 5 * scale, armor: 30, mr: -30, attackSpeed: 0.85, moveSpeed: 6.3, range: 1.6 };
  }
}

export function towerStats(tier: number): Partial<Stats> {
  if (tier === 4) return { maxHp: 2700, ad: 160, armor: 60, mr: 60, attackSpeed: 0.85, range: 14, moveSpeed: 0, hpRegen: 4 };
  const hp = [3200, 3000, 3000][tier - 1];
  return { maxHp: hp, ad: [150, 170, 180][tier - 1], armor: 50, mr: 50, attackSpeed: 0.83, range: 14.5, moveSpeed: 0 };
}

export const INHIBITOR_STATS: Partial<Stats> = { maxHp: 3000, armor: 20, mr: 20, moveSpeed: 0, hpRegen: 10 };
export const NEXUS_STATS: Partial<Stats> = { maxHp: 5000, armor: 0, mr: 0, moveSpeed: 0, hpRegen: 6 };

export interface MonsterSpec {
  type: MonsterType;
  name: string;
  radius: number;
  stats: Partial<Stats>;
  gold: number;
  xp: number;
  offset: { x: number; y: number };
}

/** Kamp içerikleri. */
export const CAMP_CONTENTS: Record<CampKind, MonsterSpec[]> = {
  blueBuff: [
    { type: 'sageGolem', name: 'Bilge Golem', radius: 1.6, stats: { maxHp: 1500, ad: 36, armor: 18, mr: -10, attackSpeed: 0.5, moveSpeed: 5, range: 2 }, gold: 95, xp: 150, offset: { x: 0, y: 0 } },
  ],
  redBuff: [
    { type: 'emberWolf', name: 'Kor Kurt', radius: 1.5, stats: { maxHp: 1500, ad: 38, armor: 18, mr: -10, attackSpeed: 0.55, moveSpeed: 5, range: 2 }, gold: 95, xp: 150, offset: { x: 0, y: 0 } },
  ],
  wolves: [
    { type: 'shadowWolf', name: 'Gölge Kurdu', radius: 1.1, stats: { maxHp: 900, ad: 22, armor: 10, mr: 0, attackSpeed: 0.7, moveSpeed: 5, range: 1.6 }, gold: 60, xp: 80, offset: { x: 0, y: 0 } },
    { type: 'shadowWolf', name: 'Yavru Kurt', radius: 0.8, stats: { maxHp: 300, ad: 9, armor: 0, mr: 0, attackSpeed: 0.7, moveSpeed: 5, range: 1.4 }, gold: 15, xp: 25, offset: { x: 2.4, y: 1.5 } },
    { type: 'shadowWolf', name: 'Yavru Kurt', radius: 0.8, stats: { maxHp: 300, ad: 9, armor: 0, mr: 0, attackSpeed: 0.7, moveSpeed: 5, range: 1.4 }, gold: 15, xp: 25, offset: { x: -2.4, y: 1.5 } },
  ],
  raptors: [
    { type: 'stoneBird', name: 'Taş Kuzgun', radius: 1.1, stats: { maxHp: 750, ad: 20, armor: 10, mr: 0, attackSpeed: 0.8, moveSpeed: 5, range: 5 }, gold: 55, xp: 70, offset: { x: 0, y: 0 } },
    { type: 'stoneBird', name: 'Kuzgun Yavrusu', radius: 0.7, stats: { maxHp: 220, ad: 7, armor: 0, mr: 0, attackSpeed: 0.8, moveSpeed: 5, range: 4 }, gold: 12, xp: 20, offset: { x: 2, y: -1.5 } },
    { type: 'stoneBird', name: 'Kuzgun Yavrusu', radius: 0.7, stats: { maxHp: 220, ad: 7, armor: 0, mr: 0, attackSpeed: 0.8, moveSpeed: 5, range: 4 }, gold: 12, xp: 20, offset: { x: -2, y: -1.5 } },
  ],
  gromp: [
    { type: 'swampToad', name: 'Bataklık Kurbağası', radius: 1.4, stats: { maxHp: 1200, ad: 30, armor: 12, mr: 0, attackSpeed: 0.6, moveSpeed: 4.5, range: 2 }, gold: 85, xp: 110, offset: { x: 0, y: 0 } },
  ],
  krugs: [
    { type: 'rockling', name: 'Kaya Devi', radius: 1.4, stats: { maxHp: 1100, ad: 26, armor: 25, mr: 0, attackSpeed: 0.55, moveSpeed: 4, range: 1.8 }, gold: 75, xp: 100, offset: { x: 0, y: 0 } },
    { type: 'rockling', name: 'Çakıl', radius: 0.8, stats: { maxHp: 400, ad: 10, armor: 10, mr: 0, attackSpeed: 0.6, moveSpeed: 4, range: 1.4 }, gold: 18, xp: 25, offset: { x: 2.2, y: 1 } },
  ],
  dragon: [
    { type: 'dragon', name: 'Kor Ejderi', radius: 2.6, stats: { maxHp: 4200, ad: 110, armor: 30, mr: 30, attackSpeed: 0.5, moveSpeed: 5, range: 7 }, gold: 0, xp: 300, offset: { x: 0, y: 0 } },
  ],
  baron: [
    { type: 'voidLord', name: 'Hiçlik Lordu', radius: 3.4, stats: { maxHp: 9500, ad: 230, armor: 70, mr: 70, attackSpeed: 0.6, moveSpeed: 0, range: 9 }, gold: 0, xp: 600, offset: { x: 0, y: 0 } },
  ],
};

/** Kampların yeniden doğma süreleri. */
export const CAMP_RESPAWN: Record<CampKind, number> = {
  blueBuff: 150,
  redBuff: 150,
  wolves: 100,
  raptors: 100,
  gromp: 100,
  krugs: 100,
  dragon: 210,
  baron: 300,
};

/** Takım ödülü olan büyük canavarlar için takım altını. */
export const EPIC_TEAM_GOLD = { dragon: 120, voidLord: 250 };
