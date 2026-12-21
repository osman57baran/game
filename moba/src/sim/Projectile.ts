import type { Vec2 } from '../core/math';
import type { Team } from './types';
import type { Unit } from './Unit';

export type ProjectileStyle = 'orb' | 'arrow' | 'bolt' | 'fire' | 'spear' | 'shard' | 'void' | 'light' | 'axe' | 'tower' | 'minion' | 'lightning';

export interface ProjectileVisual {
  color: string;
  size: number;
  style: ProjectileStyle;
  trail?: boolean;
}

let nextProjId = 1;

export class Projectile {
  readonly id = nextProjId++;
  team: Team;
  sourceId: number;
  pos: Vec2;
  kind: 'homing' | 'linear';
  targetId = 0;
  dir: Vec2 = { x: 1, y: 0 };
  speed: number;
  traveled = 0;
  maxRange = 0;
  width = 0.6;
  pierce = false;
  /** Bu mermi kendi takımına mı etki eder? */
  affectsAllies = false;
  /** Yapıları vurabilir mi? */
  hitsStructures = false;
  /** Yalnızca şampiyonları vurur. */
  championsOnly = false;
  hit = new Set<number>();
  alive = true;
  visual: ProjectileVisual;
  onHit: (u: Unit, p: Projectile) => void;
  onEnd?: (pos: Vec2, p: Projectile) => void;
  /** Geri dönen mermi (bumerang). */
  returning?: { toId: number; started: boolean };
  /** Yükseklik (render için). */
  height = 1.2;

  constructor(team: Team, sourceId: number, pos: Vec2, kind: 'homing' | 'linear', speed: number, visual: ProjectileVisual, onHit: (u: Unit, p: Projectile) => void) {
    this.team = team;
    this.sourceId = sourceId;
    this.pos = { ...pos };
    this.kind = kind;
    this.speed = speed;
    this.visual = visual;
    this.onHit = onHit;
  }
}

let nextZoneId = 1;
/** Yeni maçta kimlik sayaçlarını sıfırla (çevrimiçi maçta tüm cihazlar aynı kimlikleri üretsin). */
export function resetProjectileIds(): void {
  nextProjId = 1;
  nextZoneId = 1;
}

export type ZoneStyle = 'fire' | 'void' | 'ice' | 'holy' | 'earth' | 'storm' | 'poison' | 'blood' | 'generic';

export class Zone {
  readonly id = nextZoneId++;
  team: Team;
  sourceId: number;
  pos: Vec2;
  radius: number;
  /** Tetiklenmeden önceki gecikme (telegraf). */
  delay: number;
  /** Tetiklendikten sonra kalıcılık süresi. */
  duration: number;
  tickInterval: number;
  tickTimer = 0;
  triggered = false;
  alive = true;
  followId = 0;
  /** Düşman takım bu alanı göremez (tuzaklar). */
  hiddenFromEnemies = false;
  style: ZoneStyle;
  color: string;
  /** Takıma görünürlüğü (düşman telegrafları görünür). */
  onTrigger?: (z: Zone) => void;
  onTick?: (z: Zone) => void;
  onEnd?: (z: Zone) => void;
  age = 0;
  constructor(team: Team, sourceId: number, pos: Vec2, radius: number, delay: number, duration: number, style: ZoneStyle, color: string) {
    this.team = team;
    this.sourceId = sourceId;
    this.pos = { ...pos };
    this.radius = radius;
    this.delay = delay;
    this.duration = duration;
    this.tickInterval = 0.5;
    this.style = style;
    this.color = color;
  }
}
