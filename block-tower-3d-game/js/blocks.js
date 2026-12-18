/* 블록타워 3D — 블록 모양과 색
   ────────────────────────────────────────────
   · 둥근 모서리 입체 블록: 둥근 사각형을 밀어내고(bevel) 모서리를 깎아
     클레이/폼 블록처럼 보이게 한다.
   · 폭이 줄어들 때마다 지오메트리를 새로 만든다(모서리 반지름을 유지하려고).
*/
import * as THREE from 'three';

/* 파스텔 팔레트 — 기존 블록타워 테마와 같은 계열 */
export const PALETTE = ['#ffa8c8', '#ffd06b', '#8fdfb6', '#8ec6ff', '#c0a8ff', '#ffb890'];
export const PALETTE_DEEP = ['#f79cbb', '#f0c965', '#7ed4a8', '#85bdf0', '#b396ea', '#f5ab7c'];

export function blockColor(level) {
  return PALETTE[((level % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

/* 둥근 모서리 블록 지오메트리 (가운데가 원점) */
export function blockGeometry(w, h, d, r = 0.15, opts = {}) {
  const rr = Math.max(0.02, Math.min(r, w / 2 - 0.02, d / 2 - 0.02));
  const bev = Math.max(0.012, Math.min(rr * 0.9, h * 0.24));
  const curveSeg = opts.curveSegments ?? 6;
  const bevelSeg = opts.bevelSegments ?? 3;

  const hw = w / 2 - rr;
  const hd = d / 2 - rr;
  const s = new THREE.Shape();
  s.moveTo(-hw, -d / 2);
  s.lineTo(hw, -d / 2);
  s.absarc(hw, -hd, rr, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, hd);
  s.absarc(hw, hd, rr, 0, Math.PI / 2, false);
  s.lineTo(-hw, d / 2);
  s.absarc(-hw, hd, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -hd);
  s.absarc(-hw, -hd, rr, Math.PI, Math.PI * 1.5, false);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.02, h - bev * 2),
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelOffset: 0,
    bevelSegments: bevelSeg,
    curveSegments: curveSeg,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  const c = new THREE.Vector3();
  geo.boundingBox.getCenter(c);
  geo.translate(-c.x, -c.y, -c.z);
  return geo;
}

/* 블록 하나 = 그룹(위치) + 메시 */
export function makeBlock({ w, h, d, color, radius = 0.15, opacity = 1 }) {
  const geo = blockGeometry(w, h, d, radius);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.58,
    metalness: 0.02,
    envMapIntensity: 0.28,
    transparent: opacity < 1,
    opacity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  group.userData.mesh = mesh;
  return group;
}

export function resizeBlock(group, w, h, d, radius = 0.15) {
  const mesh = group.userData.mesh;
  const old = mesh.geometry;
  mesh.geometry = blockGeometry(w, h, d, radius);
  old.dispose();
}

export function disposeBlock(group) {
  const mesh = group.userData.mesh;
  if (mesh) {
    mesh.geometry.dispose();
    const m = mesh.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else m && m.dispose();
  }
}
