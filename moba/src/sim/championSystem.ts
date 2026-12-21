import { dcos, dsin } from '../core/dmath';
import { type Vec2, vdist, vdir, vtoward, vangle, vsub, vnorm, vadd, vscale } from '../core/math';
import type { World } from './World';
import { Champion, MAX_ITEMS, WARD_MAX_CHARGES, WARD_RECHARGE } from './Champion';
import type { Unit } from './Unit';
import type { CastContext, ItemDef, Scal } from './defs';
import type { CastInput } from './types';
import { BALANCE } from '../data/balance';
import { FOUNTAIN } from '../data/mapLayout';
import { dealDamage, healUnit } from './combat';
import { chaseTarget } from './movement';
import { Ward } from './units';
import { ITEMS, ITEM_BY_ID } from '../data/items';

export type CastResult = 'ok' | 'moving' | 'cooldown' | 'mana' | 'noRank' | 'invalid' | 'disabled';

/** Ölçeklenen değeri hesapla. */
export function scalValue(c: Champion, s: Scal, rank: number): number {
  const r = Math.max(1, Math.min(rank, s.base.length));
  let v = s.base[r - 1];
  if (s.ap) v += s.ap * c.stats.ap;
  if (s.ad) v += s.ad * c.stats.ad;
  if (s.bonusAd) v += s.bonusAd * c.bonusAd;
  if (s.maxHp) v += s.maxHp * c.stats.maxHp;
  if (s.bonusHp) v += s.bonusHp * c.bonusHp;
  if (s.armor) v += s.armor * c.stats.armor;
  return v;
}

/** Her tikte şampiyon meta durumu: yeniden doğma, bekleme süreleri, eve dönüş, çeşme. */
export function updateChampionMeta(w: World, c: Champion, dt: number): void {
  if (!c.alive) {
    c.respawnTimer -= dt;
    if (c.respawnTimer <= 0 && w.winner === null) respawn(w, c);
    return;
  }
  for (let i = 0; i < 4; i++) if (c.cooldowns[i] > 0) c.cooldowns[i] = Math.max(0, c.cooldowns[i] - dt);
  for (let i = 0; i < 2; i++) if (c.summonerCd[i] > 0) c.summonerCd[i] = Math.max(0, c.summonerCd[i] - dt);
  if (c.wardCharges < WARD_MAX_CHARGES) {
    c.wardTimer += dt;
    if (c.wardTimer >= WARD_RECHARGE) {
      c.wardTimer = 0;
      c.wardCharges++;
    }
  }
  if (c.multiKillTimer > 0) c.multiKillTimer -= dt;
  c.recomputeAll();

  if (w.time >= BALANCE.passiveGoldStart) {
    c.gold += BALANCE.passiveGoldPerSec * dt;
    c.record.goldEarned += BALANCE.passiveGoldPerSec * dt;
  }

  // Çeşme
  const team = c.team as 0 | 1;
  if (vdist(c.pos, FOUNTAIN[team]) <= 13) {
    c.hp = Math.min(c.stats.maxHp, c.hp + c.stats.maxHp * BALANCE.fountainHealPct * dt);
    c.mana = Math.min(c.stats.maxMana, c.mana + Math.max(c.stats.maxMana, 100) * BALANCE.fountainHealPct * dt);
  }
  const enemyFountain = FOUNTAIN[(1 - team) as 0 | 1];
  if (vdist(c.pos, enemyFountain) <= 14) {
    dealDamage(w, null, c, BALANCE.fountainDps * dt, 'true', { noHooks: true });
    if (w.tick % 10 === 0) w.fx({ kind: 'beam', pos: { ...enemyFountain }, to: { ...c.pos }, color: team === 0 ? '#ff5050' : '#50b0ff', duration: 0.3 });
    if (!c.alive) return;
  }

  // Eve dönüş
  if (c.recallTimer > 0) {
    if (c.moving || !c.canAct || c.order.type !== 'idle') {
      c.recallTimer = 0;
    } else {
      c.recallTimer -= dt;
      if (c.recallTimer <= 0) {
        c.recallTimer = 0;
        c.pos = { ...c.spawnPos };
        c.stopMoving();
        c.order = { type: 'idle' };
        w.fx({ kind: 'blink', pos: { ...c.pos }, color: '#9fe8ff' });
        w.sound('recall', c.pos);
      }
    }
  }

  for (const h of c.hookSources) h.onTick?.(w, c, dt);

  // Hiçlik Kutsaması: yakındaki minyonlar güçlenir
  if (w.tick % 30 === 0 && c.getBuff('voidBlessing')) {
    for (const u of w.unitsInRadius(c.pos, 12)) {
      if (u.kind === 'minion' && u.team === c.team) u.addBuff({ id: 'voidEmpower', duration: 3, pct: { ad: 0.5, moveSpeed: 0.1 }, flat: { armor: 30, mr: 30 }, color: '#b07aff' }, c.id);
    }
  }

  // Bekleyen yetenek emri (menzile yaklaş)
  if (c.order.type === 'cast') {
    c.pendingCastAge += dt;
    const o = c.order;
    if (c.pendingCastAge > 4) {
      c.order = { type: 'idle' };
    } else {
      const res = castAbility(w, c, o.slot, { point: o.point, targetId: o.targetId }, true);
      if (res !== 'moving') {
        if (c.order.type === 'cast') c.order = { type: 'idle' };
      }
    }
  }
}

function respawn(w: World, c: Champion): void {
  c.alive = true;
  c.pos = { ...c.spawnPos };
  c.buffs = c.buffs.filter((b) => b.spec.id === 'dragonSoul');
  c.recomputeAll();
  c.hp = c.stats.maxHp;
  c.mana = c.stats.maxMana;
  c.order = { type: 'idle' };
  c.stopMoving();
  c.forced = null;
  c.windup = 0;
  c.castLock = 0;
  c.deathTime = -1;
  c.damagers.clear();
  w.fx({ kind: 'levelup', pos: { ...c.pos }, followId: c.id, color: '#ffffff' });
}

function findTargetUnit(w: World, c: Champion, input: CastInput, filter: 'enemy' | 'ally' | 'any', range: number): Unit | null {
  if (input.targetId) {
    const t = w.getUnit(input.targetId);
    if (t && t.alive && t.targetable) {
      if (filter === 'enemy' && w.canTarget(c, t) && t.kind !== 'ward') return t;
      if (filter === 'ally' && t.team === c.team && t.kind === 'champion') return t;
      if (filter === 'any' && (t.team === c.team || w.canTarget(c, t))) return t;
    }
  }
  if (!input.point) return null;
  // Nişan noktasına en yakın uygun birim (yakın tolerans)
  let best: Unit | null = null;
  let bd = Infinity;
  for (const u of w.unitsInRadius(input.point, 3.5)) {
    if (u.kind === 'ward' || !u.targetable) continue;
    if (filter === 'enemy' && !w.canTarget(c, u)) continue;
    if (filter === 'ally' && (u.team !== c.team || u.kind !== 'champion')) continue;
    if (filter === 'any' && u.team !== c.team && !w.canTarget(c, u)) continue;
    let d = vdist(u.pos, input.point);
    if (u.kind === 'champion') d -= 1.5; // şampiyonları tercih et
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  void range;
  return best;
}

/** Yetenek kullan. fromOrder: bekleyen emirden mi çağrıldı. */
export function castAbility(w: World, c: Champion, slot: number, input: CastInput, fromOrder = false): CastResult {
  const def = c.def.abilities[slot];
  if (!def || !c.alive) return 'invalid';
  const rank = c.abilityRanks[slot];
  if (rank <= 0) return 'noRank';
  if (c.cooldowns[slot] > 0) return 'cooldown';
  if (!c.canCast || c.castLock > 0) return 'disabled';
  const cost = c.abilityCost(slot);
  if (c.mana < cost) return 'mana';

  let target: Unit | null = null;
  let point: Vec2 = input.point ? { ...input.point } : vadd(c.pos, vscale({ x: dcos(c.facing), y: dsin(c.facing) }, 3));
  if (def.targeting === 'unit') {
    target = findTargetUnit(w, c, input, def.targetFilter ?? 'enemy', def.range);
    if (!target) return 'invalid';
    const reach = def.range + c.radius + target.radius;
    if (vdist(c.pos, target.pos) > reach) {
      if (!c.canMove) return 'disabled';
      c.order = { type: 'cast', slot, targetId: target.id, point };
      if (!fromOrder) c.pendingCastAge = 0;
      chaseTarget(w, c, target.pos, reach - 0.3);
      return 'moving';
    }
    point = { ...target.pos };
  } else if (def.targeting === 'ally') {
    target = findTargetUnit(w, c, input, 'ally', def.range) ?? c;
    if (vdist(c.pos, target.pos) > def.range + 1.5) target = c;
    point = { ...target.pos };
  }
  const rawPoint = { ...point };
  if (def.targeting === 'point' || def.targeting === 'direction') {
    if (vdist(c.pos, point) > def.range) point = vtoward(c.pos, point, def.range);
  }
  let dir = vnorm(vsub(rawPoint, c.pos));
  if (dir.x === 0 && dir.y === 0) dir = { x: dcos(c.facing), y: dsin(c.facing) };
  if (def.targeting === 'self') point = { ...c.pos };

  const ctx: CastContext = {
    world: w,
    caster: c,
    rank,
    point,
    dir,
    rawPoint,
    target,
    v: (key: string) => {
      const s = def.values[key];
      return s ? scalValue(c, s, rank) : 0;
    },
  };
  // Yetenek kullanımı eve dönüşü iptal eder
  c.recallTimer = 0;
  const prevOrder = c.order;
  if (def.targeting !== 'self' && def.targeting !== 'ally') c.facing = vangle(dir);
  const ok = def.cast(ctx);
  if (ok === false) return 'invalid';
  c.mana -= cost;
  c.cooldowns[slot] = c.abilityCooldown(slot);
  c.castLock = Math.max(c.castLock, def.castTime ?? 0.12);
  c.windup = 0;
  c.lastCastAnim = w.time;
  if (prevOrder.type === 'cast') c.order = { type: 'idle' };
  if (c.order.type === 'attack' && target && target.team !== c.team) {
    // devam
  }
  if (!c.isPlayer && c.order.type === 'move') c.stopMoving();
  w.emit({ type: 'cast', unitId: c.id, slot, abilityId: def.id });
  w.sound('cast', c.pos);
  for (const h of c.hookSources) h.onCast?.(w, c, slot);
  return 'ok';
}

export function startRecall(w: World, c: Champion): boolean {
  if (!c.alive || c.recallTimer > 0 || !c.canAct) return false;
  if (w.inFountain(c)) return false;
  c.order = { type: 'idle' };
  c.stopMoving();
  c.windup = 0;
  c.recallTimer = c.getBuff('voidBlessing') ? BALANCE.recallTimeBaron : BALANCE.recallTime;
  w.fx({ kind: 'recall', pos: { ...c.pos }, followId: c.id, duration: c.recallTimer, color: '#9fe8ff' });
  w.sound('recall', c.pos);
  return true;
}

export const SUMMONER_INFO = {
  flash: { name: 'Sıçrama', icon: '⚡', color: '#ffe066', cd: 150, desc: 'İmleç yönüne kısa mesafe ışınlanır.' },
  heal: { name: 'Şifa', icon: '✚', color: '#6dff9a', cd: 120, desc: 'Kendini ve yakındaki en yaralı müttefiki iyileştirir, kısa süre hızlandırır.' },
  ignite: { name: 'Tutuştur', icon: '🔥', color: '#ff7a3a', cd: 110, desc: 'Yakındaki düşman şampiyonu yakar, iyileşmesini azaltır.' },
  smite: { name: 'Çarp', icon: '✷', color: '#ffb84d', cd: 45, desc: 'Yakındaki canavar veya minyona yüksek gerçek hasar verir. Ormancılar için.' },
  barrier: { name: 'Bariyer', icon: '⬡', color: '#ffd27a', cd: 110, desc: 'Kısa süreliğine güçlü bir kalkan kazanır.' },
  ghost: { name: 'Hayalet', icon: '👻', color: '#9fe8ff', cd: 120, desc: 'Birkaç saniye boyunca büyük hareket hızı kazanır.' },
} as const;

export function smiteDamage(c: Champion): number {
  return 450 + 35 * c.level;
}

/** Sihirdar büyüsü kullan. */
export function useSummoner(w: World, c: Champion, idx: 0 | 1, point?: Vec2, targetId?: number): boolean {
  if (!c.alive || c.summonerCd[idx] > 0) return false;
  const id = c.summoners[idx];
  const info = SUMMONER_INFO[id];
  const p = point ?? vadd(c.pos, { x: dcos(c.facing) * 8, y: dsin(c.facing) * 8 });
  switch (id) {
    case 'flash': {
      if (!c.canAct && !c.hasFlag('root')) return false;
      if (c.hasFlag('stun') || c.hasFlag('knockup') || c.forced) return false;
      const dest = w.nav.nearestWalkable(vtoward(c.pos, p, 8), false, 8);
      w.fx({ kind: 'blink', pos: { ...c.pos }, color: info.color });
      c.pos = dest;
      c.stopMoving();
      c.windup = 0;
      c.recallTimer = 0;
      if (vdist(dest, p) > 0.5) c.facing = vangle(vdir(c.pos, p));
      w.fx({ kind: 'blink', pos: { ...dest }, color: info.color });
      w.sound('blink', dest);
      break;
    }
    case 'heal': {
      const amt = 80 + 18 * c.level;
      healUnit(w, c, c, amt);
      const ally = w.champions
        .filter((a) => a !== c && a.alive && a.team === c.team && vdist(a.pos, c.pos) <= 9)
        .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)[0];
      if (ally) {
        healUnit(w, c, ally, amt);
        ally.addBuff({ id: 'healHaste', duration: 1.5, pct: { moveSpeed: 0.3 } }, c.id);
        w.fx({ kind: 'heal', pos: { ...ally.pos }, followId: ally.id, color: info.color });
      }
      c.addBuff({ id: 'healHaste', duration: 1.5, pct: { moveSpeed: 0.3 } }, c.id);
      w.fx({ kind: 'heal', pos: { ...c.pos }, followId: c.id, color: info.color });
      w.sound('heal', c.pos);
      break;
    }
    case 'ignite': {
      let t: Unit | undefined = targetId ? w.getUnit(targetId) : undefined;
      if (!t || !w.canTarget(c, t) || t.kind !== 'champion' || vdist(t.pos, c.pos) > 7) {
        t = w.champions
          .filter((e) => w.canTarget(c, e) && vdist(e.pos, c.pos) <= 7)
          .sort((a, b) => vdist(a.pos, p) - vdist(b.pos, p))[0];
      }
      if (!t) return false;
      const total = 70 + 22 * c.level;
      const srcId = c.id;
      t.addBuff({ id: 'grievous', duration: 5, debuff: true, color: '#aa3333' }, c.id);
      t.addBuff(
        {
          id: 'ignite',
          duration: 5,
          debuff: true,
          tickInterval: 1,
          color: '#ff7a3a',
          onTick: (o) => dealDamage(w, w.getUnit(srcId) ?? null, o, total / 5, 'true', { noHooks: true, noVamp: true }),
        },
        c.id,
      );
      w.fx({ kind: 'burst', pos: { ...t.pos }, color: info.color, radius: 1.5 });
      break;
    }
    case 'smite': {
      let t: Unit | undefined = targetId ? w.getUnit(targetId) : undefined;
      const ok = (u: Unit | undefined) => !!u && u.alive && (u.kind === 'monster' || (u.kind === 'minion' && u.team !== c.team)) && vdist(u.pos, c.pos) <= 6 + u.radius && w.isVisibleTo(u, c.team);
      if (!ok(t)) {
        t = w
          .unitsInRadius(c.pos, 6)
          .filter((u) => ok(u))
          .sort((a, b) => (b.kind === 'monster' ? 1 : 0) - (a.kind === 'monster' ? 1 : 0) || vdist(a.pos, p) - vdist(b.pos, p))[0];
      }
      if (!t) return false;
      w.fx({ kind: 'beam', pos: { x: t.pos.x, y: t.pos.y - 0.01 }, to: { ...t.pos }, color: info.color, duration: 0.4 });
      w.fx({ kind: 'burst', pos: { ...t.pos }, color: info.color, radius: 2 });
      dealDamage(w, c, t, smiteDamage(c), 'true', { noVamp: true });
      if (t.kind === 'monster') healUnit(w, c, c, 60 + c.stats.maxHp * 0.08);
      break;
    }
    case 'barrier': {
      c.addBuff({ id: 'barrier', duration: 2.5, shield: 100 + 30 * c.level, color: info.color }, c.id);
      w.fx({ kind: 'shield', pos: { ...c.pos }, followId: c.id, color: info.color, duration: 2.5 });
      break;
    }
    case 'ghost': {
      c.addBuff({ id: 'ghost', duration: 7, pct: { moveSpeed: 0.4 }, color: info.color }, c.id);
      w.fx({ kind: 'ring', pos: { ...c.pos }, followId: c.id, color: info.color, radius: 2 });
      break;
    }
  }
  c.summonerCd[idx] = info.cd;
  return true;
}

/** Gözcü totemi yerleştir. */
export function placeWard(w: World, c: Champion, point: Vec2): boolean {
  if (!c.alive || c.wardCharges <= 0) return false;
  const p = w.nav.nearestWalkable(vtoward(c.pos, point, 9), false, 4);
  const mine = w.units.filter((u) => u.kind === 'ward' && u.alive && (u as Ward).ownerId === c.id) as Ward[];
  if (mine.length >= 3) {
    mine.sort((a, b) => a.life - b.life);
    mine[0].alive = false;
    mine[0].deathTime = w.time;
  }
  const ward = new Ward(c.team, c.id, p, 90);
  w.addUnit(ward);
  c.wardCharges--;
  c.record.wardsPlaced++;
  w.fx({ kind: 'ring', pos: { ...p }, color: '#ffe27a', radius: 1.5 });
  return true;
}

// ───────────────────────── Mağaza ─────────────────────────

/** Bileşenler düşüldükten sonra eşya maliyeti ve tüketilecek envanter yuvaları. */
export function purchaseCost(c: Champion, item: ItemDef): { cost: number; consume: number[] } {
  const owned = c.items.map((it, i) => ({ it, i })).filter((x) => x.it) as { it: ItemDef; i: number }[];
  const used = new Set<number>();
  const consume: number[] = [];
  const costOf = (def: ItemDef): number => {
    let total = def.cost;
    for (const compId of def.from ?? []) {
      const comp = ITEM_BY_ID[compId];
      if (!comp) continue;
      const slot = owned.find((o) => o.it.id === compId && !used.has(o.i));
      if (slot) {
        used.add(slot.i);
        consume.push(slot.i);
        total -= totalCost(comp);
      } else {
        // Alt bileşenleri de ara
        const sub = costOf(comp);
        total -= totalCost(comp) - sub;
      }
    }
    return total;
  };
  const cost = costOf(item);
  return { cost: Math.max(0, cost), consume };
}

/** Bir eşyanın toplam maliyeti (bileşenler dahil). */
export function totalCost(item: ItemDef): number {
  return item.cost;
}

export type BuyResult = 'ok' | 'gold' | 'slots' | 'range' | 'unique' | 'invalid';

export function canBuy(w: World, c: Champion, itemId: string): BuyResult {
  const item = ITEM_BY_ID[itemId];
  if (!item) return 'invalid';
  if (!w.canShop(c)) return 'range';
  const { cost, consume } = purchaseCost(c, item);
  if (c.gold + 1e-6 < cost) return 'gold';
  const remaining = c.items.filter((it, i) => it && !consume.includes(i));
  if (item.category === 'boots' && remaining.some((it) => it!.category === 'boots')) return 'unique';
  if (item.tier === 'legendary' && remaining.some((it) => it!.id === item.id)) return 'unique';
  if (remaining.length >= MAX_ITEMS) return 'slots';
  return 'ok';
}

export function buyItem(w: World, c: Champion, itemId: string): BuyResult {
  const r = canBuy(w, c, itemId);
  if (r !== 'ok') return r;
  const item = ITEM_BY_ID[itemId];
  const { cost, consume } = purchaseCost(c, item);
  c.gold -= cost;
  for (const i of consume) c.items[i] = null;
  const slot = c.items.findIndex((x) => x === null);
  c.items[slot] = item;
  // Eşyaları sıkıştır
  const list = c.items.filter(Boolean);
  c.items = [...list, ...Array(MAX_ITEMS - list.length).fill(null)];
  const prevMax = c.stats.maxHp;
  c.recomputeAll();
  // Kazanılan can kadar mevcut can da artar
  if (c.stats.maxHp > prevMax) c.hp = Math.min(c.stats.maxHp, c.hp + (c.stats.maxHp - prevMax));
  else c.hp = Math.min(c.stats.maxHp, c.hp);
  w.sound('buy', c.pos);
  return 'ok';
}

export function sellItem(w: World, c: Champion, slot: number): boolean {
  const it = c.items[slot];
  if (!it || !w.canShop(c)) return false;
  c.items[slot] = null;
  const list = c.items.filter(Boolean);
  c.items = [...list, ...Array(MAX_ITEMS - list.length).fill(null)];
  c.gold += Math.floor(it.cost * 0.7);
  c.recomputeAll();
  w.sound('gold', c.pos);
  return true;
}

export { ITEMS };
