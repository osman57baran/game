import * as THREE from 'three';

export interface CreatureState {
  moving: boolean;
  /** Saldırı ilerlemesi 0…1, saldırı yoksa -1. */
  attack: number;
  speed: number;
}

/** İnsansı olmayan canlıların kemik hareketleri (kodla). */
export class CreatureAnim {
  private b = new Map<string, THREE.Object3D>();
  private rest = new Map<string, THREE.Vector3>();
  private t = Math.random() * 10;
  private walk = Math.random() * 6;
  private mv = 0;

  constructor(root: THREE.Object3D, private kind: string) {
    root.traverse((o) => {
      this.b.set(o.name, o);
      this.rest.set(o.name, o.position.clone());
    });
  }

  private r(n: string, x: number, y = 0, z = 0): void {
    this.b.get(n)?.rotation.set(x, y, z);
  }
  private y(n: string, dy: number, dz = 0): void {
    const o = this.b.get(n);
    const p = this.rest.get(n);
    if (o && p) o.position.set(p.x, p.y + dy, p.z + dz);
  }

  update(dt: number, s: CreatureState): void {
    this.t += dt;
    this.mv += ((s.moving ? 1 : 0) - this.mv) * Math.min(1, dt * 8);
    const t = this.t;
    const m = this.mv;
    // Saldırı eğrisi: geri çekil → hamle → dön
    const a = s.attack < 0 ? 0 : s.attack < 0.35 ? -s.attack / 0.35 * 0.5 : s.attack < 0.55 ? -0.5 + ((s.attack - 0.35) / 0.2) * 1.5 : 1 - (s.attack - 0.55) / 0.45;
    const breath = Math.sin(t * 2);
    switch (this.kind) {
      case 'emberWolf':
      case 'shadowWolf':
      case 'dragon': {
        const big = this.kind === 'dragon';
        this.walk += dt * (big ? 6 : 12) * (0.4 + s.speed * 0.1);
        const w = this.walk;
        const amp = (big ? 0.38 : 0.62) * m;
        for (const [S, ph] of [['L', 0], ['R', big ? Math.PI : 0.7]] as const) {
          const f = Math.sin(w + ph);
          const k = Math.sin(w + ph + (big ? Math.PI * 0.5 : Math.PI * 0.85));
          this.r('on1' + S, -f * amp + a * -0.35);
          this.r('on2' + S, Math.max(0, Math.cos(w + ph)) * amp * 0.9);
          this.r('on3' + S, -Math.max(0, Math.cos(w + ph)) * amp * 0.5);
          this.r('ar1' + S, -k * amp + a * 0.3);
          this.r('ar2' + S, -Math.max(0, Math.cos(w + ph + 2.6)) * amp * 0.7);
          this.r('ar3' + S, Math.max(0, Math.cos(w + ph + 2.6)) * amp * 0.6);
        }
        this.y('govde', Math.abs(Math.sin(w)) * 0.05 * m + breath * 0.008 * (1 - m), a * 0.16);
        this.r('govde', Math.sin(w + 0.5) * 0.06 * m - a * 0.12);
        this.r('gogus', breath * 0.012 + Math.sin(w) * -0.05 * m);
        if (big) {
          this.r('boyun1', Math.sin(t * 1.1) * 0.06 + a * 0.35, Math.sin(t * 0.6) * 0.12);
          this.r('boyun2', Math.sin(t * 1.1 + 0.8) * 0.07 + a * 0.3, Math.sin(t * 0.6 + 0.5) * 0.14);
          this.r('bas', -a * 0.45 + Math.sin(t * 1.1 + 1.6) * 0.06);
          const flap = Math.sin(t * (2 + m * 3));
          for (const [S, g] of [['L', 1], ['R', -1]] as const) {
            this.r('kanat1' + S, 0, 0, g * (0.12 + flap * (0.16 + 0.2 * m) + Math.max(0, a) * 0.35));
            this.r('kanat2' + S, 0, 0, g * (-0.15 + Math.sin(t * (2 + m * 3) - 0.9) * (0.16 + 0.15 * m)));
          }
          this.r('kuyruk3', 0.05, Math.sin(t * 1.4 - 1.6) * 0.3);
        } else {
          this.r('boyun', Math.sin(t * 1.3) * 0.05 + 0.25 * m + a * 0.3, Math.sin(t * 0.7) * 0.18 * (1 - m));
          this.r('bas', -0.15 * m - a * 0.35 + Math.sin(t * 1.3 + 1) * 0.04, Math.sin(t * 0.7 + 0.4) * 0.12 * (1 - m));
        }
        this.r('cene', 0.05 + Math.max(0, a) * 0.65 + (a < 0 ? 0.35 * -a : 0));
        this.r('kuyruk1', 0.25 * m + Math.sin(t * 1.4) * 0.05, Math.sin(t * (1.4 + m * 4)) * 0.25);
        this.r('kuyruk2', 0.1, Math.sin(t * (1.4 + m * 4) - 0.8) * 0.3);
        break;
      }
      case 'stoneBird': {
        const w = t * (7 + 3 * m);
        const f = Math.sin(w);
        this.y('govde', 0.55 - f * 0.09, a * 0.35);
        this.r('govde', 0.18 + 0.2 * m - a * 0.35);
        for (const [S, g] of [['L', 1], ['R', -1]] as const) {
          this.r('kanat1' + S, 0, 0, g * f * 0.65);
          this.r('kanat2' + S, 0, 0, g * Math.sin(w - 0.9) * 0.6);
          this.r('ar1' + S, 0.5 + 0.3 * m - Math.max(0, a) * 1.6);
          this.r('ar2' + S, 0.5 - Math.max(0, a) * 0.6);
        }
        this.r('boyun', -0.12 + a * 0.4);
        this.r('bas', -0.05 - a * 0.2, Math.sin(t * 0.9) * 0.25 * (1 - m));
        this.r('cene', 0.05 + Math.max(0, a) * 0.5);
        this.r('kuyruk1', Math.sin(t * 3) * 0.12);
        break;
      }
      case 'swampToad': {
        this.walk += dt * 7 * m;
        const hop = Math.max(0, Math.sin(this.walk)) * m;
        this.y('govde', hop * 0.35 + breath * 0.012, a * 0.2);
        this.r('govde', -hop * 0.25 - a * 0.25);
        for (const S of ['L', 'R']) {
          this.r('ar1' + S, hop * 0.9);
          this.r('ar2' + S, hop * 0.9);
          this.r('on1' + S, -hop * 0.6 - a * 0.4);
        }
        const puff = 1 + Math.max(0, Math.sin(t * 2.4)) * 0.08 + Math.max(0, a) * 0.1;
        this.b.get('cene')?.scale.setScalar(puff);
        this.r('cene', Math.max(0, a) * 0.4);
        this.r('bas', -Math.max(0, a) * 0.35);
        break;
      }
      case 'top': {
        this.walk += dt * s.speed * 2.2 * m;
        for (const n of ['tekerL', 'tekerR']) this.r(n, this.walk);
        this.r('tekerF', this.walk * 1.6);
        const kick = s.attack >= 0 ? Math.max(0, 1 - Math.abs(s.attack - 0.45) * 5) : 0;
        this.y('namlu', 0, -kick * 0.18);
        this.r('namlu', -kick * 0.2);
        this.y('govde', Math.sin(this.walk * 2.3) * 0.015 * m, -kick * 0.06);
        break;
      }
      case 'voidLord':
        for (const [S, g] of [['L', 1], ['R', -1]] as const) this.r('kanat1' + S, 0, g * Math.sin(t * 1.2) * 0.12, g * (0.05 + Math.sin(t * 1.2 + 0.6) * 0.14));
        break;
    }
  }
}
