import { describe, it, expect } from 'vitest';
import { World } from '../src/sim/World';
import { Monster } from '../src/sim/units';
import { applyCommand, type Command } from '../src/sim/commands';
import { buildOnlineMatch, worldHash, type LobbyState } from '../src/net/Net';
import { resetUnitIds } from '../src/sim/Unit';
import { defaultSlots } from './helpers';

const lobby: LobbyState = {
  code: 'TEST1',
  difficulty: 'normal',
  players: [
    { peer: 'a', name: 'Ali', champ: 'taryn', team: 0, pos: 'mid', summ: 'ignite' },
    { peer: 'b', name: 'Ayşe', champ: 'lyra', team: 1, pos: 'bot', summ: 'heal' },
    { peer: 'c', name: 'Can', champ: 'kael', team: 0, pos: 'mid', summ: 'smite' },
  ],
};

describe('çevrimiçi maç', () => {
  it('lobiden geçerli 10 kişilik maç kurar (benzersiz şampiyon/pozisyon)', () => {
    const { config, slotOf } = buildOnlineMatch(lobby, 5);
    expect(config.slots).toHaveLength(10);
    expect(new Set(config.slots.map((s) => s.championId)).size).toBe(10);
    for (const t of [0, 1]) expect(new Set(config.slots.filter((s) => s.team === t).map((s) => s.position)).size).toBe(5);
    expect(config.slots[slotOf.get('a')!].championId).toBe('taryn');
    expect(config.slots[slotOf.get('c')!].position).not.toBe('mid'); // çakışan pozisyon yeniden atanır
    expect(config.slots.filter((s) => s.isPlayer)).toHaveLength(3);
  });

  it('aynı komutlarla iki cihazın simülasyonu birebir aynı kalır', () => {
    const { config, slotOf } = buildOnlineMatch(lobby, 77);
    const script: [number, number, Command][] = [
      [10, slotOf.get('a')!, { t: 'move', p: { x: 60, y: 180 } }],
      [40, slotOf.get('b')!, { t: 'amove', p: { x: 120, y: 120 } }],
      [300, slotOf.get('a')!, { t: 'cast', slot: 0, input: { point: { x: 90, y: 150 } } }],
      [600, slotOf.get('c')!, { t: 'bot' }],
      [900, slotOf.get('b')!, { t: 'recall' }],
    ];
    const run = () => {
      resetUnitIds();
      const w = new World(config);
      const hashes: number[] = [];
      for (let t = 0; t < 30 * 90; t++) {
        for (const [tick, slot, cmd] of script) if (tick === w.tick) applyCommand(w, w.champions[slot], cmd);
        w.step();
        if (w.tick % 90 === 0) hashes.push(worldHash(w.units));
      }
      return hashes;
    };
    expect(run()).toEqual(run());
  });

  it('şampiyon orman canavarını yerinden itemez', () => {
    resetUnitIds();
    const w = new World({ seed: 3, difficulty: 'normal', slots: defaultSlots(['brakk', 'kael', 'taryn', 'lyra', 'selin'], ['oren', 'vera', 'nyx', 'doruk', 'korhan']).map((s, i) => (i === 0 ? { ...s, isPlayer: true } : s)) });
    w.run(50); // kamplar doğsun
    const m = w.units.find((u): u is Monster => u instanceof Monster && !u.isEpic && u.alive)!;
    expect(m).toBeTruthy();
    const c = w.champions[0];
    const start = { ...m.pos };
    c.pos = { x: m.pos.x - 3, y: m.pos.y };
    for (let i = 0; i < 90; i++) {
      applyCommand(w, c, { t: 'move', p: { x: m.pos.x + 3, y: m.pos.y } });
      w.step();
    }
    // Canavar saldırıya geçebilir ama itilerek kampından kaymamalı
    if (m.order.type === 'idle' || !m.aggroTargetId) expect(Math.hypot(m.pos.x - start.x, m.pos.y - start.y)).toBeLessThan(0.05);
    expect(Math.hypot(c.pos.x - m.pos.x, c.pos.y - m.pos.y)).toBeGreaterThan(m.radius + c.radius - 0.3);
  });
});
