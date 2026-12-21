import type { World } from './World';

/**
 * Savaş sisi: her takım yalnızca kendi birimlerinin görüş yarıçapındakileri görür.
 * Çalıdaki birimler, aynı çalıda olmayan gözlemcilere görünmez (çok yakın değilse).
 */
export function updateVision(w: World): void {
  const units = w.units;
  for (const u of units) {
    if (!u.alive) continue;
    if (u.kind === 'champion' || u.kind === 'minion' || u.kind === 'monster' || u.kind === 'ward') u.brush = w.nav.brushAt(u.pos);
    else u.brush = 0;
  }
  for (const team of [0, 1] as const) {
    for (const u of units) {
      if (u.team === team) {
        u.visible[team] = true;
        continue;
      }
      u.visible[team] = u.isStructure || (u.alive && u.hasFlag('revealed'));
    }
    for (const s of units) {
      if (!s.alive || s.team !== team) continue;
      for (const o of w.unitsInRadius(s.pos, s.sightRange)) {
        if (o.team === team || o.visible[team]) continue;
        if (o.hasFlag('stealth') && s.kind !== 'tower') {
          const dx = o.pos.x - s.pos.x;
          const dy = o.pos.y - s.pos.y;
          if (dx * dx + dy * dy > 2 * 2) continue;
        }
        if (o.brush > 0 && o.brush !== s.brush) {
          const dx = o.pos.x - s.pos.x;
          const dy = o.pos.y - s.pos.y;
          if (dx * dx + dy * dy > 2.2 * 2.2) continue;
        }
        o.visible[team] = true;
      }
    }
  }
}
