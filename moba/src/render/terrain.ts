import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BASES, BRUSHES, CAMPS, FOUNTAIN, JUNGLE_PATHS, JUNGLE_PATH_WIDTH, LANE_WIDTH, LANES, MAP_SIZE, RIVER, RIVER_WIDTH, laneWaypoints } from '../data/mapLayout';
import type { NavGrid } from '../sim/nav/NavGrid';
import { Rng } from '../core/math';
import { mat } from './models';

const TEX = 2048;
const S = TEX / MAP_SIZE;

/** Zemin dokusunu canvas ile boya. */
function paintGround(nav: NavGrid): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX;
  const g = cv.getContext('2d')!;
  const rng = new Rng(7);

  // Orman zemini (koyu)
  g.fillStyle = '#1d3a1f';
  g.fillRect(0, 0, TEX, TEX);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(10,30,12,0.35)' : 'rgba(50,80,40,0.25)';
    const r = rng.range(4, 26);
    g.beginPath();
    g.arc(rng.range(0, TEX), rng.range(0, TEX), r, 0, Math.PI * 2);
    g.fill();
  }

  // Yürünebilir alanın çimen tabanı
  g.save();
  const walkPath = (fill: string) => {
    g.fillStyle = fill;
    for (let y = 0; y < nav.size; y++) {
      for (let x = 0; x < nav.size; x++) {
        if (nav.walkable[y * nav.size + x]) g.fillRect(x * S - 1, y * S - 1, S + 2, S + 2);
      }
    }
  };
  walkPath('#3f6b34');
  g.restore();
  // Çimen dokusu
  for (let i = 0; i < 26000; i++) {
    const x = rng.range(0, MAP_SIZE);
    const y = rng.range(0, MAP_SIZE);
    if (!nav.isWalkable({ x, y })) continue;
    g.fillStyle = rng.chance(0.5) ? 'rgba(90,140,60,0.35)' : 'rgba(30,60,25,0.3)';
    g.fillRect(x * S, y * S, rng.range(2, 6), rng.range(2, 6));
  }

  const strokePath = (pts: { x: number; y: number }[], width: number, style: string) => {
    g.strokeStyle = style;
    g.lineWidth = width * S;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x * S, p.y * S) : g.lineTo(p.x * S, p.y * S)));
    g.stroke();
  };
  // Orman patikaları
  for (const p of JUNGLE_PATHS) strokePath(p, JUNGLE_PATH_WIDTH * 0.55, 'rgba(90,75,45,0.55)');
  // Koridorlar (toprak yol + taş kenar)
  for (const lane of LANES) {
    strokePath(laneWaypoints(0, lane), LANE_WIDTH * 0.85, 'rgba(70,58,40,0.9)');
    strokePath(laneWaypoints(0, lane), LANE_WIDTH * 0.62, 'rgba(150,125,85,0.9)');
    strokePath(laneWaypoints(0, lane), LANE_WIDTH * 0.12, 'rgba(180,155,110,0.5)');
  }
  // Taş döşemeler
  for (let i = 0; i < 2600; i++) {
    const lane = LANES[i % 3];
    const pts = laneWaypoints(0, lane);
    const seg = rng.int(0, pts.length - 2);
    const t = rng.next();
    const x = pts[seg].x + (pts[seg + 1].x - pts[seg].x) * t + rng.range(-4, 4);
    const y = pts[seg].y + (pts[seg + 1].y - pts[seg].y) * t + rng.range(-4, 4);
    g.fillStyle = `rgba(${rng.int(150, 190)},${rng.int(135, 165)},${rng.int(100, 130)},0.5)`;
    g.beginPath();
    g.arc(x * S, y * S, rng.range(3, 8), 0, Math.PI * 2);
    g.fill();
  }
  // Nehir
  strokePath(RIVER, RIVER_WIDTH * 1.02, 'rgba(30,70,90,1)');
  strokePath(RIVER, RIVER_WIDTH * 0.85, 'rgba(40,110,150,1)');
  strokePath(RIVER, RIVER_WIDTH * 0.5, 'rgba(60,150,190,0.8)');
  for (const c of CAMPS) {
    if (c.kind === 'dragon' || c.kind === 'baron') {
      const grd = g.createRadialGradient(c.pos.x * S, c.pos.y * S, 0, c.pos.x * S, c.pos.y * S, c.clearing * S);
      grd.addColorStop(0, c.kind === 'dragon' ? 'rgba(160,80,40,0.9)' : 'rgba(90,50,130,0.9)');
      grd.addColorStop(1, 'rgba(40,60,70,0.2)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(c.pos.x * S, c.pos.y * S, c.clearing * S, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = 'rgba(60,50,35,0.45)';
      g.beginPath();
      g.arc(c.pos.x * S, c.pos.y * S, c.clearing * 0.7 * S, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Üsler
  BASES.forEach((b, i) => {
    const grd = g.createRadialGradient(b.x * S, b.y * S, 0, b.x * S, b.y * S, b.r * S);
    grd.addColorStop(0, i === 0 ? 'rgba(118,128,142,1)' : 'rgba(92,70,92,1)');
    grd.addColorStop(0.85, i === 0 ? 'rgba(88,98,112,1)' : 'rgba(68,50,68,1)');
    grd.addColorStop(1, 'rgba(60,70,60,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(b.x * S, b.y * S, b.r * S, 0, Math.PI * 2);
    g.fill();
    // Desen halkaları
    g.strokeStyle = i === 0 ? 'rgba(220,180,80,0.5)' : 'rgba(200,60,90,0.5)';
    g.lineWidth = 6;
    for (const rr of [10, 20, 28]) {
      g.beginPath();
      g.arc(b.x * S, b.y * S, rr * S, 0, Math.PI * 2);
      g.stroke();
    }
  });
  FOUNTAIN.forEach((f, i) => {
    g.fillStyle = i === 0 ? 'rgba(120,200,255,0.5)' : 'rgba(255,100,130,0.5)';
    g.beginPath();
    g.arc(f.x * S, f.y * S, 12 * S, 0, Math.PI * 2);
    g.fill();
  });
  // Yumuşatma
  const blur = document.createElement('canvas');
  blur.width = blur.height = TEX;
  const bg = blur.getContext('2d')!;
  bg.filter = 'blur(2px)';
  bg.drawImage(cv, 0, 0);
  return blur;
}

/** Döşenebilir ayrıntı dokusu (ortalama parlaklık ~0.67 → çarpanla ~1). */
function paintDetail(): HTMLCanvasElement {
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!;
  const rng = new Rng(3);
  g.fillStyle = 'rgb(170,170,170)';
  g.fillRect(0, 0, N, N);
  const wrap = (f: (ox: number, oy: number) => void) => {
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) f(ox, oy);
  };
  for (let i = 0; i < 900; i++) {
    const x = rng.range(0, N);
    const y = rng.range(0, N);
    const l = rng.range(3, 9);
    const a = rng.range(-0.6, 0.6) - Math.PI / 2;
    const v = rng.int(120, 230);
    g.strokeStyle = `rgba(${v},${v},${v},0.55)`;
    g.lineWidth = rng.range(0.8, 1.8);
    wrap((ox, oy) => {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
      g.stroke();
    });
  }
  for (let i = 0; i < 160; i++) {
    const x = rng.range(0, N);
    const y = rng.range(0, N);
    const r = rng.range(1, 3.5);
    const v = rng.int(110, 220);
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    wrap((ox, oy) => {
      g.beginPath();
      g.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      g.fill();
    });
  }
  return cv;
}

export interface TerrainResult {
  group: THREE.Group;
  water: THREE.Mesh[];
  brushMeshes: THREE.InstancedMesh[];
  update: (t: number) => void;
}

export function buildTerrain(nav: NavGrid, quality: 'high' | 'low'): TerrainResult {
  const group = new THREE.Group();
  const canvas = paintGround(nav);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const groundMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
  // Yakın plan ayrıntısı: haritanın üzerine sık tekrarlanan bir doku (çimen lifleri, çakıl) bindir.
  const detail = new THREE.CanvasTexture(paintDetail());
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = 4;
  groundMat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: detail };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 dA = texture2D(detailMap, vMapUv * 60.0).rgb;
        vec3 dB = texture2D(detailMap, vMapUv * 17.0 + 0.37).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), dA * dB * 2.2, 0.6);`,
      );
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(MAP_SIZE / 2, 0, MAP_SIZE / 2);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  // Haritanın dışı
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE * 4, MAP_SIZE * 4), new THREE.MeshStandardMaterial({ color: '#10200f', roughness: 1 }));
  outside.rotation.x = -Math.PI / 2;
  outside.position.set(MAP_SIZE / 2, -0.05, MAP_SIZE / 2);
  group.add(outside);

  // Su yüzeyi (nehir boyunca parıltı)
  const water: THREE.Mesh[] = [];
  const wm = new THREE.MeshStandardMaterial({ color: '#4ab0e0', transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0.4, emissive: '#1a5070', emissiveIntensity: 0.4 });
  for (let i = 0; i < RIVER.length - 1; i++) {
    const a = RIVER[i];
    const b = RIVER[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const wmesh = new THREE.Mesh(new THREE.PlaneGeometry(len + RIVER_WIDTH * 0.4, RIVER_WIDTH * 0.75), wm);
    wmesh.rotation.x = -Math.PI / 2;
    wmesh.rotation.z = -Math.atan2(b.y - a.y, b.x - a.x);
    wmesh.position.set((a.x + b.x) / 2, 0.06, (a.y + b.y) / 2);
    group.add(wmesh);
    water.push(wmesh);
  }

  // Ağaçlar ve kayalar: yürünemez hücrelerde
  const rng = new Rng(99);
  const near: { x: number; y: number; s: number; kind: number }[] = [];
  const step = quality === 'high' ? 2 : 3;
  for (let y = 1; y < nav.size - 1; y += step) {
    for (let x = 1; x < nav.size - 1; x += step) {
      const jx = x + rng.range(-0.8, 0.8);
      const jy = y + rng.range(-0.8, 0.8);
      if (nav.isWalkable({ x: jx, y: jy })) continue;
      // Kenara yakınlık
      let d = 99;
      for (let r = 1; r <= 7 && d === 99; r++) {
        for (const [dx, dy] of [
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
          [r, r],
          [-r, -r],
          [r, -r],
          [-r, r],
        ]) {
          if (nav.isWalkableCell(Math.floor(jx + dx), Math.floor(jy + dy))) {
            d = r;
            break;
          }
        }
      }
      if (d > 6 && rng.next() < 0.75) continue;
      if (d <= 1 && rng.next() < 0.3) continue;
      near.push({ x: jx, y: jy, s: rng.range(0.8, 1.5) * (d > 4 ? 1.25 : 1), kind: rng.next() < 0.12 ? 2 : rng.next() < 0.5 ? 0 : 1 });
    }
  }
  const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 5);
  // Çam: üst üste üç koni; yapraklı ağaç: yuvarlak taç
  const pine = [new THREE.ConeGeometry(1.75, 2.2, 7).translate(0, -0.9, 0), new THREE.ConeGeometry(1.35, 1.9, 7).translate(0, 0.2, 0), new THREE.ConeGeometry(0.9, 1.6, 7).translate(0, 1.2, 0)];
  const leafG1 = mergeGeometries(pine)!;
  const crown = [new THREE.IcosahedronGeometry(1.6, 1), new THREE.IcosahedronGeometry(1.1, 1).translate(0.8, 0.6, 0.3), new THREE.IcosahedronGeometry(1.0, 1).translate(-0.7, 0.7, -0.4)];
  const leafG2 = mergeGeometries(crown)!;
  const rockG = new THREE.DodecahedronGeometry(1.2, 0);
  const trees = near.filter((t) => t.kind !== 2);
  const rocks = near.filter((t) => t.kind === 2);
  const trunk = new THREE.InstancedMesh(trunkG, mat('#5a3a22', { flat: true, rim: 0 }), trees.length);
  const leaf1 = new THREE.InstancedMesh(leafG1, mat('#ffffff', { flat: true, rim: 0.12, rough: 0.9 }), trees.filter((t) => t.kind === 0).length);
  const leaf2 = new THREE.InstancedMesh(leafG2, mat('#ffffff', { flat: true, rim: 0.12, rough: 0.9 }), trees.filter((t) => t.kind === 1).length);
  const rockM = new THREE.InstancedMesh(rockG, mat('#7a7a72', { rough: 1, flat: true, rim: 0 }), rocks.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  let i1 = 0;
  let i2 = 0;
  trees.forEach((t, i) => {
    q.setFromEuler(new THREE.Euler(0, rng.range(0, Math.PI * 2), 0));
    m4.compose(new THREE.Vector3(t.x, 0.8 * t.s, t.y), q, new THREE.Vector3(t.s, t.s, t.s));
    trunk.setMatrixAt(i, m4);
    if (t.kind === 0) {
      m4.compose(new THREE.Vector3(t.x, 3.2 * t.s, t.y), q, new THREE.Vector3(t.s, t.s, t.s));
      leaf1.setMatrixAt(i1, m4);
      leaf1.setColorAt(i1, col.setHSL(0.31 + rng.range(-0.04, 0.04), 0.5, 0.2 + rng.range(-0.04, 0.06)));
      i1++;
    } else {
      m4.compose(new THREE.Vector3(t.x, 2.8 * t.s, t.y), q, new THREE.Vector3(t.s, t.s * 1.1, t.s));
      leaf2.setMatrixAt(i2, m4);
      leaf2.setColorAt(i2, col.setHSL(0.25 + rng.range(-0.05, 0.05), 0.55, 0.24 + rng.range(-0.04, 0.07)));
      i2++;
    }
  });
  rocks.forEach((t, i) => {
    q.setFromEuler(new THREE.Euler(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3)));
    m4.compose(new THREE.Vector3(t.x, 0.4 * t.s, t.y), q, new THREE.Vector3(t.s * 1.3, t.s * 0.9, t.s * 1.2));
    rockM.setMatrixAt(i, m4);
  });
  for (const im of [trunk, leaf1, leaf2, rockM]) {
    im.castShadow = quality === 'high';
    im.receiveShadow = false;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  }

  // Çalılıklar
  const brushMeshes: THREE.InstancedMesh[] = [];
  const bladeG = new THREE.ConeGeometry(0.22, 1.4, 4);
  BRUSHES.forEach((b) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < b.r * b.r * 3.2; k++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * b.r;
      const x = b.x + Math.cos(a) * r;
      const y = b.y + Math.sin(a) * r;
      if (nav.brushAt({ x, y }) === 0) continue;
      pts.push(new THREE.Vector3(x, 0.6, y));
    }
    const im = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: '#5aa040', flatShading: true, transparent: true, opacity: 1 }), pts.length);
    pts.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(rng.range(-0.3, 0.3), rng.range(0, 3), rng.range(-0.3, 0.3)));
      const sc = rng.range(0.8, 1.4);
      m4.compose(p, q, new THREE.Vector3(sc, sc, sc));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, col.setHSL(0.27 + rng.range(-0.03, 0.03), 0.55, 0.32 + rng.range(-0.06, 0.06)));
    });
    im.instanceMatrix.needsUpdate = true;
    im.userData.brushIndex = brushMeshes.length + 1;
    brushMeshes.push(im);
    group.add(im);
  });

  // Çeşme platformları
  FOUNTAIN.forEach((f, i) => {
    const c = i === 0 ? '#7fd3ff' : '#ff6a8a';
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 0.4, 16), mat(i === 0 ? '#7d8696' : '#5a4060', { rough: 0.6 }));
    plat.position.set(f.x, 0.2, f.y);
    plat.receiveShadow = true;
    group.add(plat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.18, 6, 40), mat(c, { emissive: c, emissiveIntensity: 1.5 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(f.x, 0.45, f.y);
    group.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 3, 6), mat(i === 0 ? '#e0e4ec' : '#3a2a40'));
      pil.position.set(f.x + Math.cos(a) * 9, 1.5, f.y + Math.sin(a) * 9);
      pil.castShadow = true;
      group.add(pil);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), mat(c, { emissive: c, emissiveIntensity: 2 }));
      orb.position.set(f.x + Math.cos(a) * 9, 3.4, f.y + Math.sin(a) * 9);
      group.add(orb);
    }
  });

  // Kamp işaret taşları
  for (const c of CAMPS) {
    if (c.kind === 'dragon' || c.kind === 'baron') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(c.clearing - 1, 0.25, 6, 40), mat(c.kind === 'dragon' ? '#a05020' : '#5a2a8a', { emissive: c.kind === 'dragon' ? '#ff6020' : '#a050ff', emissiveIntensity: 0.6 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(c.pos.x, 0.1, c.pos.y);
      group.add(ring);
    }
  }

  const update = (t: number) => {
    wm.opacity = 0.22 + Math.sin(t * 1.3) * 0.05;
    wm.emissiveIntensity = 0.35 + Math.sin(t * 0.9) * 0.1;
  };
  return { group, water, brushMeshes, update };
}
