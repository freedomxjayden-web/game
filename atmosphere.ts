import * as T from "three";
import { scene, cam } from "./scene";
import { wet } from "./surfaces";
import { COMBAT_TUNING as C } from "./combat";
const fx = C.fx,
  dummy = new T.Object3D(),
  tmp = new T.Vector3(),
  normal = new T.Vector3();
function instances(geo: T.BufferGeometry, mat: T.Material, count: number) {
  const mesh = new T.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}
const plane = new T.PlaneGeometry(),
  smokeMap = document.createElement("canvas");
smokeMap.width = smokeMap.height = 128;
const p = smokeMap.getContext("2d")!;
for (let j = 0; j < 170; j++) {
  const angle = j * 2.39996,
    r = Math.sqrt(j / 170) * 45,
    x = 64 + Math.cos(angle) * r,
    y = 64 + Math.sin(angle) * r;
  const gradient = p.createRadialGradient(
    x,
    y,
    1,
    x,
    y,
    6 + Math.random() * 19,
  );
  gradient.addColorStop(0, "#ffffff8a");
  gradient.addColorStop(1, "#ffffff00");
  p.fillStyle = gradient;
  p.fillRect(x - 26, y - 26, 52, 52);
}
const cloud = instances(
  plane,
  new T.MeshBasicMaterial({
    transparent: true,
    map: new T.CanvasTexture(smokeMap),
    opacity: 0.32,
    depthWrite: false,
  }),
  fx.pool,
);
const casing = instances(
  new T.CylinderGeometry(0.009, 0.011, 0.043, 8),
  new T.MeshStandardMaterial({
    color: 0xd59a49,
    metalness: 0.65,
    roughness: 0.33,
  }),
  fx.pool,
);
const stain = new T.MeshBasicMaterial({
  color: 0x110f0c,
  transparent: true,
  opacity: 0.59,
  depthWrite: false,
  side: T.DoubleSide,
});
const mark = instances(new T.CircleGeometry(0.049, 8), stain, fx.pool),
  track = instances(plane, stain, fx.pool);
const ripple = instances(
  new T.RingGeometry(0.88, 1, 32),
  new T.MeshBasicMaterial({
    color: 0xb1eaff,
    transparent: true,
    opacity: 0.51,
    depthWrite: false,
    side: T.DoubleSide,
  }),
  fx.pool,
);
const groups = [cloud, casing, mark, track, ripple];
const flashLight = new T.PointLight(0xffac5c, 0, 2.6, 2);
scene.add(flashLight);
let pulse = 0;

const particles = groups.map(() =>
  Array.from({ length: fx.pool }, () => ({
    at: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    max: 1,
    color: new T.Color(),
    q: new T.Quaternion(),
  })),
);
const cursor = groups.map(() => 0);
function add(kind: number, at: T.Vector3, life: number) {
  const item = particles[kind][cursor[kind]++ % fx.pool];
  item.at.copy(at);
  item.v.set(0, 0, 0);
  item.life = item.max = life;
  return item;
}
function puff(at: T.Vector3, color: number) {
  const a = add(0, at, fx.smokeLife);
  a.v.set((Math.random() - 0.5) * 0.54, 0.58, (Math.random() - 0.5) * 0.35);
  a.color.setHex(color);
}
export function eject(at: T.Vector3, right: T.Vector3, local: boolean) {
  if (local) {
    pulse = fx.flash;
    flashLight.position.copy(at);
    flashLight.intensity = fx.glow;
  }

  puff(at, 0xcbd5db);
  const a = add(1, at, 0.67);
  a.at.addScaledVector(right, 0.08);
  a.v.copy(right).multiplyScalar(1.34);
  a.v.y = 1.1;
}
const forward = new T.Vector3(0, 0, 1);
export function surface(
  at: T.Vector3,
  blocks: T.Box3[],
  walls: number,
  low: boolean,
) {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.distanceToPoint(at) > 0.003) continue;
    normal.set(0, 0, 0);
    for (const axis of ["y", "x", "z"] as const) {
      if (Math.abs(at[axis] - b.max[axis]) < 0.003) {
        normal[axis] = 1;
        break;
      }
      if (Math.abs(at[axis] - b.min[axis]) < 0.003) {
        normal[axis] = -1;
        break;
      }
    }
    if (!normal.lengthSq()) continue;
    const water = i >= walls && wet(at.x, at.z);
    const metal = i < walls && b.max.y < 5;
    if (!low) {
      if (!water) {
        const a = add(2, at, fx.markLife);
        a.at.addScaledVector(normal, 0.018);
        a.q.setFromUnitVectors(forward, normal);
      }
      if (water) {
        const ring = add(4, at, 0.38);
        ring.at.y += 0.059;
        ring.q.copy(flat);
      }
      if (!metal) puff(at, water ? 0xc5eafa : 0xcbab8c);
    }
    return water ? 0x8dd7ff : metal ? 0xffb34a : 0xaa896e;
  }
  return 0xffcd76;
}
let trail = 0;
export function tire(
  pos: T.Vector3,
  yaw: number,
  speed: number,
  braking: boolean,
  dt: number,
) {
  trail -= dt;
  if (trail > 0 || Math.abs(speed) < 5) return;
  trail = 0.06;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (const side of [-0.86, 0.86]) {
    tmp.set(pos.x + c * side - s * 1.25, 0.055, pos.z + s * side + c * 1.25);
    puff(tmp, wet(tmp.x, tmp.z) ? 0xa5d2ee : 0xb29878);
    if (braking) {
      const a = add(3, tmp, fx.trackLife);
      a.q.setFromAxisAngle(up, -yaw).multiply(flat);
    }
  }
}
const up = new T.Vector3(0, 1, 0),
  flat = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -Math.PI / 2,
  );
export function resetAir() {
  for (const pool of particles) for (const a of pool) a.life = 0;
  for (const mesh of groups) mesh.visible = false;
  flashLight.intensity = pulse = 0;
  trail = 0;
  dust.visible = false;
}
const dustArray = new Float32Array(144 * 3);
for (let i = 0; i < dustArray.length; i++)
  dustArray[i] = (Math.random() - 0.5) * 25;
const dust = new T.Points(
  new T.BufferGeometry().setAttribute(
    "position",
    new T.BufferAttribute(dustArray, 3),
  ),
  new T.PointsMaterial({
    size: 0.022,
    transparent: true,
    opacity: 0.45,
    color: 0xffd69c,
    depthWrite: false,
  }),
);
dust.visible = false;
scene.add(dust);
export function stepAir(
  dt: number,
  t: number,
  origin: T.Vector3,
  enabled: boolean,
) {
  if (!enabled) {
    resetAir();
    return;
  }
  pulse = Math.max(0, pulse - dt);
  flashLight.intensity = fx.glow * (pulse / fx.flash) ** 2;
  dust.visible = enabled;
  dust.position.set(
    origin.x + Math.sin(t * 0.25),
    1 + Math.sin(0.42 * t),
    origin.z,
  );
  for (let k = 0; k < groups.length; k++) {
    const mesh = groups[k];
    mesh.count = 0;
    for (const a of particles[k]) {
      if (a.life <= 0) continue;
      a.life -= dt;
      if (a.life <= 0) continue;
      const progress = 1 - a.life / a.max;
      if (k === 1) a.v.y -= 10 * dt;
      a.at.addScaledVector(a.v, dt);
      if (a.at.distanceToSquared(cam.position) < 0.64) continue;
      dummy.position.copy(a.at);
      dummy.scale.setScalar(1);
      if (k === 0) {
        dummy.quaternion.copy(cam.quaternion);
        dummy.scale.setScalar(0.09 + 0.53 * progress);
        dummy.rotateZ(progress * 0.6);
        mesh.setColorAt(mesh.count, a.color);
        dummy.scale.multiplyScalar(Math.min(1, (1 - progress) * 3));
      }
      if (k === 1) dummy.rotation.set(progress * 14, progress * 7, 0);
      if (k >= 2) {
        dummy.quaternion.copy(a.q);
        const fade = Math.min(1, 5 * (1 - progress));
        dummy.scale.set(k === 3 ? 0.18 * fade : fade, k === 3 ? 1.12 : fade, 1);
      }
      if (k === 4) dummy.scale.setScalar(0.06 + 0.4 * progress);
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count++, dummy.matrix);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
