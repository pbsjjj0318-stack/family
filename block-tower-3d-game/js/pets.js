/* 블록타워 3D — CC0 동물 모델(여우·허스키) 불러오기
   ────────────────────────────────────────────────────────
   · block-tower-3d-clip 에서 쓰던 Quaternius CC0 모델 그대로.
   · gzip 판을 먼저 받고, 안 되면 원본 glb 를 받는다.
   · 모델마다 키를 맞추고 발을 y=0 에, 가운데를 x=z=0 에 둔다.
   · AnimationMixer 로 클립(Idle / Jump_ToIdle / Death)을 넘나든다.
*/
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

export const PET_INFO = {
  fox:   { url: './assets/fox.glb',   height: 1.12, label: '여우' },
  husky: { url: './assets/husky.glb', height: 1.16, label: '허스키' },
};

const bufCache = new Map();

async function fetchGLB(url) {
  if (bufCache.has(url)) return bufCache.get(url);
  let buf = null;
  try {
    const r = await fetch(url + '.gz', { cache: 'force-cache' });
    if (r.ok) {
      let b = await r.arrayBuffer();
      const h = new Uint8Array(b.slice(0, 4));
      const isGlb = h[0] === 0x67 && h[1] === 0x6c && h[2] === 0x54 && h[3] === 0x46;
      if (!isGlb) {
        if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
        const stream = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
        b = await new Response(stream).arrayBuffer();
      }
      buf = b;
    }
  } catch (e) {
    console.warn('[model] gzip 판 실패 → 원본 사용:', e && e.message);
  }
  if (!buf) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' 내려받기 실패 (' + r.status + ')');
    buf = await r.arrayBuffer();
  }
  bufCache.set(url, buf);
  return buf;
}

const _box = new THREE.Box3();
const _tmp = new THREE.Box3();

function measureSkinned(root) {
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      if (o.skeleton) o.skeleton.update();
      o.computeBoundingBox();
      if (o.boundingBox) { _tmp.copy(o.boundingBox).applyMatrix4(o.matrixWorld); box.union(_tmp); }
    } else if (o.isMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      box.union(_tmp);
    }
  });
  if (box.isEmpty()) box.setFromObject(root);
  return box;
}

class Spring {
  constructor(k = 240, d = 15) { this.x = 0; this.v = 0; this.k = k; this.d = d; }
  step(dt, target = 0) {
    const a = (target - this.x) * this.k - this.v * this.d;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
}

export class GlbPet {
  constructor(scene, animations) {
    this.wrap = new THREE.Group();
    this.wrap.add(scene);
    this.mixer = new THREE.AnimationMixer(scene);
    this.actions = {};
    for (const clip of animations) {
      const a = this.mixer.clipAction(clip);
      a.enabled = true;
      this.actions[clip.name] = a;
    }
    for (const n of Object.keys(this.actions)) {
      const a = this.actions[n];
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = false;
    }
    this.mixer.addEventListener('finished', (e) => {
      if (e.action === this.actions.Jump_ToIdle) this.playIdle(0.18);
    });
    this.cur = null;
    this.mode = 'idle';
    this.jumpStarted = false;
    this.squash = new Spring(240, 14);
    this.root = this.wrap;
    this.height = 1;
    this.playIdle(0);
  }

  playIdle(fade = 0.2) {
    this.mode = 'idle';
    this.jumpStarted = false;
    this._to('Idle', fade);
  }

  _to(name, fade = 0.15, once = false) {
    const next = this.actions[name];
    if (!next) return;
    if (this.cur === next && !once) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(1);
    next.clampWhenFinished = once;
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    if (this.cur && this.cur !== next) next.crossFadeFrom(this.cur, fade, false);
    next.play();
    this.cur = next;
    this.curName = name;
  }

  setJump() {
    this.mode = 'jump';
    if (this.jumpStarted) return;
    this.jumpStarted = true;
    this._to('Jump_ToIdle', 0.08, true);
  }

  land() {
    this.squash.v -= 3.4;
    if (this.mode !== 'fall') this.playIdle(0.2);
  }

  fall() {
    if (this.mode === 'fall') return;
    this.mode = 'fall';
    this._to('Death', 0.12, true);
  }

  update(dt) {
    this.mixer.update(dt);
    const s = this.squash.step(dt, 0);
    this.wrap.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.wrap.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.geometry && o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => m && m.dispose());
      }
    });
  }
}

export async function loadGlbPet(key) {
  const info = PET_INFO[key];
  if (!info) throw new Error('unknown pet ' + key);
  const buf = await fetchGLB(info.url);
  const gltf = await new Promise((resolve, reject) => {
    new GLTFLoader().parse(buf, '', resolve, reject);
  });
  const scene = gltf.scene;

  // 크기·위치 정리
  scene.updateMatrixWorld(true);
  let box = measureSkinned(scene);
  const rawH = Math.max(0.0001, box.max.y - box.min.y);
  scene.scale.multiplyScalar(info.height / rawH);
  scene.updateMatrixWorld(true);
  box = measureSkinned(scene);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  scene.position.x -= cx;
  scene.position.z -= cz;
  scene.position.y -= box.min.y;
  scene.updateMatrixWorld(true);

  scene.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        m.metalness = 0;
        m.roughness = Math.max(0.72, m.roughness ?? 1);
        m.envMapIntensity = 0.6;
        m.needsUpdate = true;
      });
    }
  });

  const pet = new GlbPet(scene, gltf.animations || []);
  pet.height = info.height;
  return pet;
}
