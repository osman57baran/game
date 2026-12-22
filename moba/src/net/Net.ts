import { APP_BUILD } from '../version';
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import type { MatchConfig, PlayerSlot } from '../sim/World';
import type { Position, SummonerId } from '../sim/types';
import type { Command } from '../sim/commands';
import { CHAMPIONS } from '../data/champions';
import { Rng } from '../core/math';

/**
 * Çevrimiçi oyun: "kurucu yönetimli kilitli adım" (host-relay lockstep).
 *
 * - Oda kodu ile WebRTC veri kanalı kurulur (PeerJS; eşleştirme sunucusu yalnızca tanışmada kullanılır).
 * - Her cihaz aynı tohumla aynı simülasyonu çalıştırır; ağdan yalnızca oyuncu komutları geçer.
 * - Kurucu (host) zaman çizelgesinin sahibidir: her tikte gelen komutları o tike yazar ve
 *   "şu tike kadar ilerleyebilirsin" çerçeveleri yayınlar. İstemciler bu çerçeveleri birebir uygular.
 * - Belirli aralıklarla durum özeti (hash) gönderilir; uyuşmazlık olursa oyuncu uyarılır.
 */

/** Kilitli adım için iki cihazda aynı yayın çalışmalı. */
export const NET_VERSION = 1000 + APP_BUILD;
export const MAX_PLAYERS = 10;
const ID_PREFIX = 'kristalvadisi-v2-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface LobbyPlayer {
  peer: string;
  name: string;
  champ: string;
  team: 0 | 1;
  pos: Position;
  summ: SummonerId;
}

export interface LobbyState {
  code: string;
  players: LobbyPlayer[];
  difficulty: MatchConfig['difficulty'];
}

export type PickRequest = Partial<Pick<LobbyPlayer, 'champ' | 'team' | 'pos' | 'summ'>>;

type Msg =
  | { k: 'hello'; name: string; v: number }
  | { k: 'reject'; reason: string }
  | { k: 'lobby'; s: LobbyState }
  | { k: 'pick'; p: PickRequest }
  | { k: 'start'; config: MatchConfig; slot: number }
  | { k: 'cmd'; c: Command }
  | { k: 'f'; upTo: number; c: [number, number, Command][] }
  | { k: 'h'; t: number; h: number }
  | { k: 'ping'; ts: number }
  | { k: 'pong'; ts: number };

const POSITIONS: Position[] = ['top', 'jungle', 'mid', 'bot', 'support'];

export function defaultSummoner(p: Position): SummonerId {
  return p === 'jungle' ? 'smite' : p === 'support' ? 'heal' : p === 'top' ? 'barrier' : p === 'bot' ? 'heal' : 'ignite';
}

/** Geliştirme/test için eşleştirme sunucusu adresi ?peer=host:port ile değiştirilebilir. */
function peerOptions(): PeerOptions {
  const o: PeerOptions = { debug: 0 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('peer') : null;
  if (q) {
    const [host, port] = q.split(':');
    o.host = host;
    o.port = Number(port || 9000);
    o.path = '/';
    o.secure = false;
  }
  return o;
}

function randomCode(): string {
  let s = '';
  for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

function errorText(type: string): string {
  switch (type) {
    case 'peer-unavailable':
      return 'Oda bulunamadı. Kodu kontrol et.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Eşleştirme sunucusuna bağlanılamadı. İnternet bağlantını kontrol et.';
    case 'browser-incompatible':
      return 'Bu cihaz çevrimiçi oyunu (WebRTC) desteklemiyor.';
    default:
      return 'Bağlantı hatası: ' + type;
  }
}

export class NetSession {
  readonly isHost: boolean;
  private peer: Peer;
  private conns = new Map<string, DataConnection>();
  private hostConn: DataConnection | null = null;
  myId = '';
  lobby: LobbyState;
  started = false;
  closed = false;

  onLobby: ((s: LobbyState) => void) | null = null;
  onStart: ((config: MatchConfig, slot: number) => void) | null = null;
  onClosed: ((reason: string) => void) | null = null;
  onDesync: (() => void) | null = null;

  // ── Oyun içi (kurucu) ──
  private slotOfPeer = new Map<string, number>();
  private lastSeen = new Map<string, number>();
  private aliveCheckT = 0;
  private pending: [number, Command][] = [];
  private outFrames: [number, number, Command][] = [];
  mySlot = 0;
  // ── Oyun içi (istemci) ──
  private frames = new Map<number, [number, Command][]>();
  allowedTick = 0;
  private hashes = new Map<number, number>();
  ping = 0;
  private pingInterval = 0;
  desynced = false;

  private constructor(isHost: boolean, peer: Peer, code: string, private myName: string) {
    this.isHost = isHost;
    this.peer = peer;
    this.lobby = { code, players: [], difficulty: 'normal' };
  }

  /** Oda kur. */
  static host(name: string): Promise<NetSession> {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const tryOpen = () => {
        const code = randomCode();
        const peer = new Peer(ID_PREFIX + code, peerOptions());
        const s = new NetSession(true, peer, code, name);
        let opened = false;
        peer.on('open', (id) => {
          opened = true;
          s.myId = id;
          s.lobby.players.push(s.newPlayer(id, name));
          peer.on('connection', (c) => s.acceptConnection(c));
          resolve(s);
        });
        peer.on('error', (err) => {
          const type = (err as { type?: string }).type ?? 'unknown';
          if (!opened && type === 'unavailable-id' && attempts++ < 5) {
            peer.destroy();
            tryOpen();
          } else if (!opened) {
            peer.destroy();
            reject(new Error(errorText(type)));
          } else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
            // Eşleştirme sunucusu koptu: kurulu bağlantılar çalışmaya devam eder, yalnızca yeni katılım olmaz.
            if (!s.started) s.fail('Eşleştirme sunucusuyla bağlantı koptu.');
          }
        });
      };
      tryOpen();
    });
  }

  /** Koda göre odaya katıl. */
  static join(codeRaw: string, name: string): Promise<NetSession> {
    const code = codeRaw.trim().toUpperCase();
    return new Promise((resolve, reject) => {
      const peer = new Peer(peerOptions());
      const s = new NetSession(false, peer, code, name);
      let done = false;
      const timeout = window.setTimeout(() => {
        if (!done) {
          done = true;
          peer.destroy();
          reject(new Error('Odaya bağlanılamadı (zaman aşımı).'));
        }
      }, 15000);
      peer.on('open', (id) => {
        s.myId = id;
        const c = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' });
        s.hostConn = c;
        c.on('open', () => c.send({ k: 'hello', name, v: NET_VERSION } satisfies Msg));
        c.on('data', (d) => {
          const m = d as Msg;
          if (!done) {
            if (m.k === 'reject') {
              done = true;
              window.clearTimeout(timeout);
              peer.destroy();
              reject(new Error(m.reason));
              return;
            }
            if (m.k === 'lobby') {
              done = true;
              window.clearTimeout(timeout);
              resolve(s);
            }
          }
          s.onClientMessage(m);
        });
        c.on('close', () => s.fail(s.started ? 'Kurucu oyundan ayrıldı.' : 'Oda kapandı.'));
      });
      peer.on('error', (err) => {
        const type = (err as { type?: string }).type ?? 'unknown';
        if (!done) {
          done = true;
          window.clearTimeout(timeout);
          peer.destroy();
          reject(new Error(errorText(type)));
        } else if (type === 'peer-unavailable' || type === 'disconnected') {
          // Oyun başladıktan sonra sinyal sunucusu kopması önemli değil.
        }
      });
    });
  }

  get code(): string {
    return this.lobby.code;
  }

  get me(): LobbyPlayer | undefined {
    return this.lobby.players.find((p) => p.peer === this.myId);
  }

  private newPlayer(peer: string, name: string): LobbyPlayer {
    const players = this.lobby.players;
    const n0 = players.filter((p) => p.team === 0).length;
    const n1 = players.filter((p) => p.team === 1).length;
    const team: 0 | 1 = n0 <= n1 ? 0 : 1;
    const usedPos = new Set(players.filter((p) => p.team === team).map((p) => p.pos));
    const pos = POSITIONS.find((p) => !usedPos.has(p)) ?? 'mid';
    const used = new Set(players.map((p) => p.champ));
    const champ = (CHAMPIONS.find((c) => !used.has(c.id) && c.positions.includes(pos)) ?? CHAMPIONS.find((c) => !used.has(c.id))!).id;
    return { peer, name: name.slice(0, 16) || 'Oyuncu', champ, team, pos, summ: defaultSummoner(pos) };
  }

  // ───────────────────────── Kurucu ─────────────────────────

  private acceptConnection(c: DataConnection): void {
    c.on('data', (d) => this.onHostMessage(c, d as Msg));
    c.on('close', () => this.onPeerLeft(c.peer));
    c.on('error', () => this.onPeerLeft(c.peer));
  }

  private onHostMessage(c: DataConnection, m: Msg): void {
    this.lastSeen.set(c.peer, performance.now());
    switch (m.k) {
      case 'hello': {
        if (m.v !== NET_VERSION) return this.reject(c, 'Oyun sürümleri farklı. İki cihazda da oyunu güncelle.');
        if (this.started) return this.reject(c, 'Maç çoktan başladı.');
        if (this.lobby.players.length >= MAX_PLAYERS) return this.reject(c, 'Oda dolu.');
        this.conns.set(c.peer, c);
        this.lobby.players.push(this.newPlayer(c.peer, m.name));
        this.broadcastLobby();
        break;
      }
      case 'pick':
        this.applyPick(c.peer, m.p);
        break;
      case 'cmd': {
        const slot = this.slotOfPeer.get(c.peer);
        if (slot !== undefined && this.started) this.pending.push([slot, m.c]);
        break;
      }
      case 'ping':
        c.send({ k: 'pong', ts: m.ts } satisfies Msg);
        break;
    }
  }

  private reject(c: DataConnection, reason: string): void {
    c.send({ k: 'reject', reason } satisfies Msg);
    window.setTimeout(() => c.close(), 300);
  }

  private onPeerLeft(peer: string): void {
    if (!this.conns.has(peer)) return;
    this.conns.delete(peer);
    if (!this.started) {
      this.lobby.players = this.lobby.players.filter((p) => p.peer !== peer);
      this.broadcastLobby();
    } else {
      const slot = this.slotOfPeer.get(peer);
      if (slot !== undefined) this.pending.push([slot, { t: 'bot' }]);
    }
  }

  /** Oyuncu seçimini doğrula ve uygula (yalnızca kurucuda). */
  private applyPick(peer: string, p: PickRequest): void {
    if (this.started) return;
    const me = this.lobby.players.find((x) => x.peer === peer);
    if (!me) return;
    const others = this.lobby.players.filter((x) => x !== me);
    if (p.team !== undefined && p.team !== me.team) {
      if (others.filter((x) => x.team === p.team).length < 5) {
        me.team = p.team;
        const used = new Set(others.filter((x) => x.team === me.team).map((x) => x.pos));
        if (used.has(me.pos)) {
          me.pos = POSITIONS.find((x) => !used.has(x)) ?? me.pos;
          me.summ = defaultSummoner(me.pos);
        }
      }
    }
    if (p.pos && !others.some((x) => x.team === me.team && x.pos === p.pos)) {
      if (p.pos !== me.pos) me.summ = defaultSummoner(p.pos);
      me.pos = p.pos;
    }
    if (p.champ && CHAMPIONS.some((c) => c.id === p.champ) && !others.some((x) => x.champ === p.champ)) me.champ = p.champ;
    if (p.summ && p.summ !== 'flash') me.summ = p.summ;
    this.broadcastLobby();
  }

  pick(p: PickRequest): void {
    if (this.isHost) this.applyPick(this.myId, p);
    else this.hostConn?.send({ k: 'pick', p } satisfies Msg);
  }

  setDifficulty(d: MatchConfig['difficulty']): void {
    if (!this.isHost) return;
    this.lobby.difficulty = d;
    this.broadcastLobby();
  }

  private broadcastLobby(): void {
    const msg: Msg = { k: 'lobby', s: this.lobby };
    for (const c of this.conns.values()) c.send(msg);
    this.onLobby?.(this.lobby);
  }

  /** Maçı başlat: boş yerleri botlarla doldur, herkese kendi yuvasını bildir. */
  startMatch(): void {
    if (!this.isHost || this.started) return;
    const { config, slotOf } = buildOnlineMatch(this.lobby);
    this.started = true;
    this.slotOfPeer = slotOf;
    const now = performance.now();
    for (const peer of this.conns.keys()) this.lastSeen.set(peer, now);
    for (const [peer, c] of this.conns) c.send({ k: 'start', config, slot: slotOf.get(peer)! } satisfies Msg);
    this.mySlot = slotOf.get(this.myId)!;
    this.onStart?.(config, this.mySlot);
  }

  /** Kurucu: tikin başında bu tike ait komutları al ve kayda geç. */
  takeCommands(tick: number): [number, Command][] {
    // Sessiz kalan (sekmesi kapanan, bağlantısı düşen) oyuncuları tespit et: yerine bot geçer.
    if (++this.aliveCheckT >= 30) {
      this.aliveCheckT = 0;
      const now = performance.now();
      for (const [peer, c] of [...this.conns]) {
        if (now - (this.lastSeen.get(peer) ?? now) > 20000) {
          this.onPeerLeft(peer);
          try {
            c.close();
          } catch {
            /* yoksay */
          }
        }
      }
    }
    const list = this.pending;
    this.pending = [];
    for (const [slot, c] of list) this.outFrames.push([tick, slot, c]);
    return list;
  }

  /** Kurucu: upTo tikine kadar ilerleme iznini ve komutları yayınla. */
  flush(upTo: number): void {
    const msg: Msg = { k: 'f', upTo, c: this.outFrames };
    this.outFrames = [];
    for (const c of this.conns.values()) if (c.open) c.send(msg);
  }

  sendHash(t: number, h: number): void {
    const msg: Msg = { k: 'h', t, h };
    for (const c of this.conns.values()) if (c.open) c.send(msg);
  }

  // ───────────────────────── İstemci ─────────────────────────

  private onClientMessage(m: Msg): void {
    switch (m.k) {
      case 'lobby':
        this.lobby = m.s;
        this.onLobby?.(m.s);
        break;
      case 'start':
        this.started = true;
        this.mySlot = m.slot;
        this.pingInterval = window.setInterval(() => this.sendPing(), 2000);
        this.onStart?.(m.config, m.slot);
        break;
      case 'f':
        for (const [t, slot, c] of m.c) {
          let arr = this.frames.get(t);
          if (!arr) this.frames.set(t, (arr = []));
          arr.push([slot, c]);
        }
        this.allowedTick = Math.max(this.allowedTick, m.upTo);
        break;
      case 'h':
        this.hashes.set(m.t, m.h);
        break;
      case 'pong':
        this.ping = Math.round(performance.now() - m.ts);
        break;
    }
  }

  /** İstemci: bu tikte uygulanacak komutlar. */
  framesFor(tick: number): [number, Command][] {
    const f = this.frames.get(tick);
    if (f) this.frames.delete(tick);
    return f ?? [];
  }

  /** İstemci: kurucunun özeti ile karşılaştır. */
  checkHash(tick: number, h: number): void {
    const expected = this.hashes.get(tick);
    if (expected === undefined) return;
    this.hashes.delete(tick);
    if (expected !== h && !this.desynced) {
      this.desynced = true;
      this.onDesync?.();
    }
  }

  private sendPing(): void {
    if (this.hostConn?.open) this.hostConn.send({ k: 'ping', ts: performance.now() } satisfies Msg);
  }

  /** Kendi komutunu gönder. */
  sendCommand(c: Command): void {
    if (this.isHost) this.pending.push([this.mySlot, c]);
    else if (this.hostConn?.open) this.hostConn.send({ k: 'cmd', c } satisfies Msg);
  }

  get playerCount(): number {
    return this.isHost ? this.conns.size + 1 : this.lobby.players.length;
  }

  private fail(reason: string): void {
    if (this.closed) return;
    this.close();
    this.onClosed?.(reason);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.clearInterval(this.pingInterval);
    try {
      for (const c of this.conns.values()) c.close();
      this.hostConn?.close();
      this.peer.destroy();
    } catch {
      /* yoksay */
    }
  }

  get name(): string {
    return this.myName;
  }
}

/** Lobi durumundan maç yapılandırması üret: insanlar + bot doldurma. */
export function buildOnlineMatch(lobby: LobbyState, seed = Math.floor(Math.random() * 1e9)): { config: MatchConfig; slotOf: Map<string, number> } {
  const rng = new Rng(seed);
  const slots: PlayerSlot[] = [];
  const slotOf = new Map<string, number>();
  const used = new Set(lobby.players.map((p) => p.champ));
  for (const t of [0, 1] as const) {
    const humans = lobby.players.filter((p) => p.team === t);
    const taken = new Set<Position>();
    for (const h of humans) {
      let pos = h.pos;
      if (taken.has(pos)) pos = POSITIONS.find((x) => !taken.has(x))!;
      taken.add(pos);
      slotOf.set(h.peer, slots.length);
      slots.push({ championId: h.champ, team: t, position: pos, summoners: ['flash', h.summ], isPlayer: true, botName: h.name });
    }
    for (const pos of POSITIONS) {
      if (taken.has(pos)) continue;
      const pool = CHAMPIONS.filter((c) => !used.has(c.id) && c.positions.includes(pos));
      const pick = pool.length ? rng.pick(pool) : rng.pick(CHAMPIONS.filter((c) => !used.has(c.id)));
      used.add(pick.id);
      slots.push({ championId: pick.id, team: t, position: pos, summoners: ['flash', defaultSummoner(pos)] });
    }
  }
  return { config: { seed, slots, difficulty: lobby.difficulty }, slotOf };
}

/** Senkron kontrolü için simülasyon durumunun kısa özeti. */
export function worldHash(units: readonly { id: number; pos: { x: number; y: number }; hp: number; alive: boolean }[]): number {
  let h = units.length | 0;
  for (const u of units) {
    h = (Math.imul(h, 31) + u.id) | 0;
    h = (Math.imul(h, 31) + Math.round(u.pos.x * 64)) | 0;
    h = (Math.imul(h, 31) + Math.round(u.pos.y * 64)) | 0;
    h = (Math.imul(h, 31) + Math.round(u.hp * 4)) | 0;
    h = (Math.imul(h, 31) + (u.alive ? 1 : 0)) | 0;
  }
  return h;
}
