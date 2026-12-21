import { type Vec2, vdist, vdir, vadd, vscale, vangle, vsub, vlen } from '../core/math';
import type { World } from './World';
import type { Unit } from './Unit';

/** Birimi hedef noktaya yönlendir (gerekirse A* ile yol bul). */
export function setDestination(w: World, u: Unit, dest: Vec2): void {
  if (u.pathTarget && vdist(u.pathTarget, dest) < 0.6 && u.path.length > 0) return;
  if (u.pathTarget && vdist(u.pathTarget, dest) < 0.6 && u.path.length === 0) {
    // Zaten vardı
    return;
  }
  const goal = w.nav.nearestWalkable(dest, true, 30);
  if (w.nav.lineWalkable(u.pos, goal)) u.path = [goal];
  else u.path = w.pf.findPath(u.pos, goal);
  u.pathTarget = { ...dest };
  u.pathAge = 0;
}

/** Hareketli hedefi kovala; yeniden yol bulmayı sınırlar. */
export function chaseTarget(w: World, u: Unit, tpos: Vec2, stopDist: number): void {
  const d = vdist(u.pos, tpos);
  if (d <= stopDist) {
    u.stopMoving();
    return;
  }
  if (w.nav.lineWalkable(u.pos, tpos)) {
    u.path = [{ ...tpos }];
    u.pathTarget = { ...tpos };
    u.pathAge = 0;
    return;
  }
  if (!u.pathTarget || u.path.length === 0 || (vdist(u.pathTarget, tpos) > 2 && u.pathAge > 0.4) || u.pathAge > 2) {
    u.path = w.pf.findPath(u.pos, tpos);
    u.pathTarget = { ...tpos };
    u.pathAge = 0;
  }
}

/** Yeni konumu duvarlara göre doğrula, gerekirse eksen boyunca kaydır. */
function tryMove(w: World, u: Unit, to: Vec2): boolean {
  const nav = w.nav;
  if (nav.isWalkable(to)) {
    u.pos = to;
    return true;
  }
  const xOnly = { x: to.x, y: u.pos.y };
  if (nav.isWalkable(xOnly)) {
    u.pos = xOnly;
    return true;
  }
  const yOnly = { x: u.pos.x, y: to.y };
  if (nav.isWalkable(yOnly)) {
    u.pos = yOnly;
    return true;
  }
  return false;
}

export function updateMovement(w: World, u: Unit, dt: number): void {
  u.pathAge += dt;
  if (u.forced) {
    const f = u.forced;
    const d = vdist(u.pos, f.to);
    const step = f.speed * dt;
    let done = d <= step;
    const next = done ? { ...f.to } : vadd(u.pos, vscale(vdir(u.pos, f.to), step));
    if (!done && Math.abs(next.x - u.pos.x) + Math.abs(next.y - u.pos.y) > 1e-6 && !f.displacement) u.facing = vangle(vdir(u.pos, f.to));
    if (f.ignoreWalls) u.pos = next;
    else if (!tryMove(w, u, next)) done = true;
    if (f.onPass) {
      const pr = f.passRadius ?? 1.2;
      f.passed ??= new Set();
      for (const o of w.unitsInRadius(u.pos, pr)) {
        if (o === u || f.passed.has(o.id)) continue;
        f.passed.add(o.id);
        f.onPass(o);
      }
    }
    u.moving = true;
    if (done) {
      u.forced = null;
      // Duvarın içinde kaldıysa en yakın yürünebilir noktaya
      if (!w.nav.isWalkable(u.pos)) u.pos = w.nav.nearestWalkable(u.pos, false);
      f.onEnd?.();
    }
    return;
  }
  if (!u.alive || u.path.length === 0 || !u.canMove || u.castLock > 0) {
    u.moving = false;
    return;
  }
  let budget = u.stats.moveSpeed * dt;
  let moved = false;
  while (budget > 1e-6 && u.path.length) {
    const next = u.path[0];
    const d = vdist(u.pos, next);
    if (d <= budget) {
      if (!tryMove(w, u, { ...next })) {
        u.path = [];
        break;
      }
      u.path.shift();
      budget -= d;
      moved = true;
    } else {
      const dir = vdir(u.pos, next);
      const before = u.pos;
      if (!tryMove(w, u, vadd(u.pos, vscale(dir, budget)))) {
        // Sıkıştı: yolu yeniden hesapla
        u.path = u.pathTarget ? w.pf.findPath(u.pos, u.pathTarget) : [];
        break;
      }
      u.facing = vangle(dir);
      if (vdist(before, u.pos) > 1e-6) moved = true;
      budget = 0;
    }
  }
  u.moving = moved;
  if (u.path.length === 0) u.pathTarget = null;
}

const unitWeight = (u: Unit): number => (u.kind === 'champion' ? 4 : u.kind === 'monster' ? 10 : 1);
const isMobile = (u: Unit) => u.kind === 'champion' || u.kind === 'minion' || u.kind === 'monster';

/** Birimlerin üst üste binmesini yumuşakça engelle; yapılardan dışarı it. */
export function separateUnits(w: World): void {
  for (const u of w.units) {
    if (!u.alive || !isMobile(u) || u.forced) continue;
    const near = w.unitsInRadius(u.pos, u.radius + 3.5);
    let push = { x: 0, y: 0 };
    for (const o of near) {
      if (o === u) continue;
      const minD = u.radius + o.radius;
      const delta = vsub(u.pos, o.pos);
      let d = vlen(delta);
      if (d >= minD) continue;
      if (o.isStructure) {
        // Yapıdan tamamen dışarı it
        if (d < 1e-4) {
          delta.x = 1;
          delta.y = 0;
          d = 1;
        }
        const out = vadd(o.pos, vscale(delta, (minD + 0.01) / d));
        if (w.nav.isWalkable(out)) u.pos = out;
        continue;
      }
      if (!isMobile(o) || o.forced) continue;
      if (d < 1e-4) {
        delta.x = (u.id % 7) - 3 || 1;
        delta.y = (u.id % 5) - 2;
        d = vlen(delta);
      }
      const overlap = minD - d;
      // Ağırlığa göre paylaş: hafif olan daha çok itilir. Orman canavarları yalnızca
      // birbirlerini iter; şampiyon/minyon onları yerinden oynatamaz.
      let k: number;
      if (u.kind === 'monster' && o.kind !== 'monster') k = 0;
      else if (o.kind === 'monster' && u.kind !== 'monster') k = 1;
      else {
        const wu = unitWeight(u);
        const wo = unitWeight(o);
        k = wo / (wu + wo);
        if (u.moving && !o.moving) k *= 0.6;
      }
      if (k === 0) continue;
      push = vadd(push, vscale(delta, (overlap * k) / d));
    }
    if (push.x !== 0 || push.y !== 0) {
      const l = vlen(push);
      const maxPush = u.kind === 'champion' ? 0.4 : 0.25;
      if (l > maxPush) push = vscale(push, maxPush / l);
      const np = vadd(u.pos, push);
      if (w.nav.isWalkable(np)) u.pos = np;
    }
  }
}
