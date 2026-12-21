import { CHAMPIONS, CHAMPION_BY_ID } from '../data/champions';
import { NetSession, MAX_PLAYERS, type LobbyState } from '../net/Net';
import type { MatchConfig } from '../sim/World';
import type { Position, SummonerId } from '../sim/types';
import { portrait } from '../render/portraits';
import { POSITION_NAMES, ROLE_ICONS, escapeHtml } from './text';
import { SUMMONER_INFO } from '../sim/championSystem';
import { sfx } from '../audio/Sfx';

const NAME_KEY = 'kv-online-name';
const POSITIONS: Position[] = ['top', 'jungle', 'mid', 'bot', 'support'];
const SUMMS: SummonerId[] = ['heal', 'ignite', 'smite', 'barrier', 'ghost'];

export interface OnlineCallbacks {
  onBack: () => void;
  onStart: (config: MatchConfig, slot: number, net: NetSession) => void;
}

/** Çevrimiçi ekranı: oda kur / koda katıl / lobi. */
export class OnlineScreen {
  readonly el: HTMLDivElement;
  private net: NetSession | null = null;
  private busy = false;
  private error = '';

  constructor(private cb: OnlineCallbacks) {
    this.el = document.createElement('div');
    this.el.className = 'screen online';
    this.renderEntry();
  }

  private head(title: string): string {
    return `<div class="screen-head"><button class="back" data-a="back">← Geri</button><h2>${title}</h2></div>`;
  }

  private renderEntry(): void {
    const name = localStorage.getItem(NAME_KEY) ?? '';
    this.el.innerHTML = `${this.head('Çevrimiçi Oyna')}
      <div class="on-body">
        <label class="on-name">Oyuncu adın <input maxlength="16" placeholder="Adını yaz" value="${escapeHtml(name)}" data-i="name"></label>
        <div class="on-cards">
          <div class="on-card"><h3>🏰 Oda Kur</h3><p>Bir oda aç, çıkan kodu arkadaşlarına gönder. Boş kalan yerleri botlar doldurur.</p>
            <button class="primary big" data-a="host" ${this.busy ? 'disabled' : ''}>Oda Kur</button></div>
          <div class="on-card"><h3>🔑 Odaya Katıl</h3><p>Arkadaşının verdiği 5 haneli oda kodunu gir.</p>
            <input class="code" maxlength="5" placeholder="KOD" autocapitalize="characters" autocomplete="off" spellcheck="false" data-i="code">
            <button class="primary big" data-a="join" ${this.busy ? 'disabled' : ''}>Katıl</button></div>
        </div>
        <p class="on-status ${this.error ? 'err' : ''}">${this.busy ? 'Bağlanılıyor…' : escapeHtml(this.error)}</p>
        <p class="hint on-note">Bağlantı doğrudan cihazlar arasında kurulur (WebRTC). Odayı kuran cihaz maçı yönetir; en iyi deneyim için kurucunun bağlantısı güçlü olmalı. En fazla ${MAX_PLAYERS} oyuncu.</p>
      </div>`;
    this.el.onclick = (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
      if (a === 'back') this.cb.onBack();
      else if (a === 'host') void this.connect(true);
      else if (a === 'join') void this.connect(false);
    };
    const code = this.el.querySelector<HTMLInputElement>('[data-i="code"]')!;
    code.addEventListener('input', () => (code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '')));
    code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void this.connect(false);
    });
  }

  private playerName(): string {
    const v = this.el.querySelector<HTMLInputElement>('[data-i="name"]')?.value.trim() ?? '';
    const name = v || 'Uyanmış' + Math.floor(Math.random() * 900 + 100);
    localStorage.setItem(NAME_KEY, name);
    return name;
  }

  private async connect(host: boolean): Promise<void> {
    if (this.busy) return;
    const name = this.playerName();
    const code = this.el.querySelector<HTMLInputElement>('[data-i="code"]')?.value ?? '';
    if (!host && code.length !== 5) {
      this.error = 'Oda kodu 5 karakter olmalı.';
      this.renderEntry();
      return;
    }
    sfx.unlock();
    this.busy = true;
    this.error = '';
    this.renderEntry();
    try {
      const net = host ? await NetSession.host(name) : await NetSession.join(code, name);
      this.busy = false;
      this.attach(net);
    } catch (err) {
      this.busy = false;
      this.error = (err as Error).message;
      this.renderEntry();
      sfx.play('error', 0.6);
    }
  }

  private attach(net: NetSession): void {
    this.net = net;
    net.onLobby = (s) => this.renderLobby(s);
    net.onStart = (config, slot) => {
      net.onLobby = null;
      net.onStart = null;
      net.onClosed = null;
      sfx.play('announce', 0.7);
      this.cb.onStart(config, slot, net);
    };
    net.onClosed = (reason) => {
      this.net = null;
      this.error = reason;
      this.renderEntry();
    };
    sfx.play('buy', 0.5);
    this.renderLobby(net.lobby);
  }

  private leave(): void {
    this.net?.close();
    this.net = null;
    this.renderEntry();
  }

  private renderLobby(s: LobbyState): void {
    const net = this.net;
    if (!net) return;
    const scroll = this.el.querySelector('.lobby-body')?.scrollTop ?? 0;
    const me = s.players.find((p) => p.peer === net.myId);
    const hostPeer = s.players[0]?.peer;
    const teamCol = (t: 0 | 1) => {
      const ps = s.players.filter((p) => p.team === t);
      const rows = ps
        .map(
          (p) => `<div class="lb-row ${p.peer === net.myId ? 'me' : ''}"><img src="${portrait(p.champ)}" alt=""><div><b>${p.peer === hostPeer ? '👑 ' : ''}${escapeHtml(p.name)}${p.peer === net.myId ? ' (sen)' : ''}</b><small>${CHAMPION_BY_ID[p.champ]?.name ?? p.champ} · ${POSITION_NAMES[p.pos]}</small></div></div>`,
        )
        .join('');
      const bots = Array.from({ length: 5 - ps.length }, () => '<div class="lb-row bot"><span class="lb-bot">🤖</span><div><b>Bot</b><small>Boş yer</small></div></div>').join('');
      return `<div class="lb-team ${t === 0 ? 'blue' : 'red'}"><h3>${t === 0 ? '☀ Şafak Düzeni' : '☾ Gece Lejyonu'}</h3>${rows}${bots}</div>`;
    };
    const taken = new Map(s.players.filter((p) => p.peer !== net.myId).map((p) => [p.champ, p.name]));
    const takenPos = new Set(s.players.filter((p) => p.peer !== net.myId && p.team === me?.team).map((p) => p.pos));
    const champs = CHAMPIONS.map((c) => {
      const owner = taken.get(c.id);
      return `<button class="lb-champ ${me?.champ === c.id ? 'sel' : ''} ${owner ? 'taken' : ''}" data-champ="${c.id}" ${owner ? 'disabled' : ''} title="${owner ? escapeHtml(owner) + ' seçti' : c.title}"><img src="${portrait(c.id)}" alt=""><span>${c.name}</span><i>${ROLE_ICONS[c.role]}</i></button>`;
    }).join('');
    this.el.innerHTML = `${this.head('Oda')}
      <div class="lobby-body">
        <div class="lb-code"><span>Oda kodu</span><b>${s.code}</b><button data-a="share">📤 Paylaş</button></div>
        <div class="lb-teams">${teamCol(0)}${teamCol(1)}</div>
        ${
          me
            ? `<div class="lb-mine">
          <div class="opt"><label>Takım</label><div class="chips"><button class="chip team-blue ${me.team === 0 ? 'on' : ''}" data-team="0">☀ Şafak</button><button class="chip team-red ${me.team === 1 ? 'on' : ''}" data-team="1">☾ Gece</button></div></div>
          <div class="opt"><label>Pozisyon</label><div class="chips">${POSITIONS.map((p) => `<button class="chip ${me.pos === p ? 'on' : ''}" data-pos="${p}" ${takenPos.has(p) ? 'disabled' : ''}>${POSITION_NAMES[p]}</button>`).join('')}</div></div>
          <div class="opt"><label>İkinci sihirdar büyüsü</label><div class="chips">${SUMMS.map((x) => `<button class="chip ${me.summ === x ? 'on' : ''}" data-sum="${x}">${SUMMONER_INFO[x].icon} ${SUMMONER_INFO[x].name}</button>`).join('')}</div></div>
          <div class="opt"><label>Şampiyon</label><div class="lb-champs">${champs}</div></div>
        </div>`
            : ''
        }
      </div>
        <div class="lb-foot">
          ${
            net.isHost
              ? `<div class="opt"><label>Bot zorluğu</label><div class="chips">${(['easy', 'normal', 'hard'] as const).map((d) => `<button class="chip ${s.difficulty === d ? 'on' : ''}" data-diff="${d}">${d === 'easy' ? 'Kolay' : d === 'normal' ? 'Normal' : 'Zor'}</button>`).join('')}</div></div>
                 <button class="primary big" data-a="start">⚔ Maçı Başlat (${s.players.length} oyuncu)</button>`
              : `<p class="lb-wait">Kurucunun maçı başlatması bekleniyor…<br><small>Bot zorluğu: ${s.difficulty === 'easy' ? 'Kolay' : s.difficulty === 'normal' ? 'Normal' : 'Zor'}</small></p>`
          }
        </div>
`;
    const body = this.el.querySelector('.lobby-body');
    if (body) body.scrollTop = scroll;
    this.el.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t || t.hasAttribute('disabled')) return;
      const a = t.dataset.a;
      if (a === 'back') return this.leave();
      if (a === 'share') return void this.share(s.code);
      if (a === 'start') return net.startMatch();
      if (t.dataset.team) net.pick({ team: Number(t.dataset.team) as 0 | 1 });
      else if (t.dataset.pos) net.pick({ pos: t.dataset.pos as Position });
      else if (t.dataset.sum) net.pick({ summ: t.dataset.sum as SummonerId });
      else if (t.dataset.champ) net.pick({ champ: t.dataset.champ });
      else if (t.dataset.diff) net.setDifficulty(t.dataset.diff as MatchConfig['difficulty']);
      else return;
      sfx.play('gold', 0.4);
    };
  }

  private async share(code: string): Promise<void> {
    const text = `Kristal Vadisi'nde odama katıl! Oda kodu: ${code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Kristal Vadisi', text });
      else {
        await navigator.clipboard.writeText(code);
        this.toast('Kod kopyalandı');
      }
    } catch {
      /* kullanıcı vazgeçti */
    }
  }

  private toast(msg: string): void {
    const t = document.createElement('div');
    t.className = 'on-toast';
    t.textContent = msg;
    this.el.appendChild(t);
    setTimeout(() => t.remove(), 1500);
  }

  dispose(): void {
    // Lobiden menüye dönülürse bağlantıyı kapat (maç başladıysa oturum oyuna devredilmiştir).
    if (this.net && !this.net.started) this.net.close();
  }
}
