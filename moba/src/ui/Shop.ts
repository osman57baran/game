import type { Game } from '../game/Game';
import { ITEMS, ITEM_BY_ID, itemsBuiltFrom } from '../data/items';
import type { ItemCategory, ItemDef } from '../sim/defs';
import { canBuy, purchaseCost } from '../sim/championSystem';
import { escapeHtml, itemStatLines } from './text';

type Tab = 'rec' | ItemCategory;
const TABS: { id: Tab; label: string }[] = [
  { id: 'rec', label: '⭐ Önerilen' },
  { id: 'attack', label: '⚔ Saldırı' },
  { id: 'magic', label: '✦ Büyü' },
  { id: 'defense', label: '🛡 Savunma' },
  { id: 'boots', label: '👢 Çizme' },
  { id: 'basic', label: '◇ Temel' },
];

/** Mağaza paneli: kategoriler, yapım ağacı, satın al/sat. */
export class Shop {
  open = false;
  private el: HTMLDivElement;
  private tab: Tab = 'rec';
  private selected: ItemDef | null = null;
  private sellSlot = -1;

  constructor(parent: HTMLElement, private game: Game) {
    this.el = document.createElement('div');
    this.el.className = 'shop';
    this.el.innerHTML = `<div class="shop-box">
      <div class="shop-head"><h2>Vadi Pazarı</h2><span class="shop-gold">🪙 <b></b></span><span class="shop-warn">Uzaktasın: satın almak için çeşmeye dön</span><button class="shop-close" title="Kapat (P / Esc)">✕</button></div>
      <div class="shop-tabs">${TABS.map((t) => `<button data-tab="${t.id}">${t.label}</button>`).join('')}</div>
      <div class="shop-body"><div class="shop-grid"></div><div class="shop-detail"></div></div>
      <div class="shop-inv"></div>
    </div>`;
    parent.appendChild(this.el);
    this.el.querySelector('.shop-close')!.addEventListener('click', () => this.toggle(false));
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.el) this.toggle(false);
      const tab = t.closest<HTMLElement>('[data-tab]');
      if (tab) {
        this.tab = tab.dataset.tab as Tab;
        this.render();
        return;
      }
      const it = t.closest<HTMLElement>('[data-item]');
      if (it) {
        this.selected = ITEM_BY_ID[it.dataset.item!];
        this.sellSlot = -1;
        this.render();
        return;
      }
      const inv = t.closest<HTMLElement>('[data-inv]');
      if (inv) {
        const slot = Number(inv.dataset.inv);
        const item = this.game.player.items[slot];
        if (item) {
          this.selected = item;
          this.sellSlot = slot;
          this.render();
        }
        return;
      }
      if (t.closest('[data-buy]') && this.selected) {
        if (this.game.buy(this.selected.id)) this.render();
        return;
      }
      if (t.closest('[data-sell]') && this.sellSlot >= 0) {
        this.game.sell(this.sellSlot);
        this.sellSlot = -1;
        this.selected = null;
        this.render();
      }
    });
    this.el.addEventListener('dblclick', (e) => {
      const it = (e.target as HTMLElement).closest<HTMLElement>('[data-item]');
      if (it) {
        this.game.buy(it.dataset.item!);
        this.render();
      }
    });
    this.el.addEventListener('contextmenu', (e) => {
      const it = (e.target as HTMLElement).closest<HTMLElement>('[data-item]');
      if (it) {
        e.preventDefault();
        this.game.buy(it.dataset.item!);
        this.render();
      }
    });
  }

  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
    this.el.classList.toggle('show', this.open);
    if (this.open) {
      if (!this.selected) {
        const p = this.game.player;
        const next = p.def.build.find((id) => !p.items.some((i) => i?.id === id));
        this.selected = next ? ITEM_BY_ID[next] : null;
      }
      this.render();
    }
  }

  refresh(): void {
    if (this.open) this.render();
  }

  private itemsForTab(): ItemDef[] {
    const p = this.game.player;
    if (this.tab === 'rec') {
      const ids = new Set<string>();
      for (const id of p.def.build) {
        const it = ITEM_BY_ID[id];
        for (const f of it.from ?? []) {
          ids.add(f);
          for (const ff of ITEM_BY_ID[f]?.from ?? []) ids.add(ff);
        }
        ids.add(id);
      }
      return [...ids].map((id) => ITEM_BY_ID[id]).filter(Boolean).sort((a, b) => a.cost - b.cost);
    }
    return ITEMS.filter((i) => i.category === this.tab || (this.tab === 'boots' && i.category === 'boots')).sort((a, b) => a.cost - b.cost);
  }

  private render(): void {
    const g = this.game;
    const p = g.player;
    const w = g.world;
    this.el.querySelector('.shop-gold b')!.textContent = String(Math.floor(p.gold));
    this.el.querySelector('.shop-warn')!.classList.toggle('show', !w.canShop(p));
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    const list = this.itemsForTab();
    const grid = this.el.querySelector('.shop-grid')!;
    const html = list
      .map((it) => {
        const { cost } = purchaseCost(p, it);
        const owned = p.items.some((x) => x?.id === it.id);
        const r = canBuy(w, p, it.id);
        const cls = ['sitem', this.selected?.id === it.id ? 'sel' : '', r === 'ok' ? 'can' : r === 'gold' ? 'poor' : 'no', owned ? 'owned' : '', it.tier].join(' ');
        return `<div class="${cls}" data-item="${it.id}" title="${escapeHtml(it.name)}"><span class="si-ic" style="--c:${it.color}">${it.icon}</span><span class="si-cost">${cost}</span></div>`;
      })
      .join('');
    if (grid.innerHTML !== html) grid.innerHTML = html;

    const d = this.el.querySelector('.shop-detail')!;
    const s = this.selected;
    if (s) {
      const { cost } = purchaseCost(p, s);
      const r = canBuy(w, p, s.id);
      const comps = (s.from ?? []).map((id) => ITEM_BY_ID[id]);
      const builds = itemsBuiltFrom(s.id);
      const node = (it: ItemDef) => `<div class="tree-node ${p.items.some((x) => x?.id === it.id) ? 'have' : ''}" data-item="${it.id}"><span style="--c:${it.color}">${it.icon}</span><small>${it.cost}</small></div>`;
      const dhtml = `
        <div class="sd-head"><span class="sd-ic" style="--c:${s.color}">${s.icon}</span><div><h3>${escapeHtml(s.name)}</h3><small>${s.tier === 'legendary' ? 'Efsanevi' : s.tier === 'epic' ? 'Destansı' : s.tier === 'boots' ? 'Çizme' : 'Temel'} · Toplam ${s.cost} altın</small></div></div>
        <div class="sd-stats">${itemStatLines(s).map((l) => `<div>${l}</div>`).join('')}</div>
        ${s.passive ? `<p class="sd-passive">${escapeHtml(s.passive)}</p>` : ''}
        ${comps.length ? `<div class="tree"><small>Tarif</small><div class="tree-row">${comps.map(node).join('<span class="plus">+</span>')}</div></div>` : ''}
        ${builds.length ? `<div class="tree"><small>Yükseltilir</small><div class="tree-row">${builds.map(node).join('')}</div></div>` : ''}
        <div class="sd-actions">
          ${this.sellSlot >= 0 ? `<button class="sell" data-sell>Sat (+${Math.floor(s.cost * 0.7)})</button>` : `<button class="buy ${r === 'ok' ? '' : 'dis'}" data-buy>Satın Al · ${cost} 🪙</button>`}
        </div>
        <p class="sd-hint">${r === 'range' ? 'Satın almak için çeşmede olmalısın.' : r === 'gold' ? `${Math.ceil(cost - p.gold)} altın daha gerekli.` : r === 'slots' ? 'Envanter dolu.' : r === 'unique' ? 'Bu türden yalnızca bir tane taşıyabilirsin.' : 'Çift tık / sağ tık ile hızlı satın al.'}</p>`;
      if (d.innerHTML !== dhtml) d.innerHTML = dhtml;
    } else d.innerHTML = '<p class="sd-hint">Bir eşya seç.</p>';

    const inv = this.el.querySelector('.shop-inv')!;
    const ihtml = p.items.map((it, i) => `<div class="inv-slot ${it ? '' : 'empty'} ${this.sellSlot === i ? 'sel' : ''}" data-inv="${i}">${it ? `<span style="--c:${it.color}">${it.icon}</span>` : ''}</div>`).join('');
    if (inv.innerHTML !== ihtml) inv.innerHTML = ihtml;
  }
}
