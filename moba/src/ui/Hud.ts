import type { Game } from '../game/Game';
import type { GameEvent } from '../sim/types';
import { Champion, xpToNext, MAX_LEVEL, WARD_RECHARGE } from '../sim/Champion';
import { formatTime } from '../core/math';
import { portrait } from '../render/portraits';
import { Minimap } from './Minimap';
import { Shop } from './Shop';
import { abilityDescription, escapeHtml, itemStatLines } from './text';
import { SUMMONER_INFO } from '../sim/championSystem';
import { sfx } from '../audio/Sfx';
import { openSettings } from './menus';
import type { ItemDef } from '../sim/defs';

const KEYS = ['Q', 'W', 'E', 'R'];

/** Oyun içi arayüz. */
export class Hud {
  readonly el: HTMLDivElement;
  readonly minimap: Minimap;
  readonly shop: Shop;
  hoverSlot = -1;
  private $: Record<string, HTMLElement> = {};
  private abilityEls: HTMLElement[] = [];
  private sumEls: HTMLElement[] = [];
  private itemEls: HTMLElement[] = [];
  private announceQueue: { text: string; sub?: string; cls: string }[] = [];
  private announceT = 0;
  private slowT = 0;
  private menuOpen = false;
  private scoreboardEl: HTMLDivElement;
  private tooltip: HTMLDivElement;
  private msgT = 0;
  private statsOpen = false;

  constructor(private root: HTMLElement, private game: Game) {
    const el = document.createElement('div');
    el.className = 'hud' + (game.controls.touch ? ' touch' : '');
    this.el = el;
    const p = game.player;
    el.innerHTML = `
      <div class="topbar">
        <div class="tb-team blue"><span class="tb-kills" data-k="k0">0</span><span class="tb-sub"><span data-k="t0">0</span>🏰 <span data-k="d0">0</span>🐉</span></div>
        <div class="tb-mid"><div class="tb-time" data-k="time">00:00</div>${game.net ? '<div class="tb-net" data-k="net">🌐</div>' : ''}<div class="tb-kda" data-k="kda">0 / 0 / 0 · 0 CS</div></div>
        <div class="tb-team red"><span class="tb-sub"><span data-k="d1">0</span>🐉 <span data-k="t1">0</span>🏰</span><span class="tb-kills" data-k="k1">0</span></div>
      </div>
      <div class="tb-buttons">
        <button class="ibtn" data-act="score" title="Skor Tablosu (Tab)">📊</button>
        <button class="ibtn" data-act="menu" title="Menü (Esc)">☰</button>
      </div>
      <div class="killfeed"></div>
      <div class="announce"><div class="an-text"></div><div class="an-sub"></div></div>
      <div class="flashmsg"></div>
      <div class="death"><div class="death-title">Yenik düştün</div><div class="death-timer" data-k="death">10</div><div class="death-sub">Bu sırada mağazadan alışveriş yapabilirsin</div></div>
      <div class="buffbar"></div>
      <div class="stats-panel"></div>
      <div class="bottom">
        <div class="portrait"><img src="${portrait(p.def.id)}" alt=""><div class="lvl" data-k="lvl">1</div><svg class="xp" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="xp-bg"/><circle cx="50" cy="50" r="46" class="xp-fg" data-k="xp"/></svg></div>
        <div class="center">
          <div class="abilities"></div>
          <div class="bars">
            <div class="bar hp"><div class="fill" data-k="hpfill"></div><div class="shieldfill" data-k="shfill"></div><span data-k="hptext"></span></div>
            <div class="bar mp"><div class="fill" data-k="mpfill"></div><span data-k="mptext"></span></div>
          </div>
        </div>
        <div class="right">
          <div class="items"></div>
          <div class="right-row">
            <button class="gold-btn" data-act="shop" title="Mağaza (P)">🪙 <span data-k="gold">500</span></button>
            <button class="mini-btn" data-act="ward" title="Gözcü Totemi (4)">👁<span data-k="wards">1</span></button>
            <button class="mini-btn" data-act="recall" title="Eve Dönüş (B)">⟲</button>
          </div>
        </div>
      </div>
      <div class="endscreen"></div>
      <div class="pausemenu"><div class="pm-box"><h2>${game.net ? 'Menü' : 'Duraklatıldı'}</h2>
        <button data-act="resume">Devam Et</button>
        <button data-act="settings">Ayarlar</button>
        <button data-act="help">Kontroller</button>
        <button data-act="surrender" class="danger">${game.net ? 'Oyundan Ayrıl' : 'Teslim Ol'}</button>
        ${game.net ? `<p class="hint pm-net">${game.net.isHost ? 'Odanın kurucusu sensin: ayrılırsan maç herkes için biter.' : 'Ayrılırsan şampiyonunu bir bot devralır.'}</p>` : ''}
      </div></div>`;
    root.appendChild(el);
    el.querySelectorAll<HTMLElement>('[data-k]').forEach((x) => (this.$[x.dataset.k!] = x));

    // Yetenek düğmeleri
    const ab = el.querySelector('.abilities')!;
    p.def.abilities.forEach((a, i) => {
      const b = document.createElement('div');
      b.className = 'ability' + (i === 3 ? ' ult' : '');
      b.innerHTML = `<div class="ic" style="--c:${a.color}">${a.icon}</div><div class="cd"></div><div class="cdtext"></div><div class="key">${KEYS[i]}</div><div class="cost"></div><div class="pips"></div><button class="lvlup" title="Yükselt (Ctrl+${KEYS[i]})">+</button>`;
      b.querySelector('.lvlup')!.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        game.levelUp(i);
      });
      b.addEventListener('mouseenter', () => {
        this.hoverSlot = i;
        this.showAbilityTip(i, b);
      });
      b.addEventListener('mouseleave', () => {
        this.hoverSlot = -1;
        this.hideTip();
      });
      ab.appendChild(b);
      this.abilityEls.push(b);
    });
    const passive = document.createElement('div');
    passive.className = 'ability passive';
    passive.innerHTML = `<div class="ic" style="--c:${p.def.model.accent}">${p.def.passive.icon}</div>`;
    passive.addEventListener('mouseenter', () => this.showTip(passive, `<h4>${escapeHtml(p.def.passive.name)} <small>Pasif</small></h4><p>${escapeHtml(p.def.passive.desc)}</p>`));
    passive.addEventListener('mouseleave', () => this.hideTip());
    ab.prepend(passive);
    for (let i = 0; i < 2; i++) {
      const sid = p.summoners[i];
      const info = SUMMONER_INFO[sid];
      const s = document.createElement('div');
      s.className = 'ability summ';
      s.innerHTML = `<div class="ic" style="--c:${info.color}">${info.icon}</div><div class="cd"></div><div class="cdtext"></div><div class="key">${i === 0 ? 'D' : 'F'}</div>`;
      s.addEventListener('mouseenter', () => this.showTip(s, `<h4>${info.name} <small>Sihirdar büyüsü · ${info.cd} sn</small></h4><p>${info.desc}</p>`));
      s.addEventListener('mouseleave', () => this.hideTip());
      ab.appendChild(s);
      this.sumEls.push(s);
    }
    // Eşya yuvaları
    const items = el.querySelector('.items')!;
    for (let i = 0; i < 6; i++) {
      const it = document.createElement('div');
      it.className = 'item empty';
      it.addEventListener('mouseenter', () => {
        const def = game.player.items[i];
        if (def) this.showTip(it, itemTipHtml(def));
      });
      it.addEventListener('mouseleave', () => this.hideTip());
      it.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (game.player.items[i]) game.sell(i);
      });
      items.appendChild(it);
      this.itemEls.push(it);
    }

    this.minimap = new Minimap(game);
    el.appendChild(this.minimap.el);
    this.shop = new Shop(el, game);
    this.scoreboardEl = document.createElement('div');
    this.scoreboardEl.className = 'scoreboard';
    el.appendChild(this.scoreboardEl);
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'tooltip';
    el.appendChild(this.tooltip);

    el.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      sfx.unlock();
      switch (act) {
        case 'shop':
          this.toggleShop();
          break;
        case 'recall':
          game.recall();
          break;
        case 'ward':
          game.ward({ x: game.player.pos.x + Math.cos(game.player.facing) * 6, y: game.player.pos.y + Math.sin(game.player.facing) * 6 });
          break;
        case 'menu':
          this.toggleMenu();
          break;
        case 'score':
          this.showScoreboard(!this.scoreboardEl.classList.contains('show'));
          break;
        case 'resume':
          this.toggleMenu(false);
          break;
        case 'settings':
          openSettings(this.el, game.settings, (s) => game.applySettings(s));
          break;
        case 'help':
          this.showHelp();
          break;
        case 'surrender':
          if (confirm(game.net ? 'Oyundan ayrılmak istediğine emin misin?' : 'Teslim olmak istediğine emin misin? Maç yenilgi olarak sayılır.')) game.surrender();
          break;
        case 'endmenu':
          game.exit();
          break;
      }
    });
    this.resize();
  }

  resize(): void {
    this.minimap.resize();
  }

  // ───────────────────────── Olaylar ─────────────────────────

  handleEvents(events: GameEvent[]): void {
    const w = this.game.world;
    const team = this.game.player.team;
    for (const e of events) {
      if (e.type === 'kill') {
        const killer = w.getUnit(e.killerId);
        const victim = w.getUnit(e.victimId) as Champion | undefined;
        if (!victim) continue;
        this.addKill(killer, victim, e.assistIds.length);
        if (e.label) this.announce(e.label, killer && killer.team === team ? 'ally' : 'enemy', killer ? `${killer.name} → ${victim.name}` : undefined);
        else if (victim === this.game.player) this.announce('Öldürüldün', 'enemy', killer ? `${killer.name} tarafından` : undefined);
        else if (killer === this.game.player) this.announce('Bir rakibi alt ettin!', 'ally', `+${e.gold} altın`);
        else if (victim.team === team) this.announce('Bir müttefik düştü', 'enemy', undefined, true);
        else this.announce('Bir rakip düştü', 'ally', undefined, true);
        if (killer) this.minimap.ping(victim.pos, victim.team === team ? '#ff4a4a' : '#4fb4ff');
      } else if (e.type === 'announce') {
        const cls = e.team === 2 ? 'neutral' : e.team === team ? 'ally' : 'enemy';
        this.announce(e.text, cls, e.sub, !e.important);
      }
    }
  }

  private addKill(killer: ReturnType<Game['world']['getUnit']>, victim: Champion, assists: number): void {
    const feed = this.el.querySelector('.killfeed')!;
    const team = this.game.player.team;
    const row = document.createElement('div');
    row.className = 'kf-row ' + (victim.team === team ? 'bad' : 'good');
    const icon = (u: ReturnType<Game['world']['getUnit']>) => {
      if (!u) return `<span class="kf-ico neutral">☠</span>`;
      if (u instanceof Champion) return `<img class="kf-ico ${u.team === team ? 'ally' : 'enemy'}" src="${portrait(u.def.id)}" alt="">`;
      if (u.kind === 'tower') return `<span class="kf-ico ${u.team === team ? 'ally' : 'enemy'}">🏰</span>`;
      if (u.kind === 'minion') return `<span class="kf-ico ${u.team === team ? 'ally' : 'enemy'}">⚙</span>`;
      return `<span class="kf-ico neutral">🐾</span>`;
    };
    row.innerHTML = `${icon(killer)}<span class="kf-x">⚔${assists ? `<small>+${assists}</small>` : ''}</span>${icon(victim)}`;
    feed.prepend(row);
    setTimeout(() => row.classList.add('fade'), 6000);
    setTimeout(() => row.remove(), 7000);
    while (feed.children.length > 6) feed.lastChild?.remove();
  }

  announce(text: string, cls: string, sub?: string, minor = false): void {
    if (minor && this.announceQueue.length > 2) return;
    this.announceQueue.push({ text, sub, cls: cls + (minor ? ' minor' : '') });
  }

  flashMessage(msg: string): void {
    const el = this.el.querySelector<HTMLElement>('.flashmsg')!;
    el.textContent = msg;
    el.classList.add('show');
    this.msgT = 1.8;
  }

  // ───────────────────────── Güncelleme ─────────────────────────

  update(dt: number): void {
    const p = this.game.player;
    const w = this.game.world;
    this.minimap.draw(dt);

    // Duyurular
    const an = this.el.querySelector<HTMLElement>('.announce')!;
    if (this.announceT > 0) {
      this.announceT -= dt;
      if (this.announceT <= 0) an.classList.remove('show');
    } else if (this.announceQueue.length) {
      const a = this.announceQueue.shift()!;
      an.className = 'announce show ' + a.cls;
      an.querySelector('.an-text')!.textContent = a.text;
      an.querySelector('.an-sub')!.textContent = a.sub ?? '';
      this.announceT = a.cls.includes('minor') ? 1.6 : 2.6;
    }
    if (this.msgT > 0) {
      this.msgT -= dt;
      if (this.msgT <= 0) this.el.querySelector('.flashmsg')!.classList.remove('show');
    }

    // Yetenekler (her kare)
    p.def.abilities.forEach((a, i) => {
      const el = this.abilityEls[i];
      const rank = p.abilityRanks[i];
      const cd = p.cooldowns[i];
      const total = p.abilityCooldown(i);
      const cost = p.abilityCost(i);
      el.classList.toggle('locked', rank === 0);
      el.classList.toggle('nomana', rank > 0 && p.mana < cost);
      el.classList.toggle('ready', rank > 0 && cd <= 0 && p.mana >= cost);
      el.classList.toggle('canlevel', p.canRankUp(i));
      const cdEl = el.children[1] as HTMLElement;
      const cdText = el.children[2] as HTMLElement;
      if (cd > 0) {
        cdEl.style.setProperty('--p', `${(cd / total) * 100}%`);
        cdEl.style.display = 'block';
        cdText.textContent = cd > 1 ? String(Math.ceil(cd)) : cd.toFixed(1);
      } else {
        cdEl.style.display = 'none';
        cdText.textContent = '';
      }
      (el.children[4] as HTMLElement).textContent = cost > 0 && rank > 0 ? String(Math.round(cost)) : '';
      const pips = el.children[5] as HTMLElement;
      const max = i === 3 ? 3 : 4;
      if (pips.childElementCount !== max || pips.dataset.r !== String(rank)) {
        pips.dataset.r = String(rank);
        pips.innerHTML = Array.from({ length: max }, (_, k) => `<i class="${k < rank ? 'on' : ''}"></i>`).join('');
      }
      void a;
    });
    for (let i = 0; i < 2; i++) {
      const el = this.sumEls[i];
      const cd = p.summonerCd[i];
      const total = SUMMONER_INFO[p.summoners[i]].cd;
      const cdEl = el.children[1] as HTMLElement;
      const cdText = el.children[2] as HTMLElement;
      el.classList.toggle('ready', cd <= 0);
      if (cd > 0) {
        cdEl.style.setProperty('--p', `${(cd / total) * 100}%`);
        cdEl.style.display = 'block';
        cdText.textContent = String(Math.ceil(cd));
      } else {
        cdEl.style.display = 'none';
        cdText.textContent = '';
      }
    }
    this.updateTouchButtons();

    // Çubuklar
    const hpMax = p.stats.maxHp;
    const sh = p.totalShield;
    const tot = Math.max(hpMax, p.hp + sh);
    this.$.hpfill.style.width = `${(Math.max(0, p.hp) / tot) * 100}%`;
    this.$.shfill.style.left = `${(Math.max(0, p.hp) / tot) * 100}%`;
    this.$.shfill.style.width = `${(sh / tot) * 100}%`;
    this.$.mpfill.style.width = `${p.stats.maxMana > 0 ? (p.mana / p.stats.maxMana) * 100 : 0}%`;

    // Daha seyrek güncellenen metinler
    this.slowT -= dt;
    if (this.slowT <= 0) {
      this.slowT = 0.15;
      this.$.hptext.textContent = `${Math.ceil(Math.max(0, p.hp))} / ${Math.round(hpMax)}`;
      this.$.mptext.textContent = p.stats.maxMana > 0 ? `${Math.floor(p.mana)} / ${Math.round(p.stats.maxMana)}` : '';
      this.$.gold.textContent = String(Math.floor(p.gold));
      this.$.lvl.textContent = String(p.level);
      const xpPct = p.level >= MAX_LEVEL ? 1 : p.xp / xpToNext(p.level);
      (this.$.xp as unknown as SVGCircleElement).style.strokeDashoffset = String(289 * (1 - xpPct));
      this.$.time.textContent = formatTime(w.time);
      if (this.$.net && this.game.net) {
        const n = this.game.net;
        this.$.net.textContent = n.isHost ? `🌐 Kurucu · ${n.playerCount} oyuncu` : `🌐 ${n.ping} ms${n.allowedTick - w.tick > 15 ? ' · yetişiyor…' : ''}`;
        this.$.net.classList.toggle('bad', !n.isHost && n.ping > 220);
      }
      const t0 = p.team as 0 | 1;
      const t1 = (1 - p.team) as 0 | 1;
      this.$.k0.textContent = String(w.teams[t0].kills);
      this.$.k1.textContent = String(w.teams[t1].kills);
      this.$.t0.textContent = String(w.teams[t0].towers);
      this.$.t1.textContent = String(w.teams[t1].towers);
      this.$.d0.textContent = String(w.teams[t0].dragons);
      this.$.d1.textContent = String(w.teams[t1].dragons);
      this.$.kda.textContent = `${p.record.kills} / ${p.record.deaths} / ${p.record.assists} · ${p.record.cs} CS`;
      this.$.wards.textContent = String(p.wardCharges);
      this.$.wards.parentElement!.title = `Gözcü Totemi (4) — ${p.wardCharges} yük${p.wardCharges < 2 ? `, sonraki ${Math.ceil(WARD_RECHARGE - p.wardTimer)} sn` : ''}`;
      // Eşyalar
      p.items.forEach((it, i) => {
        const el = this.itemEls[i];
        const id = it?.id ?? '';
        if (el.dataset.id !== id) {
          el.dataset.id = id;
          el.className = 'item' + (it ? '' : ' empty');
          el.innerHTML = it ? `<span style="--c:${it.color}">${it.icon}</span>` : '';
        }
      });
      // Ölüm
      const death = this.el.querySelector<HTMLElement>('.death')!;
      death.classList.toggle('show', !p.alive && w.winner === null);
      this.root.classList.toggle('dead', !p.alive);
      if (!p.alive) this.$.death.textContent = String(Math.ceil(p.respawnTimer));
      // Bufflar
      this.renderBuffs();
      if (this.statsOpen) this.renderStats();
      if (this.scoreboardEl.classList.contains('show')) this.renderScoreboard();
      this.shop.refresh();
      const gb = this.el.querySelector<HTMLElement>('.gold-btn')!;
      gb.classList.toggle('canshop', w.canShop(p));
    }
  }

  private updateTouchButtons(): void {
    const btns = this.game.controls.touchButtons();
    if (!btns) return;
    const p = this.game.player;
    btns.forEach((b) => {
      if (b.dataset.slot !== undefined) {
        const i = Number(b.dataset.slot);
        const a = p.def.abilities[i];
        if (!b.dataset.init) {
          b.dataset.init = '1';
          b.innerHTML = `<span class="ic">${a.icon}</span><span class="cdt"></span><span class="lv" data-lv="${i}">+</span>`;
          b.querySelector('.lv')!.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            e.preventDefault();
            this.game.levelUp(i);
          });
        }
        const cd = p.cooldowns[i];
        b.classList.toggle('locked', p.abilityRanks[i] === 0);
        b.classList.toggle('oncd', cd > 0);
        b.classList.toggle('canlevel', p.canRankUp(i));
        b.style.setProperty('--p', `${cd > 0 ? (cd / p.abilityCooldown(i)) * 100 : 0}%`);
        (b.querySelector('.cdt') as HTMLElement).textContent = cd > 0 ? String(Math.ceil(cd)) : '';
      } else if (b.dataset.sum !== undefined) {
        const i = Number(b.dataset.sum);
        const info = SUMMONER_INFO[p.summoners[i]];
        if (!b.dataset.init) {
          b.dataset.init = '1';
          b.innerHTML = `<span class="ic">${info.icon}</span><span class="cdt"></span>`;
        }
        const cd = p.summonerCd[i];
        b.classList.toggle('oncd', cd > 0);
        b.style.setProperty('--p', `${cd > 0 ? (cd / info.cd) * 100 : 0}%`);
        (b.querySelector('.cdt') as HTMLElement).textContent = cd > 0 ? String(Math.ceil(cd)) : '';
      }
    });
  }

  private renderBuffs(): void {
    const p = this.game.player;
    const bar = this.el.querySelector<HTMLElement>('.buffbar')!;
    const shown = p.buffs.filter((b) => b.spec.color && b.remaining < 9000 && (b.spec.name || b.spec.debuff || b.spec.icon));
    const html = shown
      .slice(0, 10)
      .map((b) => `<div class="buff ${b.spec.debuff ? 'debuff' : ''}" style="--c:${b.spec.color}" title="${escapeHtml(b.spec.name ?? b.spec.id)}">${b.spec.icon ?? '●'}<small>${Math.ceil(b.remaining)}</small></div>`)
      .join('');
    if (bar.innerHTML !== html) bar.innerHTML = html;
  }

  toggleStats(): void {
    this.statsOpen = !this.statsOpen;
    this.el.querySelector('.stats-panel')!.classList.toggle('show', this.statsOpen);
    if (this.statsOpen) this.renderStats();
  }

  private renderStats(): void {
    const s = this.game.player.stats;
    const rows: [string, string][] = [
      ['⚔ SG', Math.round(s.ad).toString()],
      ['✦ YG', Math.round(s.ap).toString()],
      ['🛡 Zırh', Math.round(s.armor).toString()],
      ['🔰 BD', Math.round(s.mr).toString()],
      ['⚡ SH', s.attackSpeed.toFixed(2)],
      ['👟 HH', s.moveSpeed.toFixed(1)],
      ['✷ Krit', `%${Math.round(s.crit * 100)}`],
      ['⏱ YH', Math.round(s.abilityHaste).toString()],
    ];
    this.el.querySelector('.stats-panel')!.innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  }

  // ───────────────────────── İpuçları ─────────────────────────

  private showAbilityTip(i: number, anchor: HTMLElement): void {
    const p = this.game.player;
    const a = p.def.abilities[i];
    const r = p.abilityRanks[i];
    const cdTxt = a.cooldown.map((c, k) => (k === r - 1 ? `<b>${c}</b>` : c)).join('/');
    const costTxt = a.cost.some((c) => c > 0) ? ` · ${a.cost.join('/')} mana` : '';
    this.showTip(anchor, `<h4>${escapeHtml(a.name)} <small>[${KEYS[i]}] Rütbe ${r}/${i === 3 ? 3 : 4}</small></h4><div class="tip-meta">Bekleme: ${cdTxt} sn${costTxt} · Menzil ${a.range || (a.radius ?? 0)}</div><p>${abilityDescription(a, p, i)}</p>${r === 0 ? '<p class="hint">Öğrenmek için + düğmesine bas (veya Ctrl+' + KEYS[i] + ').</p>' : ''}`);
  }

  private showTip(anchor: HTMLElement, html: string): void {
    this.tooltip.innerHTML = html;
    this.tooltip.classList.add('show');
    const r = anchor.getBoundingClientRect();
    const tw = this.tooltip.offsetWidth;
    const th = this.tooltip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.top - th - 10;
    if (y < 8) y = r.bottom + 10;
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
  }

  hideTip(): void {
    this.tooltip.classList.remove('show');
  }

  // ───────────────────────── Paneller ─────────────────────────

  get shopOpen(): boolean {
    return this.shop.open;
  }

  toggleShop(force?: boolean): void {
    this.shop.toggle(force);
  }

  closeTransient(): void {
    this.hideTip();
  }

  toggleMenu(force?: boolean): void {
    if (this.shop.open && force === undefined) {
      this.shop.toggle(false);
      return;
    }
    this.menuOpen = force ?? !this.menuOpen;
    this.el.querySelector('.pausemenu')!.classList.toggle('show', this.menuOpen);
    this.game.setPaused(this.menuOpen);
  }

  showScoreboard(show: boolean): void {
    this.scoreboardEl.classList.toggle('show', show);
    if (show) this.renderScoreboard();
  }

  private renderScoreboard(): void {
    const w = this.game.world;
    const team = this.game.player.team;
    const row = (c: Champion) => `
      <tr class="${c === this.game.player ? 'me' : ''} ${c.alive ? '' : 'deadrow'}">
        <td class="sb-ch"><img src="${portrait(c.def.id)}" alt=""><span class="sb-lvl">${c.level}</span></td>
        <td class="sb-name">${escapeHtml(c.name)}<small>${escapeHtml(c.def.title)}${c.alive ? '' : ` · ${Math.ceil(c.respawnTimer)} sn`}</small></td>
        <td>${c.record.kills} / ${c.record.deaths} / ${c.record.assists}</td>
        <td>${c.record.cs}</td>
        <td class="sb-items">${c.items.map((it) => `<span class="sb-item" title="${it ? escapeHtml(it.name) : ''}">${it ? it.icon : ''}</span>`).join('')}</td>
      </tr>`;
    const tbl = (t: number, label: string, cls: string) => `
      <div class="sb-team ${cls}"><h3>${label} <span>${w.teams[t].kills} leş · ${w.teams[t].towers} kule · ${w.teams[t].dragons} ejder · ${Math.round(w.champions.filter((c) => c.team === t).reduce((s, c) => s + c.record.goldEarned, 0) / 100) / 10}k altın</span></h3>
      <table><tbody>${w.champions.filter((c) => c.team === t).map(row).join('')}</tbody></table></div>`;
    this.scoreboardEl.innerHTML = `<div class="sb-box">${tbl(team, team === 0 ? 'Şafak Düzeni (Sen)' : 'Gece Lejyonu (Sen)', 'ally')}${tbl(1 - team, team === 0 ? 'Gece Lejyonu' : 'Şafak Düzeni', 'enemy')}<div class="sb-close">Tab bırak / dokun: kapat</div></div>`;
    this.scoreboardEl.onclick = () => this.showScoreboard(false);
  }

  private showHelp(): void {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="modal-box"><h2>Kontroller</h2>${HELP_HTML}<button class="primary" data-close>Kapat</button></div>`;
    d.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).dataset.close !== undefined || e.target === d) d.remove();
    });
    this.el.appendChild(d);
  }

  showEnd(win: boolean): void {
    const w = this.game.world;
    const p = this.game.player;
    const end = this.el.querySelector<HTMLElement>('.endscreen')!;
    const row = (c: Champion) => `<tr class="${c === p ? 'me' : ''}"><td class="sb-ch"><img src="${portrait(c.def.id)}" alt=""></td><td>${escapeHtml(c.name)}</td><td>${c.level}</td><td>${c.record.kills}/${c.record.deaths}/${c.record.assists}</td><td>${c.record.cs}</td><td>${Math.round(c.record.damageToChamps / 100) / 10}k</td><td>${Math.round(c.record.goldEarned / 100) / 10}k</td></tr>`;
    const head = '<tr><th></th><th>Şampiyon</th><th>Sv</th><th>L/Ö/A</th><th>CS</th><th>Hasar</th><th>Altın</th></tr>';
    const mvp = [...w.champions].sort((a, b) => b.record.kills * 3 + b.record.assists * 1.5 - b.record.deaths * 1.5 + b.record.damageToChamps / 1500 - (a.record.kills * 3 + a.record.assists * 1.5 - a.record.deaths * 1.5 + a.record.damageToChamps / 1500))[0];
    end.innerHTML = `<div class="end-box ${win ? 'win' : 'lose'}">
      <div class="end-title">${win ? 'ZAFER' : 'YENİLGİ'}</div>
      <div class="end-sub">${win ? 'Kalp Kristali senin takımının oldu. Vadi şimdilik güvende.' : 'Kristalin parçalandı... Ama Uyanmışlar asla gerçekten ölmez.'} · Süre ${formatTime(w.time)}</div>
      <div class="end-mvp"><img src="${portrait(mvp.def.id)}" alt=""><div><small>Maçın Yıldızı</small><b>${escapeHtml(mvp.name)}</b> ${mvp.record.kills}/${mvp.record.deaths}/${mvp.record.assists}</div></div>
      <div class="end-tables">
        <table><caption>${p.team === 0 ? 'Şafak Düzeni' : 'Gece Lejyonu'}</caption>${head}${w.champions.filter((c) => c.team === p.team).map(row).join('')}</table>
        <table><caption>${p.team === 0 ? 'Gece Lejyonu' : 'Şafak Düzeni'}</caption>${head}${w.champions.filter((c) => c.team !== p.team).map(row).join('')}</table>
      </div>
      <button class="primary big" data-act="endmenu">Ana Menüye Dön</button>
    </div>`;
    setTimeout(() => end.classList.add('show'), 1800);
  }

  dispose(): void {
    this.el.remove();
  }
}

export function itemTipHtml(it: ItemDef): string {
  return `<h4>${it.icon} ${escapeHtml(it.name)} <small>${it.cost} altın</small></h4><div class="tip-stats">${itemStatLines(it).join('<br>')}</div>${it.passive ? `<p class="passive">${escapeHtml(it.passive)}</p>` : ''}<p class="hint">Sağ tık: sat (üste)</p>`;
}

export const HELP_HTML = `
<div class="help-grid">
  <div><h3>🖱️ Klavye &amp; Fare</h3>
  <ul>
    <li><b>Sağ tık</b>: Yürü / hedefe saldır (basılı tut: sürekli yürü)</li>
    <li><b>Q W E R</b>: Yetenekler (basılı tut → nişan al, bırak → kullan)</li>
    <li><b>Ctrl + Q/W/E/R</b>: Yeteneği yükselt (veya + düğmesi)</li>
    <li><b>D / F</b>: Sihirdar büyüleri</li>
    <li><b>A</b>: Saldırarak ilerle · <b>S</b>: Dur</li>
    <li><b>B</b>: Eve dönüş · <b>4</b>: Gözcü totemi</li>
    <li><b>P</b>: Mağaza · <b>Tab</b>: Skor tablosu · <b>C</b>: İstatistikler</li>
    <li><b>Y</b>: Kamera kilidi · <b>Boşluk</b>: Kamerayı ortala · <b>Tekerlek</b>: Yakınlaştır</li>
    <li><b>Esc</b>: Menü</li>
  </ul></div>
  <div><h3>📱 Dokunmatik</h3>
  <ul>
    <li><b>Sol joystick</b>: Hareket</li>
    <li><b>⚔ düğmesi</b>: Dokun: en uygun hedefe saldır (basılı tutunca sürer). Sürükle: o yöndeki düşmanı nişan al, bırakınca saldır</li>
    <li><b>Yetenek düğmesi</b>: Dokun → otomatik nişan; sürükle → elle nişan; <b>İptal</b> alanına bırak → vazgeç</li>
    <li><b>+</b>: Yetenek yükselt · <b>👁</b>: Gözcü · <b>⟲</b>: Eve dönüş</li>
  </ul></div>
  <div><h3>🎯 Amaç</h3>
  <ul>
    <li>Rakibin <b>Kalp Kristali</b>'ni yok et.</li>
    <li>Her koridorda 3 kule ve bir <b>Mühür Taşı</b> var. Sırayla yıkılmaları gerekir; mühür kırılınca <b>Dev Golemler</b> gelir.</li>
    <li>Minyonlara <b>son vuruş</b> yaparak altın kazan, eşya al, güçlen.</li>
    <li><b>Kor Ejderi</b> takımına kalıcı hasar bonusu, <b>Hiçlik Lordu</b> güçlü bir kutsama verir.</li>
    <li>Kuleler önce minyonları vurur — kule altına minyonlarınla gir!</li>
  </ul></div>
</div>`;
