import { vdist } from '../../core/math';
import type { World } from '../World';
import { Monster } from '../units';
import { inAttackRange } from '../combat';

/** Orman canavarı yapay zekası: saldırana karşılık ver, tasma mesafesini aşınca yuvaya dön. */
export function updateMonsterAI(w: World, m: Monster, dt: number): void {
  if (m.resetting) {
    m.hp = Math.min(m.stats.maxHp, m.hp + m.stats.maxHp * 0.25 * dt);
    if (vdist(m.pos, m.home) < 1 || m.monsterType === 'voidLord') {
      m.resetting = false;
      m.hp = m.stats.maxHp;
      m.order = { type: 'idle' };
      m.removeBuff('monsterReset');
      m.damagers.clear();
    } else if (m.order.type !== 'move') m.order = { type: 'move', dest: { ...m.home } };
    return;
  }

  // Saldırıya uğradıysa saldırgana kilitlen
  if (!m.aggroTargetId && w.time - m.lastDamagedAt < 0.5 && m.lastDamagedById) {
    const atk = w.getUnit(m.lastDamagedById);
    if (atk && atk.alive && atk.kind !== 'tower') aggroCamp(w, m, atk.id);
  }
  if (!m.aggroTargetId) {
    if (m.order.type !== 'idle' && vdist(m.pos, m.home) < 0.8) m.order = { type: 'idle' };
    else if (vdist(m.pos, m.home) >= 0.8 && m.order.type !== 'move') m.order = { type: 'move', dest: { ...m.home } };
    return;
  }

  let t = w.getUnit(m.aggroTargetId);
  // Hedef öldüyse yakındaki başka bir saldırgana geç
  if (!t || !t.alive || !t.targetable) {
    const other = w.unitsInRadius(m.home, m.leash).find((u) => u.kind === 'champion' && u.alive && u.targetable && w.time - (m.damagers.get(u.id) ?? -99) < 4);
    if (other) {
      m.aggroTargetId = other.id;
      t = other;
    } else {
      startReset(w, m);
      return;
    }
  }
  const tooFar = vdist(m.pos, m.home) > m.leash || vdist(t.pos, m.home) > m.leash + 5;
  if (m.monsterType === 'voidLord') {
    if (!inAttackRange(m, t)) {
      m.outOfRangeTimer += dt;
      const alt = w.unitsInRadius(m.pos, m.stats.range + m.radius + 1).find((u) => u.kind === 'champion' && u.alive && u.targetable);
      if (alt) {
        m.aggroTargetId = alt.id;
        m.outOfRangeTimer = 0;
      } else if (m.outOfRangeTimer > 3) startReset(w, m);
    } else m.outOfRangeTimer = 0;
  } else if (tooFar) {
    m.outOfRangeTimer += dt;
    if (m.outOfRangeTimer > 0.6) {
      startReset(w, m);
      return;
    }
  } else m.outOfRangeTimer = 0;
  if (m.order.type !== 'attack' || m.order.targetId !== t.id) m.order = { type: 'attack', targetId: t.id };
}

function aggroCamp(w: World, m: Monster, targetId: number): void {
  for (const u of w.units) {
    if (u instanceof Monster && u.alive && u.campId === m.campId && !u.resetting && !u.aggroTargetId) u.aggroTargetId = targetId;
  }
}

function startReset(w: World, m: Monster): void {
  for (const u of w.units) {
    if (u instanceof Monster && u.alive && u.campId === m.campId) {
      u.aggroTargetId = 0;
      u.resetting = true;
      u.outOfRangeTimer = 0;
      u.order = { type: 'move', dest: { ...u.home } };
      u.addBuff({ id: 'monsterReset', duration: 8, flags: { invulnerable: true }, pct: { moveSpeed: 0.5 } }, u.id);
    }
  }
}
