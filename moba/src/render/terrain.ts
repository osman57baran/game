import * as THREE from 'three';
import { BASES, BRUSHES, CAMPS, FOUNTAIN, JUNGLE_PATHS, JUNGLE_PATH_WIDTH, LANE_WIDTH, LANES, MAP_SIZE, RIVER, RIVER_WIDTH, laneWaypoints } from '../data/mapLayout';
import type { NavGrid } from '../sim/nav/NavGrid';
import { Rng } from '../core/math';
import type { Quality } from '../settings';
import { groundTex, props, type PropName } from './assets';
import { addWarFog, world } from './shaders';

const TEX = 1024;
const S = TEX / MAP_SIZE;
type G = CanvasRenderingContext2D;

/** Bir maske katmanı çizer: siyah zemine beyaz, sonda bulanıklaştırılır. */
function layer(blur: number, draw: (g: G) => void): Uint8ClampedArray {
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, TEX, TEX);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  // Küçült-büyüt bulanıklığı: ctx.filter her cihazda yok
  const small = document.createElement('canvas');
  small.width = small.height = Math.round(TEX / blur);
  const sg = small.getContext('2d')!;
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(cv, 0, 0, small.width, small.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, TEX, TEX);
  return g.getImageData(0, 0, TEX, TEX).data;
}

const stroke = (g: G, pts: { x: number; y: number }[], width: number): void => {
  g.lineWidth = width * S;
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x * S, p.y * S) : g.lineTo(p.x * S, p.y * S)));
  g.stroke();
};
const disc = (g: G, x: number, y: number, r: number): void => {
  g.beginPath();
  g.arc(x * S, y * S, r * S, 0, Math.PI * 2);
  g.fill();
};

/** R toprak, G taş, B orman, A nehir. */
function paintSplat(nav: NavGrid): THREE.DataTexture {
  const dirt = layer(4, (g) => {
    g.globalAlpha = 0.6;
    for (const p of JUNGLE_PATHS) stroke(g, p, JUNGLE_PATH_WIDTH * 0.45);
    for (const c of CAMPS) disc(g, c.pos.x, c.pos.y, c.clearing * 0.62);
    g.globalAlpha = 1;
    for (const l of LANES) stroke(g, laneWaypoints(0, l), LANE_WIDTH * 0.66);
  });
  const stone = layer(3, (g) => {
    for (const b of BASES) disc(g, b.x, b.y, b.r * 0.9);
    for (const f of FOUNTAIN) disc(g, f.x, f.y, 13);
    g.globalAlpha = 0.55;
    for (const l of LANES) stroke(g, laneWaypoints(0, l), LANE_WIDTH * 0.2);
  });
  const forest = layer(3, (g) => {
    for (let y = 0; y < nav.size; y++) for (let x = 0; x < nav.size; x++) if (!nav.walkable[y * nav.size + x]) g.fillRect(x * S - 0.5, y * S - 0.5, S + 1, S + 1);
  });
  const river = layer(6, (g) => {
    stroke(g, RIVER, RIVER_WIDTH * 0.8);
  });
  const data = new Uint8Array(TEX * TEX * 4);
  for (let y = 0; y < TEX; y++)
    for (let x = 0; x < TEX; x++) {
      const i = (y * TEX + x) * 4;
      const o = ((TEX - 1 - y) * TEX + x) * 4;
      data[o] = dirt[i];
      data[o + 1] = stone[i];
      data[o + 2] = forest[i];
      data[o + 3] = river[i];
    }
  const t = new THREE.DataTexture(data, TEX, TEX, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function groundMaterial(nav: NavGrid): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  const splat = { value: paintSplat(nav) };
  const M = MAP_SIZE.toFixed(1);
  m.onBeforeCompile = (sh) => {
    addWarFog(sh);
    sh.uniforms.splat = splat;
    for (const n of ['cimen', 'toprak', 'tas', 'orman']) sh.uniforms['t_' + n] = { value: groundTex.get(n) };
    const camps = CAMPS.filter((c) => c.kind === 'dragon' || c.kind === 'baron');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D splat, t_cimen, t_toprak, t_tas, t_orman;
        float gWet;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        vec2 ripple(vec2 p, float t){
          float e = 0.12; vec2 f = vec2(0.707, 0.707);
          #define RH(q) (vn((q)*0.9 + f*t*0.9) + 0.6*vn((q)*2.1 - f.yx*vec2(1.0,-1.0)*t*0.7 + 9.0) + 0.3*vn((q)*4.7 + f*t*1.6))
          float a = RH(p); return vec2(RH(p + vec2(e,0.0)) - a, RH(p + vec2(0.0,e)) - a) / e;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `{
          vec2 P = vWf.xz;
          vec2 su = vec2(P.x, ${M} - P.y) / ${M};
          float n1 = vn(P * 0.55), n2 = vn(P * 0.09 + 7.0);
          vec4 sp = texture2D(splat, su + (vec2(n1, vn(P * 0.55 + 31.0)) - 0.5) * 0.007);
          vec4 g = texture2D(t_cimen, P * 0.155), g2 = texture2D(t_cimen, P.yx * 0.043 + 0.3);
          vec4 d = texture2D(t_toprak, P * 0.12), s = texture2D(t_tas, P * 0.1), o = texture2D(t_orman, P * 0.13);
          vec3 grass = g.rgb * (0.55 + 1.1 * g2.g / 0.42 * 0.5) * mix(vec3(0.82, 1.0, 0.8), vec3(1.22, 1.1, 0.72), n2);
          // Yükseklikle karıştırma: otlar taş aralarından çıkar
          float wd = smoothstep(0.32, 0.62, sp.r + (d.a - g.a) * 0.3);
          float ws = smoothstep(0.36, 0.56, sp.g + (s.a - 0.55) * 0.55);
          float wo = smoothstep(0.25, 0.75, sp.b + (n1 - 0.5) * 0.3);
          vec3 c = mix(grass, o.rgb * 1.15, wo);
          c = mix(c, d.rgb * mix(vec3(0.9), vec3(1.12, 1.06, 0.98), n2), wd * (1.0 - wo * 0.6));
          c = mix(c, s.rgb * mix(vec3(0.72, 0.74, 0.8), vec3(0.95, 0.93, 0.9), n1), ws);
          // Üs renkleri: şafak altını / gece moru
          ${BASES.map((b, i) => `{ vec2 q = P - vec2(${b.x.toFixed(1)}, ${b.y.toFixed(1)}); float r = length(q); float bz = smoothstep(${(b.r * 0.95).toFixed(1)}, ${(b.r * 0.6).toFixed(1)}, r);
            c *= mix(vec3(1.0), ${i === 0 ? 'vec3(0.95, 1.0, 1.12)' : 'vec3(0.92, 0.74, 0.92)'}, bz);
            float rn = 0.0; for (int k = 0; k < 3; k++) { float R = k == 0 ? 9.5 : k == 1 ? 18.5 : 27.0; rn = max(rn, smoothstep(0.45, 0.25, abs(r - R))); }
            c = mix(c, ${i === 0 ? 'vec3(0.85, 0.62, 0.22)' : 'vec3(0.62, 0.16, 0.28)'} * (0.55 + s.a * 0.7), rn * ws * 0.85); }`).join('\n')}
          ${camps.map((k) => `{ float r = length(P - vec2(${k.pos.x.toFixed(1)}, ${k.pos.y.toFixed(1)})); float z = smoothstep(${k.clearing.toFixed(1)}, ${(k.clearing * 0.5).toFixed(1)}, r + n1 * 4.0); c = mix(c, s.rgb * ${k.kind === 'dragon' ? 'vec3(0.62, 0.36, 0.24)' : 'vec3(0.42, 0.32, 0.6)'}, z); sp.a *= 1.0 - z; }`).join('\n')}
          // Nehir: dibi çakıl, kıyıda köpük
          float edge = sp.a + (n1 - 0.5) * 0.16;
          gWet = smoothstep(0.36, 0.5, edge);
          float deep = smoothstep(0.42, 0.95, edge);
          vec2 rp = ripple(P, uTime) * gWet;
          vec3 bed = texture2D(t_toprak, P * 0.12 + rp * 0.02).rgb * vec3(0.42, 0.72, 0.7);
          vec3 wat = mix(bed, mix(vec3(0.03, 0.27, 0.32), vec3(0.015, 0.13, 0.24), deep), 0.45 + 0.42 * deep);
          float ca = 1.0 - abs(vn(P * 1.5 + rp * 0.5 + uTime * 0.35) + vn(P * 2.3 - uTime * 0.3) - 1.0); wat += vec3(0.05, 0.17, 0.16) * pow(ca, 9.0) * (1.0 - deep * 0.7);
          float fo = smoothstep(0.5, 0.42, edge) * gWet * smoothstep(0.35, 0.6, vn(P * 2.4 + uTime * 0.5) + 0.25 * sin(edge * 90.0 - uTime * 2.0)); wat = mix(wat, vec3(0.75, 0.9, 0.92), fo * 0.75);
          c *= 1.0 - 0.45 * smoothstep(0.22, 0.4, edge) * (1.0 - gWet);
          c = mix(c, wat, gWet);
          diffuseColor.rgb = c;
        }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.12, gWet);')
      .replace(
        '#include <normal_fragment_maps>',
        `if (gWet > 0.01) { vec2 r = ripple(vWf.xz * vec2(1.0, 1.4), uTime) * 0.16 * gWet; normal = normalize((viewMatrix * vec4(normalize(vec3(-r.x, 1.0, -r.y)), 0.0)).xyz); }`,
      );
  };
  return m;
}

interface Inst {
  x: number;
  z: number;
  s: number;
  sy: number;
  ry: number;
  tint: THREE.Color;
}

export interface TerrainResult {
  group: THREE.Group;
  brushMeshes: THREE.InstancedMesh[];
  update: (t: number) => void;
}

const CHUNK = 30;

export function buildTerrain(nav: NavGrid, quality: Quality): TerrainResult {
  const group = new THREE.Group();
  const rng = new Rng(99);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE), groundMaterial(nav));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(MAP_SIZE / 2, 0, MAP_SIZE / 2);
  ground.receiveShadow = true;
  group.add(ground);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE * 4, MAP_SIZE * 4), new THREE.MeshBasicMaterial({ color: '#0b1a12' }));
  outside.rotation.x = -Math.PI / 2;
  outside.position.set(MAP_SIZE / 2, -0.05, MAP_SIZE / 2);
  group.add(outside);

  // Bitki örtüsü: harita parçalarına bölünür, yalnızca ekrandaki parçalar çizilir
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const propMat = (n: PropName, wind: number): THREE.MeshStandardMaterial => {
    let m = mats.get(n);
    if (!m) {
      m = props.get(n)!.mat.clone();
      m.onBeforeCompile = (sh) => addWarFog(sh, wind);
      m.customProgramCacheKey = () => 'prop' + wind;
      m.envMapIntensity = 0.7;
      mats.set(n, m);
    }
    return m;
  };
  const WIND: Partial<Record<PropName, number>> = { agac1: 0.006, agac2: 0.006, cam: 0.004, cali: 0.09, cicek: 0.12 };
  const buckets = new Map<string, Inst[]>();
  const put = (n: PropName, x: number, z: number, s: number, tint: THREE.Color, sy = s): void => {
    const k = `${n}|${Math.floor(x / CHUNK)}|${Math.floor(z / CHUNK)}`;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = []));
    b.push({ x, z, s, sy, ry: rng.range(0, Math.PI * 2), tint });
  };
  const tone = (v = 0.12): THREE.Color => new THREE.Color(1 + rng.range(-v, v), 1 + rng.range(-v, v), 1 + rng.range(-v, v)).multiplyScalar(rng.range(0.85, 1.1));
  /** Yürünebilir alana uzaklık (hücre). */
  const edgeDist = (x: number, y: number): number => {
    for (let r = 1; r <= 7; r++)
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        if (nav.isWalkableCell(Math.floor(x + Math.cos(a) * r), Math.floor(y + Math.sin(a) * r))) return r;
      }
    return 99;
  };
  const LEAF = new THREE.Color(1.15, 1.32, 0.7);
  const step = quality === 'low' ? 3.6 : 2.9;
  for (let y = 1; y < nav.size - 1; y += step)
    for (let x = 1; x < nav.size - 1; x += step) {
      const jx = x + rng.range(-1, 1);
      const jy = y + rng.range(-1, 1);
      const roll = rng.next();
      const pick = rng.next();
      if (nav.isWalkable({ x: jx, y: jy })) continue;
      const d = edgeDist(jx, jy);
      if (d > 7 && roll < 0.55) continue;
      if (d <= 1) {
        // Kenar: kaya, çalı, mantar; ağaç gövdesi yola taşmasın
        if (roll < 0.34) put(pick < 0.6 ? 'kaya1' : 'kaya2', jx, jy, rng.range(0.7, 1.15), tone());
        else if (roll < 0.62) put('cali', jx, jy, rng.range(0.9, 1.4), tone(0.2));
        else if (roll < 0.74) put('mantar', jx, jy, rng.range(0.9, 1.6), tone(0.25));
        continue;
      }
      const s = rng.range(1.05, 1.45) * (d > 4 ? 1.2 : 1);
      if (roll < 0.09 && d < 5) put('kaya2', jx, jy, rng.range(1.3, 2), tone());
      else put(pick < 0.36 ? 'cam' : pick < 0.7 ? 'agac1' : 'agac2', jx, jy, s, tone(0.16).multiply(LEAF));
    }
  // Açık alanda ot kümeleri ve çiçekler
  if (quality !== 'low')
    for (let i = 0; i < 2600; i++) {
      const x = rng.range(2, MAP_SIZE - 2);
      const y = rng.range(2, MAP_SIZE - 2);
      const a = rng.next();
      if (!nav.isWalkable({ x, y }) || nav.brushAt({ x, y })) continue;
      const nearLane = LANES.some((l) => distToPath(laneWaypoints(0, l), x, y) < LANE_WIDTH * 0.4) || distToPath(RIVER, x, y) < RIVER_WIDTH * 0.45 || BASES.some((b) => Math.hypot(b.x - x, b.y - y) < b.r * 0.92);
      if (nearLane) continue;
      if (a < 0.26) put('cicek', x, y, rng.range(1, 1.7), tone(0.1));
      else if (a < 0.8) put('cali', x, y, rng.range(0.4, 0.62), tone(0.2), rng.range(0.28, 0.42));
      else if (a < 0.85) put('kaya1', x, y, rng.range(0.2, 0.4), tone());
    }
  // Üs çevresinde ve çeşmede sütunlar
  FOUNTAIN.forEach((f, i) => {
    const t = i === 0 ? new THREE.Color(1.05, 1.02, 0.96) : new THREE.Color(0.62, 0.5, 0.66);
    for (let k = 0; k < 8; k++) put('sutun', f.x + Math.cos((k / 8) * Math.PI * 2) * 9.4, f.y + Math.sin((k / 8) * Math.PI * 2) * 9.4, 1.15, t);
  });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const fill = (im: THREE.InstancedMesh, list: Inst[]): void => {
    list.forEach((o, i) => {
      m4.compose(new THREE.Vector3(o.x, 0, o.z), q.setFromAxisAngle(up, o.ry), new THREE.Vector3(o.s, o.sy, o.s));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, o.tint);
    });
    im.computeBoundingSphere();
  };
  for (const [k, list] of buckets) {
    const n = k.split('|')[0] as PropName;
    const im = new THREE.InstancedMesh(props.get(n)!.geo, propMat(n, WIND[n] ?? 0), list.length);
    fill(im, list);
    im.castShadow = quality !== 'low' && n !== 'cicek' && n !== 'cali';
    im.receiveShadow = quality !== 'low';
    group.add(im);
  }

  // Çalılıklar (saklanma alanları): uzun ot
  const brushMeshes: THREE.InstancedMesh[] = [];
  BRUSHES.forEach((b, idx) => {
    const list: Inst[] = [];
    for (let k = 0; k < b.r * b.r * 1.15; k++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * b.r;
      const x = b.x + Math.cos(a) * r;
      const y = b.y + Math.sin(a) * r;
      if (nav.brushAt({ x, y }) === 0) continue;
      list.push({ x, z: y, s: rng.range(1.15, 1.6), sy: rng.range(1.3, 1.85), ry: rng.range(0, 6.28), tint: new THREE.Color(0.62, 1.12, 0.6).multiplyScalar(rng.range(0.75, 1.15)) });
    }
    const m = props.get('cali')!.mat.clone();
    m.onBeforeCompile = (sh) => addWarFog(sh, 0.05);
    m.customProgramCacheKey = () => 'brush';
    m.transparent = true;
    const im = new THREE.InstancedMesh(props.get('cali')!.geo, m, list.length);
    fill(im, list);
    im.receiveShadow = quality !== 'low';
    im.userData.brushIndex = idx + 1;
    brushMeshes.push(im);
    group.add(im);
  });

  // Çeşme platformları
  FOUNTAIN.forEach((f, i) => {
    const c = i === 0 ? '#58c4ff' : '#ff4a78';
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.7, 0.3, 40), new THREE.MeshStandardMaterial({ color: i === 0 ? '#a8b0bc' : '#5a4862', roughness: 0.6 }));
    plat.position.set(f.x, 0.02, f.y);
    plat.receiveShadow = true;
    group.add(plat);
    for (const [r, w] of [[7.6, 0.13], [5.4, 0.08], [2.6, 0.08]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(f.x, 0.19, f.y);
      group.add(ring);
    }
  });

  return { group, brushMeshes, update: (t) => (world.time.value = t) };
}

function distToPath(p: { x: number; y: number }[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = p[i + 1].x - p[i].x;
    const dy = p[i + 1].y - p[i].y;
    const t = Math.max(0, Math.min(1, ((x - p[i].x) * dx + (y - p[i].y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p[i].x + dx * t - x, p[i].y + dy * t - y));
  }
  return best;
}
