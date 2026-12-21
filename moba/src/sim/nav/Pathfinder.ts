import type { Vec2 } from '../../core/math';
import type { NavGrid } from './NavGrid';

/** Sayı anahtarlı ikili yığın (min-heap). */
class MinHeap {
  private ids: Int32Array;
  private keys: Float64Array;
  size = 0;
  constructor(cap: number) {
    this.ids = new Int32Array(cap);
    this.keys = new Float64Array(cap);
  }
  clear(): void {
    this.size = 0;
  }
  push(id: number, key: number): void {
    if (this.size >= this.ids.length) {
      const ni = new Int32Array(this.ids.length * 2);
      ni.set(this.ids);
      const nk = new Float64Array(this.keys.length * 2);
      nk.set(this.keys);
      this.ids = ni;
      this.keys = nk;
    }
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= key) break;
      this.ids[i] = this.ids[p];
      this.keys[i] = this.keys[p];
      i = p;
    }
    this.ids[i] = id;
    this.keys[i] = key;
  }
  pop(): number {
    const top = this.ids[0];
    const lastId = this.ids[--this.size];
    const lastKey = this.keys[this.size];
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      if (l >= this.size) break;
      const r = l + 1;
      const c = r < this.size && this.keys[r] < this.keys[l] ? r : l;
      if (this.keys[c] >= lastKey) break;
      this.ids[i] = this.ids[c];
      this.keys[i] = this.keys[c];
      i = c;
    }
    this.ids[i] = lastId;
    this.keys[i] = lastKey;
    return top;
  }
}

const SQ2 = Math.SQRT2;
const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQ2],
  [1, -1, SQ2],
  [-1, 1, SQ2],
  [-1, -1, SQ2],
];

/** Izgara üzerinde A* yol bulucu; sonucu görüş hattıyla düzleştirir. */
export class Pathfinder {
  private g: Float64Array;
  private parent: Int32Array;
  private stamp: Uint32Array;
  private closed: Uint32Array;
  private run = 1;
  private heap: MinHeap;
  /** İstatistik: toplam arama sayısı. */
  searches = 0;

  constructor(private grid: NavGrid) {
    const n = grid.size * grid.size;
    this.g = new Float64Array(n);
    this.parent = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.heap = new MinHeap(4096);
  }

  /**
   * from'dan to'ya yol döndürür (from hariç, to dahil ara noktalar).
   * Ulaşılamazsa en yakın ulaşılabilir noktaya giden yolu döndürür.
   */
  findPath(from: Vec2, to: Vec2, maxExpand = 60000): Vec2[] {
    this.searches++;
    const grid = this.grid;
    const size = grid.size;
    const start = grid.nearestWalkable(from, true, 6);
    const goal = grid.nearestWalkable(to, true, 30);
    if (grid.lineWalkable(from, goal)) return [goal];

    const sx = Math.floor(start.x);
    const sy = Math.floor(start.y);
    const gx = Math.floor(goal.x);
    const gy = Math.floor(goal.y);
    const startId = sy * size + sx;
    const goalId = gy * size + gx;

    const run = ++this.run;
    if (run === 0xffffffff) {
      this.stamp.fill(0);
      this.closed.fill(0);
      this.run = 1;
    }
    const heap = this.heap;
    heap.clear();
    this.g[startId] = 0;
    this.parent[startId] = -1;
    this.stamp[startId] = run;
    const h = (x: number, y: number) => {
      const dx = Math.abs(x - gx);
      const dy = Math.abs(y - gy);
      return (dx + dy) + (SQ2 - 2) * Math.min(dx, dy);
    };
    heap.push(startId, h(sx, sy));
    let bestId = startId;
    let bestH = h(sx, sy);
    let expanded = 0;
    let found = false;

    while (heap.size > 0) {
      const cur = heap.pop();
      if (this.closed[cur] === run) continue;
      this.closed[cur] = run;
      if (cur === goalId) {
        found = true;
        break;
      }
      if (++expanded > maxExpand) break;
      const cx = cur % size;
      const cy = (cur / size) | 0;
      const ch = h(cx, cy);
      if (ch < bestH) {
        bestH = ch;
        bestId = cur;
      }
      const cg = this.g[cur];
      for (const [dx, dy, cost] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!grid.isPassableCell(nx, ny)) continue;
        // Köşe kesmeyi engelle
        if (dx !== 0 && dy !== 0 && (!grid.isPassableCell(cx + dx, cy) || !grid.isPassableCell(cx, cy + dy))) continue;
        const nid = ny * size + nx;
        if (this.closed[nid] === run) continue;
        const ng = cg + cost;
        if (this.stamp[nid] !== run || ng < this.g[nid]) {
          this.stamp[nid] = run;
          this.g[nid] = ng;
          this.parent[nid] = cur;
          heap.push(nid, ng + h(nx, ny) * 1.001);
        }
      }
    }

    const endId = found ? goalId : bestId;
    const cells: Vec2[] = [];
    let c = endId;
    let guard = 0;
    while (c !== -1 && c !== startId && guard++ < size * size) {
      cells.push({ x: (c % size) + 0.5, y: ((c / size) | 0) + 0.5 });
      c = this.parent[c];
    }
    cells.reverse();
    if (found) cells[cells.length - 1] = goal;
    if (cells.length === 0) return [];
    return this.smooth(from, cells);
  }

  /** Görüş hattı ile gereksiz ara noktaları kaldır. */
  private smooth(from: Vec2, pts: Vec2[]): Vec2[] {
    const out: Vec2[] = [];
    let anchor = from;
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.grid.lineWalkable(anchor, pts[j])) j--;
      out.push(pts[j]);
      anchor = pts[j];
      i = j + 1;
    }
    return out;
  }
}
