import type { Game } from '../game/Game';
import { type Vec2, vdist, vadd, vscale, vnorm, vtoward } from '../core/math';
import type { Unit } from '../sim/Unit';
import { useTouch } from '../settings';
import { Champion } from '../sim/Champion';
import { MAP_SIZE } from '../data/mapLayout';
import { abilityDescription, escapeHtml } from '../ui/text';
import { SUMMONER_INFO } from '../sim/championSystem';

const KEY_SLOTS: Record<string, number> = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 };

/** Klavye/fare ve dokunmatik kontroller. */
export class Controls {
  cameraLocked: boolean;
  private mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, inside: false };
  private aimingSlot = -1;
  private aimingSummoner = -1;
  private aimingWard = false;
  private spaceHeld = false;
  private rightHeld = false;
  private rightRepeat = 0;
  private hover: Unit | null = null;
  readonly touch: boolean;
  // Dokunmatik
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, y: 0 };
  private joyEl: HTMLElement | null = null;
  private joyKnob: HTMLElement | null = null;
  private joyTimer = 0;
  /** Dokunmatik düğmeye basılı tutma: süre dolunca açıklama baloncuğu gösterilir. */
  private hold: { id: number; x: number; y: number; timer: number; shown: boolean; instant: (() => void) | null } | null = null;
  private tipEl: HTMLDivElement | null = null;
  private touchAim: { slot: number; kind: 'ability' | 'summoner' | 'ward'; id: number; cx: number; cy: number; dx: number; dy: number } | null = null;
  private attackHeld = false;
  private attackTimer = 0;
  /** Saldırı tuşundan sürükleyerek hedef seçme. */
  private attackAim: { id: number; cx: number; cy: number; dx: number; dy: number; drag: boolean; fired: boolean } | null = null;
  private aimStart = { x: 0, y: 0 };
  private cancelEl: HTMLElement | null = null;

  constructor(private root: HTMLElement, private canvas: HTMLCanvasElement, private game: Game) {
    this.cameraLocked = game.settings.cameraLocked;
    this.touch = useTouch(game.settings);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('mouseleave', () => (this.mouse.inside = false));
    canvas.addEventListener('mouseenter', () => (this.mouse.inside = true));
    window.addEventListener('blur', this.onBlur);
    if (this.touch) {
      this.buildTouchUI();
    }
  }

  private get r() {
    return this.game.renderer;
  }
  private get player(): Champion {
    return this.game.player;
  }

  private cursorWorld(): Vec2 {
    return this.r.screenToWorld(this.mouse.x, this.mouse.y) ?? { ...this.player.pos };
  }

  private enemyUnderCursor(): Unit | null {
    const w = this.game.world;
    return this.r.pickUnit(this.mouse.x, this.mouse.y, (u) => u.team !== this.player.team && w.canTarget(this.player, u));
  }

  private onBlur = (): void => {
    this.aimingSlot = -1;
    this.aimingSummoner = -1;
    this.aimingWard = false;
    this.attackAim = null;
    this.attackHeld = false;
    this.cancelEl?.classList.remove('show', 'hot');
    this.spaceHeld = false;
    this.rightHeld = false;
    this.r.showIndicator(null);
    this.r.showRange(null);
  };

  // ───────────────────────── Klavye ─────────────────────────

  private onKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const hud = this.game.hud;
    if (e.code === 'Escape') {
      if (this.aimingSlot >= 0 || this.aimingSummoner >= 0 || this.aimingWard) {
        this.cancelAim();
        return;
      }
      hud.toggleMenu();
      e.preventDefault();
      return;
    }
    if (e.code === 'Tab') {
      hud.showScoreboard(true);
      e.preventDefault();
      return;
    }
    if (this.game.paused) return;
    if (e.code === 'KeyP') {
      hud.toggleShop();
      return;
    }
    if (hud.shopOpen && e.code !== 'KeyB') return;
    if (e.repeat) return;
    const slot = KEY_SLOTS[e.code];
    if (slot !== undefined) {
      e.preventDefault();
      if (e.ctrlKey || e.altKey) {
        this.game.levelUp(slot);
        return;
      }
      this.beginAbility(slot);
      return;
    }
    switch (e.code) {
      case 'KeyD':
        this.beginSummoner(0);
        break;
      case 'KeyF':
        this.beginSummoner(1);
        break;
      case 'Digit4':
      case 'KeyT':
        this.beginWard();
        break;
      case 'KeyB':
        this.game.recall();
        break;
      case 'KeyS':
      case 'KeyH':
        this.game.stop();
        break;
      case 'KeyA': {
        const p = this.cursorWorld();
        this.game.attackMove(p);
        this.r.showMoveMarker(p, true);
        break;
      }
      case 'KeyY':
        this.cameraLocked = !this.cameraLocked;
        hud.flashMessage(this.cameraLocked ? 'Kamera kilitli' : 'Kamera serbest (kenarlarla kaydır, Boşluk ile ortala)');
        break;
      case 'Space':
        this.spaceHeld = true;
        e.preventDefault();
        break;
      case 'KeyC':
        hud.toggleStats();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit5':
      case 'Digit6':
      case 'Digit7':
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Tab') {
      this.game.hud.showScoreboard(false);
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') this.spaceHeld = false;
    const slot = KEY_SLOTS[e.code];
    if (slot !== undefined && this.aimingSlot === slot) this.releaseAbility();
    if (e.code === 'KeyD' && this.aimingSummoner === 0) this.releaseSummoner();
    if (e.code === 'KeyF' && this.aimingSummoner === 1) this.releaseSummoner();
    if ((e.code === 'Digit4' || e.code === 'KeyT') && this.aimingWard) this.releaseWard();
  };

  private beginAbility(slot: number): void {
    const def = this.player.def.abilities[slot];
    if (def.targeting === 'self' || this.game.settings.castMode === 'quick') {
      this.castAtCursor(slot);
      return;
    }
    this.cancelAim();
    this.aimingSlot = slot;
  }

  private releaseAbility(): void {
    const slot = this.aimingSlot;
    this.aimingSlot = -1;
    this.r.showIndicator(null);
    if (slot >= 0) this.castAtCursor(slot);
  }

  private castAtCursor(slot: number): void {
    const def = this.player.def.abilities[slot];
    const p = this.cursorWorld();
    let targetId: number | undefined;
    if (def.targeting === 'unit' || def.targeting === 'ally') {
      const filter = def.targeting === 'ally' || def.targetFilter === 'ally' ? (u: Unit) => u.team === this.player.team && u.kind === 'champion' : (u: Unit) => this.game.world.canTarget(this.player, u);
      targetId = this.r.pickUnit(this.mouse.x, this.mouse.y, filter)?.id;
    }
    this.game.cast(slot, { point: p, targetId });
  }

  private beginSummoner(idx: number): void {
    const id = this.player.summoners[idx];
    if (id === 'heal' || id === 'barrier' || id === 'ghost' || this.game.settings.castMode === 'quick') {
      this.fireSummoner(idx);
      return;
    }
    this.cancelAim();
    this.aimingSummoner = idx;
  }
  private releaseSummoner(): void {
    const idx = this.aimingSummoner;
    this.aimingSummoner = -1;
    this.r.showIndicator(null);
    if (idx >= 0) this.fireSummoner(idx);
  }
  private fireSummoner(idx: number): void {
    const p = this.cursorWorld();
    const t = this.r.pickUnit(this.mouse.x, this.mouse.y, (u) => u.team !== this.player.team);
    this.game.summoner(idx as 0 | 1, p, t?.id);
  }

  private beginWard(): void {
    if (this.game.settings.castMode === 'quick') {
      this.game.ward(this.cursorWorld());
      return;
    }
    this.cancelAim();
    this.aimingWard = true;
  }
  private releaseWard(): void {
    this.aimingWard = false;
    this.r.showIndicator(null);
    this.game.ward(this.cursorWorld());
  }

  private cancelAim(): void {
    this.aimingSlot = -1;
    this.aimingSummoner = -1;
    this.aimingWard = false;
    this.r.showIndicator(null);
  }

  // ───────────────────────── Fare ─────────────────────────

  private onMouseMove = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    this.mouse.inside = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.game.hud.closeTransient();
    if (!this.game.canCommand() && e.button !== 1) return;
    if (e.button === 2) {
      this.cancelAim();
      this.rightHeld = true;
      this.rightRepeat = 0.12;
      this.issueRightClick(true);
    } else if (e.button === 0) {
      if (this.aimingSlot >= 0) this.releaseAbility();
      else if (this.aimingSummoner >= 0) this.releaseSummoner();
      else if (this.aimingWard) this.releaseWard();
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) this.rightHeld = false;
  };

  private issueRightClick(showMarker: boolean): void {
    const enemy = this.enemyUnderCursor();
    if (enemy) {
      this.game.attackUnit(enemy.id);
      if (showMarker) this.r.showMoveMarker(enemy.pos, true);
      return;
    }
    const p = this.cursorWorld();
    this.game.move(p);
    if (showMarker) this.r.showMoveMarker(p);
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.r.zoom = Math.min(1.35, Math.max(0.7, this.r.zoom + Math.sign(e.deltaY) * 0.06));
  };

  /** Mini harita tıklaması. */
  minimapClick(p: Vec2, button: number): void {
    if (button === 2) {
      this.game.move(p);
      this.r.showMoveMarker(p);
    } else {
      this.cameraLocked = false;
      this.r.camTarget.set(p.x, 0, p.y);
    }
  }

  beforeStep(): void {
    // Dokunmatik joystick: sürekli hareket emri
    if (this.touch && this.joyId !== null && (this.joyVec.x !== 0 || this.joyVec.y !== 0) && this.game.canCommand()) {
      this.joyTimer -= this.game.world.dt;
      if (this.joyTimer <= 0) {
        this.joyTimer = 0.1;
        const dir = this.screenDirToWorld(this.joyVec.x, this.joyVec.y);
        const p = this.player;
        const target = vadd(p.pos, vscale(dir, 3));
        if (p.order.type !== 'move' || vdist(p.order.dest, target) > 0.4) this.game.move(target);
      }
    }
  }

  /** Ekran yönünü dünya yönüne çevir (kamera kuzeye bakar; kırmızı takımda ters). */
  private screenDirToWorld(dx: number, dy: number): Vec2 {
    const s = this.r.flip ? -1 : 1;
    return vnorm({ x: dx * s, y: dy * s });
  }

  update(dt: number): void {
    const p = this.player;
    const r = this.r;
    // Sağ tık basılı: sürekli hareket
    if (this.rightHeld && this.game.canCommand()) {
      this.rightRepeat -= dt;
      if (this.rightRepeat <= 0) {
        this.rightRepeat = 0.15;
        const enemy = this.enemyUnderCursor();
        if (!enemy) {
          const wp = this.cursorWorld();
          if (vdist(wp, p.pos) > 1) this.game.move(wp);
        }
      }
    }
    // Dokunmatik saldırı tuşu basılı
    if (this.attackHeld) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = 0.25;
        if (this.attackAim) this.attackAim.fired = true;
        this.autoAttack();
      }
    }
    // Kamera
    if (this.cameraLocked || this.spaceHeld) {
      const v = r.views.get(p.id);
      const tp = v ? v.rig.root.position : { x: p.pos.x, z: p.pos.y };
      const k = Math.min(1, dt * 10);
      r.camTarget.x += (tp.x - r.camTarget.x) * k;
      r.camTarget.z += (tp.z - r.camTarget.z) * k;
    } else if (!this.touch && this.mouse.inside) {
      const m = 18;
      const W = window.innerWidth;
      const H = window.innerHeight;
      let ex = 0;
      let ey = 0;
      if (this.mouse.x < m) ex = -1;
      else if (this.mouse.x > W - m) ex = 1;
      if (this.mouse.y < m) ey = -1;
      else if (this.mouse.y > H - m) ey = 1;
      const s = r.flip ? -1 : 1;
      r.camTarget.x = Math.min(MAP_SIZE, Math.max(0, r.camTarget.x + ex * s * 60 * dt));
      r.camTarget.z = Math.min(MAP_SIZE, Math.max(0, r.camTarget.z + ey * s * 60 * dt));
    }

    // Gösterge
    if (!this.touch) {
      const hover = this.game.canCommand() ? this.enemyUnderCursor() : null;
      if (hover !== this.hover) this.hover = hover;
      r.setHover(hover);
      this.canvas.style.cursor = hover ? 'crosshair' : 'default';
    } else r.setHover(this.touchTarget());
    this.updateIndicator();
  }

  /** Dokunmatikte işaretlenecek hedef: nişan alınan ya da şu an saldırılan düşman. */
  private touchTarget(): Unit | null {
    if (!this.player.alive) return null;
    if (this.attackAim?.drag) return this.aimedEnemy();
    const o = this.player.order;
    const t = o.type === 'attack' ? this.game.world.getUnit(o.targetId) : undefined;
    return t && this.game.world.canTarget(this.player, t) ? t : null;
  }

  private attackReach(): number {
    return this.player.stats.range + this.player.radius + 4;
  }

  private attackAimPoint(): Vec2 {
    const a = this.attackAim!;
    const mag = Math.min(1, Math.hypot(a.dx, a.dy) / 90);
    return vadd(this.player.pos, vscale(this.screenDirToWorld(a.dx, a.dy), Math.max(1.5, this.attackReach() * mag)));
  }

  /** Sürükleme yönündeki, nişan noktasına en yakın düşman. */
  private aimedEnemy(): Unit | null {
    const p = this.player;
    const pt = this.attackAimPoint();
    const dir = vnorm({ x: pt.x - p.pos.x, y: pt.y - p.pos.y });
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const u of this.game.world.unitsInRadius(p.pos, this.attackReach() + 1)) {
      if (!this.game.world.canTarget(p, u)) continue;
      const dx = u.pos.x - p.pos.x;
      const dy = u.pos.y - p.pos.y;
      const along = dx * dir.x + dy * dir.y;
      const side = Math.abs(dx * dir.y - dy * dir.x);
      // Yön öncelikli; iç içe duranlarda şampiyon biraz kayrılır
      if (along < -0.5 || side > u.radius + 1.2 + along * 0.45) continue;
      const score = side * 1.6 + Math.abs(vdist(u.pos, pt)) * 0.7 - (u.kind === 'champion' ? 1.2 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = u;
      }
    }
    return best;
  }

  private updateIndicator(): void {
    const r = this.r;
    const p = this.player;
    if (!p.alive) {
      r.showIndicator(null);
      r.showRange(null);
      return;
    }
    if (this.attackAim) {
      r.showRange(p.pos, p.stats.range + p.radius);
      if (!this.attackAim.drag) r.showIndicator(null);
      else {
        const t = this.aimedEnemy();
        const pt = t ? t.pos : this.attackAimPoint();
        r.showIndicator({ from: p.pos, to: pt, type: 'line', range: Math.max(1, vdist(p.pos, pt)), width: 0.22, noRing: true, color: t ? '#ff5a4a' : '#ffe066' });
      }
      return;
    }
    let slot = -1;
    let aimPoint: Vec2 | null = null;
    if (this.touchAim) {
      if (this.touchAim.kind === 'ability') slot = this.touchAim.slot;
      const def = slot >= 0 ? p.def.abilities[slot] : null;
      const range = def ? def.range : this.touchAim.kind === 'ward' ? 9 : 8;
      const mag = Math.min(1, Math.hypot(this.touchAim.dx, this.touchAim.dy) / 90);
      const dir = this.screenDirToWorld(this.touchAim.dx, this.touchAim.dy);
      aimPoint = vadd(p.pos, vscale(dir, Math.max(1, range * mag)));
      if (Math.hypot(this.touchAim.dx, this.touchAim.dy) < 12) aimPoint = null;
      if (!aimPoint) {
        r.showIndicator(null);
        r.showRange(p.pos, range);
        return;
      }
      r.showRange(null);
      if (this.touchAim.kind !== 'ability') {
        r.showIndicator({ from: p.pos, to: aimPoint, type: 'area', range, radius: 1, color: '#ffe066' });
        return;
      }
    } else if (this.aimingSlot >= 0) {
      slot = this.aimingSlot;
      aimPoint = this.cursorWorld();
    } else if (this.aimingSummoner >= 0 || this.aimingWard) {
      const pt = this.cursorWorld();
      r.showIndicator({ from: p.pos, to: vtoward(p.pos, pt, this.aimingWard ? 9 : 8), type: 'area', range: this.aimingWard ? 9 : 8, radius: 1, color: '#ffe066' });
      return;
    }
    if (slot < 0 || !aimPoint) {
      r.showIndicator(null);
      r.showRange(this.game.hud.hoverSlot >= 0 ? p.pos : null, this.game.hud.hoverSlot >= 0 ? p.def.abilities[this.game.hud.hoverSlot].range : 0);
      return;
    }
    const def = p.def.abilities[slot];
    const ready = p.cooldowns[slot] <= 0 && p.abilityRanks[slot] > 0;
    const color = ready ? '#7fd3ff' : '#ff6060';
    const to = vtoward(p.pos, aimPoint, def.range);
    if (def.targeting === 'direction') {
      if (def.radius && !def.width) r.showIndicator({ from: p.pos, to: aimPoint, type: 'cone', range: def.range, radius: def.radius, color });
      else r.showIndicator({ from: p.pos, to: aimPoint, type: 'line', range: def.range, width: def.width ?? 1, color });
    } else if (def.targeting === 'point') {
      r.showIndicator({ from: p.pos, to, type: 'area', range: def.range, radius: def.radius ?? 1.2, color });
    } else if (def.targeting === 'self') {
      r.showIndicator({ from: p.pos, to: p.pos, type: 'self', range: def.radius ?? 2, radius: def.radius ?? 2, color });
    } else {
      r.showIndicator({ from: p.pos, to, type: 'area', range: def.range, radius: 0.8, color });
    }
  }

  // ───────────────────────── Dokunmatik ─────────────────────────

  private buildTouchUI(): void {
    const ui = document.createElement('div');
    ui.className = 'touch-ui';
    ui.innerHTML = `
      <div class="joy"><div class="joy-base"></div><div class="joy-knob"></div></div>
      <div class="tbtns">
        <button class="tbtn attack" data-act="attack">⚔</button>
        <button class="tbtn ab" data-slot="0"></button>
        <button class="tbtn ab" data-slot="1"></button>
        <button class="tbtn ab" data-slot="2"></button>
        <button class="tbtn ab ult" data-slot="3"></button>
        <button class="tbtn small" data-sum="0"></button>
        <button class="tbtn small" data-sum="1"></button>
        <button class="tbtn small ward" data-act="ward">👁</button>
        <button class="tbtn small recall" data-act="recall">⟲</button>
      </div>
      <div class="touch-cancel">✖ İptal</div>`;
    this.root.appendChild(ui);
    this.joyEl = ui.querySelector('.joy');
    this.joyKnob = ui.querySelector('.joy-knob');
    this.cancelEl = ui.querySelector('.touch-cancel');
    const joyArea = this.joyEl!;
    joyArea.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.joyId = e.pointerId;
      const rect = joyArea.getBoundingClientRect();
      this.joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      joyArea.setPointerCapture(e.pointerId);
      this.updateJoy(e.clientX, e.clientY);
      this.joyTimer = 0;
    });
    joyArea.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.joyId) this.updateJoy(e.clientX, e.clientY);
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null;
      this.joyVec = { x: 0, y: 0 };
      if (this.joyKnob) this.joyKnob.style.transform = 'translate(-50%,-50%)';
      if (this.player.order.type === 'move') this.game.stop();
    };
    joyArea.addEventListener('pointerup', endJoy);
    joyArea.addEventListener('pointercancel', endJoy);

    ui.querySelectorAll<HTMLButtonElement>('.tbtn').forEach((btn) => {
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'attack') {
          this.attackHeld = true;
          this.attackTimer = 0.2; // sürükleme mi dokunma mı belli olsun
          const ar = btn.getBoundingClientRect();
          this.attackAim = { id: e.pointerId, cx: ar.left + ar.width / 2, cy: ar.top + ar.height / 2, dx: 0, dy: 0, drag: false, fired: false };
          this.aimStart = { x: e.clientX, y: e.clientY };
          btn.setPointerCapture(e.pointerId);
          return;
        }
        if (act === 'recall') {
          this.game.recall();
          return;
        }
        const rect = btn.getBoundingClientRect();
        const kind: 'ability' | 'summoner' | 'ward' = btn.dataset.slot !== undefined ? 'ability' : btn.dataset.sum !== undefined ? 'summoner' : 'ward';
        const slot = Number(btn.dataset.slot ?? btn.dataset.sum ?? 0);
        btn.setPointerCapture(e.pointerId);
        // Anında kullanılan (nişansız) düğmeler parmak kalkınca tetiklenir; basılı tutulursa yalnızca bilgi gösterilir.
        let instant: (() => void) | null = null;
        if (kind === 'ability' && this.player.def.abilities[slot].targeting === 'self') instant = () => this.game.cast(slot, {});
        if (kind === 'summoner') {
          const id = this.player.summoners[slot];
          if (id === 'heal' || id === 'barrier' || id === 'ghost' || id === 'ignite' || id === 'smite') instant = () => this.game.summoner(slot as 0 | 1, this.player.pos);
        }
        if (this.hold) window.clearTimeout(this.hold.timer);
        this.hold = { id: e.pointerId, x: e.clientX, y: e.clientY, shown: false, instant, timer: window.setTimeout(() => this.showTouchTip(btn, kind, slot), 420) };
        if (instant) return;
        this.touchAim = { slot, kind, id: e.pointerId, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, dx: 0, dy: 0 };
        this.cancelEl!.classList.add('show');
      });
      btn.addEventListener('pointermove', (e) => {
        const at = this.attackAim;
        if (at && e.pointerId === at.id) {
          at.dx = e.clientX - at.cx;
          at.dy = e.clientY - at.cy;
          if (!at.drag && Math.hypot(e.clientX - this.aimStart.x, e.clientY - this.aimStart.y) > 16) {
            at.drag = true;
            this.attackHeld = false;
            this.cancelEl!.classList.add('show');
          }
          this.cancelEl!.classList.toggle('hot', at.drag && this.overCancel(e));
          return;
        }
        const h = this.hold;
        if (h && e.pointerId === h.id) {
          const moved = Math.hypot(e.clientX - h.x, e.clientY - h.y);
          if (!h.shown && moved > 14) window.clearTimeout(h.timer);
          else if (h.shown && moved > 26) {
            // Bilgiyi okuduktan sonra sürüklerse normal nişan almaya devam eder.
            h.shown = false;
            this.hideTouchTip();
            if (this.touchAim) this.cancelEl?.classList.add('show');
          }
        }
        if (this.touchAim && e.pointerId === this.touchAim.id) {
          this.touchAim.dx = e.clientX - this.touchAim.cx;
          this.touchAim.dy = e.clientY - this.touchAim.cy;
          const cr = this.cancelEl!.getBoundingClientRect();
          this.cancelEl!.classList.toggle('hot', e.clientX >= cr.left && e.clientX <= cr.right && e.clientY >= cr.top && e.clientY <= cr.bottom);
        }
      });
      const end = (e: PointerEvent) => {
        if (btn.dataset.act === 'attack') {
          const at = this.attackAim;
          if (!at || e.pointerId !== at.id) return;
          const target = at.drag && e.type !== 'pointercancel' && !this.overCancel(e) ? this.aimedEnemy() : null;
          if (target) this.game.attackUnit(target.id);
          else if (!at.drag && !at.fired && e.type !== 'pointercancel') this.autoAttack();
          this.attackHeld = false;
          this.attackAim = null;
          this.cancelEl!.classList.remove('show', 'hot');
          this.r.showIndicator(null);
          this.r.showRange(null);
          return;
        }
        const h = this.hold;
        if (h && e.pointerId === h.id) {
          window.clearTimeout(h.timer);
          this.hold = null;
          const infoOnly = h.shown;
          this.hideTouchTip();
          if (infoOnly) {
            this.touchAim = null;
            this.cancelEl!.classList.remove('show', 'hot');
            this.r.showIndicator(null);
            this.r.showRange(null);
            return;
          }
          if (h.instant) {
            if (e.type !== 'pointercancel') h.instant();
            return;
          }
        }
        const aim = this.touchAim;
        if (!aim || e.pointerId !== aim.id) return;
        this.touchAim = null;
        this.cancelEl!.classList.remove('show', 'hot');
        this.r.showIndicator(null);
        this.r.showRange(null);
        const cr = this.cancelEl!.getBoundingClientRect();
        if (e.type === 'pointercancel' || (e.clientX >= cr.left && e.clientX <= cr.right && e.clientY >= cr.top && e.clientY <= cr.bottom)) return;
        this.fireTouchAim(aim);
      };
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
    });
  }

  private overCancel(e: PointerEvent): boolean {
    const c = this.cancelEl!.getBoundingClientRect();
    return e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom;
  }

  private showTouchTip(btn: HTMLElement, kind: 'ability' | 'summoner' | 'ward', slot: number): void {
    if (!this.hold) return;
    this.hold.shown = true;
    this.cancelEl?.classList.remove('show', 'hot');
    const p = this.player;
    let html: string;
    if (kind === 'ability') {
      const a = p.def.abilities[slot];
      const rank = p.abilityRanks[slot];
      const cd = a.cooldown[Math.max(0, rank - 1)];
      const cost = a.cost[Math.max(0, rank - 1)];
      html = `<h4>${escapeHtml(a.name)} <small>${['Q', 'W', 'E', 'R'][slot]} · Rütbe ${rank}/${slot === 3 ? 3 : 4}</small></h4><div class="tip-meta">Bekleme ${cd} sn${cost ? ` · ${cost} mana` : ''} · Menzil ${a.range || a.radius || 0}</div><p>${abilityDescription(a, p, slot)}</p>${rank === 0 ? '<p class="hint">Öğrenmek için + düğmesine dokun.</p>' : ''}`;
    } else if (kind === 'summoner') {
      const info = SUMMONER_INFO[p.summoners[slot]];
      html = `<h4>${info.icon} ${info.name} <small>Sihirdar büyüsü · ${info.cd} sn</small></h4><p>${info.desc}</p>`;
    } else {
      html = `<h4>👁 Gözcü Totemi <small>${p.wardCharges} hak</small></h4><p>Yerleştirildiği alanı 90 saniye boyunca aydınlatır. Hak 60 saniyede bir dolar (en fazla 2).</p>`;
    }
    if (!this.tipEl) {
      this.tipEl = document.createElement('div');
      this.tipEl.className = 'touch-tip';
      this.root.appendChild(this.tipEl);
    }
    const t = this.tipEl;
    t.innerHTML = html;
    t.style.display = 'block';
    const r = btn.getBoundingClientRect();
    const w = Math.min(320, window.innerWidth - 16);
    t.style.width = `${w}px`;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    t.style.left = `${left}px`;
    t.style.setProperty('--ax', `${Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left))}px`);
    t.style.bottom = `${window.innerHeight - r.top + 12}px`;
    navigator.vibrate?.(15);
  }

  private hideTouchTip(): void {
    if (this.tipEl) this.tipEl.style.display = 'none';
  }

  private updateJoy(x: number, y: number): void {
    let dx = x - this.joyOrigin.x;
    let dy = y - this.joyOrigin.y;
    const l = Math.hypot(dx, dy);
    const max = 55;
    if (l > max) {
      dx = (dx / l) * max;
      dy = (dy / l) * max;
    }
    if (this.joyKnob) this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    this.joyVec = l > 8 ? { x: dx, y: dy } : { x: 0, y: 0 };
  }

  private fireTouchAim(aim: NonNullable<Controls['touchAim']>): void {
    const p = this.player;
    const mag = Math.hypot(aim.dx, aim.dy);
    if (aim.kind === 'ability') {
      const def = p.def.abilities[aim.slot];
      if (mag < 12) {
        // Otomatik nişan: menzildeki en yakın düşman şampiyon
        const t = this.autoTarget(def.range + 1.5, def.targeting === 'ally' || def.targetFilter === 'ally');
        if (t) this.game.cast(aim.slot, { point: { ...t.pos }, targetId: t.id });
        else this.game.cast(aim.slot, { point: vadd(p.pos, { x: Math.cos(p.facing) * def.range, y: Math.sin(p.facing) * def.range }) });
        return;
      }
      const dir = this.screenDirToWorld(aim.dx, aim.dy);
      const pt = vadd(p.pos, vscale(dir, Math.max(1, def.range * Math.min(1, mag / 90))));
      let targetId: number | undefined;
      if (def.targeting === 'unit' || def.targeting === 'ally') {
        const ally = def.targeting === 'ally' || def.targetFilter === 'ally';
        const cands = this.game.world.unitsInRadius(pt, 4).filter((u) => (ally ? u.team === p.team && u.kind === 'champion' : this.game.world.canTarget(p, u)));
        cands.sort((a, b) => vdist(a.pos, pt) - vdist(b.pos, pt));
        targetId = cands[0]?.id;
      }
      this.game.cast(aim.slot, { point: pt, targetId });
    } else {
      const dir = this.screenDirToWorld(aim.dx, aim.dy);
      const range = aim.kind === 'ward' ? 9 : 8;
      const pt = mag < 12 ? vadd(p.pos, { x: Math.cos(p.facing) * range, y: Math.sin(p.facing) * range }) : vadd(p.pos, vscale(dir, range * Math.min(1, mag / 90)));
      if (aim.kind === 'ward') this.game.ward(pt);
      else this.game.summoner(aim.slot as 0 | 1, pt);
    }
  }

  private autoTarget(range: number, ally = false): Unit | null {
    const w = this.game.world;
    const p = this.player;
    if (ally) {
      const allies = w.champions.filter((a) => a.team === p.team && a.alive && vdist(a.pos, p.pos) <= range).sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp);
      return allies[0] ?? p;
    }
    const champs = w.champions.filter((e) => w.canTarget(p, e) && vdist(e.pos, p.pos) <= range).sort((a, b) => a.hp - b.hp);
    if (champs.length) return champs[0];
    return null;
  }

  private autoAttack(): void {
    if (!this.game.canCommand()) return;
    const w = this.game.world;
    const p = this.player;
    const reach = p.stats.range + p.radius + 3;
    let t: Unit | null = this.autoTarget(reach);
    if (!t) {
      const near = w.unitsInRadius(p.pos, reach + 3).filter((u) => w.canTarget(p, u) && u.kind !== 'ward');
      // Son vuruş önceliği: canı en düşük minyon
      near.sort((a, b) => (a.kind === 'minion' ? a.hp : 1e6 + vdist(a.pos, p.pos)) - (b.kind === 'minion' ? b.hp : 1e6 + vdist(b.pos, p.pos)));
      t = near[0] ?? null;
    }
    if (t && !(p.order.type === 'attack' && p.order.targetId === t.id)) this.game.attackUnit(t.id);
  }

  /** Dokunmatik düğmelerin simgelerini/beklemelerini güncelle (HUD çağırır). */
  touchButtons(): NodeListOf<HTMLButtonElement> | null {
    return this.touch ? this.root.querySelectorAll<HTMLButtonElement>('.touch-ui .tbtn') : null;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
