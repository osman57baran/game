import { World, type MatchConfig } from '../sim/World';
import { Renderer } from '../render/Renderer';
import { Overlay } from '../render/Overlay';
import { Hud } from '../ui/Hud';
import { Controls } from '../input/Controls';
import { sfx } from '../audio/Sfx';
import type { GameSettings } from '../settings';
import type { Champion } from '../sim/Champion';
import type { Vec2 } from '../core/math';
import { castAbility, startRecall, useSummoner, placeWard, buyItem, sellItem, type CastResult } from '../sim/championSystem';
import type { CastInput } from '../sim/types';

export interface GameCallbacks {
  onExit: (result: { winner: 0 | 1 | null; world: World; surrendered: boolean }) => void;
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

  constructor(
    private root: HTMLElement,
    config: MatchConfig,
    public settings: GameSettings,
    private cb: GameCallbacks,
  ) {
    this.world = new World(config);
    this.player = this.world.player!;
    root.innerHTML = '';
    root.classList.add('game-root');
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    const over = document.createElement('canvas');
    over.className = 'overlay-canvas';
    root.append(canvas, over);
    this.renderer = new Renderer(canvas, this.world, { quality: settings.quality });
    this.renderer.setPlayerTeam(this.player.team);
    this.renderer.camTarget.set(this.player.pos.x, 0, this.player.pos.y);
    this.overlay = new Overlay(over, this.renderer, this.world);
    this.overlay.showDamage = settings.showDamage;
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
    if (!this.paused && !this.ended) {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= w.dt && steps < 8) {
        this.controls.beforeStep();
        this.renderer.beforeStep();
        w.step();
        this.renderer.afterStep();
        this.acc -= w.dt;
        steps++;
      }
      if (steps >= 8) this.acc = 0;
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
    return !this.paused && !this.ended && this.player.alive;
  }

  move(p: Vec2): void {
    if (!this.canCommand()) return;
    const c = this.player;
    c.recallTimer = 0;
    c.order = { type: 'move', dest: { ...p } };
    c.pathTarget = null;
  }

  attackUnit(id: number): void {
    if (!this.canCommand()) return;
    this.player.recallTimer = 0;
    this.player.order = { type: 'attack', targetId: id };
  }

  attackMove(p: Vec2): void {
    if (!this.canCommand()) return;
    this.player.recallTimer = 0;
    this.player.order = { type: 'attackMove', dest: { ...p } };
  }

  stop(): void {
    if (!this.canCommand()) return;
    this.player.order = { type: 'idle' };
    this.player.stopMoving();
  }

  cast(slot: number, input: CastInput): CastResult {
    if (!this.canCommand()) return 'disabled';
    const r = castAbility(this.world, this.player, slot, input);
    if (r === 'cooldown' || r === 'mana' || r === 'noRank') {
      sfx.play('error', 0.6);
      this.hud.flashMessage(r === 'mana' ? 'Yetersiz mana' : r === 'noRank' ? 'Yetenek henüz öğrenilmedi' : 'Yetenek hazır değil');
    }
    return r;
  }

  summoner(idx: 0 | 1, p?: Vec2, targetId?: number): void {
    if (!this.canCommand()) return;
    if (!useSummoner(this.world, this.player, idx, p, targetId)) {
      sfx.play('error', 0.5);
      if (this.player.summonerCd[idx] > 0) this.hud.flashMessage('Sihirdar büyüsü hazır değil');
      else this.hud.flashMessage('Geçerli hedef yok');
    }
  }

  ward(p: Vec2): void {
    if (!this.canCommand()) return;
    if (!placeWard(this.world, this.player, p)) {
      sfx.play('error', 0.5);
      this.hud.flashMessage('Gözcü totemi yükü yok');
    }
  }

  recall(): void {
    if (!this.canCommand()) return;
    startRecall(this.world, this.player);
  }

  levelUp(slot: number): void {
    if (this.player.rankUp(slot)) sfx.play('levelup', 0.4);
  }

  buy(id: string): boolean {
    const r = buyItem(this.world, this.player, id);
    if (r !== 'ok') {
      sfx.play('error', 0.6);
      this.hud.flashMessage(
        r === 'gold' ? 'Yetersiz altın' : r === 'range' ? 'Mağaza yalnızca üste (çeşmede) kullanılabilir' : r === 'slots' ? 'Envanter dolu' : r === 'unique' ? 'Bu eşyadan yalnızca bir tane taşıyabilirsin' : 'Satın alınamaz',
      );
      return false;
    }
    return true;
  }

  sell(slot: number): void {
    if (!sellItem(this.world, this.player, slot)) {
      sfx.play('error', 0.6);
      this.hud.flashMessage('Satış yalnızca üste yapılabilir');
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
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
  }

  dispose(): void {
    this.disposed = true;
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
