import { dhypot } from '../../core/dmath';
import { type Vec2, distToSegment } from '../../core/math';
import { BASES, BRUSHES, CAMPS, JUNGLE_PATHS, JUNGLE_PATH_WIDTH, LANE_WIDTH, MAP_SIZE, RIVER, RIVER_WIDTH, laneWaypoints, LANES, type Circle } from '../../data/mapLayout';

/**
 * Haritanın yürünebilirlik ızgarası. Hücre boyutu 1 birim.
 * Yürünebilir alan = üsler ∪ koridorlar ∪ nehir ∪ orman yolları ∪ kamp açıklıkları.
 * Geri kalan her yer orman duvarıdır.
 */
export class NavGrid {
  readonly size: number;
  readonly cell = 1;
  /** 1 = yürünebilir (statik). */
  readonly walkable: Uint8Array;
  /** Yapılar gibi dinamik engeller için sayaç. */
  readonly blockedDyn: Uint8Array;
  /** Hücredeki çalı kimliği (0 = yok, n = n-1 indeksli çalı). */
  readonly brushId: Uint8Array;

  constructor() {
    this.size = MAP_SIZE;
    const n = this.size * this.size;
    this.walkable = new Uint8Array(n);
    this.blockedDyn = new Uint8Array(n);
    this.brushId = new Uint8Array(n);
    this.build();
  }

  private build(): void {
    const segs: { a: Vec2; b: Vec2; w: number }[] = [];
    const addPath = (pts: Vec2[], w: number) => {
      for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1], w });
    };
    for (const lane of LANES) addPath(laneWaypoints(0, lane), LANE_WIDTH);
    for (const lane of LANES) addPath(laneWaypoints(1, lane), LANE_WIDTH);
    addPath(RIVER, RIVER_WIDTH);
    for (const p of JUNGLE_PATHS) addPath(p, JUNGLE_PATH_WIDTH);
    const circles: Circle[] = [...BASES, ...CAMPS.map((c) => ({ x: c.pos.x, y: c.pos.y, r: c.clearing }))];

    const margin = 3;
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (x < margin || y < margin || x >= this.size - margin || y >= this.size - margin) continue;
        const p = { x: x + 0.5, y: y + 0.5 };
        let ok = false;
        for (const c of circles) {
          if ((p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= c.r * c.r) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          for (const s of segs) {
            if (distToSegment(p, s.a, s.b) <= s.w / 2) {
              ok = true;
              break;
            }
          }
        }
        if (ok) this.walkable[y * this.size + x] = 1;
      }
    }
    BRUSHES.forEach((b, i) => {
      for (let y = Math.floor(b.y - b.r); y <= Math.ceil(b.y + b.r); y++) {
        for (let x = Math.floor(b.x - b.r); x <= Math.ceil(b.x + b.r); x++) {
          if (!this.inBounds(x, y)) continue;
          if ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 <= b.r * b.r && this.walkable[y * this.size + x]) {
            this.brushId[y * this.size + x] = i + 1;
          }
        }
      }
    });
  }

  inBounds(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.size && cy < this.size;
  }

  /** Statik olarak yürünebilir mi (dinamik engeller hariç)? */
  isWalkableCell(cx: number, cy: number): boolean {
    return this.inBounds(cx, cy) && this.walkable[cy * this.size + cx] === 1;
  }

  /** Yol bulma için geçilebilir mi (dinamik engeller dahil)? */
  isPassableCell(cx: number, cy: number): boolean {
    if (!this.inBounds(cx, cy)) return false;
    const i = cy * this.size + cx;
    return this.walkable[i] === 1 && this.blockedDyn[i] === 0;
  }

  isWalkable(p: Vec2): boolean {
    return this.isWalkableCell(Math.floor(p.x), Math.floor(p.y));
  }

  brushAt(p: Vec2): number {
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    if (!this.inBounds(cx, cy)) return 0;
    return this.brushId[cy * this.size + cx];
  }

  /** Dinamik daire engeli ekle/çıkar (yapılar). */
  setCircleBlocked(c: Circle, blocked: boolean): void {
    for (let y = Math.floor(c.y - c.r); y <= Math.ceil(c.y + c.r); y++) {
      for (let x = Math.floor(c.x - c.r); x <= Math.ceil(c.x + c.r); x++) {
        if (!this.inBounds(x, y)) continue;
        if ((x + 0.5 - c.x) ** 2 + (y + 0.5 - c.y) ** 2 <= c.r * c.r) {
          const i = y * this.size + x;
          if (blocked) this.blockedDyn[i]++;
          else if (this.blockedDyn[i] > 0) this.blockedDyn[i]--;
        }
      }
    }
  }

  /** Verilen noktaya en yakın yürünebilir (ve geçilebilir) nokta. */
  nearestWalkable(p: Vec2, passable = true, maxR = 40): Vec2 {
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    const test = passable ? (x: number, y: number) => this.isPassableCell(x, y) : (x: number, y: number) => this.isWalkableCell(x, y);
    if (test(cx, cy)) return { x: p.x, y: p.y };
    for (let r = 1; r <= maxR; r++) {
      let best: Vec2 | null = null;
      let bestD = Infinity;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (test(x, y)) {
            const q = { x: x + 0.5, y: y + 0.5 };
            const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
            if (d < bestD) {
              bestD = d;
              best = q;
            }
          }
        }
      }
      if (best) return best;
    }
    return { x: p.x, y: p.y };
  }

  /** a'dan b'ye düz çizgi boyunca yürünebilir mi (DDA ızgara taraması, kalınlık payıyla)? */
  lineWalkable(a: Vec2, b: Vec2, passable = true): boolean {
    const test = passable ? (x: number, y: number) => this.isPassableCell(x, y) : (x: number, y: number) => this.isWalkableCell(x, y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = dhypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 0.4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + dx * t;
      const y = a.y + dy * t;
      if (!test(Math.floor(x), Math.floor(y))) return false;
    }
    return true;
  }
}
