import type { ItemDef } from '../sim/defs';
import { dealDamage } from '../sim/combat';
import { vdist } from '../core/math';

/**
 * Eşya listesi. `cost` her zaman TOPLAM maliyettir (bileşenler dahil);
 * sahip olunan bileşenlerin bedeli satın alırken düşülür.
 */
export const ITEMS: ItemDef[] = [
  // ───────── Temel ─────────
  { id: 'longsword', name: 'Uzun Kılıç', icon: '🗡️', color: '#c9a36b', cost: 350, category: 'basic', tier: 'basic', stats: { ad: 10 } },
  { id: 'dagger', name: 'Hançer', icon: '🔪', color: '#c9a36b', cost: 300, category: 'basic', tier: 'basic', stats: {}, pct: { attackSpeed: 0.12 } },
  { id: 'gloves', name: 'Çevik Eldiven', icon: '🧤', color: '#c9a36b', cost: 400, category: 'basic', tier: 'basic', stats: { crit: 0.15 } },
  { id: 'tome', name: 'Büyü Kitabı', icon: '📘', color: '#8a7bff', cost: 435, category: 'basic', tier: 'basic', stats: { ap: 20 } },
  { id: 'sapphire', name: 'Safir', icon: '🔷', color: '#5fb6ff', cost: 350, category: 'basic', tier: 'basic', stats: { maxMana: 250 } },
  { id: 'ruby', name: 'Yakut', icon: '❤️', color: '#ff6a6a', cost: 400, category: 'basic', tier: 'basic', stats: { maxHp: 150 } },
  { id: 'cloth', name: 'Bez Zırh', icon: '🥋', color: '#9aa7b5', cost: 300, category: 'basic', tier: 'basic', stats: { armor: 15 } },
  { id: 'cloak', name: 'Büyü Pelerini', icon: '🧣', color: '#9aa7b5', cost: 450, category: 'basic', tier: 'basic', stats: { mr: 25 } },
  { id: 'boots', name: 'Basit Çizme', icon: '👢', color: '#b98a5a', cost: 300, category: 'boots', tier: 'basic', stats: { moveSpeed: 0.8 } },
  { id: 'potion', name: 'Şifa Kristali', icon: '🧪', color: '#ff6a9a', cost: 50, category: 'basic', tier: 'basic', stats: { hpRegen: 2.5 }, passive: 'Taşındığı sürece can yenilenmesi sağlar.' },

  // ───────── Destansı ─────────
  { id: 'pickaxe', name: 'Madenci Kazması', icon: '⛏️', color: '#d8b070', cost: 875, category: 'attack', tier: 'epic', stats: { ad: 25 } },
  { id: 'vampScepter', name: 'Vampir Asası', icon: '🩸', color: '#d05050', cost: 900, from: ['longsword'], category: 'attack', tier: 'epic', stats: { ad: 15, lifesteal: 0.1 } },
  { id: 'zeal', name: 'Coşku', icon: '💨', color: '#e0c060', cost: 1050, from: ['dagger', 'gloves'], category: 'attack', tier: 'epic', stats: { crit: 0.15 }, pct: { attackSpeed: 0.15, moveSpeed: 0.04 }, uniqueGroup: 'zeal' },
  { id: 'codex', name: 'Kadim Kodeks', icon: '📜', color: '#8a7bff', cost: 900, from: ['tome'], category: 'magic', tier: 'epic', stats: { ap: 30, abilityHaste: 10 } },
  { id: 'wand', name: 'Patlayıcı Değnek', icon: '🪄', color: '#8a7bff', cost: 850, category: 'magic', tier: 'epic', stats: { ap: 40 } },
  { id: 'kindlegem', name: 'Kor Taşı', icon: '💎', color: '#ff8a6a', cost: 800, from: ['ruby'], category: 'defense', tier: 'epic', stats: { maxHp: 200, abilityHaste: 10 } },
  { id: 'chainvest', name: 'Zincir Yelek', icon: '🦺', color: '#9aa7b5', cost: 800, from: ['cloth'], category: 'defense', tier: 'epic', stats: { armor: 40 } },
  { id: 'giantBelt', name: 'Dev Kemeri', icon: '🎗️', color: '#ff6a6a', cost: 900, from: ['ruby'], category: 'defense', tier: 'epic', stats: { maxHp: 350 } },
  { id: 'negatron', name: 'Ters Akım Pelerini', icon: '🌀', color: '#7ad0ff', cost: 900, from: ['cloak'], category: 'defense', tier: 'epic', stats: { mr: 45 } },

  // ───────── Çizmeler ─────────
  { id: 'bootsSwift', name: 'Rüzgar Çizmesi', icon: '🌪️', color: '#b98a5a', cost: 900, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 2.0 } },
  { id: 'bootsBerserk', name: 'Savaşçı Çizmesi', icon: '🥾', color: '#b98a5a', cost: 1000, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 1.4 }, pct: { attackSpeed: 0.3 } },
  { id: 'bootsSorc', name: 'Büyücü Çizmesi', icon: '🔮', color: '#b98a5a', cost: 1050, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 1.4, magicPen: 0.12 } },
  { id: 'bootsPlated', name: 'Demir Çizme', icon: '🛡️', color: '#b98a5a', cost: 1000, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 1.4, armor: 20 }, passive: 'Minyon ve kulelerden alınan hasar %12 azalır.', onTakeDamage: (_w, _c, src, amt) => (src && (src.kind === 'minion' || src.kind === 'tower') ? amt * 0.88 : amt) },
  { id: 'bootsMerc', name: 'Kararlılık Çizmesi', icon: '⚙️', color: '#b98a5a', cost: 1050, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 1.4, mr: 25, tenacity: 0.3 } },
  { id: 'bootsLucid', name: 'Bilgelik Çizmesi', icon: '✨', color: '#b98a5a', cost: 950, from: ['boots'], category: 'boots', tier: 'boots', stats: { moveSpeed: 1.4, abilityHaste: 20 } },

  // ───────── Efsanevi: Saldırı ─────────
  {
    id: 'infinityEdge',
    name: 'Sonsuzluk Kılıcı',
    icon: '⚔️',
    color: '#ffcf5a',
    cost: 3400,
    from: ['pickaxe', 'gloves', 'longsword'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 65, crit: 0.2, critDamage: 0.35 },
    passive: 'Kritik vuruşlar +%35 ek hasar verir.',
  },
  {
    id: 'bloodthirster',
    name: 'Kan Emici',
    icon: '🍷',
    color: '#d04050',
    cost: 3300,
    from: ['vampScepter', 'pickaxe'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 55, lifesteal: 0.2 },
    passive: 'Can çalma ile tam cana ulaşınca fazla iyileşme kalkana dönüşür (en fazla 250).',
    onDealDamage: (w, c, _t, amt, _type, isAbility) => {
      if (isAbility) return;
      if (c.hp >= c.stats.maxHp - 1) {
        const b = c.getBuff('btShield');
        const cur = b?.shield ?? 0;
        c.addBuff({ id: 'btShield', duration: 6, shield: Math.min(250, cur + amt * 0.2), color: '#d04050' }, c.id);
        void w;
      }
    },
  },
  {
    id: 'phantomDancer',
    name: 'Hayalet Dansçı',
    icon: '👻',
    color: '#c9d6ff',
    cost: 2700,
    from: ['zeal', 'dagger'],
    category: 'attack',
    tier: 'legendary',
    stats: { crit: 0.25 },
    pct: { attackSpeed: 0.4, moveSpeed: 0.07 },
    uniqueGroup: 'zeal',
    passive: 'Birimlerin arasından süzülür, hız kazanır.',
  },
  {
    id: 'tripleForce',
    name: 'Üçlü Güç',
    icon: '🔱',
    color: '#ffd27a',
    cost: 3300,
    from: ['kindlegem', 'pickaxe', 'dagger'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 35, maxHp: 250, abilityHaste: 20 },
    pct: { attackSpeed: 0.3 },
    uniqueGroup: 'spellblade',
    passive: 'Büyü Kılıcı: Yetenek kullandıktan sonraki ilk saldırı +%150 temel SG ek hasar verir.',
    onCast: (w, c) => {
      if (w.time - (c.state.sbUsed ?? -10) > 1.5) c.state.sbReady = 1;
    },
    onAttackHit: (w, c, t) => {
      if (c.state.sbReady === 1) {
        c.state.sbReady = 0;
        c.state.sbUsed = w.time;
        dealDamage(w, c, t, (c.base.ad + c.growth.ad * (c.level - 1)) * 1.5, 'physical', { noHooks: true });
        w.fx({ kind: 'burst', pos: { ...t.pos }, color: '#ffd27a', radius: 1 });
      }
    },
  },
  {
    id: 'blackCleaver',
    name: 'Kara Balta',
    icon: '🪓',
    color: '#8a5050',
    cost: 3000,
    from: ['kindlegem', 'pickaxe'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 45, maxHp: 350, abilityHaste: 20 },
    passive: 'Şampiyonlara verilen fiziksel hasar zırhlarını %5 azaltır (6 yığın).',
    onDealDamage: (_w, c, t, _a, type) => {
      if (type === 'physical' && t.kind === 'champion') t.addBuff({ id: 'cleave', duration: 5, maxStacks: 6, pct: { armor: -0.05 }, debuff: true, color: '#8a5050' }, c.id);
    },
  },
  {
    id: 'giantSlayer',
    name: 'Dev Avcısı',
    icon: '🏹',
    color: '#e0b060',
    cost: 3000,
    from: ['pickaxe', 'gloves'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 40, crit: 0.2, armorPen: 0.35 },
    passive: 'Hedefin zırhının %35\'ini yok sayar.',
  },
  {
    id: 'shadowblade',
    name: 'Gölge Bıçağı',
    icon: '🌑',
    color: '#6a5a8a',
    cost: 2900,
    from: ['pickaxe', 'longsword'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 55, lethality: 18, abilityHaste: 15 },
    passive: 'Şampiyon öldürünce 1.5 sn görünmezlik yerine +%30 hareket hızı kazanır.',
    onKill: (_w, c) => {
      c.addBuff({ id: 'shadowRush', duration: 2, pct: { moveSpeed: 0.3 } }, c.id);
    },
  },
  {
    id: 'rageblade',
    name: 'Öfke Pençesi',
    icon: '🐾',
    color: '#e07040',
    cost: 2900,
    from: ['dagger', 'pickaxe', 'tome'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 30, ap: 30 },
    pct: { attackSpeed: 0.3 },
    passive: 'Saldırılar 15 (+%10 YG) ek büyü hasarı verir.',
    onAttackHit: (w, c, t) => {
      dealDamage(w, c, t, 15 + c.stats.ap * 0.1, 'magic', { noHooks: true });
    },
  },
  {
    id: 'titanBelt',
    name: 'Titan Kemeri',
    icon: '🏋️',
    color: '#c07050',
    cost: 3100,
    from: ['giantBelt', 'pickaxe'],
    category: 'attack',
    tier: 'legendary',
    stats: { ad: 45, maxHp: 450 },
    passive: 'Canın %30\'un altına düşünce 250 + %15 bonus can kalkan (60 sn bekleme).',
    onTick: (w, c) => {
      if (c.hp / c.stats.maxHp < 0.3 && w.time - (c.state.titanAt ?? -999) > 60) {
        c.state.titanAt = w.time;
        c.addBuff({ id: 'titanShield', duration: 4, shield: 250 + c.bonusHp * 0.15, color: '#c07050' }, c.id);
        w.fx({ kind: 'shield', pos: { ...c.pos }, followId: c.id, color: '#ffb070', duration: 4 });
      }
    },
  },

  // ───────── Efsanevi: Büyü ─────────
  {
    id: 'deathcap',
    name: 'Mutlak Taç',
    icon: '👑',
    color: '#b080ff',
    cost: 3600,
    from: ['wand', 'tome', 'tome'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 110 },
    pct: { ap: 0.3 },
    uniqueGroup: 'deathcap',
    passive: 'Toplam yetenek gücünü %30 artırır.',
  },
  {
    id: 'voidStaff',
    name: 'Hiçlik Asası',
    icon: '🕳️',
    color: '#9a60ff',
    cost: 2900,
    from: ['wand', 'tome'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 70, magicPen: 0.4 },
    passive: 'Büyü direncinin %40\'ını yok sayar.',
  },
  {
    id: 'echoStaff',
    name: 'Yankı Asası',
    icon: '🔊',
    color: '#7ab0ff',
    cost: 3100,
    from: ['codex', 'sapphire'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 80, abilityHaste: 15, maxMana: 300 },
    passive: 'Yankı: Yetenek hasarı 8 sn\'de bir hedefe ve yakınına 90 (+%10 YG) ek büyü hasarı verir.',
    onDealDamage: (w, c, t, _a, _type, isAbility) => {
      if (!isAbility || w.time - (c.state.echoAt ?? -99) < 8 || t.isStructure) return;
      c.state.echoAt = w.time;
      w.fx({ kind: 'burst', pos: { ...t.pos }, color: '#7ab0ff', radius: 3 });
      for (const u of w.unitsInRadius(t.pos, 3.5)) {
        if (u.team !== c.team && u.targetable && !u.isStructure && u.kind !== 'ward') dealDamage(w, c, u, 90 + c.stats.ap * 0.1, 'magic', { noHooks: true });
      }
    },
  },
  {
    id: 'hourglass',
    name: 'Kum Saati',
    icon: '⏳',
    color: '#ffd27a',
    cost: 3000,
    from: ['codex', 'chainvest'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 75, armor: 45, abilityHaste: 15 },
    passive: 'Ölümcül hasar aldığında 2 sn duraklar ve dokunulmaz olur (120 sn bekleme).',
    onTakeDamage: (w, c, _src, amt) => {
      if (amt >= c.hp && w.time - (c.state.hourglassAt ?? -999) > 120) {
        c.state.hourglassAt = w.time;
        c.hp = Math.max(1, c.hp - 1);
        c.addBuff({ id: 'stasis', duration: 2, flags: { invulnerable: true, untargetable: true, stun: true }, debuff: false, color: '#ffd27a' }, c.id);
        w.fx({ kind: 'shield', pos: { ...c.pos }, followId: c.id, color: '#ffd27a', duration: 2 });
        return 0;
      }
      return amt;
    },
  },
  {
    id: 'frostStaff',
    name: 'Buz Asası',
    icon: '❄️',
    color: '#9fe8ff',
    cost: 2900,
    from: ['wand', 'giantBelt'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 70, maxHp: 350 },
    passive: 'Yetenek hasarı hedefi 1 sn %25 yavaşlatır.',
    onDealDamage: (_w, c, t, _a, _type, isAbility) => {
      if (isAbility && !t.isStructure) t.addBuff({ id: 'frostSlow', duration: 1, flags: { slow: 0.25 }, debuff: true, color: '#9fe8ff' }, c.id);
    },
  },
  {
    id: 'curseBook',
    name: 'Lanet Kitabı',
    icon: '📕',
    color: '#a04060',
    cost: 2900,
    from: ['codex', 'tome'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 75, abilityHaste: 20 },
    passive: 'Büyü hasarı şampiyonlara Ağır Yaralar uygular (iyileşme -%40).',
    onDealDamage: (_w, c, t, _a, type) => {
      if (type === 'magic' && t.kind === 'champion') t.addBuff({ id: 'grievous', duration: 3, debuff: true, color: '#aa3333' }, c.id);
    },
  },
  {
    id: 'sageStaff',
    name: 'Bilge Asası',
    icon: '🌟',
    color: '#5fb6ff',
    cost: 2800,
    from: ['sapphire', 'codex'],
    category: 'magic',
    tier: 'legendary',
    stats: { ap: 60, maxMana: 700, abilityHaste: 20, manaRegen: 2 },
    passive: 'Maksimum mananın %2\'si kadar ek yetenek gücü.',
    dynamicStats: (c) => ({ ap: c.stats.maxMana * 0.02 }),
  },

  // ───────── Efsanevi: Savunma ─────────
  {
    id: 'sunCloak',
    name: 'Güneş Pelerini',
    icon: '☀️',
    color: '#ff9a40',
    cost: 2700,
    from: ['chainvest', 'giantBelt'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 400, armor: 40 },
    passive: 'Yakındaki düşmanlara saniyede 14 (+%1 bonus can) büyü hasarı verir.',
    onTick: (w, c) => {
      if (w.time - (c.state.sunAt ?? 0) < 1) return;
      c.state.sunAt = w.time;
      for (const u of w.unitsInRadius(c.pos, 3.6)) {
        if (u.team !== c.team && u.targetable && !u.isStructure && u.kind !== 'ward') dealDamage(w, c, u, (14 + c.bonusHp * 0.01) * (u.kind === 'minion' ? 1.5 : 1), 'magic', { noHooks: true, noVamp: true });
      }
    },
  },
  {
    id: 'thornmail',
    name: 'Dikenli Zırh',
    icon: '🌵',
    color: '#7aa060',
    cost: 2700,
    from: ['chainvest', 'ruby'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 300, armor: 70 },
    passive: 'Şampiyonlardan hasar alınca saldırgana 15 (+%10 zırh) büyü hasarı yansıtır ve Ağır Yaralar uygular.',
    onTakeDamage: (w, c, src, amt) => {
      if (src && src.kind === 'champion' && src.alive && w.time - (c.state.thornAt ?? -9) > 0.5 && vdist(src.pos, c.pos) < 9) {
        c.state.thornAt = w.time;
        dealDamage(w, c, src, 15 + c.stats.armor * 0.1, 'magic', { noHooks: true, noVamp: true });
        src.addBuff({ id: 'grievous', duration: 3, debuff: true, color: '#aa3333' }, c.id);
      }
      return amt;
    },
  },
  {
    id: 'spiritVisage',
    name: 'Ruh Kalkanı',
    icon: '🧿',
    color: '#5ad0a0',
    cost: 2800,
    from: ['negatron', 'kindlegem'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 450, mr: 55, abilityHaste: 10, hpRegen: 4 },
    passive: 'Can yenilenmesi güçlendirilmiş.',
  },
  {
    id: 'heartOfGiant',
    name: 'Dev Kalbi',
    icon: '🫀',
    color: '#ff5a5a',
    cost: 3000,
    from: ['giantBelt', 'kindlegem'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 850, hpRegen: 8 },
    passive: 'Devasa can ve yenilenme.',
  },
  {
    id: 'stonePlate',
    name: 'Taş Levha',
    icon: '🪨',
    color: '#8a8a8a',
    cost: 2800,
    from: ['chainvest', 'giantBelt'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 400, armor: 60 },
    passive: 'Tüm alınan hasar %8 azalır.',
    onTakeDamage: (_w, _c, _s, amt) => amt * 0.92,
  },
  {
    id: 'natureForce',
    name: 'Doğa Gücü',
    icon: '🍃',
    color: '#60c070',
    cost: 2800,
    from: ['negatron', 'giantBelt'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 350, mr: 70 },
    pct: { moveSpeed: 0.05 },
    passive: 'Büyü hasarına karşı yüksek direnç ve hız.',
  },
  {
    id: 'beacon',
    name: 'Kurtuluş Feneri',
    icon: '🏮',
    color: '#ffe27a',
    cost: 2300,
    from: ['kindlegem', 'sapphire'],
    category: 'defense',
    tier: 'legendary',
    stats: { maxHp: 250, abilityHaste: 20, hpRegen: 3, manaRegen: 3 },
    passive: 'Yakındaki müttefik şampiyonlar saniyede 6 can yeniler.',
    onTick: (w, c) => {
      if (w.time - (c.state.beaconAt ?? 0) < 1) return;
      c.state.beaconAt = w.time;
      for (const a of w.champions) if (a.team === c.team && a.alive && a !== c && vdist(a.pos, c.pos) < 10) a.hp = Math.min(a.stats.maxHp, a.hp + 6);
    },
  },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/** Bir eşyanın hangi eşyaların bileşeni olduğu. */
export function itemsBuiltFrom(id: string): ItemDef[] {
  return ITEMS.filter((i) => i.from?.includes(id));
}
