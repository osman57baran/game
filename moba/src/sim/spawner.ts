import { dhypot } from '../core/dmath';
import type { World } from './World';
import { Minion, Monster, Structure, type MinionType } from './units';
import type { Champion } from './Champion';
import { CAMPS, STRUCTURES, LANES, laneWaypoints, type LaneId, type CampDef } from '../data/mapLayout';
import { BALANCE, CAMP_CONTENTS, CAMP_RESPAWN, EPIC_TEAM_GOLD, INHIBITOR_STATS, NEXUS_STATS, minionStats, towerStats } from '../data/balance';
import { grantGold, grantXp } from './combat';
import { vdist } from '../core/math';

interface CampState {
  def: CampDef;
  respawnAt: number;
  alive: number;
  everSpawned: boolean;
}

export class Spawner {
  waveTimer = BALANCE.firstWaveAt;
  waveCount = 0;
  camps: CampState[];
  constructor(private w: World) {
    this.camps = CAMPS.map((def) => ({
      def,
      respawnAt: def.kind === 'dragon' ? BALANCE.dragonSpawnAt : def.kind === 'baron' ? BALANCE.baronSpawnAt : BALANCE.campSpawnAt,
      alive: 0,
      everSpawned: false,
    }));
  }

  spawnStructures(): void {
    const w = this.w;
    for (const def of STRUCTURES) {
      let s: Structure;
      if (def.kind === 'tower') s = new Structure(def, towerStats(def.tier), 1.6);
      else if (def.kind === 'inhibitor') s = new Structure(def, INHIBITOR_STATS, 2.0);
      else s = new Structure(def, NEXUS_STATS, 3.2);
      w.addUnit(s);
      w.structures.push(s);
      w.nav.setCircleBlocked({ x: def.pos.x, y: def.pos.y, r: s.radius + 0.3 }, true);
    }
    refreshProtection(w);
  }

  update(dt: number): void {
    const w = this.w;
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.waveTimer += BALANCE.waveInterval;
      this.spawnWave();
    }
    for (const c of this.camps) {
      if (c.alive === 0 && w.time >= c.respawnAt && c.respawnAt >= 0) this.spawnCamp(c);
    }
    // Mühür taşlarının yeniden doğuşu
    for (const s of w.structures) {
      if (s.kind === 'inhibitor' && !s.alive) {
        s.respawnTimer -= dt;
        if (s.respawnTimer <= 0) {
          s.alive = true;
          s.hp = s.stats.maxHp;
          s.deathTime = -1;
          w.nav.setCircleBlocked({ x: s.pos.x, y: s.pos.y, r: s.radius + 0.3 }, true);
          w.announce('Mühür Taşı yeniden doğdu', s.team);
          refreshProtection(w);
        }
      }
    }
  }

  private spawnWave(): void {
    const w = this.w;
    this.waveCount++;
    const minutes = w.minutes;
    const siegeEvery = minutes >= 12 ? 2 : 3;
    const hasSiege = this.waveCount % siegeEvery === 0;
    for (const team of [0, 1] as const) {
      for (const lane of LANES) {
        const wps = laneWaypoints(team, lane);
        const enemyInhibDown = w.structures.some((s) => s.kind === 'inhibitor' && s.team !== team && !s.alive && laneOfStructure(s) === lane);
        const types: MinionType[] = ['melee', 'melee', 'melee'];
        if (enemyInhibDown) types.unshift('super');
        if (hasSiege) types.push('siege');
        types.push('caster', 'caster', 'caster');
        types.forEach((t, i) => {
          const start = wps[0];
          const next = wps[1];
          const dx = next.x - start.x;
          const dy = next.y - start.y;
          const l = dhypot(dx, dy) || 1;
          // Sırayla arkaya diz
          const back = i * 1.4;
          const side = ((i % 2) - 0.5) * 1.2;
          const pos = { x: start.x - (dx / l) * back + (-dy / l) * side, y: start.y - (dy / l) * back + (dx / l) * side };
          const safe = w.nav.nearestWalkable(pos, true, 10);
          const m = new Minion(team, lane, t, safe, wps, minionStats(t, minutes));
          // Hiçlik Lordu kutsaması: minyonlar güçlenir
          if (w.champions.some((c) => c.team === team && c.alive && c.getBuff('voidBlessing'))) {
            m.addBuff({ id: 'voidEmpower', duration: 60, pct: { ad: 0.5, maxHp: 0.3, moveSpeed: 0.1 }, flat: { armor: 30, mr: 30 }, color: '#b07aff' }, 0);
            m.recomputeStats();
            m.hp = m.stats.maxHp;
          }
          w.addUnit(m);
        });
      }
    }
    if (this.waveCount === 1) w.announce('Minyonlar doğdu!', 2, 'Vadi savaşı başladı');
  }

  private spawnCamp(c: CampState): void {
    const w = this.w;
    const contents = CAMP_CONTENTS[c.def.kind];
    c.alive = contents.length;
    for (const spec of contents) {
      const pos = { x: c.def.pos.x + spec.offset.x, y: c.def.pos.y + spec.offset.y };
      const minutes = w.minutes;
      const growth = 1 + Math.max(0, minutes - 1) * (c.def.kind === 'baron' || c.def.kind === 'dragon' ? 0.045 : 0.06);
      const stats = { ...spec.stats, maxHp: (spec.stats.maxHp ?? 100) * growth, ad: (spec.stats.ad ?? 10) * (1 + minutes * 0.03) };
      const m = new Monster(c.def.id, c.def.kind, spec.type, spec.name, pos, spec.radius, stats, spec.gold, spec.xp * (1 + minutes * 0.02));
      if (spec.type === 'voidLord' || spec.type === 'dragon') m.leash = 14;
      if (spec.type === 'voidLord') m.addBuff({ id: 'anchored', duration: 1e9, flags: { root: true, unstoppable: true }, debuff: false }, m.id);
      w.addUnit(m);
    }
    if (c.def.kind === 'dragon') w.announce('Kor Ejderi uyandı!', 2, 'Nehrin güneyinde');
    if (c.def.kind === 'baron') w.announce('Hiçlik Lordu yükseldi!', 2, 'Nehrin kuzeyinde');
    c.everSpawned = true;
  }

  onCampMemberDied(campId: string): void {
    const c = this.camps.find((x) => x.def.id === campId);
    if (!c) return;
    c.alive = Math.max(0, c.alive - 1);
    if (c.alive === 0) c.respawnAt = this.w.time + CAMP_RESPAWN[c.def.kind];
  }

  campState(id: string): CampState | undefined {
    return this.camps.find((c) => c.def.id === id);
  }
}

export function laneOfStructure(s: Structure): LaneId | 'base' {
  return s.def.lane;
}

/** Yapıların korunma durumunu güncelle (önceki kademe yıkılmadan sonraki hasar almaz). */
export function refreshProtection(w: World): void {
  for (const s of w.structures) {
    const team = s.team;
    const same = w.structures.filter((o) => o.team === team);
    const d = s.def;
    let prot = false;
    if (s.kind === 'tower' && d.tier <= 3) {
      if (d.tier > 1) prot = same.some((o) => o.kind === 'tower' && o.def.lane === d.lane && o.def.tier === d.tier - 1 && o.alive);
    } else if (s.kind === 'inhibitor') {
      prot = same.some((o) => o.kind === 'tower' && o.def.lane === d.lane && o.def.tier === 3 && o.alive);
    } else if (s.kind === 'tower' && d.tier === 4) {
      prot = !same.some((o) => o.kind === 'inhibitor' && !o.alive);
    } else if (s.kind === 'nexus') {
      prot = same.some((o) => o.kind === 'tower' && o.def.tier === 4 && o.alive);
    }
    s.protected_ = prot;
  }
}

export function onStructureDestroyed(w: World, s: Structure, killer: Champion | null): void {
  const enemy = (1 - s.team) as 0 | 1;
  w.nav.setCircleBlocked({ x: s.pos.x, y: s.pos.y, r: s.radius + 0.3 }, false);
  w.fx({ kind: 'burst', pos: { ...s.pos }, radius: 6, color: s.team === 0 ? '#7fd3ff' : '#ff8a7a', duration: 1.5 });
  w.sound('explode', s.pos);
  if (s.kind === 'nexus') {
    w.announce(s.team === 0 ? 'Şafak Kristali parçalandı!' : 'Gece Kristali parçalandı!', enemy, undefined, true);
    w.endGame(enemy);
    return;
  }
  for (const c of w.champions) {
    if (c.team !== enemy) continue;
    if (s.kind === 'tower') grantGold(w, c, BALANCE.towerGoldTeam);
    else grantGold(w, c, BALANCE.inhibitorGoldTeam);
  }
  if (s.kind === 'tower') {
    w.teams[enemy].towers++;
    if (killer && killer.team === enemy) {
      grantGold(w, killer, BALANCE.towerGoldKiller);
      killer.record.towers++;
    }
    w.announce(s.team === 0 ? 'Şafak kulesi yıkıldı' : 'Gece kulesi yıkıldı', enemy, killer ? `${killer.name} tarafından` : undefined);
  } else if (s.kind === 'inhibitor') {
    w.teams[enemy].inhibitors++;
    s.respawnTimer = BALANCE.inhibitorRespawn;
    w.announce(s.team === 0 ? 'Şafak Mühür Taşı kırıldı!' : 'Gece Mühür Taşı kırıldı!', enemy, 'Dev golemler yolda', true);
  }
  refreshProtection(w);
}

export function onMonsterKilled(w: World, m: Monster, killer: Champion | null): void {
  w.spawner.onCampMemberDied(m.campId);
  if (!killer) return;
  grantGold(w, killer, m.bounty);
  grantXp(w, killer, m.xpValue);
  if (m.monsterType !== 'dragon' && m.monsterType !== 'voidLord') killer.record.cs++;
  const team = killer.team as 0 | 1;
  switch (m.monsterType) {
    case 'sageGolem':
      killer.addBuff({ id: 'sageBuff', name: 'Bilgelik Mührü', duration: 100, flat: { abilityHaste: 15, manaRegen: 4 }, color: '#5fb6ff', icon: '◆' }, m.id);
      break;
    case 'emberWolf':
      killer.addBuff({ id: 'emberBuff', name: 'Kor Mührü', duration: 100, flat: { hpRegen: 3 }, color: '#ff6a3a', icon: '♦' }, m.id);
      break;
    case 'dragon': {
      w.teams[team].dragons++;
      const n = w.teams[team].dragons;
      for (const c of w.champions) {
        if (c.team !== team) continue;
        grantGold(w, c, EPIC_TEAM_GOLD.dragon);
        if (n >= 4) c.addBuff({ id: 'dragonSoul', name: 'Ejder Ruhu', duration: 99999, flat: { hpRegen: 6 }, pct: { maxHp: 0.08 }, color: '#ff8c2a', icon: '✦' }, m.id);
      }
      w.announce(team === 0 ? 'Şafak Düzeni Kor Ejderi\'ni avladı!' : 'Gece Lejyonu Kor Ejderi\'ni avladı!', team, n >= 4 ? 'EJDER RUHU kazanıldı!' : `Takım hasarı +%${Math.round(BALANCE.dragonTeamBonus * 100 * n)}`, true);
      break;
    }
    case 'voidLord': {
      w.teams[team].barons++;
      for (const c of w.champions) {
        if (c.team !== team) continue;
        grantGold(w, c, EPIC_TEAM_GOLD.voidLord);
        if (c.alive) c.addBuff({ id: 'voidBlessing', name: 'Hiçlik Kutsaması', duration: BALANCE.baronDuration, flat: { ad: 30, ap: 50 }, color: '#b07aff', icon: '✺' }, m.id);
      }
      // Sahadaki minyonları güçlendir
      for (const u of w.units) {
        if (u.kind === 'minion' && u.team === team && u.alive) {
          u.addBuff({ id: 'voidEmpower', duration: 60, pct: { ad: 0.5, moveSpeed: 0.1 }, flat: { armor: 30, mr: 30 }, color: '#b07aff' }, 0);
        }
      }
      w.announce(team === 0 ? 'Şafak Düzeni Hiçlik Lordu\'nu yendi!' : 'Gece Lejyonu Hiçlik Lordu\'nu yendi!', team, 'Kutsama: minyonlar güçlendi', true);
      break;
    }
  }
}

/** Haritadaki yapıların takım ve kuleye göre sayısı. */
export function aliveTowers(w: World, team: 0 | 1): number {
  return w.structures.filter((s) => s.team === team && s.kind === 'tower' && s.alive).length;
}

export function nearestEnemyStructureOnLane(w: World, team: 0 | 1, lane: LaneId, from: { x: number; y: number }): Structure | null {
  let best: Structure | null = null;
  let bd = Infinity;
  for (const s of w.structures) {
    if (s.team === team || !s.alive) continue;
    if (s.def.lane !== lane && s.def.lane !== 'base') continue;
    const d = vdist(s.pos, from);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
