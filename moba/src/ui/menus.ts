import { CHAMPIONS, CHAMPION_BY_ID } from '../data/champions';
import type { ChampionDef } from '../sim/defs';
import type { MatchConfig, PlayerSlot } from '../sim/World';
import type { Position, SummonerId } from '../sim/types';
import { portrait } from '../render/portraits';
import { APP_BUILD } from '../version';
import { Showcase } from '../render/Showcase';
import { ROLE_ICONS, ROLE_NAMES, POSITION_NAMES, abilityDescription, escapeHtml, cooldownText } from './text';
import { SUMMONER_INFO } from '../sim/championSystem';
import { saveSettings, type GameSettings } from '../settings';
import { sfx } from '../audio/Sfx';
import { HELP_HTML } from './Hud';
import { Rng } from '../core/math';
import { ITEM_BY_ID } from '../data/items';
import { OnlineScreen } from './online';
import type { NetSession } from '../net/Net';

export const LORE = {
  title: 'Kristal Vadisi',
  intro: `Çok eski zamanlarda Güneş parçalandı. Düşen iki parçası, iki dağın arasındaki vadiye gömüldü ve oraya <b>Kalp Kristalleri</b> adı verildi. Biri şafağın altın ışığıyla, diğeri gecenin mor alevleriyle parlıyordu.`,
  chapters: [
    {
      title: 'I. Bölünme',
      text: `Kristallerin gücüyle bir imparatorluk kuruldu; ama güç paylaşılmaz. Işığa inananlar <b>Şafak Düzeni</b>'ni, karanlığın sabrına güvenenler <b>Gece Lejyonu</b>'nu kurdu. Yüzyıllarca süren savaş, vadiyi bir yara gibi ikiye böldü: ortasından akan <b>Hiçlik Nehri</b>.`,
    },
    {
      title: 'II. Uyanmışlar',
      text: `Kristallerin yaydığı enerji bazı ölümlüleri değiştirdi. Onlara <b>Uyanmışlar</b> denir: ölüme yenik düşseler bile kristallerinin yanında yeniden doğarlar. Taryn ateşi yuttu, Korhan taşla bir oldu, Nyx Hiçlik'e bakıp geri döndü. Her biri kendi nedeniyle savaşır.`,
    },
    {
      title: 'III. Mühürler ve Kuleler',
      text: `İki taraf da kristallerini kulelerle ve <b>Mühür Taşları</b>yla korur. Mühür kırılırsa, kristalin derinlerinden dev golemler uyanır ve düşman üssüne yürür. Kuleler yalnızca sırayla düşer; vadide sabır, cesaret kadar önemlidir.`,
    },
    {
      title: 'IV. Nehrin Canavarları',
      text: `Nehrin güneyinde <b>Kor Ejderi</b> uyur; onu avlayanların silahları alev alır. Kuzeydeki yarıkta ise <b>Hiçlik Lordu</b> bekler — onu deviren takımın minyonları bile tanrısal bir güçle kutsanır. Ama dikkat: Lord'a tek başına yaklaşan geri dönmez.`,
    },
    {
      title: 'V. Son Savaş',
      text: `Şimdi kristaller çatlıyor. Hangisi önce parçalanırsa, diğeri tüm vadinin gücünü emecek. Beş Uyanmış'tan oluşan iki takım son kez karşı karşıya. Tarafını seç, şampiyonunu kuşan ve <b>rakibin Kalp Kristali'ni yok et</b>.`,
    },
  ],
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export interface MenuCallbacks {
  onStart: (config: MatchConfig) => void;
  onStartOnline: (config: MatchConfig, slot: number, net: NetSession) => void;
}

/** Ana menü ve alt ekranlar. */
export class Menus {
  private screen: HTMLDivElement;
  private stage = new Showcase();
  constructor(root: HTMLElement, private settings: GameSettings, private cb: MenuCallbacks) {
    this.screen = el('div', 'menu-root');
    root.appendChild(this.screen);
  }

  show(): void {
    this.screen.style.display = '';
    this.mainMenu();
  }
  hide(): void {
    this.screen.style.display = 'none';
    this.stage.dispose();
  }

  private onlineScreen: OnlineScreen | null = null;

  private set(content: HTMLElement): void {
    if (this.onlineScreen && this.onlineScreen.el !== content) {
      this.onlineScreen.dispose();
      this.onlineScreen = null;
    }
    this.screen.innerHTML = '';
    const bg = el('div', 'menu-bg', '<div class="crystal c1"></div><div class="crystal c2"></div><div class="sparks"></div>');
    this.screen.append(bg, content);
  }

  mainMenu(): void {
    const box = el(
      'div',
      'main-menu',
      `<div class="logo"><div class="logo-sub">ŞAFAK · GECE</div><h1>KRİSTAL VADİSİ</h1><div class="logo-tag">5'e 5 · Gerçek Zamanlı Arena Savaşı</div></div>
      <div class="menu-buttons">
        <button class="primary big" data-go="select">⚔ Botlara Karşı Oyna</button>
        <button class="primary" data-go="online">🌐 Çevrimiçi Oyna</button>
        <button data-go="story">📜 Hikaye</button>
        <button data-go="champs">🛡 Şampiyonlar</button>
        <button data-go="help">❔ Nasıl Oynanır</button>
        <button data-go="settings">⚙ Ayarlar</button>
      </div>
      <div class="menu-foot">Beden temeli: MakeHuman (CC0) · Hareketler: KayKit, Kay Lousberg (CC0) · v2.0.${APP_BUILD}</div>`,
    );
    box.addEventListener('click', (e) => {
      const go = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go;
      if (!go) return;
      sfx.unlock();
      sfx.play('buy', 0.4);
      if (go === 'select') this.champSelect();
      else if (go === 'online') this.online();
      else if (go === 'story') this.story();
      else if (go === 'champs') this.gallery();
      else if (go === 'help') this.help();
      else if (go === 'settings') openSettings(this.screen, this.settings, () => {});
    });
    this.set(box);
    const pool = [...CHAMPIONS].sort(() => Math.random() - 0.5);
    this.stage.show(box, [{ id: pool[0].id, x: -2, yaw: 0.35 }, { id: pool[1].id, x: 2, yaw: -0.35 }], true);
  }

  online(): void {
    const scr = new OnlineScreen({
      onBack: () => this.mainMenu(),
      onStart: (config, slot, net) => {
        this.onlineScreen = null; // oturum artık oyuna ait
        this.cb.onStartOnline(config, slot, net);
      },
    });
    this.set(scr.el);
    this.onlineScreen = scr;
  }

  private backBar(title: string): HTMLElement {
    const b = el('div', 'screen-head', `<button class="back">← Geri</button><h2>${title}</h2>`);
    b.querySelector('.back')!.addEventListener('click', () => this.mainMenu());
    return b;
  }

  story(): void {
    const box = el('div', 'screen story');
    box.appendChild(this.backBar('Hikaye'));
    const body = el(
      'div',
      'story-body',
      `<p class="story-intro">${LORE.intro}</p>${LORE.chapters.map((c) => `<section><h3>${c.title}</h3><p>${c.text}</p></section>`).join('')}
      <div class="factions"><div class="faction blue"><h3>☀ Şafak Düzeni</h3><p>Işığın, düzenin ve yeminlerin takımı. Üsleri vadinin güneybatısında, altın ve beyaz taşlarla örülü.</p></div>
      <div class="faction red"><h3>☾ Gece Lejyonu</h3><p>Sabrın, gölgenin ve hırsın takımı. Üsleri kuzeydoğuda, mor kristaller ve kızıl sancaklarla çevrili.</p></div></div>
      <button class="primary big" data-play>Savaşa Katıl</button>`,
    );
    body.querySelector('[data-play]')!.addEventListener('click', () => this.champSelect());
    box.appendChild(body);
    this.set(box);
  }

  gallery(): void {
    const box = el('div', 'screen gallery');
    box.appendChild(this.backBar('Şampiyonlar'));
    const grid = el('div', 'gal-grid');
    const detail = el('div', 'gal-detail');
    const stage = el('div', 'stage');
    const showDetail = (d: ChampionDef) => {
      this.stage.setHeroes([{ id: d.id, x: 0, yaw: -0.3 }]);
      detail.innerHTML = champDetailHtml(d, true);
      grid.querySelectorAll('.gal-card').forEach((c) => c.classList.toggle('sel', (c as HTMLElement).dataset.id === d.id));
    };
    for (const d of CHAMPIONS) {
      const card = el('div', 'gal-card', `<img src="${portrait(d.id)}" alt=""><div><b>${d.name}</b><small>${d.title}</small><span class="role">${ROLE_ICONS[d.role]} ${ROLE_NAMES[d.role]}</span></div>`);
      card.dataset.id = d.id;
      card.addEventListener('click', () => showDetail(d));
      grid.appendChild(card);
    }
    const wrap = el('div', 'gal-wrap');
    wrap.append(grid, stage, detail);
    box.appendChild(wrap);
    this.set(box);
    this.stage.show(stage, []);
    showDetail(CHAMPIONS[0]);
  }

  help(): void {
    const box = el('div', 'screen help');
    box.appendChild(this.backBar('Nasıl Oynanır'));
    box.appendChild(el('div', 'help-body', HELP_HTML + TIPS_HTML));
    this.set(box);
  }

  champSelect(): void {
    const box = el('div', 'screen select');
    box.appendChild(this.backBar('Şampiyon Seçimi'));
    let chosen: ChampionDef = CHAMPIONS[0];
    let team: 0 | 1 = 0;
    let position: Position = chosen.positions[0];
    let summ2: SummonerId = 'ignite';
    let difficulty: MatchConfig['difficulty'] = 'normal';
    const defaultSumm = (p: Position): SummonerId => (p === 'jungle' ? 'smite' : p === 'support' ? 'heal' : p === 'top' ? 'barrier' : 'ignite');
    summ2 = defaultSumm(position);

    const wrap = el('div', 'sel-wrap');
    const grid = el('div', 'sel-grid');
    const detail = el('div', 'sel-detail');
    const opts = el('div', 'sel-opts');
    for (const d of CHAMPIONS) {
      const card = el('div', 'sel-card', `<img src="${portrait(d.id)}" alt=""><b>${d.name}</b><span>${ROLE_ICONS[d.role]}</span>`);
      card.dataset.id = d.id;
      card.title = `${d.name} — ${d.title}`;
      card.addEventListener('click', () => {
        chosen = d;
        position = d.positions[0];
        summ2 = defaultSumm(position);
        sfx.play('gold', 0.5);
        this.stage.setHeroes([{ id: d.id, x: 0, yaw: -0.3 }]);
        render();
      });
      grid.appendChild(card);
    }
    const render = () => {
      grid.querySelectorAll<HTMLElement>('.sel-card').forEach((c) => c.classList.toggle('sel', c.dataset.id === chosen.id));
      detail.innerHTML = champDetailHtml(chosen, false);
      const posBtns = (['top', 'jungle', 'mid', 'bot', 'support'] as Position[])
        .map((p) => `<button class="chip ${p === position ? 'on' : ''} ${chosen.positions.includes(p) ? 'rec' : ''}" data-pos="${p}">${POSITION_NAMES[p]}${chosen.positions.includes(p) ? ' ★' : ''}</button>`)
        .join('');
      const sums = (['heal', 'ignite', 'smite', 'barrier', 'ghost'] as SummonerId[])
        .map((s) => `<button class="chip ${s === summ2 ? 'on' : ''}" data-sum="${s}" title="${SUMMONER_INFO[s].desc}">${SUMMONER_INFO[s].icon} ${SUMMONER_INFO[s].name}</button>`)
        .join('');
      opts.innerHTML = `
        <div class="opt"><label>Taraf</label><div class="chips"><button class="chip team-blue ${team === 0 ? 'on' : ''}" data-team="0">☀ Şafak Düzeni</button><button class="chip team-red ${team === 1 ? 'on' : ''}" data-team="1">☾ Gece Lejyonu</button></div></div>
        <div class="opt"><label>Pozisyon</label><div class="chips">${posBtns}</div></div>
        <div class="opt"><label>Sihirdar Büyüleri</label><div class="chips"><button class="chip on fixed">${SUMMONER_INFO.flash.icon} Sıçrama</button>${sums}</div>${position === 'jungle' && summ2 !== 'smite' ? '<div class="warn">Ormancılar için Çarp önerilir (canavarlara +%40 hasar).</div>' : ''}</div>
        <div class="opt"><label>Bot Zorluğu</label><div class="chips">${(['easy', 'normal', 'hard'] as const).map((d) => `<button class="chip ${d === difficulty ? 'on' : ''}" data-diff="${d}">${d === 'easy' ? 'Kolay' : d === 'normal' ? 'Normal' : 'Zor'}</button>`).join('')}</div></div>
        <button class="primary big start">⚔ Savaşa Başla</button>`;
    };
    opts.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t) return;
      if (t.dataset.team) team = Number(t.dataset.team) as 0 | 1;
      else if (t.dataset.pos) {
        position = t.dataset.pos as Position;
        summ2 = defaultSumm(position);
      } else if (t.dataset.sum) summ2 = t.dataset.sum as SummonerId;
      else if (t.dataset.diff) difficulty = t.dataset.diff as MatchConfig['difficulty'];
      else if (t.classList.contains('start')) {
        sfx.play('announce', 0.7);
        this.cb.onStart(buildMatch(chosen.id, team, position, summ2, difficulty));
        return;
      } else return;
      sfx.play('gold', 0.4);
      render();
    });
    const side = el('div', 'sel-side');
    const stage = el('div', 'stage');
    side.append(stage, detail);
    wrap.append(grid, side, opts);
    box.appendChild(wrap);
    this.set(box);
    this.stage.show(stage, [{ id: chosen.id, x: 0, yaw: -0.3 }]);
    render();
  }
}

function champDetailHtml(d: ChampionDef, full: boolean): string {
  const diff = '●'.repeat(d.difficulty) + '○'.repeat(3 - d.difficulty);
  const ab = d.abilities
    .map(
      (a, i) => `<div class="ab-row"><span class="ab-ic" style="--c:${a.color}">${a.icon}</span><div><b>${['Q', 'W', 'E', 'R'][i]} · ${escapeHtml(a.name)}</b><small>${cooldownText(a)}${a.cost.some((c) => c > 0) ? ` · ${a.cost.join('/')} mana` : ''}</small><p>${abilityDescription(a)}</p></div></div>`,
    )
    .join('');
  return `<div class="cd-head"><img src="${portrait(d.id)}" alt=""><div><h2>${d.name}</h2><div class="cd-title">${d.title}</div>
    <div class="cd-tags"><span>${ROLE_ICONS[d.role]} ${ROLE_NAMES[d.role]}</span><span>${d.ranged ? '🏹 Menzilli' : '⚔ Yakın dövüş'}</span><span>Zorluk ${diff}</span></div></div></div>
    <p class="cd-quote">${escapeHtml(d.quote)}</p>
    ${full ? `<p class="cd-lore">${escapeHtml(d.lore)}</p>` : ''}
    <div class="ab-row"><span class="ab-ic" style="--c:${d.model.accent}">${d.passive.icon}</span><div><b>Pasif · ${escapeHtml(d.passive.name)}</b><p>${escapeHtml(d.passive.desc)}</p></div></div>
    ${ab}
    ${full ? `<div class="cd-build"><small>Önerilen eşyalar</small><div>${d.build.map((id) => `<span title="${escapeHtml(ITEM_BY_ID[id]?.name ?? id)}">${ITEM_BY_ID[id]?.icon ?? '?'}</span>`).join('')}</div></div>` : ''}`;
}

const TIPS_HTML = `<div class="tips"><h3>💡 İpuçları</h3><ul>
<li>Erken oyunda minyonlarına son vuruşu yapmaya odaklan: her son vuruş altın demektir.</li>
<li>Canın azaldığında <b>B</b> ile eve dön; çeşme seni hızla iyileştirir ve mağaza oradadır.</li>
<li>Düşman kulesinin menziline minyonların olmadan girme — kule önce şampiyonlara saldıran şampiyonları vurur.</li>
<li>Çalılıklara saklanarak pusu kurabilirsin; içerideyken dışarıdakiler seni göremez.</li>
<li>Gözcü totemleri (<b>4</b>) nehri aydınlatır ve baskınları önceden görmeni sağlar.</li>
<li>Yetenek puanlarını her seviyede harcamayı unutma: nihai yetenek 5, 9 ve 13. seviyelerde açılır.</li>
</ul></div>`;

/** Oyuncu + botlarla takımları doldur. */
export function buildMatch(champId: string, team: 0 | 1, position: Position, summ2: SummonerId, difficulty: MatchConfig['difficulty'], seed = Math.floor(Math.random() * 1e9)): MatchConfig {
  const rng = new Rng(seed);
  const used = new Set<string>([champId]);
  const positions: Position[] = ['top', 'jungle', 'mid', 'bot', 'support'];
  const slots: PlayerSlot[] = [{ championId: champId, team, position, summoners: ['flash', summ2], isPlayer: true }];
  const botSumm = (p: Position): [SummonerId, SummonerId] => ['flash', p === 'jungle' ? 'smite' : p === 'support' ? 'heal' : p === 'top' ? 'barrier' : p === 'bot' ? 'heal' : 'ignite'];
  for (const t of [team, (1 - team) as 0 | 1]) {
    for (const pos of positions) {
      if (t === team && pos === position) continue;
      const pool = CHAMPIONS.filter((c) => !used.has(c.id) && c.positions.includes(pos));
      const fallback = CHAMPIONS.filter((c) => !used.has(c.id));
      const pick = pool.length ? rng.pick(pool) : rng.pick(fallback);
      used.add(pick.id);
      slots.push({ championId: pick.id, team: t, position: pos, summoners: botSumm(pos) });
    }
  }
  return { seed, slots, difficulty };
}

/** Ayarlar penceresi. */
const CAM_HEIGHTS: [string, number][] = [['Yakın', 0.8], ['Normal', 1], ['Yüksek', 1.18], ['Çok yüksek', 1.36]];

export function openSettings(parent: HTMLElement, s: GameSettings, onChange: (s: GameSettings) => void): void {
  const d = el('div', 'modal');
  const render = () => {
    d.innerHTML = `<div class="modal-box settings"><h2>Ayarlar</h2>
      <label>Ana ses <input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-k="volume"></label>
      <label>Müzik <input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></label>
      <div class="row"><span>Grafik kalitesi</span><div class="chips"><button class="chip ${s.quality === 'ultra' ? 'on' : ''}" data-q="ultra">Ultra</button><button class="chip ${s.quality === 'high' ? 'on' : ''}" data-q="high">Yüksek</button><button class="chip ${s.quality === 'low' ? 'on' : ''}" data-q="low">Düşük</button></div></div>
      <div class="row"><span>Yetenek kullanımı</span><div class="chips"><button class="chip ${s.castMode === 'indicator' ? 'on' : ''}" data-cast="indicator">Göstergeli (bas-bırak)</button><button class="chip ${s.castMode === 'quick' ? 'on' : ''}" data-cast="quick">Hızlı</button></div></div>
      <div class="row"><span>Dokunmatik kontroller</span><div class="chips">${(['auto', 'on', 'off'] as const).map((t) => `<button class="chip ${s.touchControls === t ? 'on' : ''}" data-touch="${t}">${t === 'auto' ? 'Otomatik' : t === 'on' ? 'Açık' : 'Kapalı'}</button>`).join('')}</div></div>
      <div class="row"><span>Hasar sayıları</span><div class="chips"><button class="chip ${s.showDamage ? 'on' : ''}" data-dmg="1">Açık</button><button class="chip ${!s.showDamage ? 'on' : ''}" data-dmg="0">Kapalı</button></div></div>
      <div class="row"><span>Kamera yüksekliği</span><div class="chips">${CAM_HEIGHTS.map(([n, v]) => `<button class="chip ${s.cameraHeight === v ? 'on' : ''}" data-height="${v}">${n}</button>`).join('')}</div></div>
      <div class="row"><span>Kamera kilidi</span><div class="chips"><button class="chip ${s.cameraLocked ? 'on' : ''}" data-cam="1">Kilitli</button><button class="chip ${!s.cameraLocked ? 'on' : ''}" data-cam="0">Serbest</button></div></div>
      <p class="hint">Grafik kalitesi ve dokunmatik kontroller bir sonraki maçta uygulanır.</p>
      <button class="primary" data-close>Tamam</button></div>`;
  };
  render();
  const commit = () => {
    saveSettings(s);
    sfx.setVolume(s.volume);
    sfx.setMusicVolume(s.music);
    onChange(s);
  };
  d.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.k === 'volume') s.volume = Number(t.value);
    if (t.dataset.k === 'music') s.music = Number(t.value);
    commit();
  });
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === d || t.dataset.close !== undefined) {
      d.remove();
      return;
    }
    if (t.dataset.q) s.quality = t.dataset.q as GameSettings['quality'];
    else if (t.dataset.cast) s.castMode = t.dataset.cast as GameSettings['castMode'];
    else if (t.dataset.touch) s.touchControls = t.dataset.touch as GameSettings['touchControls'];
    else if (t.dataset.dmg) s.showDamage = t.dataset.dmg === '1';
    else if (t.dataset.height) s.cameraHeight = Number(t.dataset.height);
    else if (t.dataset.cam) s.cameraLocked = t.dataset.cam === '1';
    else return;
    commit();
    render();
  });
  parent.appendChild(d);
}

export { CHAMPION_BY_ID };
