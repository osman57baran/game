import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHAMPIONS } from '../data/champions';
import type { MinionType, MonsterType } from '../sim/units';
import { CharAnim, loadAnims } from './anim';
import { CreatureAnim } from './creature';

const TEAM = ['mavi', 'kirmizi'] as const;
const MINION: Record<MinionType, string> = { melee: 'er', caster: 'buyucu', siege: 'top', super: 'dev' };
const STRUCT = { tower: 'kule', inhibitor: 'kristal', nexus: 'cekirdek' } as const;
const MONSTERS: MonsterType[] = ['sageGolem', 'emberWolf', 'shadowWolf', 'stoneBird', 'swampToad', 'rockling', 'dragon', 'voidLord'];
export const PROPS = ['agac1', 'agac2', 'cam', 'kaya1', 'kaya2', 'cali', 'mantar', 'cicek', 'sutun'] as const;
export type PropName = (typeof PROPS)[number];
export const GROUND = ['cimen', 'toprak', 'tas', 'orman'] as const;

/** Silah taşıma biçimi ve saldırı/yetenek hareketleri. */
export interface AnimStyle {
  carry: '' | '_asa' | '_agir' | '_kalkan' | '_yay' | '_kure';
  attack: string[];
  cast: string[];
}
const STYLE: Record<string, AnimStyle> = {
  taryn: { carry: '_asa', attack: ['shoot'], cast: ['castUp', 'shoot'] },
  korhan: { carry: '_kalkan', attack: ['slashD', 'slashH', 'chop'], cast: ['block', 'chop'] },
  lyra: { carry: '_yay', attack: ['bow'], cast: ['bow'] },
  kael: { carry: '', attack: ['slashD', 'slashH', 'stab'], cast: ['slashH', 'stab'] },
  selin: { carry: '_asa', attack: ['shoot'], cast: ['castUp'] },
  brakk: { carry: '_agir', attack: ['slash2h', 'chop2h'], cast: ['spin2h', 'chop2h'] },
  nyx: { carry: '_kure', attack: ['shoot'], cast: ['castUp', 'shoot'] },
  oren: { carry: '_agir', attack: ['chop2h', 'slash2h'], cast: ['chop2h', 'spin2h'] },
  mira: { carry: '_asa', attack: ['shoot'], cast: ['castUp', 'shoot'] },
  doruk: { carry: '_agir', attack: ['stab2h', 'throw'], cast: ['throw'] },
  vera: { carry: '', attack: ['dual1', 'dual2'], cast: ['dual2', 'spin2h'] },
};
const MINION_STYLE: Partial<Record<MinionType, AnimStyle>> = {
  melee: { carry: '_kalkan', attack: ['slashD', 'chop'], cast: [] },
  caster: { carry: '_asa', attack: ['shoot'], cast: [] },
  super: { carry: '_agir', attack: ['chop2h', 'slash2h'], cast: [] },
};
const GOLEM: AnimStyle = { carry: '', attack: ['punch', 'chop'], cast: ['castUp'] };

export interface Rig {
  root: THREE.Group;
  body: THREE.Object3D;
  height: number;
  materials: THREE.MeshStandardMaterial[];
  anim?: CharAnim;
  style?: AnimStyle;
  creature?: CreatureAnim;
  /** Yapılarda dönen/süzülen kristal. */
  top?: THREE.Object3D;
}

interface Asset {
  scene: THREE.Object3D;
  height: number;
}
const models = new Map<string, Asset>();
export const props = new Map<PropName, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>();
export const groundTex = new Map<string, THREE.Texture>();

const rimUniform = { value: 0.5 };

/** Kenar ışığı + vuruş parlaması: karakterler zeminden ayrışsın. */
function dress(m: THREE.MeshStandardMaterial, rim: number): void {
  m.userData.flash = { value: 0 };
  m.userData.rim = rim;
  patch(m);
}

function patch(m: THREE.MeshStandardMaterial): void {
  const flash = m.userData.flash as { value: number };
  const rim = m.userData.rim as number;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFlash = flash;
    sh.uniforms.uRim = rimUniform;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlash;\nuniform float uRim;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        float f = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float up = clamp(normal.y * 0.6 + 0.5, 0.0, 1.0);
        totalEmissiveRadiance += (vec3(0.6, 0.78, 1.0) * 0.6 + diffuseColor.rgb) * pow(f, 3.0) * up * uRim * ${rim.toFixed(2)};
        totalEmissiveRadiance += vec3(1.0, 0.82, 0.7) * uFlash * (0.25 + 0.75 * f);
      }`,
    );
  };
  m.customProgramCacheKey = () => 'kv' + rim.toFixed(2);
}

/** Tüm modelleri, dokuları ve hareketleri yükler. */
export async function loadAssets(onProgress: (done: number, total: number) => void, base = './', heroesOnly = false): Promise<void> {
  const loader = new GLTFLoader();
  const tl = new THREE.TextureLoader();
  const names = heroesOnly ? CHAMPIONS.map((c) => c.id) : [...CHAMPIONS.map((c) => c.id), ...MONSTERS, ...TEAM.flatMap((t) => [...Object.values(MINION), ...Object.values(STRUCT)].map((n) => `${n}_${t}`))];
  const jobs: (() => Promise<void>)[] = [() => loadAnims(`${base}models/anim.json`)];
  for (const n of names)
    jobs.push(async () => {
      const g = await loader.loadAsync(`${base}models/${n}.glb`);
      g.scene.updateMatrixWorld(true);
      let height = 1;
      g.scene.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        me.geometry.computeBoundingBox();
        height = me.geometry.boundingBox!.max.y;
        me.frustumCulled = false; // görünürlük Renderer'da mesafeyle belirlenir
        me.castShadow = true;
        me.receiveShadow = true;
        const m = me.material as THREE.MeshStandardMaterial;
        m.envMapIntensity = 1;
        for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 4;
        dress(m, /^(kule|kristal|cekirdek)/.test(n) ? 0.35 : 1);
      });
      models.set(n, { scene: g.scene, height });
    });
  for (const n of PROPS)
    jobs.push(async () => {
      const g = await loader.loadAsync(`${base}models/${n}.glb`);
      g.scene.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        const geo = me.geometry;
        geo.deleteAttribute('skinIndex');
        geo.deleteAttribute('skinWeight');
        props.set(n, { geo, mat: me.material as THREE.MeshStandardMaterial });
      });
    });
  for (const n of GROUND)
    jobs.push(async () => {
      const t = await tl.loadAsync(`${base}textures/${n}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      groundTex.set(n, t);
    });
  let done = 0;
  const total = jobs.length;
  const queue = [...jobs];
  onProgress(0, total);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        await j();
        onProgress(++done, total);
      }
    }),
  );
}

function instance(name: string, own: boolean): { root: THREE.Group; body: THREE.Object3D; height: number; materials: THREE.MeshStandardMaterial[] } {
  const a = models.get(name);
  if (!a) throw new Error(`Model yok: ${name}`);
  const root = new THREE.Group();
  const body = cloneSkinned(a.scene);
  root.add(body);
  const materials: THREE.MeshStandardMaterial[] = [];
  body.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    if (own) {
      const src = me.material as THREE.MeshStandardMaterial;
      const m = src.clone();
      m.userData = { flash: { value: 0 }, rim: src.userData.rim };
      patch(m);
      me.material = m;
    }
    materials.push(me.material as THREE.MeshStandardMaterial);
  });
  return { root, body, height: a.height, materials };
}

/** Başka bir şampiyonun stili istenirse güvenli varsayılan. */
export const styleOf = (id: string): AnimStyle => STYLE[id] ?? STYLE.kael;

export function makeChampion(id: string): Rig {
  const r = instance(id, true);
  const style = styleOf(id);
  const anim = new CharAnim(r.body);
  anim.setBase('idle' + style.carry);
  // Saç/taç tepesi can çubuğunu çok yukarı itmesin
  return { ...r, height: Math.min(r.height, 2.15), anim, style };
}

export function makeMinion(team: number, type: MinionType): Rig {
  const r = instance(`${MINION[type]}_${TEAM[team] ?? 'mavi'}`, false);
  const style = MINION_STYLE[type];
  if (!style) return { ...r, creature: new CreatureAnim(r.body, 'top') };
  const anim = new CharAnim(r.body);
  anim.setBase('idle' + style.carry);
  return { ...r, height: Math.min(r.height, type === 'super' ? 2.4 : 1.65), anim, style };
}

export function makeMonster(type: MonsterType, radius: number): Rig {
  const r = instance(type, false);
  const small = type === 'shadowWolf' ? (radius > 1 ? 1 : 0.62) : type === 'stoneBird' ? (radius > 1 ? 1 : 0.6) : type === 'rockling' ? (radius > 1.2 ? 1 : 0.58) : 1;
  r.body.scale.setScalar(small);
  r.height *= small;
  if (type === 'sageGolem' || type === 'rockling' || type === 'voidLord') {
    const anim = new CharAnim(r.body);
    return { ...r, anim, style: GOLEM, creature: type === 'voidLord' ? new CreatureAnim(r.body, 'voidLord') : undefined };
  }
  return { ...r, creature: new CreatureAnim(r.body, type) };
}

export function makeStructure(kind: 'tower' | 'inhibitor' | 'nexus', team: number): Rig {
  const r = instance(`${STRUCT[kind]}_${TEAM[team] ?? 'mavi'}`, true);
  return { ...r, top: r.body.getObjectByName('tepe') ?? undefined };
}

export function makeWard(team: number): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const c = new THREE.Color(team === 0 ? '#58c4ff' : '#ff4a78');
  const wood = new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: '#e0a848', roughness: 0.3, metalness: 1 });
  const glow = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.8, roughness: 0.2 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number, to: THREE.Object3D = body): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.y = y;
    o.castShadow = true;
    to.add(o);
    return o;
  };
  add(new THREE.CylinderGeometry(0.06, 0.11, 1, 8), wood, 0.5);
  add(new THREE.CylinderGeometry(0.16, 0.08, 0.14, 8), gold, 1.02);
  const top = new THREE.Group();
  body.add(top);
  add(new THREE.OctahedronGeometry(0.2), glow, 1.38, top).scale.y = 1.5;
  add(new THREE.TorusGeometry(0.33, 0.025, 6, 28), gold, 1.38, top).rotation.x = 1.2;
  return { root, body, height: 1.8, materials: [wood, gold, glow], top };
}

/** Metal ve kristal yansımaları için yumuşak gökyüzü ortamı. */
export function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 p; void main(){ vec3 d = normalize(p);
        vec3 c = mix(vec3(0.55,0.68,0.85), vec3(0.22,0.42,0.85), smoothstep(0.0,0.9,d.y));
        c = mix(c, vec3(0.13,0.16,0.09), smoothstep(0.05,-0.25,d.y));
        c += vec3(1.0,0.75,0.45) * pow(max(0.0, 1.0-abs(d.y-0.06)*3.0), 3.0) * 0.45;
        float s = max(0.0, dot(d, normalize(vec3(-0.45,0.75,0.35)))); c += vec3(1.0,0.86,0.62) * (pow(s, 90.0)*14.0 + pow(s, 9.0)*0.9);
        float f = max(0.0, dot(d, normalize(vec3(0.75,0.35,-0.5)))); c += vec3(0.5,0.7,1.0) * pow(f, 14.0) * 1.6;
        gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  s.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return t;
}
