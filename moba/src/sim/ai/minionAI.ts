import { vdist, vdist2 } from '../../core/math';
import type { World } from '../World';
import type { Minion } from '../units';
import type { Unit } from '../Unit';

const AGGRO = 9.5;

/** Minyon yapay zekası: koridoru izle, en yakın düşmana saldır, şampiyonlarına yardım et. */
export function updateMinionAI(w: World, m: Minion, dt: number): void {
  m.retarget -= dt;
  if (m.windup > 0) return;
  const o = m.order;
  let current: Unit | undefined = o.type === 'attack' ? w.getUnit(o.targetId) : undefined;
  if (current && (!w.canTarget(m, current) || vdist(m.pos, current.pos) > AGGRO + 4)) current = undefined;

  if (m.retarget <= 0 || !current) {
    m.retarget = 0.35 + (m.id % 5) * 0.03;
    // Yardım çağrısı: dost şampiyona saldıran düşman şampiyon
    let help: Unit | undefined;
    for (const ally of w.champions) {
      if (ally.team !== m.team || !ally.alive || w.time - ally.lastDamagedAt > 1.2) continue;
      if (vdist2(ally.pos, m.pos) > AGGRO * AGGRO) continue;
      const atk = w.getUnit(ally.lastDamagedById);
      if (atk && atk.kind === 'champion' && w.canTarget(m, atk) && vdist(atk.pos, m.pos) <= AGGRO) {
        help = atk;
        break;
      }
    }
    if (help) current = help;
    else if (!current || current.kind === 'tower') {
      let best: Unit | null = null;
      let bestScore = Infinity;
      for (const u of w.unitsInRadius(m.pos, AGGRO)) {
        if (!w.canTarget(m, u) || u.kind === 'ward') continue;
        if (u.kind === 'monster') continue;
        if (u.invulnerable && u.isStructure) continue;
        let score = vdist(m.pos, u.pos);
        if (u.kind === 'champion') score += 5;
        if (u.isStructure) score += 8;
        if (score < bestScore) {
          bestScore = score;
          best = u;
        }
      }
      if (best) current = best;
    }
  }

  if (current) {
    if (o.type !== 'attack' || o.targetId !== current.id) m.order = { type: 'attack', targetId: current.id };
    return;
  }

  // Koridor ilerleyişi
  const wps = m.waypoints;
  // Sonraki noktalardan herhangi biri daha yakınsa atla
  while (m.wpIndex < wps.length - 1 && vdist(m.pos, wps[m.wpIndex]) < 4) m.wpIndex++;
  if (m.wpIndex < wps.length - 1 && vdist(m.pos, wps[m.wpIndex + 1]) < vdist(wps[m.wpIndex], wps[m.wpIndex + 1])) m.wpIndex++;
  const dest = wps[m.wpIndex];
  if (o.type !== 'move' || vdist(o.dest, dest) > 0.5) m.order = { type: 'move', dest };
}
