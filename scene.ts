import { harbourLight, studioWall } from "./finishes";
import type { WeaponId } from "./arsenal";
import { person, showcase } from "./people";
import {
  skylineGlass,
  steel,
  concrete,
  atmosphere,
  pools,
  decal,
  softShadow,
} from "./surfaces";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(68, 1, 0.04, 220);
export const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("canvas")!,
  antialias: true,
});
const ink = 0x282f32,
  white = 0xb4b3a5,
  orange = 0xc45322,
  cyan = 0x68d7ff;
export const colors = [0x129ec9, 0xe74824];
const unit = new T.BoxGeometry(),
  mats = new Map<number, T.Material>();
export function box(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
  round = 0,
  lit = false,
) {
  const key = lit ? c : -c - 1;
  if (!mats.has(key))
    mats.set(
      key,
      lit
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ ...steel, color: c }),
    );
  const m = new T.Mesh(
    round
      ? new RoundedBoxGeometry(w, h, d, round < 0.035 ? 1 : 2, round)
      : unit,
    mats.get(key),
  );
  if (!round) m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.receiveShadow = m.castShadow = !lit;
  g.add(m);
  return m;
}
function group(g: T.Object3D, x = 0, y = 0, z = 0) {
  const a = new T.Group();
  a.position.set(x, y, z);
  g.add(a);
  return a;
}

export const portrait = new T.Scene();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
atmosphere(scene, portrait);
function light(g: T.Scene, studio = false) {
  g.add(new T.HemisphereLight(0xc1d6ff, 0x7d7470, studio ? 1.08 : 1.32));
  const sun = new T.DirectionalLight(
    studio ? 0xffe1bd : 0xffb47d,
    studio ? 3.55 : 3.45,
  );
  sun.position.set(studio ? -4 : 22, studio ? 6 : 12, studio ? 4 : -14);
  g.add(sun);
  if (studio) {
    const softbox = new T.DirectionalLight(0xaddcff, 1.28);
    softbox.position.set(4, 0.5, 5);
    g.add(softbox);
    const rim = new T.DirectionalLight(0x97c8ff, 5);
    rim.position.set(5, 3, -3);
    g.add(rim);
  } else {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -23,
      right: 23,
      top: 23,
      bottom: -23,
      near: 1,
      far: 70,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.026;
    sun.shadow.bias = -0.00015;
    sun.shadow.radius = 2;
  }
  return sun;
}
const key = light(scene);
const fill = new T.DirectionalLight(0x82cfff, 1.08);
fill.position.set(-4, 4, 6);
scene.add(fill);
light(portrait, true);
export function quality(low: boolean, level = 2) {
  const n = [768, 1024, 2048][level];
  if (key.shadow.mapSize.x !== n) {
    key.shadow.mapSize.set(n, n);
    key.shadow.map?.dispose();
    key.shadow.map = null;
  }
  scene.traverse((m) => {
    if (m.userData.dynamic)
      m.traverse((child) => {
        if (child instanceof T.Mesh && !child.material.transparent)
          child.castShadow = !low;
      });
  });
  key.shadow.autoUpdate = !low;
  key.shadow.needsUpdate = true;
}
const map = group(scene);
const dockLabels = group(scene);
let outer = false;
export function outerPort(active: boolean) {
  outer = active;
  map.visible = dockLabels.visible = !active;
  bridges.forEach((b) => (b.visible = !active));
  toggle.visible = core.visible = !active;
  const size = active ? 79 : 23;
  Object.assign(key.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    far: active ? 250 : 70,
  });
  key.position.set(22, 12, -14).multiplyScalar(active ? 4 : 1);
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.needsUpdate = true;
  (scene.fog as T.FogExp2).density = active ? 0.011 : 0.021;
}
const slab = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
) => box(map, x, y, z, w, h, d, c);
function tower(x: number, z: number, k: number) {
  const g = group(map, x, 0, z);
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      b = a + Math.PI / 20;
    box(
      g,
      Math.sin(a) * 1.65,
      9.55,
      Math.cos(a) * 1.65,
      0.034,
      0.75,
      0.034,
      ink,
    );
    box(
      g,
      Math.sin(b) * 1.63,
      9.91,
      Math.cos(b) * 1.63,
      0.54,
      0.047,
      0.042,
      ink,
    ).rotation.y = b;
  }
  g.scale.setScalar(k);
  for (const [y, rt, rb, h, c] of [
    [4, 1, 1.65, 10, white],
    [4, 1.31, 1.39, 0.91, orange],
    [6.5, 1.15, 1.23, 0.97, orange],
    [9, 1.75, 1.75, 0.4, ink],
    [10, 1, 1, 2, 0xffbc38],
    [11, 1.55, 1.55, 0.28, ink],
    [11.6, 0.2, 1.55, 1, orange],
    [13, 0.055, 0.055, 2, ink],
  ]) {
    const a = new T.Mesh(
      new T.CylinderGeometry(rt, rb, h, 12),
      new T.MeshStandardMaterial({ ...steel, color: c }),
    );
    a.position.y = y;
    a.receiveShadow = true;
    g.add(a);
  }
  for (let j = 0; j < 8; j++)
    box(g, Math.cos(j * 0.785), 10, Math.sin(j * 0.785), 0.1, 2, 0.1, ink);
}
let seed = 123;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
slab(0, -4, 0, 250, 1, 250, 0x435d66);
for (let i = 0; i < 500; i++)
  slab(
    rand() * 100 - 50,
    -3.48,
    rand() * 100 - 50,
    rand() * 4,
    0.02,
    0.16,
    i % 3 ? 0x65757a : 0x94a2a1,
  );
const glass = skylineGlass();
for (let i = 0; i < 116; i++) {
  const a = i * 2.4,
    r = 43 + rand() * 37,
    x = Math.cos(a) * r,
    z = Math.sin(a) * r,
    h = rand() ** 2 * 24 + 5,
    w = 2 + rand() * 5;
  const block = slab(x, h * 0.5 - 4, z, w, h, w, ink);
  block.material = glass;
  block.geometry = unit.clone();
  const uv = block.geometry.attributes.uv;
  for (let n = 0; n < uv.count; n++)
    uv.setXY(n, (uv.getX(n) * w) / 10, (uv.getY(n) * h) / 30);
  slab(x, h - 4, z, w + 0.08, 0.23, w + 0.09, 0x586168);
  slab(x, h - 3.68, z, w * 0.56, 0.65, w * 0.56, ink);
  if (i % 3 === 0) slab(x, h - 3, z, 0.066, 3.7, 0.066, ink);
  if (i % 4 === 0)
    for (let j = 0; j < 4; j++)
      slab(x, -4 + ((j + 1) * h) / 5, z, w + 0.08, 0.21, w + 0.08, 0x586168);
}
// Lattice cranes and hanging cables break up the waterfront silhouette.
for (const s of [-1, 1]) {
  const x = -s * 11,
    z = -s * 23;
  const girder = (
    u: number,
    y: number,
    v: number,
    h: number,
    r: number,
    color = 0x92412b,
  ) => {
    const bar = slab(
      x + (s * (u + v)) / 2,
      (y + h) / 2,
      z,
      Math.hypot(u - v, y - h),
      r,
      r,
      color,
    );
    bar.rotation.z = Math.atan2(h - y, s * (v - u));
  };
  for (const n of [-1, 1]) girder(1.4 * n, -4, 0.52 * n, 13, 0.26);
  for (let i = 0; i < 10; i++) {
    const u = i - 3;
    girder(u, 10.3, u + 1, 11.12, 0.103);
    girder(u + 1, 10.3, u, 11.12, 0.103);
    girder(-0.65, i, 0.65, i + 1, 0.085);
  }
  girder(-3, 10.3, 7, 10.3, 0.24);
  girder(-3, 11.12, 7, 11.12, 0.135);
  girder(0.52, 13, 6.65, 11.12, 0.056, ink);
  girder(-0.52, 13, -3, 11.12, 0.06, ink);
  girder(5.53, 10.3, 5.53, 6.9, 0.036, ink);
  girder(5.87, 10.3, 5.87, 6.9, 0.036, ink);
  slab(x + s * 5.7, 6.88, z, 0.57, 0.37, 0.33, 0xb98837);
  slab(x - 2 * s, 10, z, 1.75, 1.49, 1.73, ink);
}
tower(11, -9, 1.25);
tower(-12, 10, 1);
for (const s of [-1, 1]) {
  const x = s * 19,
    z = -s * 17;
  slab(x, 4, z, 0.6, 15, 0.65, orange);
  slab(x, 11, z, 13, 0.65, 0.7, orange);
  slab(x + s * 3, 11.6, z, 2, 1.6, 1.4, ink);
  slab(x - s * 5, 8, z, 0.08, 6, 0.08, ink);
  slab(x - s * 5, 5, z, 0.4, 0.5, 0.5, orange);
  for (let i = 0; i < 6; i++)
    slab(x - s * i * 0.92, 11.2 + i * 0.43, z, 1.1, 0.16, 0.2, ink).rotation.z =
      -s * 0.45;
}
// Quayside gantries, cable runs and navigation lights.
for (const s of [-1, 1]) {
  for (const a of [-1, 1]) {
    const x = a * 9.35,
      z = s * 6.5;
    slab(x, 3.18, z, 0.116, 6.46, 0.116, 0x44494c);
    slab(x - a * 0.43, 6.31, z, 0.97, 0.09, 0.09, ink);
    slab(x - a * 0.81, 6.235, z, 0.46, 0.135, 0.42, ink);
    box(map, x - a * 0.81, 6.16, z, 0.412, 0.021, 0.374, 0xffdda2, 0, true);
    for (let i = 0; i < 12; i++) {
      const y = (n: number) => 5.95 - Math.sin((n * Math.PI) / 12) * 0.85;
      slab(
        x,
        (y(i) + y(i + 1)) / 2,
        z + s * (i + 0.5),
        0.023,
        0.023,
        1.05,
        ink,
      ).rotation.x = -s * Math.atan(y(i + 1) - y(i));
    }
  }
}
export const walls: number[][] = [];
function deck(x: number, z: number, w: number, d: number, y = 0) {
  slab(x, y - 0.54, z, w, 1, d, ink);
  const floor = slab(x, y - 0.08, z, w, 0.16, d, 0x728fa3);
  floor.material = concrete;
  floor.geometry = unit.clone();
  const uv = floor.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (uv.getX(i) * w) / 4.3 + x * 0.4,
      (uv.getY(i) * d) / 4.3 + z * 0.4,
    );
  for (let j = -w / 2 + 0.08; j < w / 2; j += 2)
    slab(x + j, y + 0.005, z, 0.025, 0.01, d, 0x262b2b);
  for (let j = -d / 2 + 0.08; j < d / 2; j += 2)
    slab(x, y + 0.006, z + j, w, 0.01, 0.025, 0x262b2b);
  for (const s of [-1, 1])
    slab(x + s * (w / 2 - 0.14), y + 0.02, z, 0.16, 0.02, d, 0xe9af53);
}
deck(0, 0, 18, 6);
for (const s of [-1, 1]) {
  deck(0, s * 12, 18, 12);
  deck(s * 7, 4.5, 4, 3);
  deck(s * 7, -4.5, 4, 3);
  deck(0, s * 4.5, 10, 3, -1.6);
  for (const r of [-1, 1]) {
    const ramp = slab(0, -0.86, s * 4.5, 3.42, 0.1, 2.96, 0x58809b);
    ramp.position.x = r * 3.5;
    ramp.rotation.z = r * 0.49;
  }
  const c = colors[s === 1 ? 0 : 1];
  for (const a of [-1, 1]) {
    slab(2.38 * a, 0.011, s * 15, 0.15, 0.015, 4, c);
    slab(0, 0.011, s * 15 + a * 2, 4.9, 0.015, 0.14, c);
    for (let i = 0; i < 9; i++)
      slab(a * 1.65, 0.014, s * (6.4 + i * 0.73), 0.066, 0.012, 0.46, 0xe2bf7b);
    for (let j = 0; j < 3; j++) {
      const x = a * (5 + j * 3);
      slab(x, 3.45, s * 17.6, 0.9, 0.2, 0.3, 0xc8c2b6);
    }
  }
  decal(
    dockLabels,
    s > 0 ? "01  /  BAY" : "02  /  BAY",
    3.4,
    0.8,
    0,
    1.9,
    s * 17.71,
    s > 0,
  );
  for (let j = 0; j < 40; j++)
    slab(j * 0.45 - 8.9, 1.8, s * 17.73, 0.072, 3.6, 0.095, 0x485058);

  slab(0, 2, s * 18, 18, 4, 0.45, ink);
  slab(0, 3.7, s * 17.7, 17, 0.22, 0.15, c);
  for (const a of [-1, 1]) {
    slab(a * 2.6, 1.6, s * 15, 0.24, 3.2, 0.4, ink);
    slab(a * 2.6, 1.6, s * 14.78, 0.14, 3, 0.1, c);
    for (let j = 0; j < 9; j++) {
      slab(
        a * 9,
        j % 2 ? 0.35 : 0.5,
        s * (j * 2 + 1),
        0.22,
        j % 2 ? 0.7 : 1,
        1.95,
        ink,
      );
      slab(a * 9, j % 2 ? 0.7 : 1, s * (j * 2 + 1), 0.26, 0.07, 1.95, c);
    }
    for (const [x, z, w, d, h] of [
      [3.9, 10, 3, 2.3, 2.35],
      [7.8, 14, 2, 3, 3],
      [4.2, 1.35, 1.6, 1.5, 1.55],
    ]) {
      const X = a * x,
        Z = s * z;
      walls.push([X, Z, w / 2, d / 2, h]);
      slab(X, h / 2, Z, w, h, d, ink);
      slab(
        X,
        h / 2,
        Z,
        w + 0.05,
        h - 0.25,
        d + 0.05,
        a * s > 0 ? 0x9b482d : 0x355666,
      );
      for (let i = -w / 2 + 0.22; i < w / 2; i += 0.38)
        slab(X + i, h / 2, Z, 0.09, h - 0.42, d + 0.14, ink);
      slab(X, h - 0.18, Z, w + 0.12, 0.08, d + 0.16, 0x625d52);
      const color = a * s > 0 ? 0x94442c : 0x355166;
      for (const b of [-1, 1]) {
        const face = Z + b * (d * 0.5 + 0.085);
        for (const r of [-1, 1]) {
          slab(X + r * (w / 2 - 0.04), h / 2, Z, 0.11, h, d + 0.19, 0x323437);
          slab(
            X + r * w * 0.33,
            h * 0.5,
            face,
            0.044,
            h * 0.84,
            0.05,
            0x9a9790,
          );
          for (const y of [0.22, h - 0.25, h * 0.4])
            slab(X + r * w * 0.33, y, face, 0.106, 0.078, 0.083, 0x484b49);
          slab(X + r * w * 0.418, h - 0.29, face, 0.16, 0.18, 0.02, 0xffbf44);
        }
        slab(X, h * 0.63, face, w * 0.56, h * 0.25, 0.04, color);
        decal(
          dockLabels,
          "TRU " + (a > 0 ? "78" : "46") + "0" + Math.round(z),
          w * 0.5,
          h * 0.16,
          X,
          h * 0.63,
          face + b * 0.023,
          b < 0,
        );
        for (let i = -d / 2 + 0.15; i < d / 2; i += 0.22)
          slab(
            X + b * (w / 2 + 0.04),
            h / 2,
            Z + i,
            0.07,
            h - 0.26,
            0.11,
            color,
          );
      }
    }
  }
  slab(0, 3.2, s * 15, 5.5, 0.38, 0.45, c);
}
// Batch the static port by material.
pools(dockLabels, false);
for (const sign of [-1, 1])
  for (const z of [-15, -7, 0, 7, 15]) {
    const x = sign * 9.32;
    slab(x, 2.6, z, 0.1, 5.2, 0.11, ink);
    slab(x - sign * 0.32, 5.17, z, 0.78, 0.094, 0.18, ink);
    box(
      map,
      x - sign * 0.55,
      5.1,
      z,
      0.36,
      0.07,
      0.16,
      z === 0 ? 0x85faff : 0xffce80,
      0,
      true,
    );
  }
const lampGlow = new T.SpriteMaterial({
  map: harbourLight(),
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  blending: T.AdditiveBlending,
  color: 0xffc380,
});
for (const sign of [-1, 1])
  for (const z of [-15, -7, 7, 15]) {
    const halo = new T.Sprite(lampGlow);
    halo.position.set(sign * 8.77, 5.06, z);
    halo.scale.set(1.94, 1.31, 1);
    dockLabels.add(halo);
  }
const batches = new Map<T.Material, T.BufferGeometry[]>();
for (const m of [...map.children])
  if (m instanceof T.Mesh) {
    m.updateMatrix();
    if (!batches.has(m.material)) batches.set(m.material, []);
    batches.get(m.material)!.push(m.geometry.clone().applyMatrix4(m.matrix));
    map.remove(m);
  }
for (const [mat, geo] of batches) {
  const merged = new T.Mesh(mergeGeometries(geo), mat);
  merged.castShadow = merged.receiveShadow = true;
  map.add(merged);
}
export const bridges = [1, -1].map((s) => {
  const b = group(scene, 0, 0, s * 4.5);
  box(b, 0, -0.13, 0, 10, 0.24, 3, 0x294457);
  for (let i = -5; i <= 5; i++)
    box(b, 0, 0.01, i * 0.285, 10, 0.015, 0.019, cyan, 0, true);
  return b;
});
export const toggle = box(scene, 0, 3.4, 0, 1.2, 1.2, 0.4, ink, 0.15);
toggle.rotation.z = Math.PI / 4;
const lamp = box(toggle, 0, 0, 0, 0.87, 0.87, 0.43, cyan, 0.09, true);
lamp.material = lamp.material.clone();
box(toggle, 0, 0, 0, 0.49, 0.49, 0.46, ink);
export const core = box(
  scene,
  0,
  1,
  0,
  0.54,
  0.54,
  0.54,
  0xff9b17,
  0.072,
  true,
);
for (const a of [-1, 1])
  for (const b of [-1, 1]) {
    for (const [x, y, z, w, h, d] of [
      [a * 0.265, b * 0.265, 0, 0.063, 0.063, 0.599],
      [a * 0.265, 0, b * 0.265, 0.063, 0.599, 0.063],
      [0, a * 0.265, b * 0.265, 0.599, 0.063, 0.063],
    ])
      box(core, x, y, z, w, h, d, 0x645433, 0.016);
  }
box(core, 0, 0, 0, 0.28, 0.28, 0.58, 0xffff96, 0, true);
core.rotation.z = 0.785;
renderer.autoClear = false;
const lens = new T.PerspectiveCamera(32, 1, 0.05, 20);
const hero = person(portrait, 0);
hero.rotation.y = -0.48;
const stand = group(portrait);
const backdrop = new T.Mesh(
  new T.PlaneGeometry(),
  new T.MeshBasicMaterial({ map: studioWall(), toneMapped: false }),
);
backdrop.visible = false;
portrait.add(backdrop);
const productKey = new T.DirectionalLight(0xfff1d7, 0);
productKey.position.set(2, 1, 5);
portrait.add(productKey);
let exhibited: WeaponId | undefined,
  span = 1;
const sizes = new T.Vector3(),
  anchor = new T.Vector3();
let prior = 0;
export function paint(
  home: boolean,
  t: number,
  preview = "",
  kind: WeaponId = "auto",
  spin = 0,
  view = "full",
) {
  renderer.clear();
  if (home) {
    cam.position.set(-2, 1.23, 12);
    cam.lookAt(4.6, 3, -6);
    cam.rotation.z = 0.045;
    const detail = !!preview && view === "item" && preview === "gun",
      faceView = !!preview && view === "head";
    hero.visible = !detail;
    stand.visible = backdrop.visible = detail;
    productKey.intensity = detail ? 2.9 : 0;
    if (detail && kind !== exhibited) {
      stand.clear();
      const item = showcase(kind);
      const bounds = new T.Box3().setFromObject(item);
      bounds.getCenter(item.position).negate();
      span = bounds.getSize(sizes).z;
      stand.add(item);
      exhibited = kind;
    }
    lens.aspect = cam.aspect;
    if (detail || faceView)
      lens.setViewOffset(cam.aspect, 1, -cam.aspect * 0.282, 0, cam.aspect, 1);
    else if (lens.view?.enabled) lens.clearViewOffset();
    lens.updateProjectionMatrix();
    hero.userData.variant(kind);
    hero.userData.pose(preview || "gun");
    const dt = Math.min(0.05, Math.max(0.001, t - prior));
    const facing =
      preview === "sword" ? -0.86 : preview === "fists" ? -0.58 : -0.39;
    hero.rotation.y +=
      (spin +
        (faceView ? -0.19 : facing) +
        0.035 * Math.sin(t) -
        hero.rotation.y) *
      (1 - Math.exp(-13 * dt));
    hero.userData.stride(0, dt, preview ? 0 : 0.12);
    if (detail) stand.rotation.set(0.09, 1.28 + spin, -0.1, "YXZ");
    prior = t;
    lens.position.z = preview ? 3.95 : cam.aspect < 1 ? 2.28 : 1.95;
    hero.position.set(
      preview
        ? cam.aspect * 0.565
        : cam.aspect < 1
          ? -0.12
          : cam.aspect * 0.245,
      preview ? -0.932 : cam.aspect < 1 ? -1.34 : -1.386,
      0,
    );
    if (detail) {
      lens.position.z = Math.max(
        span * 1.95,
        (span * 5.15) / cam.aspect,
        sizes.y * 3.12,
      );
      backdrop.position.z = -1;
      const h = 2 * (lens.position.z + 1) * Math.tan((16 * Math.PI) / 180);
      backdrop.scale.set(h * cam.aspect * 0.435, h * 1.01, 1);
    }
    if (faceView) {
      hero.position.set(0, 0, 0);
      hero.userData.portraitAnchor(anchor);
      hero.position.set(-anchor.x, -anchor.y + 0.008, -anchor.z);
      lens.position.z = Math.max(1.12, 1.43 / cam.aspect);
    }
  }
  toggle.visible = !home && !outer;
  if (home) core.visible = false;

  renderer.render(scene, cam);
  if (home) {
    renderer.clearDepth();
    renderer.render(portrait, lens);
  }
}
