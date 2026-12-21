import * as THREE from 'three';
import type { ModelSpec } from '../sim/defs';
import type { MinionType, MonsterType } from '../sim/units';

/**
 * Prosedürel modeller: tüm karakterler ve yapılar basit geometrilerden kurulur,
 * böylece harici sanat varlığına gerek kalmaz ve oyun tamamen özgün kalır.
 */

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Tüm stilize malzemelere hafif kenar (rim) ışığı ekler: modeller zeminden ayrışır. */
function addRim(m: THREE.MeshStandardMaterial, strength: number): void {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimStrength = { value: strength };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float rimStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6);
        totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * rimF * rimStrength;`,
      );
  };
  m.customProgramCacheKey = () => 'rim' + strength;
}

export function mat(color: string, opts: { emissive?: string; emissiveIntensity?: number; metal?: number; rough?: number; transparent?: boolean; opacity?: number; flat?: boolean; rim?: number } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}|${opts.metal ?? 0.1}|${opts.rough ?? 0.7}|${opts.opacity ?? 1}|${opts.flat ? 1 : 0}|${opts.rim ?? 0.35}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      emissive: opts.emissive ?? '#000000',
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      metalness: opts.metal ?? 0.1,
      roughness: opts.rough ?? 0.7,
      flatShading: !!opts.flat,
      transparent: !!opts.transparent || (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
    });
    const rim = opts.rim ?? 0.35;
    if (rim > 0) addRim(m, rim);
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g as T;
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  me.castShadow = shadow;
  return me;
}

const box = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (rt: number, rb: number, h: number, s = 14) => {
  const seg = s <= 4 ? s : Math.max(12, s);
  return geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
};
const sph = (r: number, s = 18) => {
  const seg = Math.max(14, s);
  return geo(`sph${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)));
};
const cone = (r: number, h: number, s = 14) => geo(`cone${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
const oct = (r: number) => geo(`oct${r}`, () => new THREE.OctahedronGeometry(r, 0));
const capsule = (r: number, len: number) => geo(`cap${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14));
const ico = (r: number, d = 0) => geo(`ico${r},${d}`, () => new THREE.IcosahedronGeometry(r, d));
const torus = (r: number, t: number, arc = Math.PI * 2) => geo(`tor${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 10, 28, arc));

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  head?: THREE.Object3D;
  glow?: THREE.Object3D[];
  height: number;
  /** Yapılar için: yıkılınca gizlenecek parça. */
  top?: THREE.Object3D;
  /** Kanatlar vb. ek animasyon parçaları. */
  extra?: THREE.Object3D[];
  materials: THREE.Material[];
}

const SKIN = ['#e8c4a0', '#c99c74', '#8a6040', '#f0d0b8'];

function limb(len: number, r: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const l = mesh(capsule(r, Math.max(0.05, len - r * 2)), m, 0, -len / 2, 0);
  g.add(l);
  return g;
}

/** Şampiyon modeli. */
export function buildChampion(spec: ModelSpec, seed: number): Rig {
  const s = spec.scale ?? 1;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const pm = mat(spec.primary, { metal: 0.25, rough: 0.6 });
  const sm = mat(spec.secondary, { metal: 0.4, rough: 0.45 });
  const am = mat(spec.accent, { emissive: spec.accent, emissiveIntensity: 0.9, rough: 0.3 });
  const skin = mat(SKIN[seed % SKIN.length]);
  const dark = mat('#2a2420');
  const glow: THREE.Object3D[] = [];

  const bulky = spec.body === 'bulky';
  const slim = spec.body === 'slim';
  const robed = spec.body === 'robed';
  const tw = bulky ? 0.62 : slim ? 0.38 : 0.48; // gövde yarı genişliği
  const legLen = 0.75;
  const hip = legLen + 0.05;

  // Bacaklar
  const legL = limb(legLen, bulky ? 0.17 : 0.13, robed ? pm : dark);
  const legR = limb(legLen, bulky ? 0.17 : 0.13, robed ? pm : dark);
  legL.position.set(-tw * 0.45, hip, 0);
  legR.position.set(tw * 0.45, hip, 0);
  body.add(legL, legR);
  // Botlar
  for (const lg of [legL, legR]) lg.add(mesh(box(0.22, 0.14, 0.32), sm, 0, -legLen + 0.02, 0.06));

  // Gövde
  const torsoH = bulky ? 0.85 : 0.75;
  if (robed) {
    const robe = mesh(cone(tw * 1.25, 1.1, 10), pm, 0, 0.62, 0);
    body.add(robe);
    body.add(mesh(cyl(tw * 0.7, tw * 0.95, torsoH * 0.8, 8), pm, 0, hip + torsoH * 0.5, 0));
    const sash = mesh(torus(tw * 0.75, 0.05), sm, 0, hip + 0.1, 0);
    sash.rotation.x = Math.PI / 2;
    body.add(sash);
  } else {
    body.add(mesh(cyl(tw, tw * 0.75, torsoH, 7), pm, 0, hip + torsoH / 2, 0));
    body.add(mesh(box(tw * 2.05, 0.14, tw * 1.4), sm, 0, hip + 0.06, 0)); // kemer
  }
  // Göğüs ambleması
  const gem = mesh(oct(0.09), am, 0, hip + torsoH * 0.62, tw * 0.78);
  body.add(gem);
  glow.push(gem);

  const shoulderY = hip + torsoH - 0.05;
  // Omuzluklar
  if (spec.body === 'armored' || bulky) {
    for (const sx of [-1, 1]) {
      const pad = mesh(sph(bulky ? 0.27 : 0.21, 8), sm, sx * (tw + 0.08), shoulderY, 0);
      pad.scale.set(1.1, 0.8, 1);
      body.add(pad);
    }
  }
  // Kollar
  const armLen = 0.7;
  const armL = limb(armLen, bulky ? 0.14 : 0.1, robed ? pm : skin);
  const armR = limb(armLen, bulky ? 0.14 : 0.1, robed ? pm : skin);
  armL.position.set(-(tw + 0.12), shoulderY, 0);
  armR.position.set(tw + 0.12, shoulderY, 0);
  body.add(armL, armR);
  for (const a of [armL, armR]) a.add(mesh(sph(bulky ? 0.13 : 0.1, 6), skin, 0, -armLen, 0));

  // Pelerin (ince gövdeler)
  if (slim || spec.body === 'armored') {
    const cape = mesh(box(tw * 1.8, 1.05, 0.05), mat(spec.secondary, { rough: 0.9 }), 0, shoulderY - 0.5, -tw * 0.7);
    cape.rotation.x = 0.12;
    body.add(cape);
  }

  // Baş
  const headY = shoulderY + 0.36;
  const head = new THREE.Group();
  head.position.set(0, headY, 0);
  head.scale.setScalar(1.2); // biraz iri baş: uzaktan okunurluk
  head.add(mesh(sph(0.24, 10), skin));
  // Gözler
  const eyeM = mat(spec.accent, { emissive: spec.accent, emissiveIntensity: 1.2 });
  head.add(mesh(sph(0.04, 4), eyeM, -0.08, 0.03, 0.21), mesh(sph(0.04, 4), eyeM, 0.08, 0.03, 0.21));
  switch (spec.head) {
    case 'helm': {
      head.add(mesh(cyl(0.27, 0.28, 0.22, 8), sm, 0, 0.1, 0));
      head.add(mesh(cone(0.08, 0.3, 6), am, 0, 0.35, 0));
      head.add(mesh(box(0.06, 0.25, 0.04), sm, 0, -0.02, 0.26));
      break;
    }
    case 'hood': {
      const h = mesh(cone(0.36, 0.62, 8), pm, 0, 0.18, -0.04);
      head.add(h);
      head.add(mesh(sph(0.27, 8), pm, 0, 0.04, -0.07));
      break;
    }
    case 'hair': {
      const hm = mat(spec.accent === '#ff7a2a' ? '#e04a1a' : spec.secondary, { rough: 0.8 });
      const hair = mesh(sph(0.27, 8), hm, 0, 0.07, -0.04);
      hair.scale.set(1, 0.9, 1.05);
      head.add(hair);
      const tail = mesh(cone(0.12, 0.55, 6), hm, 0, -0.18, -0.25);
      tail.rotation.x = -0.6;
      head.add(tail);
      break;
    }
    case 'horns': {
      head.add(mesh(cyl(0.26, 0.27, 0.16, 8), sm, 0, 0.12, 0));
      for (const sx of [-1, 1]) {
        const h = mesh(cone(0.07, 0.45, 6), mat('#e8e0c8'), sx * 0.26, 0.28, 0);
        h.rotation.z = -sx * 0.6;
        head.add(h);
      }
      break;
    }
    case 'crown': {
      const hm = mat(spec.secondary, { rough: 0.8 });
      const hair = mesh(sph(0.26, 8), hm, 0, 0.06, -0.04);
      head.add(hair);
      const crown = mesh(cyl(0.22, 0.2, 0.1, 8), am, 0, 0.26, 0);
      head.add(crown);
      glow.push(crown);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        head.add(mesh(cone(0.04, 0.16, 4), am, Math.cos(a) * 0.2, 0.37, Math.sin(a) * 0.2));
      }
      break;
    }
    case 'mask': {
      head.add(mesh(box(0.42, 0.18, 0.1), mat(spec.secondary, { metal: 0.6, rough: 0.3 }), 0, -0.05, 0.2));
      const hair = mesh(sph(0.26, 8), mat('#1a1a1a'), 0, 0.08, -0.05);
      head.add(hair);
      const band = mesh(box(0.56, 0.06, 0.06), am, 0, 0.1, 0.18);
      head.add(band);
      break;
    }
  }
  body.add(head);

  // Silah
  const hand = new THREE.Group();
  hand.position.set(0, -armLen, 0);
  armR.add(hand);
  const metal = mat('#c8ccd4', { metal: 0.8, rough: 0.25 });
  const wood = mat('#6a4a2a');
  switch (spec.weapon) {
    case 'sword': {
      const blade = mesh(box(0.08, 1.1, 0.03), mat(spec.accent, { emissive: spec.accent, emissiveIntensity: 0.4, metal: 0.8, rough: 0.2 }), 0, -0.1, 0.55);
      blade.rotation.x = Math.PI / 2;
      hand.add(blade, mesh(box(0.32, 0.06, 0.06), sm, 0, 0, 0.05));
      glow.push(blade);
      break;
    }
    case 'staff': {
      const st = mesh(cyl(0.04, 0.05, 1.9, 6), wood, 0, 0.35, 0.05);
      hand.add(st);
      const orb = mesh(ico(0.16, 1), am, 0, 1.35, 0.05);
      hand.add(orb);
      glow.push(orb);
      break;
    }
    case 'bow': {
      const bow = mesh(torus(0.55, 0.035, Math.PI), mat(spec.secondary, { metal: 0.3 }), 0, 0, 0.1);
      bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      hand.add(bow);
      const str = mesh(cyl(0.008, 0.008, 1.1, 3), am, 0, 0, 0.1);
      hand.add(str);
      break;
    }
    case 'axe': {
      const h = mesh(cyl(0.04, 0.04, 1.3, 6), wood, 0, 0.1, 0.25);
      h.rotation.x = Math.PI / 2.3;
      hand.add(h);
      const headM = mesh(box(0.08, 0.5, 0.45), metal, 0, 0.35, 0.75);
      headM.rotation.x = Math.PI / 2.3;
      hand.add(headM);
      const edge = mesh(box(0.09, 0.52, 0.06), am, 0, 0.37, 0.98);
      edge.rotation.x = Math.PI / 2.3;
      hand.add(edge);
      break;
    }
    case 'shield': {
      const sw = mesh(box(0.06, 0.7, 0.03), metal, 0, -0.1, 0.35);
      sw.rotation.x = Math.PI / 2;
      hand.add(sw);
      const sh = new THREE.Group();
      sh.position.set(-0.05, -armLen, 0.15);
      const disc = mesh(cyl(0.55, 0.55, 0.1, 10), sm, 0, 0, 0);
      disc.rotation.z = Math.PI / 2;
      sh.add(disc);
      const boss = mesh(sph(0.15, 6), am, -0.07, 0, 0);
      sh.add(boss);
      glow.push(boss);
      armL.add(sh);
      break;
    }
    case 'spear': {
      const sp = mesh(cyl(0.035, 0.035, 2.3, 6), wood, 0, 0, 0.3);
      sp.rotation.x = Math.PI / 2.2;
      hand.add(sp);
      const tip = mesh(cone(0.09, 0.35, 6), am, 0, 0.22, 1.42);
      tip.rotation.x = Math.PI / 2.2;
      hand.add(tip);
      glow.push(tip);
      break;
    }
    case 'orb': {
      const orb = mesh(ico(0.2, 1), am, 0, 0.25, 0.25);
      hand.add(orb);
      glow.push(orb);
      const orb2 = mesh(ico(0.13, 1), am, 0, -armLen + 0.25, 0.25);
      armL.add(orb2);
      glow.push(orb2);
      break;
    }
    case 'daggers': {
      for (const arm of [armR, armL]) {
        const h2 = new THREE.Group();
        h2.position.set(0, -armLen, 0);
        const bl = mesh(cone(0.06, 0.55, 4), am, 0, 0, 0.3);
        bl.rotation.x = Math.PI / 2;
        h2.add(bl);
        arm.add(h2);
        glow.push(bl);
      }
      break;
    }
    case 'hammer': {
      const h = mesh(cyl(0.045, 0.045, 1.4, 6), wood, 0, 0.1, 0.3);
      h.rotation.x = Math.PI / 2.4;
      hand.add(h);
      const hd = mesh(box(0.45, 0.32, 0.32), metal, 0, 0.32, 0.92);
      hand.add(hd);
      const rune = mesh(box(0.47, 0.1, 0.1), am, 0, 0.32, 0.92);
      hand.add(rune);
      glow.push(rune);
      break;
    }
    case 'gauntlet': {
      hand.add(mesh(sph(0.2, 6), am));
      break;
    }
  }

  body.scale.setScalar(s);
  const materials = collectMaterials(root);
  return { root, body, armL, armR, legL, legR, head, glow, height: (headY + 0.5) * s, materials };
}

/** Minyon modeli (Şafak: beyaz-altın, Gece: mor-kızıl golemler). */
export function buildMinion(team: number, type: MinionType): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const prim = team === 0 ? '#c8d6e8' : '#4a2a3a';
  const sec = team === 0 ? '#e0b040' : '#c03050';
  const glowC = team === 0 ? '#7fd3ff' : '#ff5a7a';
  const pm = mat(prim, { metal: 0.3, rough: 0.5 });
  const sm = mat(sec, { metal: 0.5, rough: 0.4 });
  const gm = mat(glowC, { emissive: glowC, emissiveIntensity: 1.2 });
  const glow: THREE.Object3D[] = [];
  let height = 1.2;
  if (type === 'siege') {
    body.add(mesh(box(1.2, 0.6, 1.5), pm, 0, 0.55, 0));
    for (const [x, z] of [
      [-0.65, -0.5],
      [0.65, -0.5],
      [-0.65, 0.5],
      [0.65, 0.5],
    ]) {
      const wh = mesh(cyl(0.3, 0.3, 0.15, 8), mat('#3a2a1a'), x, 0.3, z);
      wh.rotation.z = Math.PI / 2;
      body.add(wh);
    }
    const cannon = mesh(cyl(0.2, 0.26, 1.1, 8), sm, 0, 1.0, 0.3);
    cannon.rotation.x = Math.PI / 2.6;
    body.add(cannon);
    const core = mesh(oct(0.2), gm, 0, 1.0, -0.3);
    body.add(core);
    glow.push(core);
    height = 1.6;
  } else {
    const big = type === 'super';
    const k = big ? 1.6 : 1;
    const legL = limb(0.4 * k, 0.09 * k, sm);
    const legR = limb(0.4 * k, 0.09 * k, sm);
    legL.position.set(-0.15 * k, 0.42 * k, 0);
    legR.position.set(0.15 * k, 0.42 * k, 0);
    body.add(legL, legR);
    if (type === 'caster') {
      body.add(mesh(cone(0.35, 0.8, 8), pm, 0, 0.55, 0));
    } else body.add(mesh(box(0.55 * k, 0.55 * k, 0.4 * k), pm, 0, 0.7 * k, 0));
    const head = mesh(box(0.34 * k, 0.3 * k, 0.32 * k), pm, 0, 1.12 * k, 0);
    body.add(head);
    const eye = mesh(box(0.22 * k, 0.06 * k, 0.04), gm, 0, 1.14 * k, 0.17 * k);
    body.add(eye);
    glow.push(eye);
    const armL = limb(0.45 * k, 0.07 * k, sm);
    const armR = limb(0.45 * k, 0.07 * k, sm);
    armL.position.set(-0.36 * k, 0.92 * k, 0);
    armR.position.set(0.36 * k, 0.92 * k, 0);
    body.add(armL, armR);
    const hand = new THREE.Group();
    hand.position.set(0, -0.45 * k, 0);
    armR.add(hand);
    if (type === 'caster') {
      const orb = mesh(sph(0.12, 6), gm, 0, 0, 0.15);
      hand.add(orb);
      glow.push(orb);
    } else {
      const bl = mesh(box(0.06, 0.06, 0.7 * k), mat('#d0d4dc', { metal: 0.8, rough: 0.3 }), 0, 0, 0.35 * k);
      hand.add(bl);
    }
    if (big) {
      for (const sx of [-1, 1]) body.add(mesh(cone(0.12, 0.4, 5), gm, sx * 0.3 * k, 1.35 * k, 0));
    }
    height = 1.4 * k;
    const materials = collectMaterials(root);
    return { root, body, armL, armR, legL, legR, glow, height, materials };
  }
  return { root, body, glow, height, materials: collectMaterials(root) };
}

/** Kule / mühür taşı / kalp kristali. */
export function buildStructure(kind: 'tower' | 'inhibitor' | 'nexus', team: number, tier: number): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const stone = mat(team === 0 ? '#b8c0cc' : '#5a4a5a', { rough: 0.85 });
  const trim = mat(team === 0 ? '#d8b050' : '#a03050', { metal: 0.6, rough: 0.35 });
  const gc = team === 0 ? '#5fd0ff' : '#ff4a6a';
  const glowM = mat(gc, { emissive: gc, emissiveIntensity: 1.6, transparent: true, opacity: 0.92 });
  const glow: THREE.Object3D[] = [];
  const top = new THREE.Group();
  let height = 6;
  if (kind === 'tower') {
    body.add(mesh(cyl(1.7, 2.0, 0.6, 8), stone, 0, 0.3, 0));
    body.add(mesh(cyl(1.05, 1.35, 3.6, 8), stone, 0, 2.4, 0));
    body.add(mesh(cyl(1.4, 1.2, 0.35, 8), trim, 0, 4.3, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      top.add(mesh(box(0.35, 1.1, 0.35), trim, Math.cos(a) * 1.1, 5.0, Math.sin(a) * 1.1));
    }
    const crystal = mesh(oct(0.75), glowM, 0, 5.4, 0);
    crystal.scale.y = 1.6;
    top.add(crystal);
    glow.push(crystal);
    if (tier === 4) top.scale.setScalar(0.85);
    body.add(top);
    height = 6.8;
  } else if (kind === 'inhibitor') {
    body.add(mesh(cyl(2.0, 2.3, 0.5, 6), stone, 0, 0.25, 0));
    body.add(mesh(cyl(1.4, 1.7, 0.6, 6), trim, 0, 0.75, 0));
    const ring = mesh(torus(1.3, 0.12), glowM, 0, 2.2, 0);
    ring.rotation.x = Math.PI / 2;
    top.add(ring);
    const c = mesh(oct(0.7), glowM, 0, 2.2, 0);
    c.scale.y = 1.4;
    top.add(c);
    glow.push(c, ring);
    body.add(top);
    height = 3.6;
  } else {
    body.add(mesh(cyl(3.6, 4.0, 0.7, 10), stone, 0, 0.35, 0));
    body.add(mesh(cyl(2.8, 3.2, 0.7, 10), trim, 0, 1.0, 0));
    const big = mesh(oct(1.6), glowM, 0, 3.6, 0);
    big.scale.y = 1.7;
    top.add(big);
    glow.push(big);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sh = mesh(oct(0.55), glowM, Math.cos(a) * 2.3, 2.0, Math.sin(a) * 2.3);
      sh.scale.y = 2;
      sh.rotation.z = Math.cos(a) * 0.3;
      sh.rotation.x = Math.sin(a) * 0.3;
      top.add(sh);
    }
    body.add(top);
    height = 7;
  }
  return { root, body, glow, height, top, materials: collectMaterials(root) };
}

/** Orman canavarları. */
export function buildMonster(type: MonsterType, radius: number): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const glow: THREE.Object3D[] = [];
  const extra: THREE.Object3D[] = [];
  let height = 2;
  const quad = (fur: string, eye: string, s: number, tail = true) => {
    const fm = mat(fur, { rough: 0.9 });
    const em = mat(eye, { emissive: eye, emissiveIntensity: 1.5 });
    body.add(mesh(box(0.7 * s, 0.6 * s, 1.4 * s), fm, 0, 0.75 * s, 0));
    const h = mesh(box(0.5 * s, 0.45 * s, 0.6 * s), fm, 0, 1.0 * s, 0.85 * s);
    body.add(h);
    const snout = mesh(cone(0.18 * s, 0.4 * s, 4), fm, 0, 0.85 * s, 1.25 * s);
    snout.rotation.x = Math.PI / 2;
    body.add(snout);
    for (const sx of [-1, 1]) {
      body.add(mesh(sph(0.06 * s, 4), em, sx * 0.14 * s, 1.08 * s, 1.15 * s));
      body.add(mesh(cone(0.08 * s, 0.25 * s, 4), fm, sx * 0.17 * s, 1.32 * s, 0.75 * s));
    }
    const legs: THREE.Group[] = [];
    for (const [x, z] of [
      [-0.25, 0.5],
      [0.25, 0.5],
      [-0.25, -0.5],
      [0.25, -0.5],
    ]) {
      const l = limb(0.5 * s, 0.09 * s, fm);
      l.position.set(x * s, 0.5 * s, z * s);
      body.add(l);
      legs.push(l);
    }
    if (tail) {
      const t = mesh(cone(0.1 * s, 0.7 * s, 5), fm, 0, 0.9 * s, -0.95 * s);
      t.rotation.x = -Math.PI / 2.8;
      body.add(t);
    }
    extra.push(...legs);
    height = 1.5 * s;
  };
  switch (type) {
    case 'sageGolem': {
      const rock = mat('#4a6a8a', { rough: 0.9 });
      const rune = mat('#5fb6ff', { emissive: '#5fb6ff', emissiveIntensity: 1.5 });
      body.add(mesh(ico(0.95, 0), rock, 0, 1.4, 0));
      body.add(mesh(ico(0.5, 0), rock, 0, 2.35, 0.1));
      for (const sx of [-1, 1]) {
        const arm = mesh(ico(0.42, 0), rock, sx * 1.1, 1.3, 0.2);
        body.add(arm);
        body.add(mesh(ico(0.3, 0), rock, sx * 0.45, 0.35, 0));
      }
      const core = mesh(oct(0.3), rune, 0, 1.5, 0.75);
      body.add(core);
      glow.push(core);
      for (let i = 0; i < 3; i++) {
        const o = mesh(oct(0.14), rune, 0, 2.9, 0);
        extra.push(o);
        body.add(o);
      }
      height = 3.2;
      break;
    }
    case 'emberWolf':
      quad('#7a2a1a', '#ffb030', 1.4);
      for (let i = 0; i < 4; i++) {
        const f = mesh(cone(0.12, 0.45, 4), mat('#ff6a2a', { emissive: '#ff4a1a', emissiveIntensity: 1.2 }), 0, 1.6, 0.8 - i * 0.45);
        body.add(f);
        glow.push(f);
      }
      break;
    case 'shadowWolf':
      quad('#3a3a4a', '#a0ffff', radius > 1 ? 1.1 : 0.8);
      break;
    case 'stoneBird': {
      const s = radius > 1 ? 1.1 : 0.75;
      const fm = mat('#6a6058', { rough: 0.9 });
      body.add(mesh(sph(0.45 * s, 7), fm, 0, 1.0 * s, 0));
      body.add(mesh(sph(0.28 * s, 6), fm, 0, 1.35 * s, 0.35 * s));
      const beak = mesh(cone(0.09 * s, 0.35 * s, 4), mat('#e0a040'), 0, 1.3 * s, 0.7 * s);
      beak.rotation.x = Math.PI / 2;
      body.add(beak);
      body.add(mesh(sph(0.05 * s, 4), mat('#ff4040', { emissive: '#ff4040', emissiveIntensity: 1.4 }), 0.12 * s, 1.42 * s, 0.55 * s));
      for (const sx of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(sx * 0.35 * s, 1.1 * s, 0);
        const wing = mesh(box(0.9 * s, 0.05, 0.5 * s), fm, sx * 0.45 * s, 0, 0);
        wg.add(wing);
        body.add(wg);
        extra.push(wg);
        body.add(mesh(cyl(0.04, 0.04, 0.6 * s, 4), mat('#e0a040'), sx * 0.15 * s, 0.4 * s, 0));
      }
      height = 1.7 * s;
      break;
    }
    case 'swampToad': {
      const fm = mat('#4a7a3a', { rough: 0.8 });
      const b = mesh(sph(1.0, 9), fm, 0, 0.8, 0);
      b.scale.set(1.2, 0.75, 1.1);
      body.add(b);
      for (const sx of [-1, 1]) {
        body.add(mesh(sph(0.25, 6), mat('#f0e060', { emissive: '#c0b020', emissiveIntensity: 0.8 }), sx * 0.45, 1.45, 0.6));
        body.add(mesh(sph(0.35, 6), fm, sx * 0.9, 0.35, 0.5));
      }
      for (let i = 0; i < 5; i++) body.add(mesh(sph(0.15, 5), mat('#7ab050'), Math.cos(i) * 0.6, 1.3, Math.sin(i) * 0.5 - 0.2));
      height = 2;
      break;
    }
    case 'rockling': {
      const s = radius > 1 ? 1.2 : 0.65;
      const rm = mat('#7a6a5a', { rough: 1 });
      body.add(mesh(ico(0.8 * s, 0), rm, 0, 0.8 * s, 0));
      body.add(mesh(ico(0.45 * s, 0), rm, 0.3 * s, 1.5 * s, 0.2 * s));
      const eye = mesh(box(0.4 * s, 0.08, 0.05), mat('#ffa040', { emissive: '#ffa040', emissiveIntensity: 1.5 }), 0, 1.0 * s, 0.75 * s);
      body.add(eye);
      glow.push(eye);
      height = 2 * s;
      break;
    }
    case 'dragon': {
      const sc = mat('#c04a1a', { rough: 0.6, metal: 0.2 });
      const bellyM = mat('#e0a040');
      const fire = mat('#ffb030', { emissive: '#ff8020', emissiveIntensity: 1.5 });
      const b = mesh(sph(1.4, 10), sc, 0, 1.8, 0);
      b.scale.set(1, 0.85, 1.5);
      body.add(b);
      const belly = mesh(sph(1.0, 8), bellyM, 0, 1.4, 0.4);
      belly.scale.set(0.9, 0.7, 1.2);
      body.add(belly);
      const neck = mesh(cyl(0.45, 0.65, 1.8, 8), sc, 0, 2.8, 1.6);
      neck.rotation.x = 0.7;
      body.add(neck);
      const head = mesh(box(0.8, 0.7, 1.3), sc, 0, 3.6, 2.4);
      body.add(head);
      for (const sx of [-1, 1]) {
        body.add(mesh(sph(0.1, 4), fire, sx * 0.3, 3.8, 3.0));
        const horn = mesh(cone(0.12, 0.7, 5), mat('#2a1a10'), sx * 0.3, 4.2, 2.1);
        horn.rotation.x = -0.6;
        body.add(horn);
        const wg = new THREE.Group();
        wg.position.set(sx * 0.9, 2.4, 0);
        const wing = mesh(box(2.8, 0.08, 1.6), mat('#8a2a10', { rough: 0.8 }), sx * 1.4, 0, -0.2);
        wg.add(wing);
        body.add(wg);
        extra.push(wg);
        for (const z of [0.8, -0.8]) body.add(mesh(cyl(0.2, 0.25, 1.2, 6), sc, sx * 0.8, 0.6, z));
      }
      const tail = mesh(cone(0.5, 3.2, 7), sc, 0, 1.6, -3.0);
      tail.rotation.x = -Math.PI / 2.2;
      body.add(tail);
      for (let i = 0; i < 5; i++) body.add(mesh(cone(0.18, 0.5, 4), fire, 0, 2.95 - i * 0.05, 0.9 - i * 0.55));
      height = 4.6;
      break;
    }
    case 'voidLord': {
      const vm = mat('#3a1a5a', { rough: 0.5, metal: 0.3 });
      const vg = mat('#c080ff', { emissive: '#a050ff', emissiveIntensity: 1.6 });
      for (let i = 0; i < 6; i++) {
        const seg = mesh(sph(1.6 - i * 0.18, 10), vm, 0, 1.0 + i * 0.95, -i * 0.35);
        body.add(seg);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + i;
          const sp = mesh(cone(0.18, 0.8, 4), vg, Math.cos(a) * (1.5 - i * 0.17), 1.0 + i * 0.95, Math.sin(a) * (1.5 - i * 0.17) - i * 0.35);
          sp.lookAt(0, 1.0 + i * 0.95, -i * 0.35);
          sp.rotateX(-Math.PI / 2);
          body.add(sp);
        }
      }
      const head = mesh(sph(1.1, 10), vm, 0, 6.4, 0.6);
      body.add(head);
      for (const [x, y] of [
        [-0.45, 6.6],
        [0.45, 6.6],
        [0, 6.95],
      ]) {
        const eye = mesh(sph(0.2, 6), vg, x, y, 1.55);
        body.add(eye);
        glow.push(eye);
      }
      const maw = mesh(torus(0.55, 0.12), vg, 0, 6.0, 1.5);
      body.add(maw);
      glow.push(maw);
      for (let i = 0; i < 6; i++) {
        const t = mesh(cone(0.3, 2.6, 6), vm, Math.cos(i) * 2.6, 0.8, Math.sin(i) * 2.6);
        t.rotation.z = Math.cos(i) * 0.6;
        t.rotation.x = -Math.sin(i) * 0.6;
        body.add(t);
        extra.push(t);
      }
      height = 8;
      break;
    }
  }
  return { root, body, glow, height, extra, materials: collectMaterials(root) };
}

export function buildWard(team: number): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const c = team === 0 ? '#7fd3ff' : '#ff7a9a';
  body.add(mesh(cyl(0.08, 0.12, 1.1, 6), mat('#6a5a3a'), 0, 0.55, 0));
  const eye = mesh(oct(0.25), mat(c, { emissive: c, emissiveIntensity: 1.8 }), 0, 1.3, 0);
  body.add(eye);
  return { root, body, glow: [eye], height: 1.6, materials: collectMaterials(root) };
}

function collectMaterials(o: THREE.Object3D): THREE.Material[] {
  const set = new Set<THREE.Material>();
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      const m = (c as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((x) => set.add(x));
      else set.add(m);
    }
  });
  return [...set];
}

/** Modelin tüm malzemelerini klonla (birim bazlı saydamlık/renk efektleri için). */
export function cloneMaterials(rig: Rig): void {
  const map = new Map<THREE.Material, THREE.Material>();
  rig.root.traverse((c) => {
    const me = c as THREE.Mesh;
    if (!me.isMesh) return;
    const m = me.material as THREE.Material;
    let n = map.get(m);
    if (!n) {
      n = m.clone();
      n.onBeforeCompile = m.onBeforeCompile;
      n.customProgramCacheKey = m.customProgramCacheKey;
      map.set(m, n);
    }
    me.material = n;
  });
  rig.materials = [...map.values()];
}
