import { vdist, vdir, vadd, vscale, vangle, vdist2 } from '../core/math';
import type { World } from './World';
import type { Unit } from './Unit';
import { Champion, MAX_LEVEL, xpToNext } from './Champion';
import { Minion, Monster, Structure } from './units';
import { Projectile } from './Projectile';
import type { DamageType } from './types';
import { BALANCE } from '../data/balance';
import { chaseTarget, setDestination } from './movement';
import { onMonsterKilled, onStructureDestroyed } from './spawner';

export interface DamageOpts {
  isAttack?: boolean;
  isAbility?: boolean;
  crit?: boolean;
  /** Can çalmayı/omnivamp'ı devre dışı bırak (ör. pasif tikleri). */
  noVamp?: boolean;
  /** Bu hasar kanca zincirini tetiklemesin (sonsuz döngü önleme). */
  noHooks?: boolean;
}

/** Hasar azaltma çarpanı. */
export function resistMult(resist: number): number {
  return resist >= 0 ? 100 / (100 + resist) : 2 - 100 / (100 - resist);
}

/** Hasar uygular; uygulanan gerçek hasarı döndürür. */
export function dealDamage(w: World, source: Unit | null, target: Unit, raw: number, type: DamageType, opts: DamageOpts = {}): number {
  if (!target.alive || raw <= 0 || !Number.isFinite(raw)) return 0;
  if (target.invulnerable) return 0;
  let amount = raw;
  const srcChamp = source instanceof Champion ? source : null;

  // Ejder yığınları: şampiyonların şampiyon/canavar/minyonlara verdiği hasarı artırır.
  if (srcChamp && !target.isStructure) {
    const dr = w.teams[srcChamp.team as 0 | 1].dragons;
    if (dr > 0) amount *= 1 + BALANCE.dragonTeamBonus * dr;
  }

  // Ormancı (Çarp taşıyan) bonusu: canavarlara +%40 hasar, canavarlardan -%35 hasar
  if (srcChamp && target.kind === 'monster' && srcChamp.summoners.includes('smite')) amount *= 1.4;
  if (source?.kind === 'monster' && target instanceof Champion && target.summoners.includes('smite')) amount *= 0.65;

  if (type !== 'true') {
    const ss = source?.stats;
    let resist = type === 'physical' ? target.stats.armor : target.stats.mr;
    if (resist > 0 && ss) {
      resist *= 1 - (type === 'physical' ? ss.armorPen : ss.magicPen);
      if (type === 'physical') resist = Math.max(0, resist - ss.lethality);
    }
    amount *= resistMult(resist);
  }

  if (target instanceof Champion && !opts.noHooks) {
    for (const h of target.hookSources) if (h.onTakeDamage) amount = h.onTakeDamage(w, target, source, amount);
  }
  if (amount <= 0) return 0;

  // Kalkanlar
  let rest = amount;
  for (const b of target.buffs) {
    if (b.shield > 0 && rest > 0) {
      const absorbed = Math.min(b.shield, rest);
      b.shield -= absorbed;
      rest -= absorbed;
    }
  }
  target.buffs = target.buffs.filter((b) => !(b.spec.shield && b.shield <= 0 && !b.spec.flat && !b.spec.pct && !b.spec.flags));

  const dealt = Math.min(rest, target.hp);
  target.hp -= rest;
  target.lastDamagedAt = w.time;
  if (source) target.lastDamagedById = source.id;
  if (srcChamp) target.damagers.set(srcChamp.id, w.time);

  if (target instanceof Champion) {
    target.record.damageTaken += amount;
    if (target.recallTimer > 0 && amount > 0) target.recallTimer = 0;
    if (srcChamp) srcChamp.lastAttackedChampionAt = w.time;
  }
  if (srcChamp) {
    if (target instanceof Champion) srcChamp.record.damageToChamps += amount;
    if (!opts.noHooks) {
      for (const h of srcChamp.hookSources) h.onDealDamage?.(w, srcChamp, target, amount, type, !!opts.isAbility);
    }
    if (!opts.noVamp) {
      let vamp = srcChamp.stats.omnivamp * (target.isStructure ? 0 : 1);
      if (opts.isAttack) vamp += srcChamp.stats.lifesteal;
      if (target.kind === 'minion' || target.kind === 'monster') vamp *= opts.isAttack ? 1 : 0.35;
      if (vamp > 0) healUnit(w, srcChamp, srcChamp, amount * vamp, true);
    }
  }

  if (amount >= 1) {
    w.emit({ type: 'damage', targetId: target.id, sourceId: source?.id ?? 0, amount: Math.round(amount), dmgType: type, crit: !!opts.crit, pos: { ...target.pos } });
  }

  if (target.hp <= 0) killUnit(w, target, source);
  return dealt;
}

export function healUnit(w: World, source: Unit | null, target: Unit, amount: number, silent = false): number {
  if (!target.alive || amount <= 0) return 0;
  // Ağır yaralar (heal azaltma)
  if (target.getBuff('grievous')) amount *= 0.6;
  const before = target.hp;
  target.hp = Math.min(target.stats.maxHp, target.hp + amount);
  const healed = target.hp - before;
  if (source instanceof Champion) source.record.healing += healed;
  if (!silent && healed >= 5) w.emit({ type: 'heal', targetId: target.id, amount: Math.round(healed), pos: { ...target.pos } });
  return healed;
}

/** Temel saldırının vuruşu. */
export function applyAttack(w: World, attacker: Unit, target: Unit): void {
  if (!target.alive) return;
  let dmg = attacker.stats.ad;
  let crit = false;
  if (attacker instanceof Champion) {
    if (attacker.stats.crit > 0 && w.rng.next() < attacker.stats.crit) {
      crit = true;
      dmg *= attacker.stats.critDamage;
    }
    for (const h of attacker.hookSources) if (h.modifyAttack) dmg = h.modifyAttack(w, attacker, target, dmg);
  } else if (attacker instanceof Structure) {
    if (target instanceof Minion) {
      const pct = target.minionType === 'melee' ? 0.45 : target.minionType === 'caster' ? 0.7 : target.minionType === 'siege' ? 0.14 : 0.08;
      dmg = target.stats.maxHp * pct;
      dealDamage(w, attacker, target, dmg, 'true');
      return;
    }
    if (target instanceof Champion) {
      if (attacker.heatTargetId === target.id) attacker.heat = Math.min(3, attacker.heat + 1);
      else {
        attacker.heat = 0;
        attacker.heatTargetId = target.id;
      }
      dmg *= 1 + 0.3 * attacker.heat;
      dmg += w.minutes * 6;
    }
  } else if (attacker instanceof Minion) {
    if (target.isStructure && attacker.minionType === 'siege') dmg *= 1.6;
    if (target instanceof Champion) dmg *= 0.75;
  } else if (attacker instanceof Monster) {
    // Büyük canavarlar zamanla güçlenir
    dmg *= 1 + w.minutes * 0.03;
  }
  if (target.kind === 'ward') {
    dealDamage(w, attacker, target, 1, 'true', { isAttack: true, noVamp: true, noHooks: true });
    return;
  }
  dealDamage(w, attacker, target, dmg, 'physical', { isAttack: true, crit });
  if (attacker instanceof Champion) {
    for (const h of attacker.hookSources) h.onAttackHit?.(w, attacker, target, crit);
    // Kor Mührü: saldırılar yakar ve yavaşlatır
    if (attacker.getBuff('emberBuff') && target.alive && !target.isStructure) {
      const lvl = attacker.level;
      const srcId = attacker.id;
      target.addBuff(
        {
          id: 'emberBurn',
          duration: 3,
          debuff: true,
          flags: { slow: target.kind === 'champion' ? 0.1 : 0 },
          tickInterval: 1,
          color: '#ff6a3a',
          onTick: (o) => dealDamage(w, w.getUnit(srcId) ?? null, o, 8 + lvl * 2, 'true', { noHooks: true, noVamp: true }),
        },
        srcId,
      );
    }
  }
  w.sound('hit', target.pos);
}

/** Saldırı menzili içinde mi? */
export function inAttackRange(a: Unit, t: Unit, extra = 0): boolean {
  const r = a.stats.range + a.radius + t.radius + extra;
  return vdist2(a.pos, t.pos) <= r * r;
}

function startAttack(w: World, u: Unit, t: Unit): void {
  const as = u.stats.attackSpeed;
  u.windup = Math.min(0.4, Math.max(0.07, 0.3 / as));
  u.windupTargetId = t.id;
  u.attackCd = 1 / as;
  u.facing = vangle(vdir(u.pos, t.pos));
  u.lastAttackAnim = w.time;
  u.stopMoving();
}

function fireAttack(w: World, u: Unit, t: Unit): void {
  w.emit({ type: 'attack', unitId: u.id, targetId: t.id, ranged: !u.isMelee });
  if (u.isMelee) {
    applyAttack(w, u, t);
    return;
  }
  const style = u.kind === 'tower' ? 'tower' : u.kind === 'minion' ? 'minion' : u instanceof Champion ? attackStyleOf(u) : 'orb';
  const color = u.kind === 'tower' ? (u.team === 0 ? '#7fd3ff' : '#ff7a7a') : u instanceof Champion ? u.def.model.accent : u.team === 0 ? '#9fd8ff' : u.team === 1 ? '#ffaaaa' : '#ffd27a';
  const p = new Projectile(u.team, u.id, vadd(u.pos, vscale(vdir(u.pos, t.pos), u.radius)), 'homing', u.projectileSpeed, { color, size: u.kind === 'tower' ? 0.6 : 0.3, style, trail: u.kind !== 'minion' }, (hitU) => {
    const src = w.getUnit(u.id) ?? null;
    if (src && src.alive) applyAttack(w, src, hitU);
    else if (hitU.alive) dealDamage(w, null, hitU, u.stats.ad, 'physical');
  });
  p.targetId = t.id;
  p.height = u.kind === 'tower' ? 4.5 : 1.2;
  w.addProjectile(p);
  if (u.kind === 'tower') w.sound('tower', u.pos);
  else if (u instanceof Champion) w.sound('shoot', u.pos);
}

function attackStyleOf(c: Champion): Projectile['visual']['style'] {
  switch (c.def.model.weapon) {
    case 'bow':
      return 'arrow';
    case 'spear':
      return 'spear';
    case 'staff':
      return 'bolt';
    case 'orb':
      return 'void';
    default:
      return 'orb';
  }
}

/** Saldırı hedefi geçerli mi? */
export function validAttackTarget(w: World, u: Unit, t: Unit | undefined): t is Unit {
  return !!t && w.canTarget(u, t);
}

/** Emirleri işle, saldırıları yürüt. */
export function updateUnitCombat(w: World, u: Unit, dt: number): void {
  if (u.attackCd > 0) u.attackCd -= dt;
  if (u.castLock > 0) {
    u.castLock -= dt;
    u.stopMoving();
    return;
  }
  if (!u.canAct) {
    u.windup = 0;
    u.stopMoving();
    return;
  }
  if (u.windup > 0) {
    const t = w.getUnit(u.windupTargetId);
    if (!validAttackTarget(w, u, t) || !inAttackRange(u, t, 1.5) || !u.canAttack) {
      u.windup = 0;
      u.attackCd = Math.min(u.attackCd, 0.1);
    } else {
      u.windup -= dt;
      u.stopMoving();
      if (u.windup <= 0) {
        u.windup = 0;
        fireAttack(w, u, t);
      }
      return;
    }
  }
  if (u.kind === 'tower' || u.kind === 'inhibitor' || u.kind === 'nexus' || u.kind === 'ward') {
    const o = u.order;
    if (o.type === 'attack') {
      const t = w.getUnit(o.targetId);
      if (!validAttackTarget(w, u, t) || !inAttackRange(u, t)) u.order = { type: 'idle' };
      else if (u.attackCd <= 0) startAttack(w, u, t);
    }
    return;
  }

  const o = u.order;
  switch (o.type) {
    case 'idle':
      u.stopMoving();
      // Oyuncu şampiyon boşta iken menzildeki düşmana otomatik saldırır (şampiyonları değil, minyon/yapı/canavar önceliği değil, en yakını).
      if (u instanceof Champion && u.isPlayer && !u.isRecalling) {
        const t = w.nearestEnemy(u, u.stats.range + u.radius + 1.5, (x) => x.kind !== 'ward' && !(x.kind === 'monster' && (x as Monster).aggroTargetId === 0));
        if (t) u.order = { type: 'attack', targetId: t.id };
      }
      break;
    case 'move': {
      setDestination(w, u, o.dest);
      if (vdist(u.pos, o.dest) < 0.3 || (u.path.length === 0 && u.pathTarget === null)) {
        u.order = { type: 'idle' };
      }
      break;
    }
    case 'attack': {
      const t = w.getUnit(o.targetId);
      if (!validAttackTarget(w, u, t)) {
        u.order = { type: 'idle' };
        u.stopMoving();
        break;
      }
      if (inAttackRange(u, t)) {
        u.stopMoving();
        u.facing = vangle(vdir(u.pos, t.pos));
        if (u.attackCd <= 0 && u.canAttack) startAttack(w, u, t);
      } else if (u.canMove) {
        chaseTarget(w, u, t.pos, u.stats.range + u.radius + t.radius - 0.2);
      }
      break;
    }
    case 'attackMove': {
      const acq = u.stats.range + u.radius + (u.kind === 'champion' ? 5 : 3);
      const t = w.nearestEnemy(u, acq, (x) => x.kind !== 'ward');
      if (t) {
        if (inAttackRange(u, t)) {
          u.stopMoving();
          u.facing = vangle(vdir(u.pos, t.pos));
          if (u.attackCd <= 0 && u.canAttack) startAttack(w, u, t);
        } else chaseTarget(w, u, t.pos, u.stats.range + u.radius + t.radius - 0.2);
      } else {
        setDestination(w, u, o.dest);
        if (vdist(u.pos, o.dest) < 1) u.order = { type: 'idle' };
      }
      break;
    }
    case 'cast':
      // Şampiyon sistemi yönetir.
      break;
  }
}

/** Buff süreleri, tikler, can/mana yenilenmesi. */
export function updateBuffs(w: World, u: Unit, dt: number): void {
  if (u.buffs.length) {
    let removed = false;
    for (const b of u.buffs) {
      b.remaining -= dt;
      if (b.spec.tickInterval && b.spec.onTick) {
        b.tickTimer -= dt;
        while (b.tickTimer <= 0 && b.remaining > -dt) {
          b.tickTimer += b.spec.tickInterval;
          b.spec.onTick(u, b);
          if (!u.alive) return;
        }
      }
      if (b.remaining <= 0) removed = true;
    }
    if (removed) {
      const expired = u.buffs.filter((b) => b.remaining <= 0);
      u.buffs = u.buffs.filter((b) => b.remaining > 0);
      for (const b of expired) b.spec.onExpire?.(u, b);
    }
  }
  if (!(u instanceof Champion)) u.recomputeStats();
  if (u.alive) {
    // Savaşta değilken yapı/canavar yenilenmesi farklı; temel yenilenme herkese
    if (u.hp < u.stats.maxHp && u.stats.hpRegen > 0) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.hpRegen * dt);
    if (u.mana < u.stats.maxMana) u.mana = Math.min(u.stats.maxMana, u.mana + u.stats.manaRegen * dt);
  }
}

export function updateProjectiles(w: World, dt: number): void {
  for (const p of w.projectiles) {
    if (!p.alive) continue;
    if (p.kind === 'homing') {
      const t = w.getUnit(p.targetId);
      if (!t || !t.alive) {
        p.alive = false;
        continue;
      }
      const d = vdist(p.pos, t.pos);
      const step = p.speed * dt;
      if (d <= step + t.radius * 0.5) {
        p.alive = false;
        p.pos = { ...t.pos };
        p.onHit(t, p);
      } else {
        p.dir = vdir(p.pos, t.pos);
        p.pos = vadd(p.pos, vscale(p.dir, step));
      }
      continue;
    }
    // Doğrusal mermi
    if (p.returning?.started) {
      const src = w.getUnit(p.returning.toId);
      if (!src || !src.alive) {
        p.alive = false;
        continue;
      }
      p.dir = vdir(p.pos, src.pos);
      if (vdist(p.pos, src.pos) < p.speed * dt + 0.5) {
        p.alive = false;
        p.onEnd?.(p.pos, p);
        continue;
      }
    }
    const step = p.speed * dt;
    const sub = Math.max(1, Math.ceil(step / 0.6));
    for (let i = 0; i < sub && p.alive; i++) {
      p.pos = vadd(p.pos, vscale(p.dir, step / sub));
      p.traveled += step / sub;
      const cands = w.unitsInRadius(p.pos, p.width + 0.2);
      for (const u of cands) {
        if (p.hit.has(u.id) || !u.targetable || u.kind === 'ward') continue;
        if (p.affectsAllies ? u.team !== p.team || u.id === p.sourceId : u.team === p.team) continue;
        if (u.isStructure && !p.hitsStructures) continue;
        if (p.championsOnly && u.kind !== 'champion') continue;
        if (vdist(u.pos, p.pos) > p.width + u.radius) continue;
        p.hit.add(u.id);
        p.onHit(u, p);
        if (!p.pierce) {
          p.alive = false;
          p.onEnd?.(p.pos, p);
          break;
        }
      }
      if (p.alive && !p.returning?.started && p.traveled >= p.maxRange) {
        if (p.returning) {
          p.returning.started = true;
          p.hit.clear();
        } else {
          p.alive = false;
          p.onEnd?.(p.pos, p);
        }
      }
    }
  }
}

export function updateZones(w: World, dt: number): void {
  for (const z of w.zones) {
    if (!z.alive) continue;
    z.age += dt;
    if (z.followId) {
      const f = w.getUnit(z.followId);
      if (f && f.alive) z.pos = { ...f.pos };
    }
    if (!z.triggered) {
      z.delay -= dt;
      if (z.delay <= 0) {
        z.triggered = true;
        z.onTrigger?.(z);
        z.tickTimer = 0;
      } else continue;
    }
    if (z.onTick) {
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer += z.tickInterval;
        z.onTick(z);
      }
    }
    z.duration -= dt;
    if (z.duration <= 0) {
      z.alive = false;
      z.onEnd?.(z);
    }
  }
}

/** Deneyim kazandır; seviye atlamayı işle. */
export function grantXp(w: World, c: Champion, amount: number): void {
  if (c.level >= MAX_LEVEL || amount <= 0) return;
  c.xp += amount;
  while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    const hpRatio = c.hp / c.stats.maxHp;
    const manaRatio = c.stats.maxMana > 0 ? c.mana / c.stats.maxMana : 1;
    c.level++;
    c.recomputeAll();
    c.hp = Math.min(c.stats.maxHp, c.hp + c.growth.maxHp);
    if (hpRatio > 0.999) c.hp = c.stats.maxHp;
    c.mana = Math.min(c.stats.maxMana, c.stats.maxMana * manaRatio + c.growth.maxMana);
    w.emit({ type: 'levelup', unitId: c.id, level: c.level });
    w.fx({ kind: 'levelup', pos: { ...c.pos }, followId: c.id, color: '#ffe27a' });
    if (c.isPlayer) w.sound('levelup', c.pos);
  }
  if (c.level >= MAX_LEVEL) c.xp = 0;
}

export function grantGold(w: World, c: Champion, amount: number, show = true): void {
  if (amount <= 0) return;
  c.gold += amount;
  c.record.goldEarned += amount;
  w.teams[c.team as 0 | 1].gold += amount;
  if (show) w.emit({ type: 'gold', unitId: c.id, amount: Math.round(amount), pos: { ...c.pos } });
}

/** Yakındaki düşman şampiyonlara deneyim paylaştır. */
function shareXp(w: World, pos: { x: number; y: number }, enemyOf: number, total: number, ensure?: Champion | null): void {
  const near = w.champions.filter((c) => c.alive && c.team !== enemyOf && vdist(c.pos, pos) <= BALANCE.xpShareRange);
  if (ensure && !near.includes(ensure) && ensure.alive) near.push(ensure);
  if (!near.length) return;
  // Paylaşımda toplam biraz artar (takım oyununu ödüllendir).
  const each = (total * (1 + 0.15 * (near.length - 1))) / near.length;
  for (const c of near) grantXp(w, c, each);
}

/** Birimi öldür ve ödülleri dağıt. */
export function killUnit(w: World, victim: Unit, killer: Unit | null): void {
  if (!victim.alive) return;
  victim.alive = false;
  victim.hp = 0;
  victim.deathTime = w.time;
  victim.forced = null;
  victim.windup = 0;
  victim.order = { type: 'idle' };
  victim.stopMoving();
  w.emit({ type: 'death', unitId: victim.id, killerId: killer?.id ?? null, pos: { ...victim.pos }, kind: victim.kind });

  const killerChamp = killer instanceof Champion ? killer : null;

  if (victim instanceof Minion) {
    if (killerChamp && killerChamp.team !== victim.team) {
      grantGold(w, killerChamp, BALANCE.minionGold[victim.minionType] + Math.min(10, w.minutes * 0.5));
      killerChamp.record.cs++;
      w.sound('gold', victim.pos);
    }
    shareXp(w, victim.pos, victim.team, BALANCE.minionXp[victim.minionType], killerChamp);
    return;
  }
  if (victim instanceof Monster) {
    onMonsterKilled(w, victim, killerChamp);
    return;
  }
  if (victim instanceof Structure) {
    onStructureDestroyed(w, victim, killerChamp);
    return;
  }
  if (victim.kind === 'ward') {
    if (killerChamp) grantGold(w, killerChamp, 25);
    return;
  }
  if (victim instanceof Champion) onChampionKilled(w, victim, killer);
}

function onChampionKilled(w: World, victim: Champion, killer: Unit | null): void {
  victim.record.deaths++;
  victim.recallTimer = 0;
  victim.buffs = victim.buffs.filter((b) => b.spec.id === 'dragonSoul');
  const window = BALANCE.assistWindow;
  const recent = [...victim.damagers.entries()].filter(([, t]) => w.time - t <= window).sort((a, b) => b[1] - a[1]);
  let killerChamp: Champion | null = killer instanceof Champion && killer.team !== victim.team ? killer : null;
  if (!killerChamp && recent.length) {
    const c = w.getUnit(recent[0][0]);
    if (c instanceof Champion && c.team !== victim.team) killerChamp = c;
  }
  const assists: Champion[] = [];
  for (const [id] of recent) {
    const c = w.getUnit(id);
    if (c instanceof Champion && c !== killerChamp && c.team !== victim.team) assists.push(c);
  }
  victim.damagers.clear();

  const level = victim.level;
  victim.respawnTimer = Math.min(48, BALANCE.respawnBase + BALANCE.respawnPerLevel * level + Math.max(0, w.minutes - 14) * 1.2);

  let bounty = BALANCE.championKillGold;
  if (victim.killStreak >= 2) bounty += Math.min(500, 100 * (victim.killStreak - 1));
  victim.killStreak = 0;
  let label: string | undefined;
  const killerTeam = (killerChamp?.team ?? (1 - (victim.team as number))) as 0 | 1;
  w.teams[killerTeam].kills++;

  if (killerChamp) {
    if (!w.firstBlood) {
      w.firstBlood = true;
      bounty += BALANCE.firstBloodBonus;
      label = 'İLK KAN!';
    }
    killerChamp.record.kills++;
    killerChamp.killStreak++;
    if (killerChamp.multiKillTimer > 0) killerChamp.multiKill++;
    else killerChamp.multiKill = 1;
    killerChamp.multiKillTimer = 10;
    const mk = killerChamp.multiKill;
    if (mk === 2) label = 'İKİLİ LEŞ!';
    else if (mk === 3) label = 'ÜÇLÜ LEŞ!';
    else if (mk === 4) label = 'DÖRTLÜ LEŞ!';
    else if (mk >= 5) label = 'KATLİAM!';
    else if (!label && killerChamp.killStreak >= 3) label = killerChamp.killStreak >= 7 ? 'DURDURULAMAZ!' : killerChamp.killStreak >= 5 ? 'EFSANEVİ!' : 'ÖFKELİ!';
    grantGold(w, killerChamp, bounty);
    for (const h of killerChamp.hookSources) h.onKill?.(w, killerChamp, victim);
  }
  if (assists.length) {
    const share = (bounty * BALANCE.assistGoldShare) / assists.length;
    for (const a of assists) {
      a.record.assists++;
      grantGold(w, a, Math.max(40, share));
    }
  }
  shareXp(w, victim.pos, victim.team, 120 + 45 * level, killerChamp);

  w.emit({ type: 'kill', killerId: killerChamp?.id ?? killer?.id ?? null, victimId: victim.id, assistIds: assists.map((a) => a.id), gold: Math.round(bounty), label });
  w.sound('death', victim.pos);

  // Takım silindi (tüm düşmanlar ölü)
  const victimTeamAlive = w.champions.some((c) => c.team === victim.team && c.alive);
  if (!victimTeamAlive && w.champions.filter((c) => c.team === victim.team).length >= 2) {
    w.announce('TAKIM SİLİNDİ!', killerTeam, undefined, true);
  }
}

/** Birimler arası "geçen süre" kontrolüne yardımcı. */
export function recentlyInCombat(w: World, u: Unit, sec = 4): boolean {
  return w.time - u.lastDamagedAt < sec || (u instanceof Champion && w.time - u.lastAttackedChampionAt < sec);
}

export { setDestination };
