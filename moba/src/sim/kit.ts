/**
 * Yetenek yapı taşları. Şampiyon yetenekleri bu yardımcılarla yazılır;
 * böylece yeni şampiyon eklemek yalnızca veri + kısa betik gerektirir.
 */
import { dhypot, dcos } from '../core/dmath';
import { type Vec2, vadd, vscale, vdist, vdir, vdot, vsub, distToSegment, vtoward, vnorm } from '../core/math';
import type { World } from './World';
import type { Unit } from './Unit';
import type { Champion } from './Champion';
import { Projectile, type ProjectileVisual, Zone, type ZoneStyle } from './Projectile';
import { dealDamage, healUnit } from './combat';
import type { DamageType, Team } from './types';

export interface TargetOpts {
  structures?: boolean;
  championsOnly?: boolean;
  includeWards?: boolean;
}

const affectable = (u: Unit, o: TargetOpts) =>
  u.alive && u.targetable && (o.structures || !u.isStructure) && (o.includeWards || u.kind !== 'ward') && (!o.championsOnly || u.kind === 'champion');

export function enemiesIn(w: World, team: Team, pos: Vec2, r: number, o: TargetOpts = {}): Unit[] {
  return w.unitsInRadius(pos, r, (u) => u.team !== team && affectable(u, o));
}

export function alliesIn(w: World, team: Team, pos: Vec2, r: number, championsOnly = true): Unit[] {
  return w.unitsInRadius(pos, r, (u) => u.team === team && u.alive && (!championsOnly || u.kind === 'champion'));
}

export function enemiesInCone(w: World, team: Team, origin: Vec2, dir: Vec2, range: number, halfAngle: number, o: TargetOpts = {}): Unit[] {
  const cos = dcos(halfAngle);
  return enemiesIn(w, team, origin, range, o).filter((u) => {
    const d = vsub(u.pos, origin);
    const l = dhypot(d.x, d.y);
    if (l < u.radius + 0.5) return true;
    return vdot(d, dir) / l >= cos - u.radius / Math.max(l, 1) * 0.5;
  });
}

export function enemiesInLine(w: World, team: Team, from: Vec2, dir: Vec2, length: number, width: number, o: TargetOpts = {}): Unit[] {
  const to = vadd(from, vscale(dir, length));
  const mid = vadd(from, vscale(dir, length / 2));
  return enemiesIn(w, team, mid, length / 2 + width, o).filter((u) => distToSegment(u.pos, from, to) <= width + u.radius);
}

/** Yetenek hasarı. */
export function dmg(w: World, src: Champion, t: Unit, amount: number, type: DamageType = 'magic'): number {
  return dealDamage(w, src, t, amount, type, { isAbility: true });
}

export function heal(w: World, src: Champion, t: Unit, amount: number): number {
  const h = healUnit(w, src, t, amount);
  if (h > 0) w.fx({ kind: 'heal', pos: { ...t.pos }, followId: t.id, color: '#7dff9a' });
  return h;
}

export function shield(w: World, src: Champion, t: Unit, amount: number, duration: number, color = '#ffe9a0', id = 'abilityShield'): void {
  t.addBuff({ id: `${id}_${src.id}`, duration, shield: amount, color }, src.id);
  w.fx({ kind: 'shield', pos: { ...t.pos }, followId: t.id, color, duration });
}

export function stun(w: World, src: Unit, t: Unit, dur: number): void {
  if (t.isStructure) return;
  if (t.addBuff({ id: 'stun', duration: dur, flags: { stun: true }, debuff: true, cc: true, color: '#ffe066' }, src.id)) {
    t.windup = 0;
    if (t.kind === 'champion') (t as Champion).recallTimer = 0;
    w.fx({ kind: 'ring', pos: { ...t.pos }, followId: t.id, color: '#ffe066', radius: 1, duration: dur });
  }
}

export function root(w: World, src: Unit, t: Unit, dur: number): void {
  if (t.isStructure) return;
  if (t.addBuff({ id: 'root', duration: dur, flags: { root: true }, debuff: true, cc: true, color: '#7ad07a' }, src.id)) {
    t.stopMoving();
    w.fx({ kind: 'ring', pos: { ...t.pos }, followId: t.id, color: '#7ad07a', radius: 1.2, duration: dur });
  }
}

export function slow(_w: World, src: Unit, t: Unit, pct: number, dur: number, id = 'slow'): void {
  if (t.isStructure) return;
  t.addBuff({ id: `${id}_${src.id}`, duration: dur, flags: { slow: pct }, debuff: true, cc: true, color: '#8fc8ff' }, src.id);
}

export function silence(_w: World, src: Unit, t: Unit, dur: number): void {
  if (t.isStructure) return;
  t.addBuff({ id: 'silence', duration: dur, flags: { silence: true }, debuff: true, cc: true, color: '#c080ff' }, src.id);
}

export function knockup(w: World, src: Unit, t: Unit, dur: number): void {
  if (t.isStructure || t.kind === 'ward' || (t.kind === 'monster' && (t as { isEpic?: boolean }).isEpic)) return;
  if (t.addBuff({ id: 'knockup', duration: dur, flags: { knockup: true }, debuff: true, color: '#ffffff' }, src.id)) {
    t.windup = 0;
    t.stopMoving();
    if (t.kind === 'champion') (t as Champion).recallTimer = 0;
  }
}

/** Hedefi bir noktadan uzağa savur. */
export function knockback(w: World, src: Unit, t: Unit, from: Vec2, dist: number, speed = 26): void {
  if (t.isStructure || t.kind === 'ward' || (t.kind === 'monster' && (t as { isEpic?: boolean }).isEpic)) return;
  if (t.hasFlag('unstoppable')) return;
  const dir = vdir(from, t.pos);
  const to = vadd(t.pos, vscale(dir.x === 0 && dir.y === 0 ? { x: 1, y: 0 } : dir, dist));
  t.forced = { to, speed, displacement: true };
  t.windup = 0;
  t.stopMoving();
  knockup(w, src, t, dist / speed + 0.1);
}

/** Hedefi bir noktaya doğru çek. */
export function pull(w: World, src: Unit, t: Unit, to: Vec2, speed = 22): void {
  if (t.isStructure || t.kind === 'ward' || (t.kind === 'monster' && (t as { isEpic?: boolean }).isEpic)) return;
  if (t.hasFlag('unstoppable')) return;
  const dest = vtoward(t.pos, to, Math.max(0, vdist(t.pos, to) - 1));
  t.forced = { to: dest, speed, displacement: true };
  t.windup = 0;
  t.stopMoving();
  knockup(w, src, t, vdist(t.pos, dest) / speed + 0.1);
}

export interface DashOpts {
  speed?: number;
  onPass?: (u: Unit) => void;
  passRadius?: number;
  onEnd?: () => void;
  ignoreWalls?: boolean;
  unstoppable?: boolean;
}

/** Atılma: birimi hedef noktaya hızla taşır. */
export function dash(w: World, u: Unit, to: Vec2, o: DashOpts = {}): void {
  const dest = o.ignoreWalls ? w.nav.nearestWalkable(to, false, 12) : to;
  u.forced = { to: dest, speed: o.speed ?? 30, onPass: o.onPass, passRadius: o.passRadius, onEnd: o.onEnd, ignoreWalls: o.ignoreWalls };
  u.windup = 0;
  u.stopMoving();
  if (o.unstoppable) u.addBuff({ id: 'dashUnstoppable', duration: vdist(u.pos, dest) / (o.speed ?? 30) + 0.05, flags: { unstoppable: true } }, u.id);
}

/** Anında ışınlanma (yürünebilir en yakın noktaya). */
export function blink(w: World, u: Unit, to: Vec2, color = '#ffffff'): void {
  w.fx({ kind: 'blink', pos: { ...u.pos }, color });
  u.pos = w.nav.nearestWalkable(to, false, 10);
  u.stopMoving();
  u.windup = 0;
  w.fx({ kind: 'blink', pos: { ...u.pos }, color });
  w.sound('blink', u.pos);
}

export interface SkillshotOpts {
  dir: Vec2;
  speed: number;
  range: number;
  width: number;
  visual: ProjectileVisual;
  onHit: (u: Unit, p: Projectile) => void;
  onEnd?: (pos: Vec2, p: Projectile) => void;
  pierce?: boolean;
  from?: Vec2;
  championsOnly?: boolean;
  returning?: boolean;
  affectsAllies?: boolean;
  hitsStructures?: boolean;
}

export function skillshot(w: World, c: Unit, o: SkillshotOpts): Projectile {
  const p = new Projectile(c.team, c.id, o.from ?? c.pos, 'linear', o.speed, o.visual, o.onHit);
  p.dir = vnorm(o.dir);
  p.maxRange = o.range;
  p.width = o.width;
  p.pierce = !!o.pierce;
  p.onEnd = o.onEnd;
  p.championsOnly = !!o.championsOnly;
  p.affectsAllies = !!o.affectsAllies;
  p.hitsStructures = !!o.hitsStructures;
  if (o.returning) p.returning = { toId: c.id, started: false };
  return w.addProjectile(p);
}

export function homing(w: World, c: Unit, target: Unit, speed: number, visual: ProjectileVisual, onHit: (u: Unit) => void): Projectile {
  const p = new Projectile(c.team, c.id, c.pos, 'homing', speed, visual, (u) => onHit(u));
  p.targetId = target.id;
  return w.addProjectile(p);
}

export interface AreaOpts {
  pos: Vec2;
  radius: number;
  delay: number;
  style: ZoneStyle;
  color: string;
  /** Tetiklendiğinde etkilenen her düşmana. */
  onHit?: (u: Unit) => void;
  onTrigger?: (z: Zone) => void;
  followId?: number;
  opts?: TargetOpts;
  /** Patlama efekti. */
  burst?: boolean;
}

/** Gecikmeli alan etkisi: önce uyarı (telegraf), sonra patlama. */
export function delayedArea(w: World, c: Unit, o: AreaOpts): Zone {
  const z = new Zone(c.team, c.id, o.pos, o.radius, o.delay, 0.01, o.style, o.color);
  z.followId = o.followId ?? 0;
  z.onTrigger = (zz) => {
    if (o.burst !== false) w.fx({ kind: 'burst', pos: { ...zz.pos }, radius: zz.radius, color: o.color, duration: 0.6 });
    w.sound('explode', zz.pos);
    if (o.onHit) for (const u of enemiesIn(w, c.team, zz.pos, zz.radius, o.opts)) o.onHit(u);
    o.onTrigger?.(zz);
  };
  return w.addZone(z);
}

export interface ZoneOpts {
  pos: Vec2;
  radius: number;
  duration: number;
  interval: number;
  style: ZoneStyle;
  color: string;
  delay?: number;
  followId?: number;
  onTick: (z: Zone) => void;
  onEnd?: (z: Zone) => void;
}

/** Süreli alan (periyodik etki). */
export function persistentZone(w: World, c: Unit, o: ZoneOpts): Zone {
  const z = new Zone(c.team, c.id, o.pos, o.radius, o.delay ?? 0, o.duration, o.style, o.color);
  z.tickInterval = o.interval;
  z.followId = o.followId ?? 0;
  z.onTick = o.onTick;
  z.onEnd = o.onEnd;
  return w.addZone(z);
}

/** Bir sonraki temel saldırıyı güçlendir (pasif/kanca tarafından tüketilir). */
export function empowerNextAttack(c: Champion, id: string, duration: number, color: string): void {
  c.addBuff({ id, duration, color }, c.id);
  c.attackCd = Math.min(c.attackCd, 0.05);
}

export function pointBehind(from: Vec2, dir: Vec2, dist: number): Vec2 {
  return vsub(from, vscale(dir, dist));
}
