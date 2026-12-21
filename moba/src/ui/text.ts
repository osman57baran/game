import type { AbilityDef, ItemDef, Scal } from '../sim/defs';
import type { Champion } from '../sim/Champion';
import type { Role, Position, Stats } from '../sim/types';
import { scalValue } from '../sim/championSystem';

export const ROLE_NAMES: Record<Role, string> = {
  tank: 'Tank',
  fighter: 'Savaşçı',
  assassin: 'Suikastçı',
  mage: 'Büyücü',
  marksman: 'Nişancı',
  support: 'Destek',
};

export const ROLE_ICONS: Record<Role, string> = {
  tank: '🛡️',
  fighter: '⚔️',
  assassin: '🗡️',
  mage: '🔮',
  marksman: '🏹',
  support: '✨',
};

export const POSITION_NAMES: Record<Position, string> = {
  top: 'Üst Koridor',
  jungle: 'Orman',
  mid: 'Orta Koridor',
  bot: 'Alt Koridor (Nişancı)',
  support: 'Destek',
};

export const STAT_NAMES: Partial<Record<keyof Stats, string>> = {
  maxHp: 'Can',
  maxMana: 'Mana',
  ad: 'Saldırı Gücü',
  ap: 'Yetenek Gücü',
  armor: 'Zırh',
  mr: 'Büyü Direnci',
  attackSpeed: 'Saldırı Hızı',
  moveSpeed: 'Hareket Hızı',
  hpRegen: 'Can Yenileme',
  manaRegen: 'Mana Yenileme',
  crit: 'Kritik Şansı',
  critDamage: 'Kritik Hasarı',
  lifesteal: 'Can Çalma',
  omnivamp: 'Tüm Can Çalma',
  abilityHaste: 'Yetenek Hızı',
  armorPen: 'Zırh Delme',
  magicPen: 'Büyü Delme',
  lethality: 'Ölümcüllük',
  tenacity: 'Direnç',
};

const PCT_STATS = new Set(['crit', 'critDamage', 'lifesteal', 'omnivamp', 'armorPen', 'magicPen', 'tenacity']);

export function formatStatLine(key: keyof Stats, v: number, isPct = false): string {
  const name = STAT_NAMES[key] ?? key;
  if (isPct || PCT_STATS.has(key)) return `+%${Math.round(v * 100)} ${name}`;
  if (key === 'moveSpeed') return `+${v.toFixed(1)} ${name}`;
  return `+${Math.round(v)} ${name}`;
}

export function itemStatLines(it: ItemDef): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(it.stats)) if (v) out.push(formatStatLine(k as keyof Stats, v));
  for (const [k, v] of Object.entries(it.pct ?? {})) if (v) out.push(formatStatLine(k as keyof Stats, v, true));
  return out;
}

function scalText(s: Scal): string {
  const base = s.base.map((b) => (Number.isInteger(b) ? b : b.toFixed(1))).join('/');
  const parts: string[] = [];
  if (s.ap) parts.push(`%${Math.round(s.ap * 100)} YG`);
  if (s.ad) parts.push(`%${Math.round(s.ad * 100)} SG`);
  if (s.bonusAd) parts.push(`%${Math.round(s.bonusAd * 100)} bonus SG`);
  if (s.maxHp) parts.push(`%${Math.round(s.maxHp * 100)} maks. can`);
  if (s.bonusHp) parts.push(`%${Math.round(s.bonusHp * 100)} bonus can`);
  if (s.armor) parts.push(`%${Math.round(s.armor * 100)} zırh`);
  return parts.length ? `${base} (+${parts.join(', ')})` : base;
}

/** Yetenek açıklaması; şampiyon verilirse mevcut değerler gösterilir. */
export function abilityDescription(a: AbilityDef, c?: Champion, slot?: number): string {
  return a.desc.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const s = a.values[key];
    if (!s) return key;
    if (c && slot !== undefined && c.abilityRanks[slot] > 0) {
      const v = scalValue(c, s, c.abilityRanks[slot]);
      return `<b class="val">${Number.isInteger(s.base[0]) ? Math.round(v) : v.toFixed(1)}</b>`;
    }
    return `<b class="val">${scalText(s)}</b>`;
  });
}

export function cooldownText(a: AbilityDef): string {
  return a.cooldown.join('/') + ' sn';
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}
