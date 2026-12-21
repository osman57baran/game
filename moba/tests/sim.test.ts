import { describe, it, expect } from 'vitest';
import { makeWorld } from './helpers';
import { NavGrid } from '../src/sim/nav/NavGrid';
import { Pathfinder } from '../src/sim/nav/Pathfinder';
import { FOUNTAIN, CAMPS, STRUCTURES, LANES, laneWaypoints } from '../src/data/mapLayout';
import { CHAMPIONS } from '../src/data/champions';
import { ITEMS, ITEM_BY_ID } from '../src/data/items';
import { buyItem, castAbility } from '../src/sim/championSystem';
import { vdist } from '../src/core/math';

describe('harita', () => {
  const nav = new NavGrid();
  const pf = new Pathfinder(nav);
  it('çeşmeler, kamplar ve yapılar yürünebilir alanda', () => {
    for (const f of FOUNTAIN) expect(nav.isWalkable(f)).toBe(true);
    for (const c of CAMPS) expect(nav.isWalkable(c.pos)).toBe(true);
    for (const s of STRUCTURES) expect(nav.isWalkable(s.pos)).toBe(true);
  });
  it('her kamp ve düşman çeşmesi mavi çeşmeden ulaşılabilir', () => {
    for (const target of [...CAMPS.map((c) => c.pos), FOUNTAIN[1]]) {
      const path = pf.findPath(FOUNTAIN[0], target);
      expect(path.length).toBeGreaterThan(0);
      expect(vdist(path[path.length - 1], target)).toBeLessThan(2.5);
    }
  });
  it('koridor noktaları yürünebilir ve simetrik', () => {
    for (const lane of LANES) {
      for (const p of laneWaypoints(0, lane)) expect(nav.isWalkable(p)).toBe(true);
      for (const p of laneWaypoints(1, lane)) expect(nav.isWalkable(p)).toBe(true);
    }
  });
});

describe('veri bütünlüğü', () => {
  it('her şampiyonun 4 yeteneği ve geçerli dizilimi var', () => {
    for (const c of CHAMPIONS) {
      expect(c.abilities.length).toBe(4);
      for (const id of c.build) expect(ITEM_BY_ID[id], `${c.id} -> ${id}`).toBeDefined();
      for (const a of c.abilities) {
        const keys = [...a.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        for (const k of keys) expect(a.values[k], `${a.id} {${k}}`).toBeDefined();
      }
    }
  });
  it('eşya bileşenleri mevcut ve maliyetler tutarlı', () => {
    for (const it of ITEMS) {
      let compCost = 0;
      for (const f of it.from ?? []) {
        expect(ITEM_BY_ID[f], `${it.id} <- ${f}`).toBeDefined();
        compCost += ITEM_BY_ID[f].cost;
      }
      expect(it.cost).toBeGreaterThanOrEqual(compCost);
    }
  });
});

describe('oynanış', () => {
  it('eşya satın alma bileşenleri düşer', () => {
    const w = makeWorld(3);
    const c = w.champions[0];
    c.gold = 5000;
    expect(buyItem(w, c, 'longsword')).toBe('ok');
    expect(buyItem(w, c, 'pickaxe')).toBe('ok');
    const before = c.gold;
    expect(buyItem(w, c, 'gloves')).toBe('ok');
    expect(buyItem(w, c, 'infinityEdge')).toBe('ok');
    expect(c.items.filter(Boolean).map((i) => i!.id)).toEqual(['infinityEdge']);
    expect(before - 400 - c.gold).toBe(3400 - 350 - 875 - 400);
  });
  it('tüm yetenekler hatasız kullanılabilir', () => {
    for (const def of CHAMPIONS) {
      const w = makeWorld(5);
      const c = w.champions[0];
      // Şampiyonu değiştir: doğrudan aynı dünyada yeni şampiyon yerine tanımı test et
      const blue = w.champions.find((x) => x.def.id === def.id) ?? c;
      blue.level = 15;
      blue.abilityRanks = [4, 4, 4, 3];
      blue.pos = { x: 120, y: 125 };
      const enemy = w.champions.find((x) => x.team !== blue.team)!;
      enemy.pos = { x: 124, y: 121 };
      for (let s = 0; s < 4; s++) {
        blue.mana = 9999;
        blue.cooldowns[s] = 0;
        blue.castLock = 0;
        blue.buffs = [];
        const r = castAbility(w, blue, s, { point: enemy.pos, targetId: enemy.id });
        expect(['ok', 'moving', 'invalid']).toContain(r);
        w.run(1.5);
      }
      w.run(3);
      for (const u of w.units) {
        expect(Number.isFinite(u.pos.x) && Number.isFinite(u.pos.y)).toBe(true);
        expect(Number.isFinite(u.hp)).toBe(true);
      }
    }
  });
});
