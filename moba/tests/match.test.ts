import { describe, it, expect } from 'vitest';
import { appendFileSync } from 'node:fs';
const LOG = (s: string) => appendFileSync(process.env.MATCH_LOG ?? '/dev/null', s + '\n');
import { makeWorld } from './helpers';
import { formatTime } from '../src/core/math';

describe('tam bot maçı', () => {
  for (const seed of [11, 42]) {
    it(`botlar maçı bitirir (seed ${seed})`, () => {
      const w = makeWorld(seed);
      const t0 = performance.now();
      const maxMinutes = 45;
      let lastLog = 0;
      while (w.winner === null && w.time < maxMinutes * 60) {
        w.step();
        w.drainEvents();
        if (w.time - lastLog >= 300) {
          lastLog = w.time;
          const s = w.champions.map((c) => `${c.def.id}:L${c.level} ${c.record.kills}/${c.record.deaths}/${c.record.assists} cs${c.record.cs} ${Math.round(c.record.goldEarned)}g [${c.items.filter(Boolean).map((i) => i!.id).join(',')}]`);
          LOG(`[${formatTime(w.time)}] skor ${w.teams[0].kills}-${w.teams[1].kills} kule ${w.teams[0].towers}-${w.teams[1].towers} ejder ${w.teams[0].dragons}-${w.teams[1].dragons} lord ${w.teams[0].barons}-${w.teams[1].barons} units=${w.units.length}\n  ` + s.join('\n  '));
        }
        for (const u of w.units) {
          if (!Number.isFinite(u.pos.x) || !Number.isFinite(u.hp)) throw new Error(`NaN: ${u.name} ${u.id}`);
        }
      }
      const ms = performance.now() - t0;
      LOG(`Kazanan: ${w.winner} süre ${formatTime(w.time)} (sim ${Math.round(ms)}ms, A* ${w.pf.searches})`);
      expect(w.teams[0].kills + w.teams[1].kills).toBeGreaterThan(3);
      expect(w.teams[0].towers + w.teams[1].towers).toBeGreaterThan(3);
      expect(w.winner).not.toBeNull();
    });
  }
});
