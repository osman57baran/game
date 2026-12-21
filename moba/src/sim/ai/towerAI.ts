import { vdist } from '../../core/math';
import type { World } from '../World';
import type { Structure } from '../units';
import type { Unit } from '../Unit';
import { inAttackRange } from '../combat';

/** Kule yapay zekası: menzildeki minyonları vur; dost şampiyona saldıran şampiyona öncelik ver. */
export function updateTowerAI(w: World, t: Structure, _dt: number): void {
  if (t.windup > 0) return;
  const range = t.stats.range + t.radius;
  const o = t.order;
  let current: Unit | undefined = o.type === 'attack' ? w.getUnit(o.targetId) : undefined;
  if (current && (!w.canTarget(t, current) || !inAttackRange(t, current))) current = undefined;

  // Şampiyon önceliği: menzildeki dost şampiyona saldıran düşman şampiyon
  for (const ally of w.champions) {
    if (ally.team !== t.team || !ally.alive || w.time - ally.lastDamagedAt > 0.8) continue;
    if (vdist(ally.pos, t.pos) > range + 2) continue;
    const atk = w.getUnit(ally.lastDamagedById);
    if (atk && atk.kind === 'champion' && w.canTarget(t, atk) && inAttackRange(t, atk)) {
      current = atk;
      break;
    }
  }

  if (!current) {
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const u of w.unitsInRadius(t.pos, range)) {
      if (!w.canTarget(t, u) || u.kind === 'ward' || u.kind === 'monster') continue;
      let score = vdist(u.pos, t.pos);
      if (u.kind === 'minion') score -= 100;
      if (score < bestScore) {
        bestScore = score;
        best = u;
      }
    }
    if (best) current = best;
  }

  if (current) {
    if (o.type !== 'attack' || o.targetId !== current.id) {
      t.order = { type: 'attack', targetId: current.id };
      if (current.kind !== 'champion') t.heat = 0;
    }
  } else {
    t.order = { type: 'idle' };
    t.heat = 0;
  }
}
