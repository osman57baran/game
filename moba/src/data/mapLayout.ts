import type { Vec2 } from '../core/math';

/**
 * KRİSTAL VADİSİ harita yerleşimi.
 *
 * Koordinat sistemi: 0..MAP_SIZE, x sağa, y aşağı.
 * Şafak Düzeni (takım 0, mavi) sol-alt köşede, Gece Lejyonu (takım 1, kırmızı) sağ-üst köşede.
 * Harita merkeze göre nokta simetriktir: (x, y) -> (MAP_SIZE - x, MAP_SIZE - y).
 * Nehir y = x çizgisi boyunca sol-üstten sağ-alta akar; orta koridor x + y = MAP_SIZE.
 */
export const MAP_SIZE = 240;

export type LaneId = 'top' | 'mid' | 'bot';
export const LANES: LaneId[] = ['top', 'mid', 'bot'];

export const mirror = (p: Vec2): Vec2 => ({ x: MAP_SIZE - p.x, y: MAP_SIZE - p.y });
const P = (x: number, y: number): Vec2 => ({ x, y });

/** Bir takımın üssünden rakip üsse uzanan koridor noktaları (takım 0 bakış açısı). */
const BLUE_LANES: Record<LaneId, Vec2[]> = {
  top: [P(28, 196), P(24, 170), P(24, 46), P(46, 24), P(170, 24), P(196, 28)],
  mid: [P(44, 196), P(120, 120), P(196, 44)],
  bot: [P(44, 212), P(70, 216), P(194, 216), P(216, 194), P(216, 70), P(212, 44)],
};

/** Takımın kendi üssünden başlayarak koridor yolu. */
export function laneWaypoints(team: 0 | 1, lane: LaneId): Vec2[] {
  const base = BLUE_LANES[lane];
  if (team === 0) return base.map((p) => ({ ...p }));
  // Takım 1 için: nokta simetriği. Mavi'nin "top" koridorunun simetriği haritada
  // alt koridora düşer; bu yüzden takım 1'in "top" koridoru mavi "bot" koridorunun simetriğidir.
  const src = lane === 'top' ? BLUE_LANES.bot : lane === 'bot' ? BLUE_LANES.top : BLUE_LANES.mid;
  return src.map(mirror).map((p) => ({ ...p }));
}

export const LANE_WIDTH = 15;
export const RIVER_WIDTH = 16;
export const JUNGLE_PATH_WIDTH = 9;

export const RIVER: Vec2[] = [P(30, 30), P(74, 74), P(120, 120), P(166, 166), P(210, 210)];

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export const BASE_RADIUS = 36;
export const BASES: Circle[] = [
  { x: 26, y: 214, r: BASE_RADIUS },
  { x: 214, y: 26, r: BASE_RADIUS },
];

export const FOUNTAIN: Vec2[] = [P(12, 228), mirror(P(12, 228))];
export const FOUNTAIN_RADIUS = 13;

/** Mavi taraf orman koridorları; kırmızı taraf simetrikleri otomatik eklenir. */
const BLUE_JUNGLE_PATHS: Vec2[][] = [
  // Üst orman (sol çeyrek)
  [P(24, 130), P(62, 128), P(100, 140)],
  [P(62, 128), P(48, 96), P(86, 86)],
  [P(48, 96), P(24, 92)],
  [P(62, 128), P(54, 166), P(40, 188)],
  [P(54, 166), P(72, 168)],
  // Alt orman (alt çeyrek)
  [P(112, 216), P(112, 184), P(90, 150)],
  [P(112, 184), P(148, 192), P(156, 156)],
  [P(112, 184), P(86, 200), P(58, 200)],
  [P(148, 192), P(150, 216)],
  // Nehirden ortaya kısa bağlantılar
  [P(100, 108), P(112, 128)],
];

export const JUNGLE_PATHS: Vec2[][] = [...BLUE_JUNGLE_PATHS, ...BLUE_JUNGLE_PATHS.map((path) => path.map(mirror))];

/** Orman kamplarının açıklıkları (yürünebilir daireler). */
export type CampKind = 'blueBuff' | 'redBuff' | 'wolves' | 'raptors' | 'gromp' | 'krugs' | 'dragon' | 'baron';

export interface CampDef {
  id: string;
  kind: CampKind;
  pos: Vec2;
  side: 0 | 1 | 2; // hangi takımın ormanında (2: nehir)
  clearing: number;
}

const BLUE_CAMPS: Omit<CampDef, 'id' | 'side'>[] = [
  { kind: 'blueBuff', pos: P(62, 128), clearing: 9 },
  { kind: 'wolves', pos: P(48, 96), clearing: 8 },
  { kind: 'gromp', pos: P(54, 166), clearing: 8 },
  { kind: 'redBuff', pos: P(112, 184), clearing: 9 },
  { kind: 'raptors', pos: P(148, 192), clearing: 8 },
  { kind: 'krugs', pos: P(86, 200), clearing: 8 },
];

export const CAMPS: CampDef[] = [
  ...BLUE_CAMPS.map((c, i) => ({ ...c, id: `b${i}`, side: 0 as const })),
  ...BLUE_CAMPS.map((c, i) => ({ ...c, pos: mirror(c.pos), id: `r${i}`, side: 1 as const })),
  { id: 'baron', kind: 'baron', pos: P(74, 74), side: 2, clearing: 13 },
  { id: 'dragon', kind: 'dragon', pos: P(166, 166), side: 2, clearing: 13 },
];

/** Çalılıklar: içindeki birimler, aynı çalıda olmayan düşmanlara görünmez. */
const BLUE_BRUSHES: Circle[] = [
  { x: 20, y: 110, r: 4.5 },
  { x: 92, y: 96, r: 5 },
  { x: 108, y: 140, r: 4 },
  { x: 130, y: 210, r: 4.5 },
  { x: 156, y: 176, r: 5 },
  { x: 70, y: 118, r: 4 },
];
export const BRUSHES: Circle[] = [
  ...BLUE_BRUSHES,
  ...BLUE_BRUSHES.map((b) => ({ ...mirror(b), r: b.r })),
  { x: 60, y: 82, r: 4.5 },
  { x: 180, y: 158, r: 4.5 },
];

export type StructureKind = 'tower' | 'inhibitor' | 'nexus';

export interface StructureDef {
  id: string;
  kind: StructureKind;
  team: 0 | 1;
  lane: LaneId | 'base';
  tier: 1 | 2 | 3 | 4; // 1: dış, 2: iç, 3: üs kulesi, 4: çekirdek muhafızı
  pos: Vec2;
}

const BLUE_STRUCTURES: Omit<StructureDef, 'id' | 'team'>[] = [
  { kind: 'tower', lane: 'top', tier: 1, pos: P(24, 76) },
  { kind: 'tower', lane: 'top', tier: 2, pos: P(24, 126) },
  { kind: 'tower', lane: 'top', tier: 3, pos: P(25, 162) },
  { kind: 'inhibitor', lane: 'top', tier: 3, pos: P(27, 183) },
  { kind: 'tower', lane: 'mid', tier: 1, pos: P(98, 142) },
  { kind: 'tower', lane: 'mid', tier: 2, pos: P(80, 160) },
  { kind: 'tower', lane: 'mid', tier: 3, pos: P(64, 176) },
  { kind: 'inhibitor', lane: 'mid', tier: 3, pos: P(50, 190) },
  { kind: 'tower', lane: 'bot', tier: 1, pos: P(164, 216) },
  { kind: 'tower', lane: 'bot', tier: 2, pos: P(114, 216) },
  { kind: 'tower', lane: 'bot', tier: 3, pos: P(78, 215) },
  { kind: 'inhibitor', lane: 'bot', tier: 3, pos: P(57, 213) },
  { kind: 'tower', lane: 'base', tier: 4, pos: P(42, 206) },
  { kind: 'tower', lane: 'base', tier: 4, pos: P(34, 198) },
  { kind: 'nexus', lane: 'base', tier: 4, pos: P(28, 212) },
];

export const STRUCTURES: StructureDef[] = [
  ...BLUE_STRUCTURES.map((s, i) => ({ ...s, pos: { ...s.pos }, team: 0 as const, id: `s0_${i}` })),
  ...BLUE_STRUCTURES.map((s, i) => ({
    ...s,
    // Kırmızının "top" yapıları haritada simetrik koridora düşer; koridor adını takımın kendi bakış açısına göre çevir.
    lane: (s.lane === 'top' ? 'bot' : s.lane === 'bot' ? 'top' : s.lane) as LaneId | 'base',
    pos: mirror(s.pos),
    team: 1 as const,
    id: `s1_${i}`,
  })),
];

/** Botların koridorlara ve nehre koyduğu gözcü noktaları. */
export const WARD_SPOTS: Vec2[] = [P(92, 96), P(148, 144), P(60, 82), P(180, 158), P(108, 140), P(132, 100), P(86, 86), P(156, 156)];

/** Bir noktanın hangi koridora en yakın olduğunu bul (takım 0 koridor adlarıyla). */
export function nearestLaneOf(p: Vec2): LaneId {
  // Mid: x + y ≈ MAP_SIZE çizgisine uzaklık
  const dMid = Math.abs(p.x + p.y - MAP_SIZE) / Math.SQRT2;
  const dTop = Math.min(p.x, p.y);
  const dBot = Math.min(MAP_SIZE - p.x, MAP_SIZE - p.y);
  if (dMid <= dTop && dMid <= dBot) return 'mid';
  return dTop < dBot ? 'top' : 'bot';
}
