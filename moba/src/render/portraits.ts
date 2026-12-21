import * as THREE from 'three';
import { CHAMPIONS } from '../data/champions';
import { buildChampion } from './models';

const cache = new Map<string, string>();

/** Şampiyon modellerinden portre görselleri üret (bir kez). */
export function generatePortraits(): void {
  if (cache.size) return;
  let renderer: THREE.WebGLRenderer;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return;
  }
  renderer.setSize(160, 160, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#304050', 1.6));
  const key = new THREE.DirectionalLight('#fff0d8', 2.4);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#80c0ff', 1.6);
  rim.position.set(-3, 2, -2);
  scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  CHAMPIONS.forEach((def, i) => {
    const rig = buildChampion(def.model, i);
    rig.root.rotation.y = -0.45;
    scene.add(rig.root);
    const h = rig.height;
    cam.position.set(0.5, h * 0.8, 2.6 + h * 0.55);
    cam.lookAt(0, h * 0.68, 0);
    if (rig.armR) rig.armR.rotation.x = -0.5;
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, cam);
    cache.set(def.id, renderer.domElement.toDataURL('image/png'));
    scene.remove(rig.root);
  });
  renderer.dispose();
  renderer.forceContextLoss();
}

export function portrait(id: string): string {
  return cache.get(id) ?? '';
}
