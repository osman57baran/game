import { type Vec2, vdist, vadd, vscale, vdir, vsub, vlen, vtoward } from '../../core/math';
import type { World } from '../World';
import { Champion } from '../Champion';
import type { Unit } from '../Unit';
import { Minion, Monster, Structure, Ward } from '../units';
import { castAbility, buyItem, canBuy, startRecall, useSummoner, placeWard, smiteDamage, purchaseCost } from '../championSystem';
import { resistMult, inAttackRange } from '../combat';
import { ITEM_BY_ID } from '../../data/items';
import { laneWaypoints, FOUNTAIN, CAMPS, WARD_SPOTS, type LaneId } from '../../data/mapLayout';
import type { AbilityDef } from '../defs';

type Mode = 'lane' | 'jungle' | 'retreat' | 'fight' | 'group' | 'objective' | 'base';

interface Difficulty {
  think: number;
  aggression: number;
  aimError: number;
  lastHitSkill: number;
}

const DIFFICULTY: Record<'easy' | 'normal' | 'hard', Difficulty> = {
  easy: { think: 0.45, aggression: 0.75, aimError: 1.6, lastHitSkill: 0.55 },
  normal: { think: 0.25, aggression: 1.0, aimError: 0.7, lastHitSkill: 0.85 },
  hard: { think: 0.12, aggression: 1.15, aimError: 0.25, lastHitSkill: 1.0 },
};

/** Bir şampiyonun kaba savaş gücü. */
export function championPower(c: Champion): number {
  const s = c.stats;
  const dps = s.ad * s.attackSpeed * (1 + s.crit * 0.75) + s.ap * 0.9 + c.level * 12;
  const ehp = (c.hp + c.totalShield) * (1 + (s.armor + s.mr) / 200);
  return Math.sqrt(dps * ehp);
}

/**
 * 5v5 bot beyni. Koridor, orman, kaçış, savaş, gruplaşma ve hedef kararlarını verir.
 * Yalnızca takımına görünen bilgileri kullanır (sis kurallarına uyar).
 */
export class BotBrain {
  mode: Mode = 'base';
  private think = 0;
  private diff: Difficulty;
  private lastSeen = new Map<number, { pos: Vec2; t: number }>();
  private vel = new Map<number, Vec2>();
  private targetId = 0;
  private wardTimer = 20;
  private stuckTimer = 0;
  private lastPos: Vec2;
  private jungleCampId: string | null = null;
  private fightCommitUntil = 0;
  private shopDone = false;

  constructor(private w: World, readonly c: Champion) {
    this.diff = DIFFICULTY[w.config.difficulty];
    // Takım farkını oyuncu takımına göre ayarla: oyuncunun takım arkadaşları biraz daha az saldırgan
    this.think = w.rng.range(0, this.diff.think);
    this.lastPos = { ...c.pos };
  }

  get lane(): LaneId {
    const p = this.c.position;
    if (p === 'support') return 'bot';
    if (p === 'jungle') return 'mid';
    return p;
  }

  update(dt: number): void {
    const c = this.c;
    // Yetenek puanı harca
    while (c.skillPoints > 0) {
      if (c.canRankUp(3)) c.rankUp(3);
      else {
        let done = false;
        for (const s of c.def.skillOrder) {
          if (c.canRankUp(s)) {
            c.rankUp(s);
            done = true;
            break;
          }
        }
        if (!done) break;
      }
    }
    if (!c.alive) {
      this.mode = 'base';
      this.shop();
      return;
    }
    this.think -= dt;
    if (this.think > 0) return;
    this.think = this.diff.think;
    this.trackEnemies();
    this.decide();
  }

  // ───────────────────────── Algı ─────────────────────────

  private trackEnemies(): void {
    const w = this.w;
    for (const e of w.champions) {
      if (e.team === this.c.team || !e.alive || !w.isVisibleTo(e, this.c.team)) continue;
      const prev = this.lastSeen.get(e.id);
      if (prev && w.time - prev.t > 0.01 && w.time - prev.t < 1) {
        const dtt = w.time - prev.t;
        this.vel.set(e.id, vscale(vsub(e.pos, prev.pos), 1 / dtt));
      } else this.vel.set(e.id, { x: 0, y: 0 });
      this.lastSeen.set(e.id, { pos: { ...e.pos }, t: w.time });
    }
  }

  private visibleEnemyChamps(r: number, from: Vec2 = this.c.pos): Champion[] {
    const w = this.w;
    return w.champions.filter((e) => e.team !== this.c.team && e.alive && e.targetable && w.isVisibleTo(e, this.c.team) && vdist(e.pos, from) <= r);
  }

  private allyChamps(r: number, from: Vec2 = this.c.pos): Champion[] {
    return this.w.champions.filter((a) => a.team === this.c.team && a.alive && vdist(a.pos, from) <= r);
  }

  private predict(u: Unit, travelTime: number): Vec2 {
    const v = this.vel.get(u.id) ?? { x: 0, y: 0 };
    const err = this.diff.aimError;
    const jitter = { x: this.w.rng.range(-err, err), y: this.w.rng.range(-err, err) };
    return vadd(vadd(u.pos, vscale(v, Math.min(1.2, travelTime))), jitter);
  }

  private enemyTowerNear(p: Vec2, extra = 0): Structure | null {
    for (const s of this.w.structures) {
      if (s.team === this.c.team || !s.alive || s.kind !== 'tower') continue;
      if (vdist(s.pos, p) <= s.stats.range + s.radius + 1.2 + extra) return s;
    }
    return null;
  }

  /** Kule altına girmek güvenli mi (kule bir minyona mı odaklı, yeterli dost minyon var mı)? */
  private towerSafe(t: Structure): boolean {
    if (t.invulnerable) return false;
    const target = t.order.type === 'attack' ? this.w.getUnit(t.order.targetId) : undefined;
    const allyMinions = this.w.unitsInRadius(t.pos, t.stats.range + t.radius).filter((u) => u.kind === 'minion' && u.team === this.c.team && u.alive).length;
    if (target && target.kind === 'champion' && target !== this.c && target.team === this.c.team) return allyMinions >= 1 || target.hp > this.c.hp;
    return allyMinions >= 2 && (!target || target.kind === 'minion');
  }

  // ───────────────────────── Karar ─────────────────────────

  private decide(): void {
    const w = this.w;
    const c = this.c;
    const hpPct = c.hp / c.stats.maxHp;
    this.updateStuck();

    // Çeşmede: alışveriş ve iyileşme
    if (w.inFountain(c)) {
      this.shop();
      if (hpPct < 0.9 || (c.stats.maxMana > 0 && c.mana / c.stats.maxMana < 0.6)) {
        this.mode = 'base';
        if (c.order.type !== 'idle') c.order = { type: 'idle' };
        return;
      }
    } else this.shopDone = false;

    this.maybeWard();

    if (c.isRecalling) {
      // Tehlike varsa iptal et
      if (this.visibleEnemyChamps(9).length && hpPct > 0.35) c.recallTimer = 0;
      else return;
    }

    const enemiesNear = this.visibleEnemyChamps(13);
    const alliesNear = this.allyChamps(14);
    const myPower = alliesNear.reduce((s, a) => s + championPower(a), 0);
    let enemyPower = enemiesNear.reduce((s, e) => s + championPower(e), 0);
    const tower = this.enemyTowerNear(c.pos, 2);
    if (tower) enemyPower += 450;
    const ownTowerNear = w.structures.some((s) => s.team === c.team && s.kind === 'tower' && s.alive && vdist(s.pos, c.pos) < 14);
    const advantage = (myPower * this.diff.aggression * (ownTowerNear ? 1.35 : 1)) / Math.max(1, enemyPower);

    // ─ Kaçış ─
    const lowHp = hpPct < 0.28 || (hpPct < 0.45 && enemiesNear.length > 0 && advantage < 0.8);
    if (lowHp && !(w.time < this.fightCommitUntil && this.targetKillable())) {
      this.retreat(enemiesNear);
      return;
    }
    // Eve dönüp alışveriş yapma
    if (this.shouldRecallForGold(hpPct, enemiesNear.length)) {
      if (!startRecall(w, c)) this.moveTo(FOUNTAIN[c.team as 0 | 1]);
      this.mode = 'retreat';
      return;
    }

    // ─ Savaş ─
    const target = this.pickChampionTarget(enemiesNear);
    if (target) {
      const killable = this.estimateBurst(target) >= target.hp * 0.9;
      const underTower = this.enemyTowerNear(target.pos);
      const diveOk = !underTower || (killable && hpPct > 0.5) || this.towerSafe(underTower);
      if ((advantage > 1.05 || killable || w.time < this.fightCommitUntil) && diveOk) {
        this.mode = 'fight';
        this.targetId = target.id;
        if (killable || advantage > 1.4) this.fightCommitUntil = w.time + 2.5;
        this.fight(target);
        return;
      }
      // Zayıfsak geri çekil ama yetenekle dürt
      if (advantage < 0.75 && vdist(target.pos, c.pos) < 9) {
        this.useAbilities(target, false);
        this.kite(target);
        return;
      }
    }
    this.useSupportAbilities();

    // ─ Hedefler ─
    if (this.tryObjective()) return;

    if (c.position === 'jungle' && w.minutes < 16) {
      this.mode = 'jungle';
      if (this.tryGank()) return;
      this.jungle();
      return;
    }
    if (this.shouldGroup()) {
      this.mode = 'group';
      this.laneBehavior(this.groupLane());
      return;
    }
    this.mode = 'lane';
    if (c.position === 'support') {
      const adc = w.champions.find((a) => a.team === c.team && a.position === 'bot' && a.alive && a !== c);
      if (adc && vdist(adc.pos, FOUNTAIN[c.team as 0 | 1]) > 40) {
        this.supportFollow(adc);
        return;
      }
    }
    this.laneBehavior(this.lane);
  }

  private updateStuck(): void {
    const c = this.c;
    if (c.path.length > 0 && vdist(c.pos, this.lastPos) < 0.2 && c.canMove && c.order.type !== 'attack') {
      this.stuckTimer += this.diff.think;
      if (this.stuckTimer > 2) {
        c.stopMoving();
        c.order = { type: 'idle' };
        this.stuckTimer = 0;
      }
    } else this.stuckTimer = 0;
    this.lastPos = { ...c.pos };
  }

  private shouldRecallForGold(hpPct: number, enemies: number): boolean {
    const c = this.c;
    if (enemies > 0 || this.w.time - c.lastDamagedAt < 4) return false;
    const next = this.nextBuildItem();
    if (!next) return false;
    const cost = purchaseCost(c, ITEM_BY_ID[next]).cost;
    if (c.gold >= cost && c.gold > 900 && vdist(c.pos, FOUNTAIN[c.team as 0 | 1]) > 60) return true;
    if (hpPct < 0.45 && c.gold > 600) return true;
    return c.stats.maxMana > 0 && c.mana / c.stats.maxMana < 0.12 && hpPct < 0.7;
  }

  private shouldGroup(): boolean {
    const w = this.w;
    const t = this.c.team as 0 | 1;
    const enemyTowersDown = w.teams[t].towers;
    return w.minutes >= 15 || enemyTowersDown >= 4 || (w.minutes >= 11 && enemyTowersDown >= 2);
  }

  /** Gruplaşma koridoru: düşmanın en zayıf (en çok kulesi düşmüş) koridoru, beraberlikte orta. */
  private groupLane(): LaneId {
    const w = this.w;
    const enemy = 1 - this.c.team;
    let best: LaneId = 'mid';
    let bestScore = -Infinity;
    for (const lane of ['top', 'mid', 'bot'] as LaneId[]) {
      const alive = w.structures.filter((s) => s.team === enemy && s.alive && s.def.lane === lane && s.kind === 'tower').length;
      const inhibDown = w.structures.some((s) => s.team === enemy && s.kind === 'inhibitor' && !s.alive && s.def.lane === lane);
      const score = -alive * 2 + (lane === 'mid' ? 0.5 : 0) + (inhibDown ? -3 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = lane;
      }
    }
    return best;
  }

  // ───────────────────────── Davranışlar ─────────────────────────

  private moveTo(p: Vec2): void {
    const c = this.c;
    if (c.order.type === 'move' && vdist(c.order.dest, p) < 1.5) return;
    c.order = { type: 'move', dest: { ...p } };
  }

  private attack(u: Unit): void {
    const c = this.c;
    if (c.order.type === 'attack' && c.order.targetId === u.id) return;
    c.order = { type: 'attack', targetId: u.id };
  }

  private retreat(enemies: Champion[]): void {
    const w = this.w;
    const c = this.c;
    this.mode = 'retreat';
    const home = FOUNTAIN[c.team as 0 | 1];
    const closest = enemies.sort((a, b) => vdist(a.pos, c.pos) - vdist(b.pos, c.pos))[0];
    if (!closest && w.time - c.lastDamagedAt > 2.5) {
      if (startRecall(w, c)) return;
      if (c.isRecalling) return;
    }
    if (closest) {
      const d = vdist(closest.pos, c.pos);
      const hpPct = c.hp / c.stats.maxHp;
      // Kaçış yetenekleri
      const awayPoint = vtoward(c.pos, home, 8);
      for (let s = 0; s < 4; s++) {
        const a = c.def.abilities[s];
        if (!this.ready(s)) continue;
        if (a.ai.tags.includes('escape') || (a.ai.tags.includes('mobility') && a.targeting !== 'unit')) {
          if (d < 7) {
            if (a.id === 'doruk_w') castAbility(w, c, s, { point: vadd(c.pos, vdir(c.pos, closest.pos)) });
            else castAbility(w, c, s, { point: awayPoint });
            return;
          }
        }
        if ((a.ai.tags.includes('cc') && d <= a.range) || (a.ai.tags.includes('shield') && w.time - c.lastDamagedAt < 1)) {
          this.castAt(s, closest);
        }
      }
      for (const i of [0, 1] as const) {
        const sp = c.summoners[i];
        if (c.summonerCd[i] > 0) continue;
        if (sp === 'flash' && hpPct < 0.18 && d < 5) useSummoner(w, c, i, awayPoint);
        if ((sp === 'heal' || sp === 'barrier') && hpPct < 0.2 && w.time - c.lastDamagedAt < 1) useSummoner(w, c, i);
        if (sp === 'ghost' && hpPct < 0.3 && d < 8) useSummoner(w, c, i);
      }
    }
    this.moveTo(home);
  }

  private kite(target: Champion): void {
    const c = this.c;
    const away = vsub(c.pos, target.pos);
    const l = vlen(away) || 1;
    const p = vadd(c.pos, vscale(away, 4 / l));
    const safe = this.w.nav.nearestWalkable(p, true, 6);
    if (inAttackRange(c, target) && c.attackCd <= 0 && !this.enemyTowerNear(c.pos)) this.attack(target);
    else this.moveTo(safe);
  }

  private pickChampionTarget(enemies: Champion[]): Champion | null {
    const c = this.c;
    let best: Champion | null = null;
    let bestScore = -Infinity;
    for (const e of enemies) {
      const d = vdist(e.pos, c.pos);
      if (d > 12) continue;
      const score = -d * 0.6 - (e.hp / e.stats.maxHp) * 8 - e.hp / 400 + (e.id === this.targetId ? 2 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private targetKillable(): boolean {
    const t = this.w.getUnit(this.targetId);
    return !!t && t.alive && t instanceof Champion && this.estimateBurst(t) >= t.hp;
  }

  /** Hazır yetenekler + birkaç saldırının yaklaşık hasarı. */
  private estimateBurst(t: Champion): number {
    const c = this.c;
    let total = c.stats.ad * 2.5 * resistMult(t.stats.armor * (1 - c.stats.armorPen));
    for (let s = 0; s < 4; s++) {
      if (!this.ready(s)) continue;
      const a = c.def.abilities[s];
      const sc = a.values.dmg;
      if (!sc) continue;
      const r = c.abilityRanks[s];
      let v = sc.base[Math.min(r, sc.base.length) - 1] + (sc.ap ?? 0) * c.stats.ap + (sc.ad ?? 0) * c.stats.ad + (sc.bonusAd ?? 0) * c.bonusAd;
      if (a.id === 'brakk_r') v += (t.stats.maxHp - t.hp) * 0.25;
      if (a.id === 'kael_r') v *= 5;
      total += v * resistMult(t.stats.mr * 0.9);
    }
    for (const i of [0, 1] as const) if (c.summoners[i] === 'ignite' && c.summonerCd[i] <= 0) total += 70 + 22 * c.level;
    return total;
  }

  private ready(slot: number): boolean {
    const c = this.c;
    return c.abilityRanks[slot] > 0 && c.cooldowns[slot] <= 0 && c.mana >= c.abilityCost(slot) && c.canCast && c.castLock <= 0;
  }

  private fight(target: Champion): void {
    const w = this.w;
    const c = this.c;
    this.useAbilities(target, true);
    // Sihirdar büyüleri
    const d = vdist(c.pos, target.pos);
    for (const i of [0, 1] as const) {
      if (c.summonerCd[i] > 0) continue;
      const sp = c.summoners[i];
      if (sp === 'ignite' && d < 6 && target.hp / target.stats.maxHp < 0.4) useSummoner(w, c, i, target.pos, target.id);
      if (sp === 'flash' && target.hp / target.stats.maxHp < 0.12 && d > c.stats.range + 1 && d < c.stats.range + 7 && c.hp / c.stats.maxHp > 0.4) useSummoner(w, c, i, target.pos);
      if ((sp === 'heal' || sp === 'barrier') && c.hp / c.stats.maxHp < 0.25) useSummoner(w, c, i);
      if (sp === 'ghost' && d > 6 && d < 14) useSummoner(w, c, i);
    }
    if (c.order.type !== 'cast') this.attack(target);
  }

  /** Yetenekleri düşman şampiyona karşı kullan. */
  private useAbilities(target: Champion, committed: boolean): void {
    const c = this.c;
    const d = vdist(c.pos, target.pos);
    const order = [3, 0, 1, 2];
    for (const s of order) {
      if (!this.ready(s)) continue;
      const a = c.def.abilities[s];
      const tags = a.ai.tags;
      if (tags.includes('heal') || tags.includes('shield')) {
        if (this.trySupportCast(s, a)) return;
        continue;
      }
      if (tags.includes('buff') && !tags.includes('damage')) {
        if (d < c.stats.range + 4 && committed) this.castAt(s, target);
        continue;
      }
      if (tags.includes('execute')) {
        if (this.estimateBurst(target) >= target.hp * 0.8 || target.hp / target.stats.maxHp < 0.3) {
          if (d <= a.range + 2) this.castAt(s, target);
        }
        continue;
      }
      if (s === 3) {
        const nearTarget = this.visibleEnemyChamps((a.radius ?? 5) + 1, target.pos).length;
        const worth = target.hp / target.stats.maxHp < 0.7 || nearTarget >= 2 || this.estimateBurst(target) > target.hp * 0.7;
        if (!worth) continue;
      }
      const reach = this.abilityReach(a);
      if (tags.includes('mobility') && !tags.includes('damage') && !tags.includes('engage')) {
        // Saf hareketlilik: yalnızca kovalamada kullan
        if (committed && d > c.stats.range + 2 && d < a.range + c.stats.range && !this.enemyTowerNear(target.pos)) this.castAt(s, target);
        continue;
      }
      if (tags.includes('engage') && !committed) continue;
      if (d <= reach) {
        this.castAt(s, target);
        return;
      }
    }
  }

  private abilityReach(a: AbilityDef): number {
    if (a.targeting === 'self') return a.ai.range ?? a.radius ?? 3;
    if (a.ai.range) return a.ai.range;
    return a.range + (a.radius ?? 0) * 0.6;
  }

  private castAt(slot: number, target: Unit): void {
    const c = this.c;
    const a = c.def.abilities[slot];
    if (a.targeting === 'unit') {
      castAbility(this.w, c, slot, { targetId: target.id, point: target.pos });
      return;
    }
    if (a.targeting === 'self') {
      castAbility(this.w, c, slot, {});
      return;
    }
    const travel = a.targeting === 'direction' ? vdist(c.pos, target.pos) / 35 : 0.5;
    const p = this.predict(target, travel);
    castAbility(this.w, c, slot, { point: p, targetId: target.id });
  }

  /** İyileştirme/kalkan yeteneği: yaralı ya da saldırı altındaki müttefiğe. */
  private trySupportCast(s: number, a: AbilityDef): boolean {
    const w = this.w;
    const c = this.c;
    const range = a.targeting === 'self' ? a.radius ?? 0 : a.range;
    const allies = a.targeting === 'self' && a.radius ? this.allyChamps(range) : a.targeting === 'ally' ? this.allyChamps(range + 1) : [c];
    if (a.ai.tags.includes('heal')) {
      const hurt = allies.filter((x) => x.hp / x.stats.maxHp < 0.55);
      const needed = a.targeting === 'self' && a.radius ? hurt.length >= 2 || hurt.some((x) => x.hp / x.stats.maxHp < 0.3) : hurt.length > 0;
      if (needed) {
        const t = hurt.sort((x, y) => x.hp / x.stats.maxHp - y.hp / y.stats.maxHp)[0];
        castAbility(w, c, s, { targetId: t.id, point: t.pos });
        return true;
      }
    } else if (a.ai.tags.includes('shield')) {
      const threatened = allies.filter((x) => w.time - x.lastDamagedAt < 1 && x.hp / x.stats.maxHp < 0.8 && this.visibleEnemyChamps(10, x.pos).length > 0);
      if (threatened.length) {
        const t = threatened.sort((x, y) => x.hp - y.hp)[0];
        castAbility(w, c, s, { targetId: t.id, point: t.pos });
        return true;
      }
    }
    return false;
  }

  private useSupportAbilities(): void {
    const c = this.c;
    for (let s = 0; s < 4; s++) {
      if (!this.ready(s)) continue;
      const a = c.def.abilities[s];
      if (a.ai.tags.includes('heal') || a.ai.tags.includes('shield')) if (this.trySupportCast(s, a)) return;
    }
  }

  /** Koridor davranışı: dalganın arkasında dur, son vuruş yap, güvenliyse yapıya saldır. */
  private laneBehavior(lane: LaneId): void {
    const w = this.w;
    const c = this.c;
    const team = c.team as 0 | 1;
    const wps = laneWaypoints(team, lane);
    const enemyNexus = wps[wps.length - 1];

    // Dost minyon dalgasının önü
    let front: Unit | null = null;
    let frontD = Infinity;
    for (const u of w.units) {
      if (u.kind !== 'minion' || u.team !== team || !u.alive || (u as Minion).lane !== lane) continue;
      const d = vdist(u.pos, enemyNexus);
      if (d < frontD) {
        frontD = d;
        front = u;
      }
    }

    // Son vuruş / farm
    const minion = this.pickFarmTarget();
    if (minion) {
      const tower = this.enemyTowerNear(minion.pos);
      if (!tower || this.towerSafe(tower)) {
        this.attack(minion);
        this.farmWithAbilities(minion);
        return;
      }
    }

    // Düşman yapıya saldır (güvenliyse)
    const structure = this.nearestAttackableStructure(14);
    if (structure) {
      const isTower = structure.kind === 'tower';
      if (!isTower || this.towerSafe(structure)) {
        this.attack(structure);
        return;
      }
    }

    // Düşman koruması (ward) varsa yok et
    const ward = w.units.find((u) => u.kind === 'ward' && u.alive && u.team !== team && w.isVisibleTo(u, team) && vdist(u.pos, c.pos) < 8) as Ward | undefined;
    if (ward) {
      this.attack(ward);
      return;
    }

    // Konum: dalga önünün biraz gerisi, yoksa en öndeki dost kule
    let anchor: Vec2;
    if (front) {
      const back = vdir(front.pos, FOUNTAIN[team]);
      anchor = vadd(front.pos, vscale(back, c.isMelee ? 1.5 : 4));
    } else {
      anchor = this.outermostOwnTowerPos(lane) ?? wps[0];
      anchor = vadd(anchor, vscale(vdir(anchor, FOUNTAIN[team]), 3));
    }
    const tower = this.enemyTowerNear(anchor);
    if (tower && !this.towerSafe(tower)) {
      // Kule menzilinin dışında bekle
      const out = vadd(tower.pos, vscale(vdir(tower.pos, FOUNTAIN[team]), tower.stats.range + tower.radius + 3));
      anchor = w.nav.nearestWalkable(out, true, 8);
    }
    if (vdist(c.pos, anchor) > 2.5) this.moveTo(anchor);
    else if (c.order.type === 'move') c.order = { type: 'idle' };
  }

  private outermostOwnTowerPos(lane: LaneId): Vec2 | null {
    const alive = this.w.structures.filter((s) => s.team === this.c.team && s.alive && s.kind === 'tower' && s.def.lane === lane).sort((a, b) => a.def.tier - b.def.tier);
    return alive.length ? alive[0].pos : null;
  }

  private nearestAttackableStructure(r: number): Structure | null {
    let best: Structure | null = null;
    let bd = Infinity;
    for (const s of this.w.structures) {
      if (s.team === this.c.team || !s.alive || s.invulnerable) continue;
      const d = vdist(s.pos, this.c.pos);
      if (d < r && d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  private pickFarmTarget(): Unit | null {
    const w = this.w;
    const c = this.c;
    const near = w.unitsInRadius(c.pos, c.stats.range + 7).filter((u) => u.kind === 'minion' && w.canTarget(c, u));
    if (!near.length) return null;
    const myHit = c.stats.ad * this.diff.lastHitSkill;
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const m of near) {
      const hit = myHit * resistMult(m.stats.armor);
      const lastHittable = m.hp <= hit * 1.05;
      const score = (lastHittable ? -1000 : 0) + m.hp + vdist(m.pos, c.pos) * 10;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    // Rakip şampiyon yokken dalgayı it; varsa yalnızca son vuruş
    const enemyChampsNear = this.visibleEnemyChamps(12).length > 0;
    if (best && enemyChampsNear && best.hp > myHit * resistMult(best.stats.armor) * 1.6) {
      // Son vuruş için bekle: yakın dur
      return null;
    }
    return best;
  }

  private farmWithAbilities(target: Unit): void {
    const c = this.c;
    if (c.stats.maxMana > 0 && c.mana / c.stats.maxMana < 0.55) return;
    if (this.w.minutes < 2 && c.position !== 'jungle') return;
    for (let s = 0; s < 3; s++) {
      if (!this.ready(s)) continue;
      const a = c.def.abilities[s];
      if (!a.ai.tags.includes('farm')) continue;
      const reach = this.abilityReach(a);
      if (vdist(c.pos, target.pos) > reach) continue;
      const cluster = this.w.unitsInRadius(target.pos, 4).filter((u) => (u.kind === 'minion' || u.kind === 'monster') && u.team !== c.team && u.alive).length;
      if (cluster >= 3 || target.kind === 'monster') {
        this.castAt(s, target);
        return;
      }
    }
  }

  private supportFollow(adc: Champion): void {
    const c = this.c;
    const team = c.team as 0 | 1;
    // ADC'nin biraz arkasında ve yanında dur
    const back = vdir(adc.pos, FOUNTAIN[team]);
    const p = this.w.nav.nearestWalkable(vadd(adc.pos, vscale(back, 2.5)), true, 6);
    const enemy = this.visibleEnemyChamps(c.stats.range + 1.5)[0];
    if (enemy && !this.enemyTowerNear(enemy.pos)) {
      this.attack(enemy);
      this.useAbilities(enemy, false);
      return;
    }
    if (vdist(c.pos, p) > 3) this.moveTo(p);
    else if (c.order.type === 'move') c.order = { type: 'idle' };
  }

  // ───────────────────────── Orman ─────────────────────────

  private jungle(): void {
    const w = this.w;
    const c = this.c;
    // Saldırıya uğrayan canavar varsa ona devam et
    const monsters = w.unitsInRadius(c.pos, 12).filter((u) => u instanceof Monster && u.alive && !(u as Monster).resetting && w.isVisibleTo(u, c.team)) as Monster[];
    const epic = monsters.filter((m) => m.isEpic);
    const camp = monsters.filter((m) => !m.isEpic);
    const list = camp.length ? camp : this.jungleCampId === 'dragon' || this.jungleCampId === 'baron' ? epic : [];
    if (list.length) {
      list.sort((a, b) => b.stats.maxHp - a.stats.maxHp || vdist(a.pos, c.pos) - vdist(b.pos, c.pos));
      const t = list.find((m) => m.aggroTargetId === c.id) ?? list[0];
      this.attack(t);
      this.farmWithAbilities(t);
      this.useJungleAbilities(t);
      // Çarp
      for (const i of [0, 1] as const) {
        if (c.summoners[i] === 'smite' && c.summonerCd[i] <= 0 && (t.stats.maxHp > 1500 || c.hp / c.stats.maxHp < 0.4) && t.hp <= smiteDamage(c) && vdist(t.pos, c.pos) < 6) {
          useSummoner(w, c, i, t.pos, t.id);
        }
      }
      return;
    }
    // Sonraki kamp
    const campDef = this.nextCamp();
    if (!campDef) {
      this.laneBehavior(this.lane);
      return;
    }
    this.jungleCampId = campDef.id;
    if (vdist(c.pos, campDef.pos) > 4) this.moveTo(campDef.pos);
  }

  private useJungleAbilities(t: Unit): void {
    const c = this.c;
    if (c.stats.maxMana > 0 && c.mana / c.stats.maxMana < 0.3) return;
    for (let s = 0; s < 3; s++) {
      if (!this.ready(s)) continue;
      const a = c.def.abilities[s];
      if (a.ai.tags.includes('buff') && !a.ai.tags.includes('escape')) this.castAt(s, t);
      else if (a.ai.tags.includes('heal') && a.targeting === 'self' && c.hp / c.stats.maxHp < 0.6) this.castAt(s, t);
    }
  }

  private nextCamp() {
    const w = this.w;
    const c = this.c;
    const team = c.team;
    let best = null as (typeof CAMPS)[number] | null;
    let bestScore = Infinity;
    for (const st of w.spawner.camps) {
      const def = st.def;
      if (def.kind === 'dragon' || def.kind === 'baron') continue;
      let score = vdist(def.pos, c.pos);
      if (st.alive === 0) {
        // Yakında doğacaksa orada bekle
        const wait = st.respawnAt - w.time - score / c.stats.moveSpeed;
        if (wait > 12 && (def.side !== team || wait > 60)) continue;
        score += Math.max(0, wait) * 6 + 10;
      }
      if (def.side !== team) score += w.minutes < 6 ? 400 : 35;
      // Düşman ormanında görünen düşman varsa gitme
      if (def.side !== team && this.visibleEnemyChamps(15, def.pos).length) continue;
      if (score < bestScore) {
        bestScore = score;
        best = def;
      }
    }
    return best;
  }

  private tryGank(): boolean {
    const w = this.w;
    const c = this.c;
    if (c.level < 3 || c.hp / c.stats.maxHp < 0.55) return false;
    const targets = w.champions.filter((e) => e.team !== c.team && e.alive && w.isVisibleTo(e, c.team) && vdist(e.pos, c.pos) < 45 && !this.enemyTowerNear(e.pos, 3));
    for (const e of targets) {
      const allies = this.allyChamps(14, e.pos).filter((a) => a !== c).length;
      const enemies = this.visibleEnemyChamps(14, e.pos).length;
      if (allies >= 1 && enemies <= allies + 1 && e.hp / e.stats.maxHp < 0.8) {
        this.targetId = e.id;
        this.moveTo(e.pos);
        return true;
      }
    }
    return false;
  }

  // ───────────────────────── Destansı hedefler ─────────────────────────

  private tryObjective(): boolean {
    const w = this.w;
    const c = this.c;
    const team = c.team as 0 | 1;
    const deadEnemies = w.champions.filter((e) => e.team !== team && !e.alive).length;
    const aliveAllies = w.champions.filter((a) => a.team === team && a.alive);
    for (const id of ['dragon', 'baron'] as const) {
      const st = w.spawner.campState(id);
      if (!st || st.alive === 0) continue;
      const pos = st.def.pos;
      const nearAllies = aliveAllies.filter((a) => vdist(a.pos, pos) < 30).length;
      const enemiesThere = this.visibleEnemyChamps(20, pos).length;
      let go = false;
      if (id === 'dragon') {
        go = (c.position === 'jungle' && c.level >= 6 && enemiesThere === 0 && (nearAllies >= 2 || deadEnemies >= 2)) || (deadEnemies >= 2 && nearAllies >= 2 && vdist(c.pos, pos) < 45);
      } else {
        go = w.minutes >= 12 && deadEnemies >= 2 && aliveAllies.length >= 4 && enemiesThere === 0 && vdist(c.pos, pos) < 70;
      }
      if (!go) continue;
      this.mode = 'objective';
      this.jungleCampId = id;
      const monster = w.unitsInRadius(pos, 6).find((u) => u instanceof Monster && u.alive) as Monster | undefined;
      if (monster && vdist(c.pos, monster.pos) < 14) {
        this.attack(monster);
        for (const i of [0, 1] as const) {
          if (c.summoners[i] === 'smite' && c.summonerCd[i] <= 0 && monster.hp <= smiteDamage(c) && vdist(monster.pos, c.pos) < 6) useSummoner(w, c, i, monster.pos, monster.id);
        }
        this.useJungleAbilities(monster);
        if (c.hp / c.stats.maxHp > 0.5) this.farmWithAbilities(monster);
      } else this.moveTo(pos);
      return true;
    }
    return false;
  }

  private maybeWard(): void {
    const w = this.w;
    const c = this.c;
    this.wardTimer -= this.diff.think;
    if (this.wardTimer > 0 || c.wardCharges <= 0) return;
    if (c.position !== 'support' && c.position !== 'jungle' && w.rng.next() < 0.6) {
      this.wardTimer = 20;
      return;
    }
    const spot = WARD_SPOTS.filter((p) => vdist(p, c.pos) < 9).find((p) => !w.units.some((u) => u.kind === 'ward' && u.alive && u.team === c.team && vdist(u.pos, p) < 8));
    if (spot) {
      placeWard(w, c, spot);
      this.wardTimer = 25;
    } else this.wardTimer = 3;
  }

  // ───────────────────────── Alışveriş ─────────────────────────

  private nextBuildItem(): string | null {
    const c = this.c;
    for (const id of c.def.build) {
      const item = ITEM_BY_ID[id];
      if (!item) continue;
      if (c.items.some((it) => it?.id === id)) continue;
      return id;
    }
    return null;
  }

  shop(): void {
    const w = this.w;
    const c = this.c;
    if (!w.canShop(c) || this.shopDone) return;
    for (let guard = 0; guard < 12; guard++) {
      const target = this.nextBuildItem();
      if (!target) break;
      if (canBuy(w, c, target) === 'ok') {
        buyItem(w, c, target);
        continue;
      }
      // Bileşen satın al
      const comp = this.affordableComponent(target);
      if (comp && canBuy(w, c, comp) === 'ok') {
        buyItem(w, c, comp);
        continue;
      }
      break;
    }
    if (c.alive) this.shopDone = true;
  }

  /** Hedef eşyanın sahip olunmayan, alınabilir en pahalı bileşeni. */
  private affordableComponent(id: string): string | null {
    const c = this.c;
    const item = ITEM_BY_ID[id];
    const owned = c.items.map((x) => x?.id);
    const freeSlots = c.items.filter((x) => !x).length;
    let best: string | null = null;
    let bestCost = -1;
    const visit = (itId: string, depth: number) => {
      const it = ITEM_BY_ID[itId];
      if (!it) return;
      for (const sub of it.from ?? []) {
        if (owned.includes(sub)) continue;
        const subItem = ITEM_BY_ID[sub];
        const cost = purchaseCost(c, subItem).cost;
        if (cost <= c.gold && cost > bestCost && (freeSlots > 1 || (subItem.from?.some((x) => owned.includes(x)) ?? false))) {
          best = sub;
          bestCost = cost;
        }
        if (depth < 2) visit(sub, depth + 1);
      }
    };
    visit(item.id, 0);
    return best;
  }
}
