import { harbourLight } from "./finishes";
import { catalog, type WeaponId } from "./arsenal";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, scene } from "./scene";
import { pools, concrete, skylineGlass, softShadow, decal } from "./surfaces";
import { COMBAT_TUNING as C } from "./combat";

const B = C.royale,
  V = T.Vector3;
export const X = 8.55 * 5,
  Z = 17.3 * 3;
const initialStarts = [
  [0, 44],
  [-24, 46],
  [24, 46],
  [-39, 25],
  [39, 25],
  [-40, 0],
  [40, 0],
  [-40, -26],
  [40, -26],
  [-24, -46],
  [24, -46],
  [0, -44],
];
const lots = [
  [2.7, 44, 0],
  [-24, -25, Math.PI],
  [24, 25, 0],
  [-26, 25, 0],
  [25, -26, Math.PI],
  [-2.8, -44, Math.PI],
];
// Group static geometry by material once, including road markings and facade ribs.
function batch(g: T.Group) {
  const types = new Map<T.Material, T.BufferGeometry[]>();
  for (const m of [...g.children]) {
    if (!(m instanceof T.Mesh)) continue;
    m.updateMatrix();
    const geo = m.geometry.index
      ? m.geometry.toNonIndexed()
      : m.geometry.clone();
    geo.applyMatrix4(m.matrix);
    if (!types.has(m.material)) types.set(m.material, []);
    types.get(m.material)!.push(geo);
    g.remove(m);
  }
  for (const [mat, parts] of types) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.receiveShadow = mesh.castShadow = true;
    g.add(mesh);
  }
}
const ink = 0x192635,
  white = 0xe4dcca,
  yellow = 0xf1a238;
function vehicle(color: number) {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const part = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => box(body, x, y, z, w, h, d, c);
  part(0, 0.52, 0, 1.88, 0.4, 3.86, ink);
  part(0, 0.86, 0, 1.95, 0.55, 3.82, color);
  part(0, 1.31, 0.29, 1.78, 0.64, 2.29, 0x172e3e);
  part(0, 1.37, -0.86, 1.69, 0.62, 0.1, 0x29475b).rotation.x = 0.44;
  part(0, 1.68, 0.36, 1.89, 0.12, 2.24, color);
  for (const sign of [-1, 1]) {
    part(sign * 0.73, 0.87, -1.93, 0.37, 0.16, 0.08, 0xffedbb);
    part(sign * 0.78, 0.9, 1.93, 0.28, 0.23, 0.08, 0xff451f);
    part(sign * 0.92, 1.31, 0.36, 0.058, 0.67, 0.11, color);
    part(sign * 0.88, 1.32, 1.4, 0.1, 0.68, 0.1, color);
    part(sign * 0.86, 1.37, -0.86, 0.08, 0.65, 0.09, color).rotation.x = 0.44;
    part(sign * 0.68, 1.8, 0.35, 0.06, 0.09, 2, ink);
    part(sign * 1, 1.24, -0.67, 0.24, 0.13, 0.18, ink);
    part(sign * 0.97, 0.69, 0, 0.13, 0.12, 1.78, white);
    for (const z of [-1.25, 1.25]) {
      const tire = new T.Mesh(
        new T.CylinderGeometry(0.405, 0.405, 0.33, 16),
        new T.MeshStandardMaterial({ color: 0x10151b }),
      );
      tire.rotation.z = Math.PI / 2;
      tire.position.set(sign * 0.925, 0.404, z);
      body.add(tire);
      part(sign * 1.094, 0.405, z, 0.018, 0.32, 0.32, 0x707b81).rotation.x =
        0.785;
    }
  }
  part(0, 0.47, 1.97, 2, 0.16, 0.18, ink);
  part(0, 1.155, 1.48, 1.8, 0.1, 0.13, color);
  part(0, 1.62, 1.5, 1.92, 0.08, 0.27, ink);
  part(0, 1.44, 1.49, 0.68, 0.036, 0.04, ink).rotation.z = 0.14;
  part(0, 1.6, 1.54, 0.54, 0.048, 0.058, 0xff4732);
  part(0, 0.72, 1.946, 1.08, 0.054, 0.044, ink);
  for (const side of [-1, 1]) {
    part(0.68 * side, 0.83, 1.976, 0.28, 0.036, 0.048, white);
    part(0.77 * side, 0.38, 1.99, 0.25, 0.07, 0.09, 0x687179);
    part(0.78 * side, 1.13, -1.42, 0.11, 0.024, 0.72, ink);
    for (const z of [-0.03, 1.03]) part(side, 0.97, z, 0.048, 0.05, 0.21, ink);
  }
  part(0, 0.92, 1.944, 0.51, 0.14, 0.03, yellow);
  for (let i = -2; i <= 2; i++)
    part(i * 0.18, 0.9, -1.94, 0.09, 0.29, 0.06, ink);
  const paint = new T.MeshStandardMaterial({
    color,
    metalness: 0.6,
    roughness: 0.26,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x263952,
    metalness: 0.69,
    roughness: 0.1,
  });
  for (const m of body.children)
    if (m instanceof T.Mesh) {
      const col = m.material.color.getHex();
      if (col === color) m.material = paint;
      if ([0x172e3e, 0x29475b].includes(col)) m.material = glass;
      if ([0xffedbb, 0xff451f, 0xff4732].includes(col))
        m.material = new T.MeshBasicMaterial({ color: col });
    }
  batch(body);
  const rear = new T.SpriteMaterial({
    map: harbourLight(),
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xff3914,
  });
  for (const side of [-1, 1]) {
    const glow = new T.Sprite(rear);
    glow.scale.set(0.96, 0.69, 1);
    glow.position.set(side * 0.78, 0.91, 1.99);
    root.add(glow);
  }

  const shade = new T.Mesh(new T.PlaneGeometry(3.9, 6), softShadow());
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.067;
  root.add(shade);
  return root;
}
export function createPort() {
  const world = new T.Group(),
    land = new T.Group(),
    labels = new T.Group();
  scene.add(world);
  world.add(land, labels);
  const walls: number[][] = [];
  const tile = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => box(land, x, y, z, w, h, d, c);
  const asphalt = concrete.clone();
  asphalt.color.set(0x4f5d6a);
  function road(m: ReturnType<typeof tile>) {
    m.material = asphalt;
    m.geometry = m.geometry.clone();
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * m.scale.x) / 5, (uv.getY(i) * m.scale.z) / 5);
  }
  const surf = tile(0, -0.35, 0, 2 * X + 1, 0.7, 2 * Z + 1, white);
  surf.material = concrete;
  surf.geometry = surf.geometry.clone();
  const uv = surf.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 21, uv.getY(i) * 25);
  tile(0, -2, 0, 300, 1, 300, 0x32607a);
  const glass = skylineGlass();
  for (let i = 0; i < 98; i++) {
    const a = i * 2.4,
      r = 78 + 13 * Math.sin(i * 3.24),
      x = r * Math.sin(a),
      z = r * Math.cos(a),
      h = 16 + 12 * Math.cos(i * 21);
    tile(x, h / 2 - 2, z, 6, h, 6, ink).material = glass;
    tile(x, h - 2, z, 6.2, 0.25, 6.2, ink);
  }
  for (const s of [-1, 1]) {
    tile(s * (X + 0.42), 0.37, 0, 0.3, 0.74, 2 * Z + 1, ink);
    tile(0, 0.37, s * (Z + 0.42), 2 * X + 1, 0.74, 0.3, ink);
    for (let i = -50; i <= 50; i += 3)
      tile(s * (X + 0.42), 0.78, i, 0.31, 0.09, 1.7, yellow);
    for (let i = -41; i <= 41; i += 3)
      tile(i, 0.78, s * (Z + 0.42), 1.7, 0.09, 0.31, yellow);
  }
  for (const x of [-25, 0, 25]) {
    road(tile(x, 0.006, 0, 7, 0.012, 2 * Z, 0x48515d));
    for (const s of [-1, 1])
      tile(x + s * 3.36, 0.021, 0, 0.1, 0.012, 2 * Z, white);
    for (let z = -50; z <= 50; z += 4)
      tile(x, 0.023, z, 0.13, 0.015, 2, yellow);
  }
  for (const z of [-25, 0, 25]) {
    road(tile(0, 0.03, z, X * 2, 0.012, 7, 0x46505c));
    for (const s of [-1, 1])
      tile(0, 0.04, z + s * 3.38, 2 * X, 0.008, 0.1, white);
    for (let x = -41; x <= 41; x += 4)
      tile(x, 0.046, z, 2, 0.008, 0.14, yellow);
    for (const x of [-25, 0, 25])
      for (let i = -3; i <= 3; i++)
        tile(x + i * 0.81, 0.046, z + 4, 0.44, 0.012, 1.35, white);
  }
  function cargo(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: number,
  ) {
    walls.push([x, z, w / 2, d / 2, h]);
    tile(x, h / 2, z, w, h, d, c);
    for (const s of [-1, 1]) {
      for (let j = -w / 2 + 0.19; j < w / 2; j += 0.45)
        tile(x + j, h / 2, z + (s * d) / 2, 0.072, h - 0.18, 0.08, c);
      for (let j = -d / 2 + 0.16; j < d / 2; j += 0.53)
        tile(x + (s * w) / 2, h / 2, z + j, 0.08, h - 0.18, 0.08, c);
      tile(x, h - 0.1, z + (s * d) / 2, w, 0.18, 0.13, ink);
      tile(
        x + w * 0.31,
        h * 0.74,
        z + s * (d / 2 + 0.05),
        0.49,
        0.21,
        0.04,
        yellow,
      );
    }
  }
  let serial = 0;
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * 13,
        z = t * 38,
        c = t * s > 0 ? 0x235570 : 0x9a4630;
      walls.push([x, z, 6, 4, 6.6]);
      tile(x, 3.3, z, 12, 6.6, 8, 0x8d9da3);
      tile(x, 6.65, z, 12.25, 0.22, 8.3, ink);
      tile(x, 7, z, 4, 0.6, 2, 0x525d62);
      for (const f of [-1, 1]) {
        for (let j = -2; j <= 2; j++)
          box(
            land,
            x + j * 2.19,
            4.53,
            z + f * 4.09,
            1.92,
            0.51,
            0.08,
            j % 3 ? 0xffba76 : 0x5c798b,
            0,
            true,
          );
        tile(x, 5.5, z + f * 4, 12, 0.93, 0.13, c);
        tile(x, 1.88, z + f * 4.03, 6, 3.75, 0.1, 0x344552);
        for (let i = 0; i < 13; i++)
          tile(x, 0.16 + i * 0.27, z + f * 4.12, 6, 0.052, 0.07, 0x66757c);
        for (const j of [-1, 1]) {
          tile(x + j * 4.5, 3.16, z + f * 4.1, 0.22, 6.32, 0.2, ink);
          tile(x + j * 5.31, 1.03, z + f * 4.1, 0.12, 2.06, 0.18, yellow);
        }
        tile(x + s * 6, 4.2, z, 0.18, 1.42, 8, 0x203b4d);
        for (let i = -3; i <= 3; i++)
          tile(x + f * 6.04, 4.1, z + i, 0.14, 1.6, 0.1, white);
      }
      decal(labels, "PIER  0" + ++serial, 4, 0.87, x, 5.51, z - t * 4.1, t > 0);
      cargo(s * 10, t * 10, 7, 2.7, 2.55, c);
      cargo(s * 18, t * 16, 2.7, 7, 2.55, 0xa07a36);
      cargo(s * 10, t * 19, 5, 2.5, 1.55, 0x457269);
      cargo(s * 34, t * 12, 6, 3, 2.65, 0x87412c);
      cargo(s * 33, t * 37, 3, 8, 2.6, c);
      cargo(s * 34, t * 45, 7, 2.7, 2.65, 0xad763f);
      // Shore cranes and navigation lamps beyond the perimeter.
      const gx = s * 46,
        gz = t * 28;
      for (const j of [-1, 1]) {
        tile(gx + j * 1.4, 8, gz, 0.48, 20, 0.52, 0xd4632a).rotation.z =
          j * 0.09;
        tile(gx - s * 6, 11, gz + j * 0.4, 0.055, 7, 0.055, ink);
      }
      tile(gx - s * 4, 15, gz, 20, 0.48, 1.2, 0xd4632a);
      tile(gx, 16, gz, 2.6, 1.5, 2, ink);
      tile(gx - s * 6, 7.5, gz, 1.4, 0.65, 1, yellow);
      for (let j = -5; j <= 12; j++)
        tile(gx - j * s, 15.8, gz, 1.5, 0.13, 0.2, yellow).rotation.z =
          j % 2 ? 0.77 : -0.77;
    }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      for (const z of [6, 30, 47]) {
        const x = sx * 4.12;
        tile(x, 3, sz * z, 0.106, 6, 0.106, ink);
        tile(x - sx * 0.64, 6, sz * z, 1.4, 0.11, 0.15, ink);
        tile(x - sx * 1.25, 5.91, sz * z, 0.55, 0.11, 0.28, white);
        tile(x, 0.52, sz * z, 0.17, 1.04, 0.17, yellow);
      }
      for (let j = 0; j < 5; j++)
        tile(sx * (8 + j * 2.4), 0.014, sz * 46, 0.09, 0.014, 4.4, white);
    }
  batch(land);
  pools(labels, true);
  const cars = lots.map(([x, z, angle], i) => {
    const model = vehicle(
      [0xe0812b, 0x257997, 0xb34332, 0x50837a, 0xd5c4a0, 0x5074ae][i],
    );
    world.add(model);
    return { model, x, z, angle };
  });
  const makeRing = (height: number, color: number, opacity: number) =>
    new T.Mesh(
      new T.CylinderGeometry(1, 1, height, 96, 1, true),
      new T.MeshBasicMaterial({
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  const ring = makeRing(8, 0x43eaff, 0.145),
    line = makeRing(0.26, 0x89faff, 0.87);
  world.add(ring, line);
  const spares = [
    [-5, 29],
    [5, -29],
    [21, 5],
    [-21, -5],
    [-35, 21],
    [35, -21],
    [5, 5],
    [-5, -5],
    [0, 19],
    [0, -19],
  ].map(([x, z], i) => {
    const g = new T.Group();
    world.add(g);
    g.position.set(x, 0.08, z);
    const loot: (WeaponId | "health")[] = [
      "smg",
      "auto",
      "scatter",
      "health",
      "falcon",
      "tide",
      "trident",
      "health",
      "shade",
      "onyx",
    ];
    const kind = loot[i];
    box(g, 0, 0.32, 0, 1.25, 0.6, 0.83, ink);
    box(
      g,
      0,
      0.67,
      0,
      1.3,
      0.13,
      0.9,
      kind === "health" ? 0x4ede87 : catalog[kind].color,
      0,
      true,
    );
    for (const s of [-1, 1]) box(g, s * 0.4, 0.35, 0, 0.08, 0.68, 0.92, white);
    if (kind === "health") {
      box(g, 0, 1.12, 0, 0.16, 0.62, 0.16, 0x4ede87, 0, true);
      box(g, 0, 1.12, 0, 0.62, 0.16, 0.16, 0x4ede87, 0, true);
    }
    return { g, kind };
  });
  const zone = new V();
  let radius = 70;
  function shrink(elapsed: number) {
    radius =
      70 *
      (1 - T.MathUtils.clamp((elapsed - B.wait) / (B.duration - B.wait), 0, 1));
    for (const m of [ring, line]) {
      m.position.set(zone.x, m === line ? 0.18 : 4, zone.z);
      m.scale.set(Math.max(0.01, radius), 1, Math.max(0.01, radius));
    }
  }
  // One reverse grid search per match. All runners can route around the same warehouses.
  const stride = 87,
    size = stride * 107,
    route = new Int32Array(size);
  const index = (x: number, z: number) =>
    Math.round(x) + 43 + stride * (Math.round(z) + 53);
  const starts = initialStarts.slice();
  // Spread extra players across reachable ground, preserving the original starts.
  function expandStarts(count: number) {
    while (starts.length < count) {
      let best = -1,
        point: number[] | undefined;
      for (let x = -40; x <= 40; x += 4)
        for (let z = -48; z <= 48; z += 4) {
          if (
            route[index(x, z)] < 0 ||
            cars.some((c) => Math.hypot(x - c.x, z - c.z) < 4)
          )
            continue;
          let nearest = Infinity;
          for (const [u, v] of starts)
            nearest = Math.min(nearest, (x - u) ** 2 + (z - v) ** 2);
          if (nearest > best) {
            best = nearest;
            point = [x, z];
          }
        }
      if (!point || best <= 0) throw Error("出生點不足");
      starts.push(point);
    }
  }
  function reset(count: number) {
    zone.set(
      Math.round(Math.random() * 6 - 3),
      0,
      Math.round(Math.random() * 6 - 3),
    );
    shrink(0);
    for (const car of cars) {
      car.model.position.set(car.x, 0, car.z);
      car.model.rotation.y = car.angle;
    }
    for (const kit of spares) kit.g.visible = true;
    route.fill(-1);
    for (let i = 0; i < size; i++) {
      const x = (i % stride) - 43,
        z = Math.floor(i / stride) - 53;
      if (
        Math.abs(x) > 42 ||
        Math.abs(z) > 51 ||
        walls.some(
          ([u, v, w, d]) =>
            Math.abs(x - u) < w + 0.56 && Math.abs(z - v) < d + 0.56,
        )
      )
        route[i] = -2;
    }
    const start = index(zone.x, zone.z),
      queue = [start];
    route[start] = start;
    for (let i = 0; i < queue.length; i++)
      for (const step of [1, -1, stride, -stride]) {
        const k = queue[i] + step;
        if (route[k] === -1) {
          route[k] = queue[i];
          queue.push(k);
        }
      }
    expandStarts(count);
  }
  function next(p: T.Vector3) {
    const k = index(p.x, p.z);
    const dest = route[k];
    if (dest < 0) {
      for (const step of [
        1,
        -1,
        stride,
        -stride,
        stride + 1,
        stride - 1,
        1 - stride,
        -1 - stride,
      ]) {
        const j = k + step;
        if (route[j] >= 0)
          return new V((j % stride) - 43, 0, Math.floor(j / stride) - 53);
      }
      return zone.clone();
    }
    return new V((dest % stride) - 43, 0, Math.floor(dest / stride) - 53);
  }
  return {
    world,
    starts,
    walls,
    cars,
    zone,
    shrink,
    reset,
    next,
    spares,
    get radius() {
      return radius;
    },
  };
}
