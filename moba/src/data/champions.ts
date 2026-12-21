/**
 * KRİSTAL VADİSİ şampiyonları — "Uyanmışlar".
 * Her şampiyon: pasif + 3 temel yetenek + 1 nihai yetenek.
 * Değerler `values` içinde tanımlıdır; açıklamadaki {anahtar} alanları arayüzde otomatik doldurulur.
 */
import type { ChampionDef } from '../sim/defs';
import type { Champion } from '../sim/Champion';
import type { Unit } from '../sim/Unit';
import { vadd, vscale, vdist, vdir, vtoward, vfromAngle, vangle } from '../core/math';
import {
  dmg,
  heal,
  shield,
  stun,
  root,
  slow,
  knockup,
  pull,
  dash,
  blink,
  skillshot,
  delayedArea,
  persistentZone,
  enemiesIn,
  enemiesInCone,
  alliesIn,
  empowerNextAttack,
} from '../sim/kit';
import { dealDamage } from '../sim/combat';

const isSlowed = (u: Unit) => u.buffs.some((b) => (b.spec.flags?.slow ?? 0) > 0);

// ═══════════════════════════════ TARYN ═══════════════════════════════
const taryn: ChampionDef = {
  id: 'taryn',
  name: 'Taryn',
  title: 'Kor Büyücüsü',
  role: 'mage',
  positions: ['mid'],
  difficulty: 2,
  lore: 'Güneş Akademisi\'nin yasak arşivlerinde, Kalp Kristali\'nden kopmuş bir kıvılcımı yutan genç bir öğrenci. Artık damarlarında ateş akıyor ve bu ateş ya onu ya da düşmanlarını tüketecek.',
  quote: '"Küllerden doğmadım. Küllerin kendisiyim."',
  ranged: true,
  projectileSpeed: 42,
  base: { maxHp: 560, maxMana: 420, ad: 52, ap: 0, armor: 22, mr: 30, attackSpeed: 0.65, moveSpeed: 6.8, range: 7.5, manaRegen: 2.2 },
  growth: { maxHp: 88, maxMana: 45, ad: 3, armor: 4, mr: 1.3, attackSpeed: 0.02, hpRegen: 0.1, manaRegen: 0.12 },
  passive: {
    name: 'Yanan Ruh',
    icon: '🔥',
    desc: 'Taryn\'in yetenekleri hedefleri 3 saniye boyunca yakar ve saniyede 6 (+seviye başına 2) (+%5 YG) büyü hasarı verir.',
    onDealDamage: (w, c, t, _a, _type, isAbility) => {
      if (!isAbility || t.isStructure || t.kind === 'ward') return;
      const id = c.id;
      t.addBuff(
        {
          id: 'tarynBurn',
          duration: 3,
          debuff: true,
          tickInterval: 1,
          color: '#ff7a2a',
          onTick: (o) => {
            const src = w.getUnit(id) as Champion | undefined;
            dealDamage(w, src ?? null, o, 6 + 2 * (src?.level ?? 1) + 0.05 * (src?.stats.ap ?? 0), 'magic', { noHooks: true, noVamp: true });
          },
        },
        c.id,
      );
    },
  },
  abilities: [
    {
      id: 'taryn_q',
      name: 'Alev Topu',
      icon: '☄️',
      color: '#ff8a3a',
      desc: 'Bir alev topu fırlatır; ilk vurduğu düşmana {dmg} büyü hasarı verir ve patlayarak yakındakilere bunun yarısını verir.',
      targeting: 'direction',
      range: 13,
      width: 0.9,
      cooldown: [6, 5.5, 5, 4.5],
      cost: [50, 55, 60, 65],
      values: { dmg: { base: [80, 125, 170, 215], ap: 0.7 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        skillshot(w, c, {
          dir,
          speed: 34,
          range: 13,
          width: 0.9,
          visual: { color: '#ff8a3a', size: 0.7, style: 'fire', trail: true },
          onHit: (u, p) => {
            dmg(w, c, u, d);
            w.fx({ kind: 'burst', pos: { ...p.pos }, radius: 2.5, color: '#ff8a3a' });
            for (const o of enemiesIn(w, c.team, p.pos, 2.5)) if (o !== u) dmg(w, c, o, d * 0.5);
          },
        });
      },
    },
    {
      id: 'taryn_w',
      name: 'Ateş Sütunu',
      icon: '🌋',
      color: '#ff5a2a',
      desc: 'Hedef alanda kısa bir gecikmeden sonra ateş sütunu yükselir; düşmanlara {dmg} büyü hasarı verir ve 1 saniye sersemletir.',
      targeting: 'point',
      range: 11,
      radius: 3.2,
      cooldown: [12, 11, 10, 9],
      cost: [70, 75, 80, 85],
      values: { dmg: { base: [70, 115, 160, 205], ap: 0.6 } },
      ai: { tags: ['damage', 'cc', 'aoe'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        delayedArea(w, c, {
          pos: point,
          radius: 3.2,
          delay: 0.7,
          style: 'fire',
          color: '#ff5a2a',
          onHit: (u) => {
            dmg(w, c, u, d);
            stun(w, c, u, 1);
          },
          onTrigger: (z) => w.fx({ kind: 'pillar', pos: { ...z.pos }, radius: 3.2, color: '#ff6a2a', duration: 0.8 }),
        });
      },
    },
    {
      id: 'taryn_e',
      name: 'Kıvılcım Adımı',
      icon: '✨',
      color: '#ffb04a',
      desc: 'Hedef noktaya ışınlanır ve geride bıraktığı yerde patlayarak {dmg} büyü hasarı verir.',
      targeting: 'point',
      range: 7,
      cooldown: [16, 14.5, 13, 11.5],
      cost: [60, 60, 60, 60],
      values: { dmg: { base: [40, 65, 90, 115], ap: 0.3 } },
      ai: { tags: ['mobility', 'escape'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const from = { ...c.pos };
        blink(w, c, point, '#ffb04a');
        w.fx({ kind: 'burst', pos: from, radius: 2.5, color: '#ffb04a' });
        for (const u of enemiesIn(w, c.team, from, 2.5)) dmg(w, c, u, v('dmg'));
      },
    },
    {
      id: 'taryn_r',
      name: 'Göktaşı',
      icon: '🌠',
      color: '#ff3a1a',
      desc: 'Gökten dev bir göktaşı çağırır. Çarpma bölgesindeki düşmanlar {dmg} büyü hasarı alır; alan 3 saniye yanarak saniyede {burn} hasar verir ve %30 yavaşlatır.',
      targeting: 'point',
      range: 18,
      radius: 5.5,
      cooldown: [90, 75, 60],
      cost: [100, 100, 100],
      values: { dmg: { base: [250, 375, 500], ap: 0.9 }, burn: { base: [30, 50, 70], ap: 0.1 } },
      ai: { tags: ['damage', 'aoe'], minEnemies: 1 },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        const b = v('burn');
        delayedArea(w, c, {
          pos: point,
          radius: 5.5,
          delay: 1.1,
          style: 'fire',
          color: '#ff3a1a',
          onHit: (u) => dmg(w, c, u, d),
          onTrigger: (z) => {
            w.fx({ kind: 'pillar', pos: { ...z.pos }, radius: 5.5, color: '#ff3a1a', duration: 1 });
            persistentZone(w, c, {
              pos: z.pos,
              radius: 5.5,
              duration: 3,
              interval: 0.5,
              style: 'fire',
              color: '#ff5a1a',
              onTick: (zz) => {
                for (const u of enemiesIn(w, c.team, zz.pos, zz.radius)) {
                  dealDamage(w, c, u, b / 2, 'magic', { noHooks: true });
                  slow(w, c, u, 0.3, 0.6, 'meteor');
                }
              },
            });
          },
        });
      },
    },
  ],
  model: { body: 'robed', primary: '#7a2a1a', secondary: '#e0a040', accent: '#ff7a2a', weapon: 'staff', head: 'hair' },
  build: ['bootsSorc', 'echoStaff', 'deathcap', 'voidStaff', 'hourglass', 'frostStaff'],
  skillOrder: [0, 1, 2],
};

// ═══════════════════════════════ KORHAN ═══════════════════════════════
const korhan: ChampionDef = {
  id: 'korhan',
  name: 'Korhan',
  title: 'Dağ Muhafızı',
  role: 'tank',
  positions: ['support', 'top'],
  difficulty: 1,
  lore: 'Demir Dağları\'nın son bekçisi. Yüzyıllar boyunca taşla bir olup uyudu; Kalp Kristalleri çatladığında gözlerini açtı. Kimseyi kaybetmemeye yemin etmiş, bir dağ kadar sabırlı bir dev.',
  quote: '"Dağ eğilmez. Ben de."',
  ranged: false,
  base: { maxHp: 680, maxMana: 330, ad: 62, armor: 36, mr: 32, attackSpeed: 0.62, moveSpeed: 6.7, range: 1.7, hpRegen: 2.5 },
  growth: { maxHp: 110, maxMana: 40, ad: 3.5, armor: 4.6, mr: 2, attackSpeed: 0.02, hpRegen: 0.15, manaRegen: 0.1 },
  passive: {
    name: 'Granit Deri',
    icon: '🪨',
    desc: '8 saniye hasar almazsa maksimum canının %9\'u kadar kalkan kazanır.',
    onTick: (w, c) => {
      if (w.time - c.lastDamagedAt > 8 && !c.getBuff('graniteSkin') && w.time - (c.state.graniteAt ?? -99) > 8) {
        c.state.graniteAt = w.time;
        c.addBuff({ id: 'graniteSkin', duration: 9999, shield: c.stats.maxHp * 0.09, color: '#c0a070' }, c.id);
      }
    },
  },
  abilities: [
    {
      id: 'korhan_q',
      name: 'Kalkan Hamlesi',
      icon: '🛡️',
      color: '#d0b070',
      desc: 'İleri atılır; yolundaki düşmanlara {dmg} fiziksel hasar verir ve çarptığı ilk şampiyonu 1 saniye sersemletir.',
      targeting: 'direction',
      range: 7,
      width: 1.2,
      cooldown: [13, 12, 11, 10],
      cost: [60, 60, 60, 60],
      values: { dmg: { base: [60, 100, 140, 180], ad: 0.5, maxHp: 0.03 } },
      ai: { tags: ['engage', 'cc', 'mobility', 'damage'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        let stunned = false;
        dash(w, c, point, {
          speed: 26,
          passRadius: 1.6,
          onPass: (u) => {
            if (u.team === c.team || !u.targetable || u.isStructure || u.kind === 'ward') return;
            dmg(w, c, u, d, 'physical');
            if (!stunned && u.kind === 'champion') {
              stunned = true;
              stun(w, c, u, 1);
              c.forced = null;
            }
          },
        });
      },
    },
    {
      id: 'korhan_w',
      name: 'Taş Bedeni',
      icon: '🗿',
      color: '#a09070',
      desc: '3 saniye boyunca {shield} hasar emen bir kalkan ve %25 zırh/büyü direnci kazanır.',
      targeting: 'self',
      range: 0,
      cooldown: [14, 13, 12, 11],
      cost: [50, 50, 50, 50],
      values: { shield: { base: [80, 130, 180, 230], maxHp: 0.08 } },
      ai: { tags: ['shield'] },
      cast: ({ world: w, caster: c, v }) => {
        shield(w, c, c, v('shield'), 3, '#c0a070', 'stoneBody');
        c.addBuff({ id: 'stoneBodyRes', duration: 3, pct: { armor: 0.25, mr: 0.25 } }, c.id);
      },
    },
    {
      id: 'korhan_e',
      name: 'Yer Sarsıntısı',
      icon: '💥',
      color: '#b08050',
      desc: 'Yere vurur; çevresindeki düşmanlara {dmg} büyü hasarı verir ve 1.5 saniye %40 yavaşlatır.',
      targeting: 'self',
      range: 0,
      radius: 4,
      cooldown: [8, 7.5, 7, 6.5],
      cost: [40, 45, 50, 55],
      values: { dmg: { base: [60, 95, 130, 165], ap: 0.4, maxHp: 0.02 } },
      ai: { tags: ['damage', 'aoe', 'cc', 'farm'], range: 4 },
      cast: ({ world: w, caster: c, v }) => {
        w.fx({ kind: 'ring', pos: { ...c.pos }, radius: 4, color: '#b08050', duration: 0.5 });
        for (const u of enemiesIn(w, c.team, c.pos, 4)) {
          dmg(w, c, u, v('dmg'));
          slow(w, c, u, 0.4, 1.5);
        }
      },
    },
    {
      id: 'korhan_r',
      name: 'Dağın Öfkesi',
      icon: '⛰️',
      color: '#e0a050',
      desc: 'Hedef noktaya sıçrar ve yere indiğinde çevresindeki düşmanları 1.25 saniye havaya fırlatıp {dmg} büyü hasarı verir.',
      targeting: 'point',
      range: 9,
      radius: 5,
      cooldown: [100, 85, 70],
      cost: [100, 100, 100],
      values: { dmg: { base: [150, 250, 350], ap: 0.6, maxHp: 0.04 } },
      ai: { tags: ['engage', 'cc', 'aoe'], minEnemies: 1 },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        dash(w, c, point, {
          speed: 22,
          ignoreWalls: true,
          unstoppable: true,
          onEnd: () => {
            w.fx({ kind: 'burst', pos: { ...c.pos }, radius: 5, color: '#e0a050', duration: 0.8 });
            w.fx({ kind: 'ring', pos: { ...c.pos }, radius: 5, color: '#e0a050', duration: 0.6 });
            w.sound('explode', c.pos);
            for (const u of enemiesIn(w, c.team, c.pos, 5)) {
              dmg(w, c, u, d);
              knockup(w, c, u, 1.25);
            }
          },
        });
      },
    },
  ],
  model: { body: 'bulky', primary: '#6a6050', secondary: '#c0a070', accent: '#e0a050', weapon: 'shield', head: 'helm', scale: 1.25 },
  build: ['bootsPlated', 'sunCloak', 'natureForce', 'thornmail', 'heartOfGiant', 'stonePlate'],
  skillOrder: [2, 0, 1],
};

// ═══════════════════════════════ LYRA ═══════════════════════════════
const lyra: ChampionDef = {
  id: 'lyra',
  name: 'Lyra',
  title: 'Gölge Okçu',
  role: 'marksman',
  positions: ['bot'],
  difficulty: 2,
  lore: 'Gece Ormanı\'nda büyüyen, gölgelerle konuşmayı öğrenmiş bir avcı. Yayının kirişi ay ışığından örülmüş; attığı her ok, hedefini bulana kadar karanlıkta fısıldar.',
  quote: '"Gölgem senden önce varacak."',
  ranged: true,
  projectileSpeed: 55,
  base: { maxHp: 560, maxMana: 320, ad: 62, armor: 26, mr: 30, attackSpeed: 0.68, moveSpeed: 6.9, range: 8.5 },
  growth: { maxHp: 92, maxMana: 35, ad: 3.4, armor: 4.2, mr: 1.3, attackSpeed: 0.032, manaRegen: 0.08 },
  passive: {
    name: 'Gölge Oku',
    icon: '🌘',
    desc: 'Her 4. temel saldırı %60 ek hasar verir ve hedefi 1 saniye %30 yavaşlatır.',
    modifyAttack: (_w, c, _t, d) => {
      c.state.lyraCount = ((c.state.lyraCount ?? 0) + 1) % 4;
      return c.state.lyraCount === 0 ? d * 1.6 : d;
    },
    onAttackHit: (w, c, t) => {
      if (c.state.lyraCount === 0) {
        slow(w, c, t, 0.3, 1, 'lyraP');
        w.fx({ kind: 'burst', pos: { ...t.pos }, radius: 1, color: '#a070ff' });
      }
      if (c.getBuff('lyraEmpower')) {
        c.removeBuff('lyraEmpower');
        dmg(w, c, t, c.state.lyraTumble ?? 0, 'physical');
        w.fx({ kind: 'burst', pos: { ...t.pos }, radius: 1.2, color: '#c090ff' });
      }
    },
  },
  abilities: [
    {
      id: 'lyra_q',
      name: 'Delici Ok',
      icon: '➶',
      color: '#a070ff',
      desc: 'Yolundaki tüm düşmanları delip geçen bir ok fırlatır; {dmg} fiziksel hasar verir (her hedefte %15 azalır).',
      targeting: 'direction',
      range: 14,
      width: 0.8,
      cooldown: [8, 7, 6, 5],
      cost: [50, 50, 50, 50],
      values: { dmg: { base: [60, 100, 140, 180], ad: 1.1 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        let n = 0;
        skillshot(w, c, {
          dir,
          speed: 50,
          range: 14,
          width: 0.8,
          pierce: true,
          visual: { color: '#a070ff', size: 0.6, style: 'arrow', trail: true },
          onHit: (u) => {
            dmg(w, c, u, d * Math.max(0.4, 1 - 0.15 * n), 'physical');
            n++;
          },
        });
      },
    },
    {
      id: 'lyra_w',
      name: 'Ok Yağmuru',
      icon: '🎯',
      color: '#8060e0',
      desc: 'Önündeki koni alana ok yağdırır; {dmg} fiziksel hasar verir ve 1.5 saniye %25 yavaşlatır.',
      targeting: 'direction',
      range: 9,
      radius: 9,
      cooldown: [10, 9.5, 9, 8.5],
      cost: [60, 65, 70, 75],
      values: { dmg: { base: [50, 85, 120, 155], ad: 0.7 } },
      ai: { tags: ['damage', 'aoe', 'cc', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        w.fx({ kind: 'cone', pos: { ...c.pos }, angle: vangle(dir), arc: Math.PI / 2.6, radius: 9, color: '#8060e0', duration: 0.4 });
        for (const u of enemiesInCone(w, c.team, c.pos, dir, 9, Math.PI / 5.2)) {
          dmg(w, c, u, v('dmg'), 'physical');
          slow(w, c, u, 0.25, 1.5);
        }
      },
    },
    {
      id: 'lyra_e',
      name: 'Gölge Takla',
      icon: '🌀',
      color: '#c090ff',
      desc: 'Hedef yöne takla atar. Sonraki temel saldırısı {dmg} ek fiziksel hasar verir.',
      targeting: 'point',
      range: 4.5,
      cooldown: [10, 9, 8, 7],
      cost: [40, 40, 40, 40],
      values: { dmg: { base: [30, 50, 70, 90], ad: 0.4 } },
      ai: { tags: ['mobility', 'escape'] },
      cast: ({ world: w, caster: c, point, v }) => {
        c.state.lyraTumble = v('dmg');
        dash(w, c, point, { speed: 24 });
        empowerNextAttack(c, 'lyraEmpower', 3, '#c090ff');
      },
    },
    {
      id: 'lyra_r',
      name: 'Kıyamet Oku',
      icon: '🏹',
      color: '#7040ff',
      desc: 'Haritayı aşan dev bir ok fırlatır. Vurduğu ilk şampiyona {dmg} fiziksel hasar verir ve uçtuğu mesafeye göre 1-3 saniye sersemletir.',
      targeting: 'direction',
      range: 50,
      width: 1.4,
      cooldown: [80, 70, 60],
      cost: [100, 100, 100],
      castTime: 0.3,
      values: { dmg: { base: [200, 325, 450], ad: 1.0, ap: 0.5 } },
      ai: { tags: ['damage', 'cc'], range: 30 },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        const start = { ...c.pos };
        skillshot(w, c, {
          dir,
          speed: 32,
          range: 50,
          width: 1.4,
          championsOnly: true,
          visual: { color: '#7040ff', size: 1.4, style: 'arrow', trail: true },
          onHit: (u, p) => {
            dmg(w, c, u, d, 'physical');
            stun(w, c, u, 1 + Math.min(2, vdist(start, p.pos) / 20));
            w.fx({ kind: 'burst', pos: { ...u.pos }, radius: 3, color: '#7040ff' });
          },
        });
      },
    },
  ],
  model: { body: 'slim', primary: '#2a2050', secondary: '#7060c0', accent: '#b090ff', weapon: 'bow', head: 'hood' },
  build: ['bootsBerserk', 'infinityEdge', 'phantomDancer', 'giantSlayer', 'bloodthirster', 'natureForce'],
  skillOrder: [0, 2, 1],
};

// ═══════════════════════════════ KAEL ═══════════════════════════════
const kael: ChampionDef = {
  id: 'kael',
  name: 'Kael',
  title: 'Rüzgar Kılıcı',
  role: 'assassin',
  positions: ['jungle', 'mid'],
  difficulty: 3,
  lore: 'Bulut Tapınağı\'nın sürgün edilmiş kılıç ustası. Ustası Gece Lejyonu tarafından öldürüldüğünde yemin etti: rüzgar nereye eserse, kılıcı da oraya gidecek.',
  quote: '"Rüzgarı göremezsin. Sadece kesiğini hissedersin."',
  ranged: false,
  base: { maxHp: 600, maxMana: 300, ad: 66, armor: 30, mr: 32, attackSpeed: 0.68, moveSpeed: 7.1, range: 1.7 },
  growth: { maxHp: 95, maxMana: 35, ad: 3.8, armor: 4.2, mr: 1.5, attackSpeed: 0.028, manaRegen: 0.1 },
  passive: {
    name: 'Rüzgar Adımı',
    icon: '🍃',
    desc: 'Bir yetenek kullandıktan sonra 1.5 saniye %20 hareket hızı kazanır. Canı %40\'ın altındaki hedeflere %10 fazla saldırı hasarı verir.',
    onCast: (_w, c) => {
      c.addBuff({ id: 'kaelWind', duration: 1.5, pct: { moveSpeed: 0.2 } }, c.id);
    },
    modifyAttack: (_w, _c, t, d) => (t.hp / t.stats.maxHp < 0.4 ? d * 1.1 : d),
  },
  abilities: [
    {
      id: 'kael_q',
      name: 'Rüzgar Darbesi',
      icon: '🗡️',
      color: '#9ff0e0',
      desc: 'Hedef düşmana atılır ve {dmg} fiziksel hasar verir. Hedef ölürse beklemenin %80\'i iade edilir.',
      targeting: 'unit',
      targetFilter: 'enemy',
      range: 6,
      cooldown: [9, 8, 7, 6],
      cost: [40, 40, 40, 40],
      values: { dmg: { base: [70, 110, 150, 190], ad: 0.9 } },
      ai: { tags: ['damage', 'mobility', 'engage', 'farm'] },
      cast: ({ world: w, caster: c, target, v }) => {
        if (!target) return false;
        const d = v('dmg');
        const tid = target.id;
        const to = vtoward(c.pos, target.pos, Math.max(0, vdist(c.pos, target.pos) - target.radius - c.radius));
        dash(w, c, to, {
          speed: 34,
          onEnd: () => {
            const t = w.getUnit(tid);
            if (!t || !t.alive) return;
            dmg(w, c, t, d, 'physical');
            w.fx({ kind: 'slash', pos: { ...t.pos }, angle: c.facing, color: '#9ff0e0', radius: 2 });
            if (!t.alive) w.after(0.05, () => (c.cooldowns[0] *= 0.2));
          },
        });
      },
    },
    {
      id: 'kael_w',
      name: 'Kasırga',
      icon: '🌪️',
      color: '#7fe0d0',
      desc: 'Kılıcıyla döner; çevresindeki düşmanlara {dmg} fiziksel hasar verir ve şampiyonlara verdiği hasarın %30\'u kadar iyileşir.',
      targeting: 'self',
      range: 0,
      radius: 3.5,
      cooldown: [9, 8.5, 8, 7.5],
      cost: [50, 50, 50, 50],
      values: { dmg: { base: [60, 95, 130, 165], ad: 0.6 } },
      ai: { tags: ['damage', 'aoe', 'farm', 'heal'], range: 3.5 },
      cast: ({ world: w, caster: c, v }) => {
        w.fx({ kind: 'ring', pos: { ...c.pos }, followId: c.id, radius: 3.5, color: '#7fe0d0', duration: 0.4 });
        let healAmt = 0;
        for (const u of enemiesIn(w, c.team, c.pos, 3.5)) {
          const dealt = dmg(w, c, u, v('dmg'), 'physical');
          healAmt += dealt * (u.kind === 'champion' ? 0.3 : 0.08);
        }
        if (healAmt > 0) heal(w, c, c, healAmt);
      },
    },
    {
      id: 'kael_e',
      name: 'Akış',
      icon: '💨',
      color: '#bff8f0',
      desc: '4 saniye boyunca %{as} saldırı hızı ve %20 hareket hızı kazanır.',
      targeting: 'self',
      range: 0,
      cooldown: [14, 13, 12, 11],
      cost: [40, 40, 40, 40],
      values: { as: { base: [40, 50, 60, 70] } },
      ai: { tags: ['buff'] },
      cast: ({ world: w, caster: c, v }) => {
        c.addBuff({ id: 'kaelFlow', duration: 4, pct: { attackSpeed: v('as') / 100, moveSpeed: 0.2 }, color: '#bff8f0' }, c.id);
        w.fx({ kind: 'ring', pos: { ...c.pos }, followId: c.id, radius: 1.5, color: '#bff8f0' });
      },
    },
    {
      id: 'kael_r',
      name: 'Fırtına Bıçakları',
      icon: '⚔️',
      color: '#5ff0d0',
      desc: '1.5 saniye boyunca hedeflenemez olur ve çevresindeki tüm düşmanlara 5 kez {dmg} fiziksel hasar verir.',
      targeting: 'self',
      range: 0,
      radius: 6,
      cooldown: [80, 70, 60],
      cost: [100, 100, 100],
      values: { dmg: { base: [45, 65, 85], ad: 0.35 } },
      ai: { tags: ['damage', 'aoe', 'escape'], range: 5, minEnemies: 1 },
      cast: ({ world: w, caster: c, v }) => {
        const d = v('dmg');
        c.addBuff({ id: 'kaelStorm', duration: 1.5, flags: { untargetable: true, root: true }, debuff: false, color: '#5ff0d0' }, c.id);
        persistentZone(w, c, {
          pos: c.pos,
          followId: c.id,
          radius: 6,
          duration: 1.5,
          interval: 0.3,
          style: 'storm',
          color: '#5ff0d0',
          onTick: (z) => {
            for (const u of enemiesIn(w, c.team, z.pos, 6)) {
              dmg(w, c, u, d, 'physical');
              w.fx({ kind: 'slash', pos: { ...u.pos }, angle: w.rng.range(0, Math.PI * 2), color: '#5ff0d0', radius: 1.6 });
            }
          },
        });
      },
    },
  ],
  model: { body: 'slim', primary: '#1a4a48', secondary: '#c0e8e0', accent: '#5ff0d0', weapon: 'sword', head: 'mask' },
  build: ['bootsSwift', 'shadowblade', 'tripleForce', 'blackCleaver', 'giantSlayer', 'titanBelt'],
  skillOrder: [0, 1, 2],
};

// ═══════════════════════════════ SELİN ═══════════════════════════════
const selin: ChampionDef = {
  id: 'selin',
  name: 'Selin',
  title: 'Şafak Rahibesi',
  role: 'support',
  positions: ['support'],
  difficulty: 1,
  lore: 'Şafak Tapınağı\'nın baş rahibesi. Kalp Kristali\'nin sesini duyabilen tek kişi. Savaşı sevmez, ama yoldaşlarını korumak için ışığını bir kalkan gibi kuşanır.',
  quote: '"Işık, karanlığın en uzun gecesinde bile doğar."',
  ranged: true,
  projectileSpeed: 40,
  base: { maxHp: 540, maxMana: 450, ad: 48, armor: 24, mr: 30, attackSpeed: 0.62, moveSpeed: 6.8, range: 7, manaRegen: 2.5 },
  growth: { maxHp: 85, maxMana: 50, ad: 2.8, armor: 4, mr: 1.3, attackSpeed: 0.02, manaRegen: 0.14 },
  passive: {
    name: 'Lütuf',
    icon: '🕊️',
    desc: 'Selin\'in iyileştirdiği veya kalkan verdiği müttefikler 1.5 saniye %20 hareket hızı kazanır.',
  },
  abilities: [
    {
      id: 'selin_q',
      name: 'Işık Bağı',
      icon: '🔗',
      color: '#fff0a0',
      desc: 'Bir ışık zinciri fırlatır; ilk vurduğu düşmana {dmg} büyü hasarı verir ve {root} saniye köklendirir.',
      targeting: 'direction',
      range: 12,
      width: 0.8,
      cooldown: [11, 10, 9, 8],
      cost: [60, 65, 70, 75],
      values: { dmg: { base: [60, 100, 140, 180], ap: 0.5 }, root: { base: [1.1, 1.2, 1.3, 1.4] } },
      ai: { tags: ['damage', 'cc'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        const r = v('root');
        skillshot(w, c, {
          dir,
          speed: 36,
          range: 12,
          width: 0.8,
          visual: { color: '#fff0a0', size: 0.6, style: 'light', trail: true },
          onHit: (u) => {
            dmg(w, c, u, d);
            root(w, c, u, r);
          },
        });
      },
    },
    {
      id: 'selin_w',
      name: 'Şifa Işığı',
      icon: '💖',
      color: '#8affb0',
      desc: 'Bir müttefik şampiyonu {heal} iyileştirir; Selin bunun yarısı kadar iyileşir.',
      targeting: 'ally',
      targetFilter: 'ally',
      range: 9,
      cooldown: [10, 9.5, 9, 8.5],
      cost: [70, 75, 80, 85],
      values: { heal: { base: [70, 100, 130, 160], ap: 0.35 } },
      ai: { tags: ['heal'] },
      cast: ({ world: w, caster: c, target, v }) => {
        const t = target ?? c;
        const h = v('heal');
        heal(w, c, t, h);
        t.addBuff({ id: 'selinGrace', duration: 1.5, pct: { moveSpeed: 0.2 } }, c.id);
        if (t !== c) heal(w, c, c, h * 0.5);
        if (t !== c) w.fx({ kind: 'beam', pos: { ...c.pos }, to: { ...t.pos }, color: '#8affb0', duration: 0.35 });
      },
    },
    {
      id: 'selin_e',
      name: 'Kutsal Kalkan',
      icon: '🔆',
      color: '#ffe27a',
      desc: 'Bir müttefik şampiyona 2.5 saniye boyunca {shield} hasar emen kalkan verir.',
      targeting: 'ally',
      targetFilter: 'ally',
      range: 9,
      cooldown: [12, 11, 10, 9],
      cost: [60, 60, 60, 60],
      values: { shield: { base: [70, 110, 150, 190], ap: 0.5 } },
      ai: { tags: ['shield'] },
      cast: ({ world: w, caster: c, target, v }) => {
        const t = target ?? c;
        shield(w, c, t, v('shield'), 2.5, '#ffe27a', 'holyShield');
        t.addBuff({ id: 'selinGrace', duration: 1.5, pct: { moveSpeed: 0.2 } }, c.id);
      },
    },
    {
      id: 'selin_r',
      name: 'Şafak Duası',
      icon: '🌅',
      color: '#fff6c0',
      desc: 'Kısa bir duadan sonra çevresindeki tüm müttefik şampiyonları {heal} iyileştirir ve kitle kontrol etkilerini temizler.',
      targeting: 'self',
      range: 0,
      radius: 14,
      cooldown: [110, 95, 80],
      cost: [100, 100, 100],
      values: { heal: { base: [150, 250, 350], ap: 0.6 } },
      ai: { tags: ['heal'], range: 14 },
      cast: ({ world: w, caster: c, v }) => {
        const h = v('heal');
        w.fx({ kind: 'ring', pos: { ...c.pos }, followId: c.id, radius: 14, color: '#fff6c0', duration: 0.6 });
        w.after(0.4, () => {
          if (!c.alive) return;
          for (const a of alliesIn(w, c.team, c.pos, 14)) {
            a.cleanse();
            heal(w, c, a, h);
            a.addBuff({ id: 'selinGrace', duration: 1.5, pct: { moveSpeed: 0.2 } }, c.id);
            w.fx({ kind: 'pillar', pos: { ...a.pos }, radius: 1.5, color: '#fff6c0', duration: 0.8 });
          }
        });
      },
    },
  ],
  model: { body: 'robed', primary: '#f0f0ff', secondary: '#e0c060', accent: '#fff0a0', weapon: 'staff', head: 'crown' },
  build: ['bootsLucid', 'beacon', 'sageStaff', 'spiritVisage', 'natureForce', 'heartOfGiant'],
  skillOrder: [1, 2, 0],
};

// ═══════════════════════════════ BRAKK ═══════════════════════════════
const brakk: ChampionDef = {
  id: 'brakk',
  name: 'Brakk',
  title: 'Savaş Lordu',
  role: 'fighter',
  positions: ['top'],
  difficulty: 1,
  lore: 'Kızıl Bozkırlar\'ın klan reisi. Yüz savaş kazandı, yüz yara aldı. Gece Lejyonu ona kristalin gücünü vaat ettiğinde güldü: "Güç verilmez, alınır."',
  quote: '"Bir yara daha mı? Güzel. Saymayı bırakmıştım."',
  ranged: false,
  base: { maxHp: 650, maxMana: 280, ad: 68, armor: 33, mr: 32, attackSpeed: 0.64, moveSpeed: 6.9, range: 1.8, hpRegen: 2.2 },
  growth: { maxHp: 105, maxMana: 30, ad: 4, armor: 4.4, mr: 1.8, attackSpeed: 0.025, hpRegen: 0.15, manaRegen: 0.08 },
  passive: {
    name: 'Kan Öfkesi',
    icon: '🩸',
    desc: 'Eksik canının her %10\'u için %2.5 tüm hasardan can çalma kazanır (en fazla %22).',
    dynamicStats: (c) => ({ omnivamp: Math.min(0.22, (1 - c.hp / Math.max(1, c.stats.maxHp)) * 0.25) }),
  },
  abilities: [
    {
      id: 'brakk_q',
      name: 'Yarma',
      icon: '🪓',
      color: '#e05030',
      desc: 'Baltasını önündeki yaya savurur; {dmg} fiziksel hasar verir.',
      targeting: 'direction',
      range: 4.5,
      radius: 4.5,
      cooldown: [7, 6.5, 6, 5.5],
      cost: [30, 30, 30, 30],
      values: { dmg: { base: [70, 110, 150, 190], ad: 0.9 } },
      ai: { tags: ['damage', 'aoe', 'farm'], range: 4.5 },
      cast: ({ world: w, caster: c, dir, v }) => {
        w.fx({ kind: 'cone', pos: { ...c.pos }, angle: vangle(dir), arc: Math.PI * 0.66, radius: 4.5, color: '#e05030', duration: 0.3 });
        for (const u of enemiesInCone(w, c.team, c.pos, dir, 4.5, Math.PI / 3)) dmg(w, c, u, v('dmg'), 'physical');
      },
    },
    {
      id: 'brakk_w',
      name: 'Savaş Narası',
      icon: '📯',
      color: '#ff8040',
      desc: 'Kükrer; çevresindeki düşmanları 2 saniye %40 yavaşlatır ve 4 saniye boyunca {ad} saldırı gücü kazanır.',
      targeting: 'self',
      range: 0,
      radius: 5,
      cooldown: [14, 13, 12, 11],
      cost: [40, 40, 40, 40],
      values: { ad: { base: [12, 22, 32, 42] } },
      ai: { tags: ['buff', 'cc'], range: 5 },
      cast: ({ world: w, caster: c, v }) => {
        w.fx({ kind: 'ring', pos: { ...c.pos }, radius: 5, color: '#ff8040', duration: 0.5 });
        for (const u of enemiesIn(w, c.team, c.pos, 5)) slow(w, c, u, 0.4, 2);
        c.addBuff({ id: 'brakkCry', duration: 4, flat: { ad: v('ad') }, color: '#ff8040' }, c.id);
      },
    },
    {
      id: 'brakk_e',
      name: 'Dev Sıçrayış',
      icon: '🦘',
      color: '#c06030',
      desc: 'Hedef noktaya sıçrar (duvarları aşabilir); indiği yerde {dmg} fiziksel hasar verir ve 0.5 saniye sersemletir.',
      targeting: 'point',
      range: 8,
      radius: 3,
      cooldown: [14, 13, 12, 11],
      cost: [50, 50, 50, 50],
      values: { dmg: { base: [60, 95, 130, 165], ad: 0.6 } },
      ai: { tags: ['engage', 'mobility', 'cc', 'escape'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        dash(w, c, point, {
          speed: 24,
          ignoreWalls: true,
          onEnd: () => {
            w.fx({ kind: 'burst', pos: { ...c.pos }, radius: 3, color: '#c06030' });
            for (const u of enemiesIn(w, c.team, c.pos, 3)) {
              dmg(w, c, u, d, 'physical');
              stun(w, c, u, 0.5);
            }
          },
        });
      },
    },
    {
      id: 'brakk_r',
      name: 'İnfaz',
      icon: '💀',
      color: '#ff2a2a',
      desc: 'Bir düşman şampiyona dev bir darbe indirir: {dmg} + eksik canının %25\'i kadar gerçek hasar. Öldürürse beklemenin yarısı iade edilir.',
      targeting: 'unit',
      targetFilter: 'enemy',
      range: 3.5,
      cooldown: [90, 75, 60],
      cost: [0, 0, 0],
      castTime: 0.25,
      values: { dmg: { base: [175, 275, 375], bonusAd: 1.0 } },
      ai: { tags: ['execute', 'damage'] },
      cast: ({ world: w, caster: c, target, v }) => {
        if (!target || target.kind !== 'champion') return false;
        const missing = target.stats.maxHp - target.hp;
        w.fx({ kind: 'pillar', pos: { ...target.pos }, radius: 1.8, color: '#ff2a2a', duration: 0.6 });
        dealDamage(w, c, target, v('dmg') + missing * 0.25, 'true', { isAbility: true });
        if (!target.alive) w.after(0.05, () => (c.cooldowns[3] *= 0.5));
      },
    },
  ],
  model: { body: 'bulky', primary: '#5a2a1a', secondary: '#a08060', accent: '#ff5a30', weapon: 'axe', head: 'horns', scale: 1.1 },
  build: ['bootsPlated', 'blackCleaver', 'titanBelt', 'spiritVisage', 'stonePlate', 'bloodthirster'],
  skillOrder: [0, 2, 1],
};

// ═══════════════════════════════ NYX ═══════════════════════════════
const nyx: ChampionDef = {
  id: 'nyx',
  name: 'Nyx',
  title: 'Hiçlik Cadısı',
  role: 'mage',
  positions: ['mid', 'support'],
  difficulty: 3,
  lore: 'Gece Lejyonu\'nun kayıp kahini. Hiçlik Lordu\'nun yuvasına inip geri dönen tek ölümlü. Ne gördüğünü kimseye anlatmadı — ama o günden beri gölgesi ona itaat etmiyor.',
  quote: '"Boşluk her şeyi yutar. Sabırla."',
  ranged: true,
  projectileSpeed: 38,
  base: { maxHp: 540, maxMana: 420, ad: 50, armor: 22, mr: 30, attackSpeed: 0.64, moveSpeed: 6.8, range: 7.5, manaRegen: 2.2 },
  growth: { maxHp: 86, maxMana: 45, ad: 3, armor: 4, mr: 1.3, attackSpeed: 0.02, manaRegen: 0.12 },
  passive: {
    name: 'Hiçlik İzi',
    icon: '🟣',
    desc: 'Yetenekleri düşmanları 4 saniye işaretler. İşaretli hedefe yapılan temel saldırı işareti tüketip 20 (+seviye başına 6) (+%25 YG) ek büyü hasarı verir.',
    onDealDamage: (_w, c, t, _a, _type, isAbility) => {
      if (isAbility && !t.isStructure) t.addBuff({ id: `nyxMark_${c.id}`, duration: 4, debuff: true, color: '#9a50ff' }, c.id);
    },
    onAttackHit: (w, c, t) => {
      const id = `nyxMark_${c.id}`;
      if (t.getBuff(id)) {
        t.removeBuff(id);
        dealDamage(w, c, t, 20 + 6 * c.level + 0.25 * c.stats.ap, 'magic', { noHooks: true });
        w.fx({ kind: 'burst', pos: { ...t.pos }, radius: 1.2, color: '#9a50ff' });
      }
    },
  },
  abilities: [
    {
      id: 'nyx_q',
      name: 'Hiçlik Küresi',
      icon: '🔮',
      color: '#9a50ff',
      desc: 'Geri dönen bir küre fırlatır; gidişte ve dönüşte değdiği her düşmana {dmg} büyü hasarı verir.',
      targeting: 'direction',
      range: 11,
      width: 1.0,
      cooldown: [7, 6.5, 6, 5.5],
      cost: [50, 55, 60, 65],
      values: { dmg: { base: [50, 80, 110, 140], ap: 0.45 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        skillshot(w, c, {
          dir,
          speed: 24,
          range: 11,
          width: 1.0,
          pierce: true,
          returning: true,
          visual: { color: '#9a50ff', size: 0.8, style: 'void', trail: true },
          onHit: (u) => dmg(w, c, u, d),
        });
      },
    },
    {
      id: 'nyx_w',
      name: 'Boşluk Alanı',
      icon: '🌑',
      color: '#7030c0',
      desc: '3 saniye süren bir boşluk alanı yaratır; içindeki düşmanlara saniyede {dmg} büyü hasarı verir ve %30 yavaşlatır.',
      targeting: 'point',
      range: 10,
      radius: 3.5,
      cooldown: [12, 11.5, 11, 10.5],
      cost: [70, 75, 80, 85],
      values: { dmg: { base: [30, 45, 60, 75], ap: 0.2 } },
      ai: { tags: ['damage', 'aoe', 'cc', 'farm'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        persistentZone(w, c, {
          pos: point,
          radius: 3.5,
          duration: 3,
          interval: 0.5,
          style: 'void',
          color: '#7030c0',
          onTick: (z) => {
            for (const u of enemiesIn(w, c.team, z.pos, z.radius)) {
              dmg(w, c, u, d / 2);
              slow(w, c, u, 0.3, 0.6, 'nyxW');
            }
          },
        });
      },
    },
    {
      id: 'nyx_e',
      name: 'Gölge Zinciri',
      icon: '⛓️',
      color: '#b080ff',
      desc: 'Bir düşmana gölge zinciri bağlar. 1.25 saniye sonra hâlâ yakındaysa 1.5 saniye köklendirilir ve {dmg} büyü hasarı alır.',
      targeting: 'unit',
      targetFilter: 'enemy',
      range: 8,
      cooldown: [14, 13, 12, 11],
      cost: [60, 60, 60, 60],
      values: { dmg: { base: [60, 95, 130, 165], ap: 0.5 } },
      ai: { tags: ['cc', 'damage'] },
      cast: ({ world: w, caster: c, target, v }) => {
        if (!target) return false;
        const d = v('dmg');
        const tid = target.id;
        target.addBuff({ id: 'nyxChain', duration: 1.25, debuff: true, color: '#b080ff', data: { src: c.id } }, c.id);
        w.fx({ kind: 'beam', pos: { ...c.pos }, to: { ...target.pos }, color: '#b080ff', duration: 1.25, followId: tid });
        w.after(1.25, () => {
          const t = w.getUnit(tid);
          if (!t || !t.alive || !c.alive || vdist(t.pos, c.pos) > 11) return;
          root(w, c, t, 1.5);
          dmg(w, c, t, d);
        });
      },
    },
    {
      id: 'nyx_r',
      name: 'Kara Delik',
      icon: '🕳️',
      color: '#5a20a0',
      desc: 'Hedef alanda bir kara delik açar; kısa süre sonra içindeki tüm düşmanları merkeze çeker, {dmg} büyü hasarı verir ve 1.5 saniye %50 yavaşlatır.',
      targeting: 'point',
      range: 12,
      radius: 6,
      cooldown: [100, 85, 70],
      cost: [100, 100, 100],
      values: { dmg: { base: [200, 300, 400], ap: 0.8 } },
      ai: { tags: ['damage', 'cc', 'aoe'], minEnemies: 1 },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        delayedArea(w, c, {
          pos: point,
          radius: 6,
          delay: 0.6,
          style: 'void',
          color: '#5a20a0',
          onHit: (u) => {
            pull(w, c, u, point, 20);
            dmg(w, c, u, d);
            slow(w, c, u, 0.5, 1.5 + vdist(u.pos, point) / 20, 'nyxR');
          },
          onTrigger: (z) => w.fx({ kind: 'zone', pos: { ...z.pos }, radius: 6, color: '#5a20a0', duration: 1 }),
        });
      },
    },
  ],
  model: { body: 'robed', primary: '#2a1040', secondary: '#7040b0', accent: '#b080ff', weapon: 'orb', head: 'hood' },
  build: ['bootsSorc', 'curseBook', 'deathcap', 'voidStaff', 'hourglass', 'echoStaff'],
  skillOrder: [0, 1, 2],
};

// ═══════════════════════════════ OREN ═══════════════════════════════
const oren: ChampionDef = {
  id: 'oren',
  name: 'Oren',
  title: 'Fırtına Avcısı',
  role: 'fighter',
  positions: ['jungle', 'top'],
  difficulty: 2,
  lore: 'Gök Kayalıkları\'nın yıldırım çobanı. Fırtınaları güder, şimşeklerle konuşur. Vadi\'ye indiğinde ormanlar onun ayak seslerini gök gürültüsü sandı.',
  quote: '"Önce ışığı görürsün. Sonra sesi duyarsın. Sonra hiçbir şey."',
  ranged: false,
  base: { maxHp: 630, maxMana: 300, ad: 64, armor: 32, mr: 32, attackSpeed: 0.66, moveSpeed: 7.0, range: 1.8 },
  growth: { maxHp: 100, maxMana: 35, ad: 3.8, armor: 4.3, mr: 1.6, attackSpeed: 0.025, manaRegen: 0.1 },
  passive: {
    name: 'Statik Yük',
    icon: '⚡',
    desc: 'Her 3. temel saldırı yakındaki en fazla 3 düşmana sıçrayan bir şimşek yaratır: 15 (+seviye başına 6) (+%30 bonus SG) büyü hasarı.',
    onAttackHit: (w, c, t) => {
      c.state.orenCount = ((c.state.orenCount ?? 0) + 1) % 3;
      if (c.state.orenCount !== 0) return;
      const d = 15 + 6 * c.level + 0.3 * c.bonusAd;
      let from = t.pos;
      const hits = enemiesIn(w, c.team, t.pos, 6).slice(0, 3);
      for (const u of hits) {
        w.fx({ kind: 'beam', pos: { ...from }, to: { ...u.pos }, color: '#80d0ff', duration: 0.25 });
        dealDamage(w, c, u, d, 'magic', { noHooks: true });
        from = u.pos;
      }
    },
  },
  abilities: [
    {
      id: 'oren_q',
      name: 'Zincir Şimşek',
      icon: '🌩️',
      color: '#80d0ff',
      desc: 'Hedefe şimşek gönderir: {dmg} büyü hasarı. Şimşek yakındaki 2 düşmana %60 hasarla sıçrar.',
      targeting: 'unit',
      targetFilter: 'enemy',
      range: 7,
      cooldown: [8, 7.5, 7, 6.5],
      cost: [45, 45, 45, 45],
      values: { dmg: { base: [70, 110, 150, 190], ad: 0.6 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, target, v }) => {
        if (!target) return false;
        const d = v('dmg');
        w.fx({ kind: 'beam', pos: { ...c.pos }, to: { ...target.pos }, color: '#80d0ff', duration: 0.3 });
        dmg(w, c, target, d);
        let from = target.pos;
        const next = enemiesIn(w, c.team, target.pos, 5).filter((u) => u !== target).slice(0, 2);
        for (const u of next) {
          w.fx({ kind: 'beam', pos: { ...from }, to: { ...u.pos }, color: '#80d0ff', duration: 0.3 });
          dmg(w, c, u, d * 0.6);
          from = u.pos;
        }
      },
    },
    {
      id: 'oren_w',
      name: 'Fırtına Koşusu',
      icon: '🌬️',
      color: '#a0e0ff',
      desc: '2.5 saniye boyunca %{ms} hareket hızı ve {armor} zırh kazanır.',
      targeting: 'self',
      range: 0,
      cooldown: [13, 12, 11, 10],
      cost: [40, 40, 40, 40],
      values: { ms: { base: [30, 35, 40, 45] }, armor: { base: [15, 20, 25, 30] } },
      ai: { tags: ['buff', 'escape', 'engage'] },
      cast: ({ world: w, caster: c, v }) => {
        c.addBuff({ id: 'orenRun', duration: 2.5, pct: { moveSpeed: v('ms') / 100 }, flat: { armor: v('armor') }, color: '#a0e0ff' }, c.id);
        w.fx({ kind: 'ring', pos: { ...c.pos }, followId: c.id, radius: 1.6, color: '#a0e0ff' });
      },
    },
    {
      id: 'oren_e',
      name: 'Gök Gürültüsü Darbesi',
      icon: '💫',
      color: '#60b0ff',
      desc: 'Hedef yöne atılır; yolundaki düşmanlara {dmg} fiziksel hasar verir ve onları 0.5 saniye havaya fırlatır.',
      targeting: 'direction',
      range: 6,
      width: 1.4,
      cooldown: [12, 11, 10, 9],
      cost: [50, 50, 50, 50],
      values: { dmg: { base: [60, 95, 130, 165], ad: 0.7 } },
      ai: { tags: ['engage', 'mobility', 'cc', 'damage', 'escape'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        dash(w, c, point, {
          speed: 28,
          passRadius: 1.6,
          onPass: (u) => {
            if (u.team === c.team || !u.targetable || u.isStructure || u.kind === 'ward') return;
            dmg(w, c, u, d, 'physical');
            knockup(w, c, u, 0.5);
          },
        });
      },
    },
    {
      id: 'oren_r',
      name: 'Fırtına Kafesi',
      icon: '⛈️',
      color: '#40a0ff',
      desc: 'Çevresinde bir fırtına kafesi kurar ve {shield} kalkan kazanır. 1.5 saniye sonra kafesin içindeki düşmanlar {dmg} büyü hasarı alır ve 1.5 saniye sersemler.',
      targeting: 'self',
      range: 0,
      radius: 6,
      cooldown: [100, 85, 70],
      cost: [100, 100, 100],
      values: { dmg: { base: [150, 250, 350], ad: 0.8 }, shield: { base: [150, 250, 350], maxHp: 0.06 } },
      ai: { tags: ['engage', 'cc', 'aoe'], range: 4.5, minEnemies: 1 },
      cast: ({ world: w, caster: c, v }) => {
        const d = v('dmg');
        shield(w, c, c, v('shield'), 2, '#40a0ff', 'orenCage');
        delayedArea(w, c, {
          pos: c.pos,
          followId: c.id,
          radius: 6,
          delay: 1.5,
          style: 'storm',
          color: '#40a0ff',
          onHit: (u) => {
            dmg(w, c, u, d);
            stun(w, c, u, 1.5);
            w.fx({ kind: 'beam', pos: { x: u.pos.x, y: u.pos.y - 0.01 }, to: { ...u.pos }, color: '#80d0ff', duration: 0.4 });
          },
        });
      },
    },
  ],
  model: { body: 'armored', primary: '#1a2a5a', secondary: '#a0b0d0', accent: '#60c0ff', weapon: 'hammer', head: 'helm', scale: 1.05 },
  build: ['bootsMerc', 'tripleForce', 'blackCleaver', 'titanBelt', 'spiritVisage', 'stonePlate'],
  skillOrder: [0, 2, 1],
};

// ═══════════════════════════════ MİRA ═══════════════════════════════
const mira: ChampionDef = {
  id: 'mira',
  name: 'Mira',
  title: 'Ayaz Kraliçesi',
  role: 'mage',
  positions: ['mid', 'support'],
  difficulty: 2,
  lore: 'Kuzey Buzulları\'nın genç kraliçesi. Halkını Gece Lejyonu\'nun ateşinden korumak için tahtını bırakıp Vadi\'ye geldi. Kalbi soğuk değil — sadece sabırlı.',
  quote: '"Buz kırılır. Ama önce sen."',
  ranged: true,
  projectileSpeed: 40,
  base: { maxHp: 550, maxMana: 430, ad: 50, armor: 24, mr: 30, attackSpeed: 0.63, moveSpeed: 6.8, range: 7.2, manaRegen: 2.2 },
  growth: { maxHp: 88, maxMana: 45, ad: 3, armor: 4.1, mr: 1.3, attackSpeed: 0.02, manaRegen: 0.12 },
  passive: {
    name: 'Kırılgan Buz',
    icon: '❄️',
    desc: 'Mira\'nın yetenekleri yavaşlatılmış düşmanlara %20 fazla hasar verir.',
  },
  abilities: [
    {
      id: 'mira_q',
      name: 'Buz Mızrağı',
      icon: '🧊',
      color: '#9fe8ff',
      desc: 'Bir buz mızrağı fırlatır; ilk vurduğu düşmana {dmg} büyü hasarı verir ve 1.5 saniye %40 yavaşlatır.',
      targeting: 'direction',
      range: 12,
      width: 0.9,
      cooldown: [6.5, 6, 5.5, 5],
      cost: [50, 55, 60, 65],
      values: { dmg: { base: [75, 120, 165, 210], ap: 0.65 } },
      ai: { tags: ['damage', 'cc', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        skillshot(w, c, {
          dir,
          speed: 36,
          range: 12,
          width: 0.9,
          visual: { color: '#9fe8ff', size: 0.7, style: 'shard', trail: true },
          onHit: (u) => {
            dmg(w, c, u, isSlowed(u) ? d * 1.2 : d);
            slow(w, c, u, 0.4, 1.5, 'miraQ');
          },
        });
      },
    },
    {
      id: 'mira_w',
      name: 'Don Halkası',
      icon: '💠',
      color: '#7fd0ff',
      desc: 'Çevresinde bir don halkası patlatır; düşmanlara {dmg} büyü hasarı verir ve {root} saniye dondurur.',
      targeting: 'self',
      range: 0,
      radius: 4.5,
      cooldown: [14, 13, 12, 11],
      cost: [70, 75, 80, 85],
      values: { dmg: { base: [60, 95, 130, 165], ap: 0.45 }, root: { base: [1.0, 1.1, 1.2, 1.3] } },
      ai: { tags: ['cc', 'damage', 'aoe', 'escape'], range: 4.5 },
      cast: ({ world: w, caster: c, v }) => {
        const d = v('dmg');
        const r = v('root');
        delayedArea(w, c, {
          pos: c.pos,
          followId: c.id,
          radius: 4.5,
          delay: 0.25,
          style: 'ice',
          color: '#7fd0ff',
          onHit: (u) => {
            dmg(w, c, u, isSlowed(u) ? d * 1.2 : d);
            root(w, c, u, r);
          },
        });
      },
    },
    {
      id: 'mira_e',
      name: 'Buz Zırhı',
      icon: '🛡️',
      color: '#c0f0ff',
      desc: 'Bir müttefik şampiyona 3 saniye boyunca {shield} kalkan ve 20 zırh verir.',
      targeting: 'ally',
      targetFilter: 'ally',
      range: 9,
      cooldown: [12, 11, 10, 9],
      cost: [60, 60, 60, 60],
      values: { shield: { base: [60, 95, 130, 165], ap: 0.45 } },
      ai: { tags: ['shield'] },
      cast: ({ world: w, caster: c, target, v }) => {
        const t = target ?? c;
        shield(w, c, t, v('shield'), 3, '#c0f0ff', 'iceArmor');
        t.addBuff({ id: 'iceArmorRes', duration: 3, flat: { armor: 20 } }, c.id);
      },
    },
    {
      id: 'mira_r',
      name: 'Kar Fırtınası',
      icon: '🌨️',
      color: '#e0f8ff',
      desc: '4 saniye süren dev bir kar fırtınası çağırır; içindeki düşmanlara saniyede {dmg} büyü hasarı verir ve %50 yavaşlatır.',
      targeting: 'point',
      range: 14,
      radius: 7,
      cooldown: [90, 80, 70],
      cost: [100, 100, 100],
      values: { dmg: { base: [70, 105, 140], ap: 0.25 } },
      ai: { tags: ['damage', 'cc', 'aoe'], minEnemies: 1 },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        persistentZone(w, c, {
          pos: point,
          radius: 7,
          duration: 4,
          interval: 0.5,
          style: 'ice',
          color: '#e0f8ff',
          onTick: (z) => {
            for (const u of enemiesIn(w, c.team, z.pos, z.radius)) {
              dmg(w, c, u, (d / 2) * 1.2);
              slow(w, c, u, 0.5, 0.6, 'miraR');
            }
          },
        });
      },
    },
  ],
  model: { body: 'robed', primary: '#e0f4ff', secondary: '#5a9ad0', accent: '#9fe8ff', weapon: 'staff', head: 'crown' },
  build: ['bootsLucid', 'frostStaff', 'deathcap', 'curseBook', 'voidStaff', 'hourglass'],
  skillOrder: [0, 1, 2],
};

// ═══════════════════════════════ DORUK ═══════════════════════════════
const doruk: ChampionDef = {
  id: 'doruk',
  name: 'Doruk',
  title: 'Gök Mızrakçısı',
  role: 'marksman',
  positions: ['bot', 'top'],
  difficulty: 2,
  lore: 'Kartal Zirvesi\'nin avcı-savaşçısı. Bir mızrakla bulutların arasından geçen bir kuşu düşürebildiği söylenir. Şafak Düzeni\'nin çağrısına ilk cevap veren o oldu.',
  quote: '"Mesafe bir zırh değildir."',
  ranged: true,
  projectileSpeed: 50,
  base: { maxHp: 570, maxMana: 320, ad: 64, armor: 26, mr: 30, attackSpeed: 0.66, moveSpeed: 6.9, range: 8 },
  growth: { maxHp: 92, maxMana: 35, ad: 3.5, armor: 4.2, mr: 1.3, attackSpeed: 0.03, manaRegen: 0.08 },
  passive: {
    name: 'Keskin Göz',
    icon: '🦅',
    desc: '6 birimden uzaktaki hedeflere temel saldırıları %15 fazla hasar verir.',
    modifyAttack: (_w, c, t, d) => (vdist(c.pos, t.pos) > 6 ? d * 1.15 : d),
  },
  abilities: [
    {
      id: 'doruk_q',
      name: 'Mızrak Atışı',
      icon: '🔱',
      color: '#ffd27a',
      desc: 'Hızlı bir mızrak fırlatır; ilk vurduğu düşmana {dmg} fiziksel hasar verir.',
      targeting: 'direction',
      range: 13,
      width: 0.7,
      cooldown: [7, 6.5, 6, 5.5],
      cost: [45, 50, 55, 60],
      values: { dmg: { base: [70, 115, 160, 205], ad: 1.0 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        skillshot(w, c, {
          dir,
          speed: 52,
          range: 13,
          width: 0.7,
          visual: { color: '#ffd27a', size: 0.7, style: 'spear', trail: true },
          onHit: (u) => dmg(w, c, u, d, 'physical'),
        });
      },
    },
    {
      id: 'doruk_w',
      name: 'Geri Sıçrayış',
      icon: '↩️',
      color: '#e0c080',
      desc: 'Nişan yönünün tersine sıçrar ve 3 saniye boyunca %{as} saldırı hızı kazanır.',
      targeting: 'direction',
      range: 5,
      cooldown: [14, 13, 12, 11],
      cost: [40, 40, 40, 40],
      values: { as: { base: [30, 40, 50, 60] } },
      ai: { tags: ['escape', 'buff'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const to = vadd(c.pos, vscale(dir, -5));
        dash(w, c, to, { speed: 22 });
        c.addBuff({ id: 'dorukAS', duration: 3, pct: { attackSpeed: v('as') / 100 }, color: '#e0c080' }, c.id);
      },
    },
    {
      id: 'doruk_e',
      name: 'Diken Tuzağı',
      icon: '🪤',
      color: '#a0c060',
      desc: 'Görünmez bir tuzak kurar (30 sn). Üzerine basan ilk düşman 1.5 saniye köklenir ve {dmg} fiziksel hasar alır.',
      targeting: 'point',
      range: 9,
      radius: 1.6,
      cooldown: [12, 11, 10, 9],
      cost: [50, 50, 50, 50],
      values: { dmg: { base: [50, 90, 130, 170], ad: 0.5 } },
      ai: { tags: ['cc'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        const z = persistentZone(w, c, {
          pos: point,
          radius: 1.6,
          duration: 30,
          interval: 0.1,
          style: 'earth',
          color: '#a0c060',
          onTick: (zz) => {
            const hit = enemiesIn(w, c.team, zz.pos, zz.radius).filter((u) => u.kind === 'champion' || u.kind === 'minion' || u.kind === 'monster');
            if (!hit.length) return;
            const u = hit[0];
            root(w, c, u, 1.5);
            dmg(w, c, u, d, 'physical');
            w.fx({ kind: 'burst', pos: { ...zz.pos }, radius: 1.6, color: '#a0c060' });
            zz.duration = 0;
          },
        });
        z.hiddenFromEnemies = true;
      },
    },
    {
      id: 'doruk_r',
      name: 'Mızrak Yağmuru',
      icon: '🌧️',
      color: '#ffb040',
      desc: 'Hedef yönde uzun bir hat boyunca gökten mızraklar yağdırır; her bölge {dmg} fiziksel hasar verir ve %40 yavaşlatır.',
      targeting: 'direction',
      range: 16,
      width: 2.6,
      cooldown: [80, 70, 60],
      cost: [100, 100, 100],
      values: { dmg: { base: [180, 270, 360], ad: 1.1 } },
      ai: { tags: ['damage', 'aoe', 'cc'], minEnemies: 1 },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        const hit = new Set<number>();
        for (let i = 0; i < 6; i++) {
          const p = vadd(c.pos, vscale(dir, 2.5 + i * 2.6));
          delayedArea(w, c, {
            pos: p,
            radius: 2.6,
            delay: 0.45 + i * 0.1,
            style: 'earth',
            color: '#ffb040',
            onHit: (u) => {
              if (hit.has(u.id)) return;
              hit.add(u.id);
              dmg(w, c, u, d, 'physical');
              slow(w, c, u, 0.4, 1.5, 'dorukR');
            },
          });
        }
      },
    },
  ],
  model: { body: 'armored', primary: '#4a3a20', secondary: '#e0d0a0', accent: '#ffd27a', weapon: 'spear', head: 'helm' },
  build: ['bootsBerserk', 'infinityEdge', 'rageblade', 'phantomDancer', 'giantSlayer', 'bloodthirster'],
  skillOrder: [0, 2, 1],
};

// ═══════════════════════════════ VERA ═══════════════════════════════
const vera: ChampionDef = {
  id: 'vera',
  name: 'Vera',
  title: 'Kan Dansçısı',
  role: 'assassin',
  positions: ['jungle', 'mid'],
  difficulty: 3,
  lore: 'Gece Lejyonu\'nun en sessiz suikastçisi. Kızıl ay altında dans ederken hançerleri görünmez olur. Bir zamanlar Şafak Düzeni\'ndendi — kimse nedenini sormaya cesaret edemiyor.',
  quote: '"Son dansını bana sakladın mı?"',
  ranged: false,
  base: { maxHp: 580, maxMana: 300, ad: 64, armor: 28, mr: 32, attackSpeed: 0.7, moveSpeed: 7.1, range: 1.6 },
  growth: { maxHp: 92, maxMana: 35, ad: 3.7, armor: 4.1, mr: 1.5, attackSpeed: 0.03, manaRegen: 0.1 },
  passive: {
    name: 'Kan İzi',
    icon: '🩸',
    desc: 'Şampiyonlara verdiği yetenek hasarı 3 saniye boyunca kanama uygular: saniyede 10 (+seviye başına 3) (+%10 bonus SG) fiziksel hasar. Kanayan hedeflere %8 fazla saldırı hasarı verir.',
    onDealDamage: (w, c, t, _a, _type, isAbility) => {
      if (!isAbility || t.kind !== 'champion') return;
      const id = c.id;
      t.addBuff(
        {
          id: `veraBleed_${c.id}`,
          duration: 3,
          debuff: true,
          tickInterval: 1,
          color: '#c02040',
          onTick: (o) => {
            const src = w.getUnit(id) as Champion | undefined;
            if (src) dealDamage(w, src, o, 10 + 3 * src.level + 0.1 * src.bonusAd, 'physical', { noHooks: true, noVamp: true });
          },
        },
        c.id,
      );
    },
    modifyAttack: (_w, c, t, d) => (t.getBuff(`veraBleed_${c.id}`) ? d * 1.08 : d),
  },
  abilities: [
    {
      id: 'vera_q',
      name: 'Hançer Fırlatma',
      icon: '🔪',
      color: '#e04060',
      desc: 'Üç hançeri yelpaze şeklinde fırlatır; her biri {dmg} fiziksel hasar verir.',
      targeting: 'direction',
      range: 9,
      width: 0.6,
      cooldown: [7, 6.5, 6, 5.5],
      cost: [40, 45, 50, 55],
      values: { dmg: { base: [55, 85, 115, 145], ad: 0.7 } },
      ai: { tags: ['damage', 'farm'] },
      cast: ({ world: w, caster: c, dir, v }) => {
        const d = v('dmg');
        const base = vangle(dir);
        for (const off of [-0.22, 0, 0.22]) {
          skillshot(w, c, {
            dir: vfromAngle(base + off),
            speed: 40,
            range: 9,
            width: 0.6,
            visual: { color: '#e04060', size: 0.45, style: 'shard', trail: true },
            onHit: (u) => dmg(w, c, u, d, 'physical'),
          });
        }
      },
    },
    {
      id: 'vera_w',
      name: 'Gölge Dansı',
      icon: '💃',
      color: '#a02040',
      desc: '1.5 saniye boyunca görünmez olur (düşman kuleleri hariç), %{ms} hareket hızı kazanır. Sonraki saldırısı {dmg} ek hasar verir.',
      targeting: 'self',
      range: 0,
      cooldown: [18, 17, 16, 15],
      cost: [60, 60, 60, 60],
      values: { ms: { base: [25, 30, 35, 40] }, dmg: { base: [40, 70, 100, 130], ad: 0.5 } },
      ai: { tags: ['escape', 'engage', 'buff'] },
      cast: ({ world: w, caster: c, v }) => {
        c.state.veraW = v('dmg');
        c.addBuff({ id: 'veraStealth', duration: 1.5, pct: { moveSpeed: v('ms') / 100 }, flags: { stealth: true }, color: '#a02040' }, c.id);
        empowerNextAttack(c, 'veraEmpower', 4, '#a02040');
        w.fx({ kind: 'blink', pos: { ...c.pos }, color: '#a02040' });
      },
    },
    {
      id: 'vera_e',
      name: 'Kızıl Adım',
      icon: '🌹',
      color: '#ff5070',
      desc: 'Hedef noktaya atılır; yolundaki düşmanlara {dmg} fiziksel hasar verir ve 1 saniye %50 yavaşlatır.',
      targeting: 'point',
      range: 6,
      width: 1.2,
      cooldown: [12, 11, 10, 9],
      cost: [45, 45, 45, 45],
      values: { dmg: { base: [50, 80, 110, 140], ad: 0.6 } },
      ai: { tags: ['mobility', 'damage', 'engage', 'escape'] },
      cast: ({ world: w, caster: c, point, v }) => {
        const d = v('dmg');
        dash(w, c, point, {
          speed: 30,
          passRadius: 1.4,
          onPass: (u) => {
            if (u.team === c.team || !u.targetable || u.isStructure || u.kind === 'ward') return;
            dmg(w, c, u, d, 'physical');
            slow(w, c, u, 0.5, 1, 'veraE');
          },
        });
      },
    },
    {
      id: 'vera_r',
      name: 'Kızıl Ay',
      icon: '🌕',
      color: '#ff2040',
      desc: 'Hedef düşman şampiyonun arkasına ışınlanır ve {dmg} fiziksel hasar verir. Hedefin eksik canının her %1\'i için hasar %1 artar.',
      targeting: 'unit',
      targetFilter: 'enemy',
      range: 8,
      cooldown: [80, 65, 50],
      cost: [100, 100, 100],
      values: { dmg: { base: [150, 250, 350], bonusAd: 1.1 } },
      ai: { tags: ['execute', 'damage', 'engage'] },
      cast: ({ world: w, caster: c, target, v }) => {
        if (!target || target.kind !== 'champion') return false;
        const dir = vdir(c.pos, target.pos);
        blink(w, c, vadd(target.pos, vscale(dir, target.radius + 1)), '#ff2040');
        c.facing = vangle(vdir(c.pos, target.pos));
        const missing = 1 - target.hp / target.stats.maxHp;
        w.fx({ kind: 'slash', pos: { ...target.pos }, angle: c.facing, color: '#ff2040', radius: 2.5 });
        dmg(w, c, target, v('dmg') * (1 + missing), 'physical');
      },
    },
  ],
  model: { body: 'slim', primary: '#3a0a18', secondary: '#c03050', accent: '#ff4060', weapon: 'daggers', head: 'hair' },
  build: ['bootsSwift', 'shadowblade', 'tripleForce', 'blackCleaver', 'giantSlayer', 'hourglass'],
  skillOrder: [0, 2, 1],
};

// Vera'nın güçlendirilmiş saldırısı (pasife ek kanca)
const veraPassiveHit = vera.passive.onAttackHit;
vera.passive.onAttackHit = (w, c, t, crit) => {
  veraPassiveHit?.(w, c, t, crit);
  if (c.getBuff('veraEmpower')) {
    c.removeBuff('veraEmpower');
    c.removeBuff('veraStealth');
    dmg(w, c, t, c.state.veraW ?? 0, 'physical');
    w.fx({ kind: 'slash', pos: { ...t.pos }, angle: c.facing, color: '#ff2040', radius: 1.8 });
  }
};

export const CHAMPIONS: ChampionDef[] = [taryn, korhan, lyra, kael, selin, brakk, nyx, oren, mira, doruk, vera];

export const CHAMPION_BY_ID: Record<string, ChampionDef> = Object.fromEntries(CHAMPIONS.map((c) => [c.id, c]));
