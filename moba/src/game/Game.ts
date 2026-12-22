import { World, type MatchConfig } from '../sim/World';
import { Renderer } from '../render/Renderer';
import { Overlay } from '../render/Overlay';
import { Hud } from '../ui/Hud';
import { Controls } from '../input/Controls';
import { sfx } from '../audio/Sfx';
import type { GameSettings } from '../settings';
import type { Champion } from '../sim/Champion';
import type { Vec2 } from '../core/math';
import { canBuy, type CastResult } from '../sim/championSystem';
import { applyCommand, type Command } from '../sim/commands';
import { worldHash, type NetSession } from '../net/Net';
import type { CastInput } from '../sim/types';

export interface GameCallbacks {
  onExit: (result: { winner: 0 | 1 | null; world: World; surrendered: boolean; reason?: string }) => void;
}

export interface GameOptions {
  /** Çevrimiçi oturum (yoksa tek oyunculu). */
  net?: NetSession;
  /** Bu cihazın yönettiği şampiyonun yuva sırası. */
  localSlot?: number;
}

/**
 * Oyun oturumu: simülasyonu sabit adımla çalıştırır, görüntüyü ara değerli çizer,
 * olayları arayüze ve sese dağıtır.
 */
export class Game {
  readonly world: World;
  readonly renderer: Renderer;
  readonly overlay: Overlay;
  readonly hud: Hud;
  readonly controls: Controls;
  paused = false;
  private acc = 0;
  private last = 0;
  private raf = 0;
  private ended = false;
  private disposed = false;
  speed = 1;
  readonly player: Champion;
  readonly net: NetSession | null;
  private lastMoveSent = 0;

  constructor(
    private root: HTMLElement,
    config: MatchConfig,
    public settings: GameSettings,
    private cb: GameCallbacks,
    opts: GameOptions = {},
  ) {
    this.world = new World(config);
    this.net = opts.net ?? null;
    this.player = opts.localSlot !== undefined ? this.world.champions[opts.localSlot] : this.world.player!;
    root.innerHTML = '';
    root.classList.add('game-root');
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const over = document.createElement('canvas');
    over.className = 'overlay-canvas';
    root.append(canvas, over);
    this.renderer = new Renderer(canvas, this.world, { quality: settings.quality });
    this.renderer.camHeight = settings.cameraHeight;
    this.renderer.setPlayerTeam(this.player.team);
    this.renderer.localPlayerId = this.player.id;
    this.renderer.camTarget.set(this.player.pos.x, 0, this.player.pos.y);
    this.overlay = new Overlay(over, this.renderer, this.world);
    this.overlay.showDamage = settings.showDamage;
    this.overlay.player = this.player;
    if (this.net) {
      this.net.onClosed = (reason) => {
        if (this.world.winner === null) this.leaveWithReason(reason);
      };
      this.net.onDesync = () => this.hud.announce('Senkron hatası', 'enemy', 'Bu cihazın maçı kurucudan farklılaştı');
    }
    this.controls = new Controls(root, canvas, this);
    this.hud = new Hud(root, this);
    window.addEventListener('resize', this.onResize);
    sfx.unlock();
    sfx.startMusic();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private onResize = (): void => {
    this.renderer.resize();
    this.overlay.resize();
    this.hud.resize();
  };

  private frame = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25;
    const w = this.world;
    if (this.net) this.netSteps(dt);
    else if (!this.paused && !this.ended) {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= w.dt && steps < 8) {
        this.stepOnce();
        this.acc -= w.dt;
        steps++;
      }
      if (steps >= 8) this.acc = 0;
    }
    if (!this.paused) {
      const events = w.drainEvents();
      this.renderer.handleEvents(events);
      this.overlay.handleEvents(events);
      this.hud.handleEvents(events);
      this.playSounds(events);
      if (w.winner !== null) this.finish();
    }
    const alpha = this.paused ? 1 : Math.min(1, this.acc / w.dt);
    this.controls.update(dt);
    this.renderer.render(this.paused ? 0 : dt, alpha);
    this.overlay.draw(this.paused ? 0 : dt);
    this.hud.update(dt);
  };

  private stepOnce(): void {
    this.controls.beforeStep();
    this.renderer.beforeStep();
    this.world.step();
    this.renderer.afterStep();
  }

  /** Çevrimiçi: kurucu gerçek zamanda ilerler; istemci kurucunun izin verdiği tike kadar ilerler. */
  private netSteps(dt: number): void {
    const net = this.net!;
    const w = this.world;
    if (w.winner !== null) return;
    const apply = (list: [number, Command][]) => {
      for (const [slot, cmd] of list) {
        const c = w.champions[slot];
        if (c) applyCommand(w, c, cmd);
      }
    };
    if (net.isHost) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= w.dt && steps < 8) {
        apply(net.takeCommands(w.tick));
        this.stepOnce();
        if (w.tick % 90 === 0) net.sendHash(w.tick, worldHash(w.units));
        this.acc -= w.dt;
        steps++;
      }
      if (steps >= 8) this.acc = 0;
      if (steps > 0) net.flush(w.tick);
    } else {
      this.acc += dt;
      const lag = net.allowedTick - w.tick;
      // Geride kaldıysa (yükleme, takılma) hızlıca yetiş; normalde gerçek zamanda ilerle.
      const maxSteps = lag > 45 ? 30 : lag > 8 ? 12 : 4;
      let steps = 0;
      while (w.tick < net.allowedTick && steps < maxSteps && (this.acc >= w.dt || lag > 4)) {
        apply(net.framesFor(w.tick));
        this.stepOnce();
        if (w.tick % 90 === 0) net.checkHash(w.tick, worldHash(w.units));
        this.acc = Math.max(0, this.acc - w.dt);
        steps++;
      }
      if (w.tick >= net.allowedTick) this.acc = Math.min(this.acc, w.dt);
    }
  }

  private leaveWithReason(reason: string): void {
    if (this.disposed) return;
    this.dispose();
    this.cb.onExit({ winner: this.world.winner, world: this.world, surrendered: false, reason });
  }

  private playSounds(events: ReturnType<World['drainEvents']>): void {
    const cam = this.renderer.camTarget;
    for (const e of events) {
      if (e.type === 'sound') {
        let g = 1;
        if (e.pos) {
          const d = Math.hypot(e.pos.x - cam.x, e.pos.y - cam.z);
          g = Math.max(0, 1 - d / 32);
          if (g > 0 && !this.renderer.pointVisible(e.pos)) g = 0;
        }
        if (e.name === 'hit' || e.name === 'shoot') g *= 0.5;
        sfx.play(e.name, g);
      } else if (e.type === 'announce') {
        sfx.play('announce', 0.8);
      } else if (e.type === 'kill') {
        sfx.play('announce', 0.6);
      }
    }
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    const win = this.world.winner === this.player.team;
    sfx.play(win ? 'victory' : 'defeat');
    this.hud.showEnd(win);
  }

  // ───────────────────────── Oyuncu komutları ─────────────────────────

  canCommand(): boolean {
    return !this.paused && !this.ended && this.player.alive && this.player.isPlayer;
  }

  /** Komutu uygula (tek oyunculu) ya da ağa gönder (çevrimiçi). */
  private issue(cmd: Command): string {
    if (this.net) {
      this.net.sendCommand(cmd);
      return 'ok';
    }
    return applyCommand(this.world, this.player, cmd);
  }

  move(p: Vec2): void {
    if (!this.canCommand()) return;
    if (this.net) {
      // Ağ trafiğini sınırla: çok sık ve neredeyse aynı hedefe hareket emirlerini birleştir.
      const now = performance.now();
      const o = this.player.order;
      if (now - this.lastMoveSent < 90 && o.type === 'move' && Math.hypot(o.dest.x - p.x, o.dest.y - p.y) < 1.5) return;
      this.lastMoveSent = now;
    }
    this.issue({ t: 'move', p: { x: p.x, y: p.y } });
  }

  attackUnit(id: number): void {
    if (!this.canCommand()) return;
    this.issue({ t: 'attack', id });
  }

  attackMove(p: Vec2): void {
    if (!this.canCommand()) return;
    this.issue({ t: 'amove', p: { x: p.x, y: p.y } });
  }

  stop(): void {
    if (!this.canCommand()) return;
    this.issue({ t: 'stop' });
  }

  cast(slot: number, input: CastInput): CastResult {
    if (!this.canCommand()) return 'disabled';
    const c = this.player;
    // Yerel ön kontrol: hata mesajını gecikmesiz göster.
    let r: CastResult | 'ok' = 'ok';
    if (c.abilityRanks[slot] === 0) r = 'noRank';
    else if (c.cooldowns[slot] > 0) r = 'cooldown';
    else if (c.mana < c.abilityCost(slot) && !c.def.abilities[slot].noCostIf?.(c)) r = 'mana';
    if (r === 'ok') r = this.issue({ t: 'cast', slot, input: JSON.parse(JSON.stringify(input)) as CastInput }) as CastResult;
    if (r === 'cooldown' || r === 'mana' || r === 'noRank') {
      sfx.play('error', 0.6);
      this.hud.flashMessage(r === 'mana' ? 'Yetersiz mana' : r === 'noRank' ? 'Yetenek henüz öğrenilmedi' : 'Yetenek hazır değil');
    }
    return r as CastResult;
  }

  summoner(idx: 0 | 1, p?: Vec2, targetId?: number): void {
    if (!this.canCommand()) return;
    if (this.player.summonerCd[idx] > 0) {
      sfx.play('error', 0.5);
      this.hud.flashMessage('Sihirdar büyüsü hazır değil');
      return;
    }
    const r = this.issue({ t: 'sum', idx, p: p ? { x: p.x, y: p.y } : undefined, id: targetId });
    if (r !== 'ok') {
      sfx.play('error', 0.5);
      this.hud.flashMessage('Geçerli hedef yok');
    }
  }

  ward(p: Vec2): void {
    if (!this.canCommand()) return;
    if (this.player.wardCharges <= 0) {
      sfx.play('error', 0.5);
      this.hud.flashMessage('Gözcü totemi yükü yok');
      return;
    }
    this.issue({ t: 'ward', p: { x: p.x, y: p.y } });
  }

  recall(): void {
    if (!this.canCommand()) return;
    this.issue({ t: 'recall' });
  }

  levelUp(slot: number): void {
    if (this.ended || !this.player.isPlayer || !this.player.canRankUp(slot)) return;
    this.issue({ t: 'lvl', slot });
    sfx.play('levelup', 0.4);
  }

  buy(id: string): boolean {
    if (this.ended || !this.player.isPlayer) return false;
    const r = canBuy(this.world, this.player, id);
    if (r !== 'ok') {
      sfx.play('error', 0.6);
      this.hud.flashMessage(
        r === 'gold' ? 'Yetersiz altın' : r === 'range' ? 'Mağaza yalnızca üste (çeşmede) kullanılabilir' : r === 'slots' ? 'Envanter dolu' : r === 'unique' ? 'Bu eşyadan yalnızca bir tane taşıyabilirsin' : 'Satın alınamaz',
      );
      return false;
    }
    this.issue({ t: 'buy', item: id });
    return true;
  }

  sell(slot: number): void {
    if (this.ended || !this.player.isPlayer) return;
    if (!this.world.canShop(this.player) || !this.player.items[slot]) {
      sfx.play('error', 0.6);
      this.hud.flashMessage('Satış yalnızca üste yapılabilir');
      return;
    }
    this.issue({ t: 'sell', slot });
  }

  setPaused(p: boolean): void {
    // Çevrimiçi maç durdurulamaz: menü açıkken de oyun sürer.
    this.paused = p && !this.net;
  }

  surrender(): void {
    this.exit(true);
  }

  exit(surrendered = false): void {
    if (this.disposed) return;
    this.dispose();
    this.cb.onExit({ winner: surrendered ? ((1 - this.player.team) as 0 | 1) : this.world.winner, world: this.world, surrendered });
  }

  applySettings(s: GameSettings): void {
    this.settings = s;
    this.overlay.showDamage = s.showDamage;
    sfx.setVolume(s.volume);
    sfx.setMusicVolume(s.music);
    this.controls.cameraLocked = s.cameraLocked;
    this.renderer.camHeight = s.cameraHeight;
  }

  dispose(): void {
    this.disposed = true;
    this.net?.close();
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.hud.dispose();
    this.renderer.dispose();
    sfx.stopMusic();
    this.root.innerHTML = '';
    this.root.classList.remove('game-root');
  }
}
