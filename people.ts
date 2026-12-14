import {
  satin,
  complexion,
  eyes,
  insignia,
  livery,
  flareMap,
} from "./finishes";
import type { WeaponId } from "./arsenal";
import { COMBAT_TUNING as C } from "./combat";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { steel, softShadow } from "./surfaces";
const loader = new GLTFLoader(),
  images = new T.TextureLoader();
const [scan, motion, skin, normal] = await Promise.all([
  loader.loadAsync("art/face.glb"),
  loader.loadAsync("art/motion.glb"),
  images.loadAsync("art/skin.jpg"),
  images.loadAsync("art/skinN.jpg"),
]);
skin.flipY = normal.flipY = true;
skin.colorSpace = T.SRGBColorSpace;
const face = (scan.scene.children[0] as T.Mesh).geometry.clone();
const pos = face.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const k = T.MathUtils.smoothstep(pos.getY(i), -2, -0.78);
  pos.setXYZ(
    i,
    pos.getX(i) * (0.19 + 0.81 * k),
    Math.max(-1.93, pos.getY(i)),
    pos.getZ(i) * (0.48 + 0.52 * k),
  );
}
const V = T.Vector3,
  up = new V(0, 1, 0),
  shade = softShadow();
const fabric = await images.loadAsync("art/twill.jpg");
fabric.wrapS = fabric.wrapT = T.RepeatWrapping;
fabric.repeat.set(1.6, 1);
fabric.colorSpace = T.SRGBColorSpace;
const noise = new Uint8Array(256 * 256);
for (let i = 0; i < noise.length; i++) noise[i] = 145 + Math.random() * 100;
const weave = new T.DataTexture(noise, 256, 256, T.RedFormat);
weave.wrapS = weave.wrapT = T.RepeatWrapping;
weave.needsUpdate = true;
function cloth(color: number) {
  return new T.MeshStandardMaterial({
    color,
    map: fabric,
    bumpMap: weave,
    bumpScale: 0.0018,
    roughness: 0.91,
  });
}
const black = cloth(0x171a1b),
  denim = cloth(0x31363a);
const metal = new T.MeshStandardMaterial({
    ...steel,
    color: 0x353636,
    roughness: 0.69,
  }),
  edge = new T.MeshStandardMaterial({ ...steel, color: 0x646566 });
const lens = new T.MeshStandardMaterial({
  color: 0x171a1c,
  roughness: 0.17,
  metalness: 0.74,
  envMapIntensity: 1.5,
});
function add(g: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
function mesh(
  g: T.Object3D,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  g.add(o);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const ball = new T.SphereGeometry(0.5, 24, 15);
function oval(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const o = mesh(g, ball, m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function block(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.004,
) {
  return mesh(g, new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z);
}
// Profiles are elliptical fabric cross sections. Small diagonal creases vary around the seam.
function garment(
  parent: T.Object3D,
  mat: T.Material,
  rows: number[][],
  depth = 1,
) {
  const geo = new T.LatheGeometry(
    rows.map(([h, r]) => new T.Vector2(r, h)),
    24,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(p.getX(i), p.getZ(i));
    const r =
      1 + 0.025 * Math.cos(a * 5 + y * 20) + 0.021 * Math.sin(9 * a - y * 7);
    p.setXYZ(
      i,
      p.getX(i) * r,
      y + 0.006 * Math.sin(3 * a + y * 15),
      p.getZ(i) * depth * r,
    );
  }
  geo.computeVertexNormals();
  return mesh(parent, geo, mat);
}
function batch(parent: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  for (const piece of [...parent.children]) {
    if (
      !(piece instanceof T.Mesh) ||
      piece.material.transparent ||
      piece.material.isMeshBasicMaterial
    )
      continue;
    piece.updateMatrix();
    const geo = piece.geometry.index
      ? piece.geometry.toNonIndexed()
      : piece.geometry.clone();
    geo.applyMatrix4(piece.matrix);
    const arr = buckets.get(piece.material) ?? [];
    arr.push(geo);
    buckets.set(piece.material, arr);
    parent.remove(piece);
  }
  for (const [material, geos] of buckets)
    mesh(parent, mergeGeometries(geos), material);
}
// Artwork profiles in local model coordinates. Share meshes across all actors.
const shapes = [
  [
    [-0.2, 0.04],
    [0.24, 0.04],
    [0.31, 0.015],
    [0.31, -0.021],
    [0.16, -0.047],
    [0.14, -0.165],
    [0.09, -0.165],
    [0.085, -0.04],
    [-0.12, -0.04],
    [-0.2, -0.069],
  ],
  [
    [-0.32, 0.026],
    [-0.17, 0.025],
    [-0.13, 0.058],
    [0.19, 0.058],
    [0.24, 0.037],
    [0.39, 0.037],
    [0.39, -0.027],
    [0.14, -0.04],
    [0.16, -0.15],
    [0.093, -0.15],
    [0.064, -0.04],
    [-0.17, -0.026],
    [-0.32, -0.085],
  ],
  [
    [-0.32, -0.015],
    [-0.12, 0.045],
    [0.57, 0.045],
    [0.57, -0.016],
    [0.32, -0.02],
    [0.29, -0.064],
    [0.16, -0.064],
    [0.12, -0.027],
    [-0.095, -0.027],
    [-0.32, -0.11],
  ],
  [
    [-0.35, 0.019],
    [-0.23, 0.045],
    [0.19, 0.045],
    [0.32, 0.024],
    [0.66, 0.024],
    [0.66, -0.007],
    [0.39, -0.007],
    [0.32, -0.039],
    [0.113, -0.039],
    [0.113, -0.098],
    [0.046, -0.098],
    [0.046, -0.035],
    [-0.15, -0.027],
    [-0.35, -0.078],
  ],
  [
    [-0.33, 0.045],
    [-0.09, 0.045],
    [-0.03, 0.076],
    [0.28, 0.076],
    [0.36, 0.044],
    [0.53, 0.022],
    [0.53, -0.021],
    [0.21, -0.048],
    [0.21, -0.175],
    [0.038, -0.175],
    [0.038, -0.048],
    [-0.21, -0.039],
    [-0.33, -0.095],
  ],
  [
    [-0.29, 0.038],
    [-0.07, 0.057],
    [0.25, 0.057],
    [0.37, 0.019],
    [0.37, -0.037],
    [0.2, -0.066],
    [0.09, -0.058],
    [0.02, -0.029],
    [-0.13, -0.029],
    [-0.16, -0.135],
    [-0.22, -0.135],
    [-0.24, -0.056],
    [-0.29, -0.058],
  ],
  [
    [-0.115, 0.044],
    [0.109, 0.044],
    [0.109, -0.009],
    [0.024, -0.029],
    [-0.118, -0.029],
  ],
  [
    [-0.127, 0.061],
    [0.125, 0.061],
    [0.165, 0.036],
    [0.165, -0.026],
    [0.025, -0.044],
    [-0.115, -0.029],
  ],
];
const styles: Record<WeaponId, number> = {
  smg: 0,
  auto: 1,
  scatter: 2,
  falcon: 3,
  tide: 4,
  trident: 5,
  shade: 6,
  onyx: 7,
};
const templates = new Map<number, T.Group>();
export function showcase(id: WeaponId) {
  return art(styles[id]);
}
const enamel = new T.MeshStandardMaterial({
  color: 0x222c32,
  metalness: 0.59,
  roughness: 0.34,
});
const brushed = new T.MeshStandardMaterial({
  color: 0x889195,
  metalness: 0.78,
  roughness: 0.3,
});
function art(style: number) {
  const cached = templates.get(style);
  if (cached) return cached.clone();
  const g = new T.Group(),
    path = new T.Shape();
  const w = C.royale.classes.find((w) => styles[w.id] === style)!,
    compact = w.slot === "sidearm";
  shapes[style].forEach(([z, y], i) =>
    i ? path.lineTo(-z, y) : path.moveTo(-z, y),
  );
  path.closePath();
  const width = style === 4 ? 0.091 : compact ? 0.037 : 0.059;
  const geo = new T.ExtrudeGeometry(path, {
    depth: width,
    bevelSegments: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  geo.translate(0, 0, -width / 2).rotateY(Math.PI / 2);
  const coords = geo.attributes.uv,
    verts = geo.attributes.position;
  for (let i = 0; i < coords.count; i++)
    coords.setXY(
      i,
      verts.getZ(i) * 2.1,
      verts.getY(i) * 2.1 + verts.getX(i) * 1.45,
    );
  const shell = new T.MeshStandardMaterial({
    map: satin(),
    metalness: 0.52,
    bumpMap: weave,
    bumpScale: 0.00024,
    color: [
      0x557681, 0x736f64, 0x9a5947, 0x627c9a, 0x9f905e, 0x43847b, 0x4d7079,
      0x413a43,
    ][style],
    roughness: 0.39,
  });
  mesh(g, geo, shell, 0, 0, 0);
  const trim = new T.MeshStandardMaterial({
    color: w.color,
    metalness: 0.5,
    roughness: 0.38,
  });
  block(g, black, 0, -0.067, -0.071, 0.046, 0.129, 0.06, 0.009).rotation.x =
    0.24;
  const top = [0.04, 0.058, 0.045, 0.045, 0.076, 0.057, 0.044, 0.061][style];
  if (style === 3) {
    block(g, metal, 0, 0.085, -0.003, 0.056, 0.061, 0.247, 0.027);
    block(g, lens, 0, 0.085, -0.131, 0.048, 0.046, 0.009);
  }
  if (style === 5) {
    block(g, black, 0, 0.092, 0.012, 0.049, 0.018, 0.192);
    for (const z of [-0.065, 0.084])
      block(g, metal, 0, 0.072, z, 0.043, 0.04, 0.021);
  }
  if (style === 1 || style === 0)
    block(g, edge, 0, 0.073, 0.008, 0.049, 0.049, 0.07);
  if (style === 4)
    block(g, black, 0, -0.111, 0.127, 0.127, 0.143, 0.148, 0.024);
  if (style === 2) block(g, black, 0, -0.031, 0.227, 0.083, 0.072, 0.16, 0.024);
  if (style === 1 || style === 5)
    block(g, metal, 0, 0.01, 0.42, 0.032, 0.032, 0.15);
  const end = [0.31, 0.495, 0.57, 0.66, 0.53, 0.495, 0.109, 0.165][style];
  block(
    g,
    black,
    0,
    0.011,
    end + 0.002,
    compact ? 0.038 : 0.043,
    compact ? 0.027 : 0.042,
    0.009,
  );
  block(g, edge, 0, 0.011, end + 0.008, 0.021, 0.021, 0.004);
  if (!compact) {
    for (const sign of [-1, 1])
      for (let j = 0; j < 3; j++)
        block(
          g,
          trim,
          sign * (width / 2 + 0.006),
          0.006,
          -0.106 - j * 0.012,
          0.004,
          0.021,
          0.004,
        ).rotation.x = 0.31;
  }
  for (const sign of [-1, 1]) {
    block(
      g,
      trim,
      sign * (width / 2 + 0.005),
      top - 0.019,
      -0.04,
      0.004,
      0.012,
      compact ? 0.062 : 0.116,
    );
    for (let i = 0; i < (compact ? 4 : 7); i++)
      block(
        g,
        black,
        sign * (width / 2 + 0.005),
        0.005,
        compact ? -0.092 + i * 0.011 : 0.145 + i * 0.017,
        0.006,
        0.027,
        0.008,
      ).rotation.x = -0.22;
  }
  const text = [
    "SURGE",
    "RELAY",
    "EMBER",
    "FALCON",
    "RIPTIDE",
    "TRIDENT",
    "SHADE",
    "ONYX",
  ][style];
  const panel = new T.MeshStandardMaterial({
    map: livery(w.id, text, "#" + w.color.toString(16).padStart(6, "0"), style),
    roughness: 0.42,
    metalness: 0.34,
  });
  const pw = compact ? 0.128 : 0.206,
    ph = pw * 0.25,
    center = compact ? 0.016 : 0.006;
  for (const sign of [-1, 1]) {
    const side = sign * (width / 2 + 0.008);
    block(g, enamel, side, 0.002, center, 0.008, ph + 0.014, pw + 0.009, 0.003);
    const label = mesh(
      g,
      new T.PlaneGeometry(pw, ph),
      panel,
      side + sign * 0.0043,
      0.002,
      center,
    );
    label.rotation.y = (sign * Math.PI) / 2;
    for (const c of [-1, 1])
      for (const r of [-1, 1]) {
        const stud = mesh(
          g,
          new T.CylinderGeometry(0.003, 0.003, 0.003, 6),
          brushed,
          side + sign * 0.005,
          0.002 + c * (ph * 0.5 + 0.001),
          center + r * (pw * 0.5 - 0.004),
        );
        stud.rotation.z = Math.PI / 2;
      }
    if (!compact) {
      const size = [0.16, 0.22, 0.37, 0.19, 0.28, 0.184][style];
      block(
        g,
        enamel,
        side,
        -0.003,
        0.123 + size / 2,
        0.009,
        0.044,
        size,
        0.004,
      );
      for (let j = 0; j < 8; j++) {
        const z = 0.131 + (j * size) / 8;
        block(
          g,
          j === style ? trim : metal,
          side + sign * 0.005,
          -0.003,
          z,
          0.004,
          0.033,
          size * 0.064,
        ).rotation.x = style % 2 ? 0.3 : -0.3;
      }
      block(
        g,
        brushed,
        side + sign * 0.006,
        0.017,
        0.122 + size / 2,
        0.003,
        0.002,
        size,
      );
    }
    for (let j = 0; j < 6; j++)
      block(
        g,
        metal,
        sign * 0.023,
        -0.066 - j * 0.01,
        -0.072 - j * 0.0025,
        0.004,
        0.004,
        0.04,
      ).rotation.x = 0.25;
  }
  if (!compact) {
    for (let i = 0; i < 7; i++)
      block(
        g,
        enamel,
        0,
        top + 0.003,
        0.076 + i * 0.018,
        0.059,
        0.009,
        0.012,
        0.002,
      );
    for (const z of [-0.082, -0.016, 0.061])
      block(g, brushed, 0, top + 0.002, z, 0.044, 0.003, 0.003);
  } else {
    block(g, enamel, 0, top + 0.001, 0.013, 0.035, 0.005, 0.129);
    for (let j = 0; j < 5; j++)
      block(
        g,
        brushed,
        0,
        top + 0.004,
        -0.038 + j * 0.009,
        0.024,
        0.002,
        0.002,
      );
  }
  for (const sign of [-1, 1]) {
    const x = sign * (width * 0.5 + 0.005);
    if (!compact) {
      const rear = [-0.155, -0.24, -0.236, -0.237, -0.238, -0.227][style];
      block(
        g,
        enamel,
        x,
        -0.008,
        rear,
        0.006,
        0.024,
        style === 0 ? 0.058 : 0.121,
        0.002,
      );
      block(
        g,
        trim,
        x + sign * 0.004,
        -0.006,
        rear,
        0.003,
        0.004,
        style === 0 ? 0.032 : 0.086,
      );
      for (let j = 0; j < 3; j++)
        block(
          g,
          edge,
          x + sign * 0.005,
          -0.014,
          rear + 0.013 * j,
          0.002,
          0.002,
          0.009,
        );
      if (style === 1 || style === 3 || style === 5 || style === 0) {
        const z = [0.116, 0.102, 0, 0.078, 0, -0.19][style];
        for (let j = 0; j < 3; j++)
          block(g, enamel, x, -0.066 - j * 0.009, z, 0.005, 0.004, 0.039);
      }
      if (style === 4) {
        block(g, metal, sign * 0.065, -0.11, 0.127, 0.006, 0.1, 0.105, 0.003);
        for (let j = 0; j < 4; j++)
          block(
            g,
            edge,
            sign * 0.07,
            -0.11,
            0.096 + j * 0.02,
            0.004,
            0.073,
            0.007,
          );
      }
      if (style === 3)
        for (const z of [-0.081, 0.075])
          block(g, enamel, sign * 0.029, 0.087, z, 0.01, 0.053, 0.019, 0.003);
      if (style === 2)
        for (let j = 0; j < 6; j++)
          block(
            g,
            metal,
            sign * 0.042,
            -0.043,
            0.169 + j * 0.021,
            0.003,
            0.022,
            0.007,
          );
    } else {
      for (let j = 0; j < 4; j++)
        block(
          g,
          metal,
          sign * 0.023,
          top - 0.015,
          -0.102 + j * 0.009,
          0.006,
          0.023,
          0.004,
        ).rotation.x = -0.19;
    }
  }
  batch(g);
  templates.set(style, g);
  return g.clone();
}
export function person(parent: T.Object3D, id: number) {
  const root = add(parent),
    figure = add(root),
    body = add(figure),
    head = add(body, 0, 0.503, 0.031);
  const uniform = cloth(
    [0x455e6f, 0x557f96, 0x616964, 0x993e32, 0x6b5047, 0xb56742][id],
  );
  const proxy = add(root);
  proxy.visible = false;
  const simple = (
    parent: T.Group,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const part = mesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z);
    part.castShadow = false;
    return part;
  };
  simple(proxy, uniform, 0, 1.14, 0, 0.43, 0.61, 0.29);
  simple(proxy, black, 0, 1.24, -0.17, 0.32, 0.38, 0.12);
  simple(proxy, denim, 0, 1.59, 0.02, 0.224, 0.258, 0.224);
  simple(proxy, black, 0, 1.703, 0.04, 0.252, 0.087, 0.28);
  simple(proxy, metal, -0.062, 1.33, 0.35, 0.069, 0.088, 0.67);
  const legs = [-1, 1].map((sign) => {
    simple(
      proxy,
      uniform,
      sign * 0.23,
      1.25,
      0.14,
      0.115,
      0.27,
      0.325,
    ).rotation.x = -0.28;
    const leg = add(proxy, sign * 0.106, 0.87, 0);
    simple(leg, denim, 0, -0.415, 0, 0.149, 0.83, 0.17);
    return leg;
  });
  batch(proxy);
  root.userData.far = (enabled: boolean, t = 0, moving = false) => {
    figure.visible = !enabled;
    proxy.visible = enabled;
    if (enabled) {
      legs[0].rotation.x = moving ? Math.sin(t * 12 + id) * 0.4 : 0;
      legs[1].rotation.x = -legs[0].rotation.x;
    }
  };
  root.userData.portraitAnchor = (p: T.Vector3) =>
    head.localToWorld(p.set(0, 0.014, 0));
  const patch = cloth(id < 3 ? 0x239bc3 : 0xdb4834);
  const skinMat = new T.MeshStandardMaterial({
    map: complexion(skin, id),
    normalMap: normal,
    normalScale: new T.Vector2(0.67, 0.67),
    color: [0xffe2cd, 0xb88b74, 0xffdbc2, 0xdeab89, 0xb47c5c, 0xf5cab0][id],
    roughness: 0.6,
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.22, 0.83), shade);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.036;
  root.add(shadow);
  const shaped = face.clone(),
    points = shaped.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const jaw = Math.exp(-((y - 0.27) ** 2) * 1.9);
    points.setXYZ(
      i,
      x * (1 + jaw * [0.074, -0.04, 0.1, 0.02, -0.065, 0.036][id]),
      y + jaw * [0, -0.057, 0.084, -0.09, 0.06, -0.028][id],
      z,
    );
  }
  shaped.computeVertexNormals();
  const eyelids = eyes(head, id);
  const skull = mesh(head, shaped, skinMat);
  skull.scale.set(0.054 + (id % 3) * 0.00048, 0.055, 0.054);
  const hair = cloth(id % 2 ? 0x241914 : 0x181514);
  oval(head, hair, 0, 0.103, -0.028, 0.175, 0.203, 0.18);
  const hat = add(head, 0, 0.138, 0.009);
  const cropped = id === 2 || id === 5;
  if (cropped) {
    const locks = new T.MeshStandardMaterial({
      color: id === 2 ? 0x322824 : 0x211815,
      roughness: 0.81,
      bumpMap: weave,
      bumpScale: 0.002,
    });
    garment(
      hat,
      locks,
      [
        [-0.032, 0.085],
        [-0.011, 0.096],
        [0.034, 0.096],
        [0.071, 0.079],
        [0.091, 0.05],
        [0.098, 0],
      ],
      1.25,
    );
    for (let i = 0; i < 27; i++) {
      const a = (i - 13) / 13,
        x = a * 0.077;
      const tuft = mesh(
        hat,
        new T.SphereGeometry(1, 9, 6),
        i % 6 === 1 ? hair : locks,
        x,
        0.044 - 0.017 * a * a,
        0.038 - 0.022 * a * a,
      );
      tuft.scale.set(
        0.017,
        0.041 * (1 - 0.3 * a * a),
        0.084 * (1 - 0.4 * a * a),
      );
      tuft.rotation.set(
        id === 2 ? 0.26 : 0.55,
        id === 2 ? 0.04 : -0.31,
        0.08 * a,
      );
    }
  } else if (id % 3 !== 1) {
    garment(
      hat,
      black,
      [
        [-0.014, 0.096],
        [0.01, 0.098],
        [0.042, 0.093],
        [0.069, 0.073],
        [0.087, 0.046],
        [0.093, 0],
      ],
      1.29,
    );
    garment(
      hat,
      denim,
      [
        [-0.015, 0.097],
        [0.001, 0.099],
      ],
      1.3,
    );
    block(hat, denim, 0, 0.002, -0.124, 0.063, 0.016, 0.009);

    oval(hat, black, 0, -0.003, 0.114, 0.193, 0.014, 0.165).rotation.x = 0.095;
    oval(hat, uniform, 0, 0.095, 0, 0.016, 0.008, 0.016);
    block(hat, uniform, 0, 0.022, 0.125, 0.048, 0.029, 0.006);
  } else {
    garment(
      hat,
      denim,
      [
        [-0.02, 0.089],
        [0, 0.095],
        [0.052, 0.085],
        [0.087, 0.054],
        [0.1, 0],
      ],
      1.27,
    );
    garment(
      hat,
      black,
      [
        [-0.023, 0.093],
        [0.012, 0.097],
        [0.018, 0.086],
      ],
      1.26,
    );
  }
  if (id === 2 || id === 4) {
    for (const s of [-1, 1]) {
      const glass = block(
        head,
        lens,
        s * 0.039,
        0.093,
        0.115,
        0.073,
        0.041,
        0.021,
        0.012,
      );
      glass.rotation.y = s * 0.34;
      block(
        head,
        black,
        s * 0.08,
        0.098,
        0.065,
        0.006,
        0.009,
        0.104,
      ).rotation.y = -0.13 * s;
    }
    block(head, black, 0, 0.104, 0.126, 0.025, 0.006, 0.009);
  }
  if (!cropped && id % 3 !== 1)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 19; i++) {
        const a = 0.17 + i * 0.069;
        block(
          hat,
          denim,
          sign * 0.082 * Math.sin(a),
          0.0002,
          0.115 + 0.068 * Math.cos(a),
          0.004,
          0.0016,
          0.0015,
        ).rotation.y = a * sign;
      }
    }
  const badge = new T.MeshStandardMaterial({
    map: insignia("TR–0" + (id + 1), id < 3 ? "#59def5" : "#ff814a"),
    roughness: 0.78,
  });
  if (!cropped && id % 3 !== 1) {
    block(hat, black, 0, 0.023, 0.125, 0.068, 0.031, 0.009);
    mesh(hat, new T.PlaneGeometry(0.063, 0.021), badge, 0, 0.023, 0.13);
    for (const sign of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const a = 0.3 + j * 0.15;
        block(
          hat,
          denim,
          0.096 * sign * Math.sin(a),
          0.003,
          0.128 * Math.cos(a),
          0.008,
          0.002,
          0.003,
        ).rotation.y = a * sign;
      }
  }
  for (const side of [-1, 1]) {
    oval(head, black, side * 0.088, 0.063, -0.008, 0.036, 0.086, 0.069);
    oval(head, enamel, side * 0.103, 0.063, -0.008, 0.026, 0.065, 0.055);
    oval(head, patch, side * 0.115, 0.064, -0.009, 0.004, 0.033, 0.028);
    block(
      head,
      metal,
      side * 0.095,
      0.109,
      -0.016,
      0.009,
      0.046,
      0.014,
    ).rotation.z = 0.16 * side;
  }
  block(head, black, -0.092, 0.041, 0.043, 0.005, 0.006, 0.106).rotation.x =
    0.34;
  block(head, metal, -0.071, 0.022, 0.102, 0.05, 0.005, 0.006).rotation.y =
    -0.32;
  oval(head, black, -0.046, 0.022, 0.111, 0.028, 0.015, 0.015);

  garment(
    body,
    uniform,
    [
      [-0.091, 0],
      [-0.086, 0.202],
      [-0.068, 0.211],
      [-0.061, 0.206],
      [-0.04, 0.209],
      [-0.022, 0.2],
      [-0.014, 0.193],
      [0.012, 0.189],
      [0.025, 0.18],
      [0.042, 0.195],
      [0.064, 0.18],
      [0.104, 0.184],
      [0.13, 0.18],
      [0.155, 0.199],
      [0.245, 0.207],
      [0.28, 0.212],
      [0.358, 0.218],
      [0.388, 0.212],
      [0.414, 0.164],
      [0.438, 0.11],
      [0.44, 0],
    ],
    0.682,
  );
  garment(
    body,
    black,
    [
      [0.378, 0.112],
      [0.437, 0.13],
      [0.47, 0.11],
      [0.475, 0.074],
    ],
    0.94,
  );
  oval(body, uniform, 0, 0.365, -0.116, 0.312, 0.161, 0.146);
  oval(body, denim, 0, -0.064, 0, 0.374, 0.182, 0.223);
  garment(
    body,
    denim,
    [
      [-0.091, 0.205],
      [-0.084, 0.206],
      [-0.068, 0.21],
    ],
    0.695,
  );
  block(body, black, 0, -0.028, 0.138, 0.013, 0.086, 0.011);
  for (const s of [-1, 1]) {
    oval(body, uniform, 0.17 * s, 0.345, 0.002, 0.154, 0.156, 0.186);
    block(
      body,
      patch,
      s * 0.092,
      0.277,
      0.146,
      0.089,
      0.021,
      0.008,
    ).rotation.y = s * 0.36;
  }
  oval(body, black, 0, 0.406, -0.14, 0.227, 0.071, 0.083);
  block(body, black, 0, 0.207, 0.144, 0.012, 0.383, 0.014);
  block(body, metal, 0, 0.367, 0.156, 0.014, 0.038, 0.01);
  for (const s of [-1, 1]) {
    block(
      body,
      uniform,
      s * 0.101,
      0.268,
      0.121,
      0.129,
      0.118,
      0.022,
      0.013,
    ).rotation.y = s * 0.33;
    block(body, black, s * 0.101, 0.311, 0.133, 0.134, 0.017, 0.01).rotation.y =
      s * 0.33;
    block(
      body,
      black,
      s * 0.132,
      0.264,
      -0.1,
      0.044,
      0.336,
      0.032,
      0.013,
    ).rotation.z = s * 0.139;
  }
  // Small radio pack and jacket webbing.
  block(body, denim, 0, 0.193, -0.13, 0.235, 0.25, 0.111, 0.034);
  block(body, black, 0, 0.177, -0.186, 0.214, 0.113, 0.042, 0.019);
  block(body, patch, 0, 0.264, -0.19, 0.15, 0.026, 0.011);
  for (let i = 0; i < 3; i++)
    block(body, denim, 0, 0.137 + 0.032 * i, -0.21, 0.182, 0.015, 0.009);
  for (const s of [-1, 1]) {
    block(
      body,
      black,
      s * 0.156,
      0.267,
      0.095,
      0.038,
      0.334,
      0.045,
      0.01,
    ).rotation.z = -s * 0.073;
    block(body, denim, s * 0.155, 0.219, 0.121, 0.045, 0.043, 0.022);
    block(body, black, s * 0.102, 0.118, 0.12, 0.091, 0.016, 0.014).rotation.z =
      s * 0.76;
  }
  mesh(
    body,
    new T.PlaneGeometry(0.115, 0.037),
    badge,
    -0.082,
    0.286,
    0.158,
  ).rotation.y = -0.24;
  const rear = mesh(
    body,
    new T.PlaneGeometry(0.145, 0.045),
    badge,
    0,
    0.254,
    -0.199,
  );
  rear.rotation.y = Math.PI;
  for (const side of [-1, 1]) {
    block(
      body,
      enamel,
      side * 0.147,
      0.232,
      0.14,
      0.042,
      0.065,
      0.019,
      0.006,
    ).rotation.z = -0.09 * side;
    for (const yy of [0.213, 0.249])
      block(body, brushed, side * 0.147, yy, 0.152, 0.034, 0.004, 0.004);
    block(body, denim, side * 0.145, 0.11, 0.118, 0.076, 0.117, 0.067, 0.013);
    block(body, black, side * 0.145, 0.131, 0.153, 0.073, 0.043, 0.016, 0.006);
    block(body, metal, side * 0.145, 0.122, 0.165, 0.016, 0.017, 0.006);
    for (let i = 0; i < 9; i++)
      block(
        body,
        edge,
        side * 0.009,
        0.074 + i * 0.021,
        0.155,
        0.009,
        0.004,
        0.005,
      );
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      block(
        body,
        edge,
        side * (0.141 + 0.002 * j),
        0.135 + j * 0.016,
        0.12,
        0.002,
        0.009,
        0.002,
      );
      block(
        body,
        edge,
        side * 0.091,
        0.14 + j * 0.005,
        -0.216,
        0.002,
        0.003,
        0.002,
      );
    }
    for (const y of [0.079, 0.177, 0.281]) {
      block(body, black, side * 0.132, y, -0.198, 0.059, 0.013, 0.007);
      block(body, denim, side * 0.132, y, -0.202, 0.031, 0.009, 0.004);
    }
  }
  const held = add(body);
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      map: flareMap(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  held.add(flare);
  flare.position.y = 0.014;
  root.userData.flashPosition = (p: T.Vector3) => flare.getWorldPosition(p);
  flare.visible = false;
  let style = -1,
    weightShift = 0,
    prop: T.Group;
  root.userData.variant = (kind: WeaponId) => {
    const next = styles[kind];
    if (style === next) return;
    if (prop) held.remove(prop);
    style = next;
    prop = art(style);
    held.add(prop);
    flare.position.z = [0.33, 0.515, 0.59, 0.68, 0.55, 0.515, 0.128, 0.184][
      style
    ];
  };
  root.userData.variant("auto");
  for (const s of [-1, 1]) {
    block(body, black, s * 0.102, 0.216, -0.137, 0.072, 0.11, 0.042, 0.013);
    block(body, patch, s * 0.102, 0.244, -0.16, 0.064, 0.016, 0.007);
  }
  const blade = add(body);
  const silver = new T.MeshStandardMaterial({
    color: 0xc7d3db,
    metalness: 0.54,
    roughness: 0.29,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xc89442,
    metalness: 0.41,
  });
  block(blade, black, 0, 0, 0, 0.037, 0.038, 0.255);
  for (let i = 0; i < 9; i++)
    block(blade, brass, 0, 0, -0.11 + 0.025 * i, 0.039, 0.039, 0.005);
  oval(blade, brass, 0, 0, 0.134, 0.119, 0.105, 0.019);
  for (let i = 0; i < 12; i++) {
    const z = i * 0.065;
    block(
      blade,
      silver,
      0,
      z * z * 0.1,
      0.167 + z,
      0.016,
      0.044 - i * 0.0018,
      0.069,
    ).rotation.x = -z * 0.2;
    block(
      blade,
      edge,
      0,
      z * z * 0.1 + 0.012,
      0.167 + z,
      0.017,
      0.012,
      0.069,
    ).rotation.x = -z * 0.2;
  }
  batch(blade);
  blade.visible = false;
  const rig = motion.scene.clone(),
    mixer = new T.AnimationMixer(rig);
  const actions = motion.animations.map((clip) =>
    mixer.clipAction(clip).play(),
  );
  const bone = (name: string) => rig.getObjectByName("mixamorig" + name)!;
  const point = (b: T.Object3D) => {
    const v = new V().setFromMatrixPosition(b.matrixWorld);
    v.x *= -1;
    v.z *= -1;
    return v;
  };
  const hips = bone("Hips"),
    neck = bone("Neck");
  const limbs = [-1, 1].map((s) => {
    const side = s === 1 ? "Left" : "Right";
    const thigh = add(figure),
      shin = add(figure),
      foot = add(figure),
      upper = add(body),
      lower = add(body);
    garment(
      thigh,
      denim,
      [
        [-0.08, 0],
        [-0.042, 0.107],
        [0.067, 0.114],
        [0.163, 0.105],
        [0.235, 0.099],
        [0.301, 0.09],
        [0.34, 0.096],
        [0.365, 0.083],
        [0.431, 0.088],
        [0.459, 0],
      ],
      0.971,
    );
    block(thigh, denim, 0.091 * s, 0.192, 0, 0.043, 0.147, 0.141, 0.024);
    block(thigh, black, 0.102 * s, 0.131, 0, 0.021, 0.022, 0.152);
    garment(shin, denim, [
      [-0.074, 0],
      [-0.048, 0.079],
      [0.023, 0.086],
      [0.05, 0.077],
      [0.099, 0.09],
      [0.198, 0.077],
      [0.226, 0.069],
      [0.244, 0.077],
      [0.302, 0.066],
      [0.321, 0.075],
      [0.374, 0.067],
      [0.405, 0.076],
      [0.42, 0.064],
      [0.43, 0],
    ]);
    oval(foot, black, 0, -0.06, 0.046, 0.121, 0.094, 0.248);
    oval(foot, black, 0, 0.005, -0.003, 0.113, 0.148, 0.136);
    block(foot, denim, 0, -0.074, -0.052, 0.101, 0.046, 0.049, 0.011);
    block(foot, black, 0, -0.023, -0.002, 0.118, 0.11, 0.142, 0.036);
    for (let n = 0; n < 3; n++)
      block(
        foot,
        denim,
        0,
        -0.006 - n * 0.008,
        0.053 + n * 0.018,
        0.085,
        0.009,
        0.011,
      ).rotation.x = 0.23;
    block(foot, denim, 0, -0.095, 0.048, 0.126, 0.029, 0.249, 0.012);
    garment(upper, uniform, [
      [-0.09, 0],
      [-0.073, 0.054],
      [-0.043, 0.086],
      [0.047, 0.098],
      [0.1, 0.093],
      [0.15, 0.082],
      [0.185, 0.089],
      [0.217, 0.079],
      [0.268, 0.074],
      [0.298, 0],
    ]);
    garment(upper, patch, [
      [0.087, 0.101],
      [0.125, 0.096],
    ]);
    garment(lower, uniform, [
      [-0.076, 0],
      [-0.041, 0.078],
      [0.018, 0.083],
      [0.049, 0.074],
      [0.082, 0.079],
      [0.146, 0.067],
      [0.178, 0.073],
      [0.198, 0.061],
      [0.232, 0.059],
      [0.248, 0],
    ]);
    garment(lower, black, [
      [0.191, 0.064],
      [0.238, 0.062],
    ]);
    const hand = add(body);
    oval(hand, black, 0, 0, 0, 0.083, 0.092, 0.114);
    for (let j = 0; j < 4; j++)
      block(
        hand,
        denim,
        s * 0.024,
        0.032,
        -0.033 + j * 0.022,
        0.062,
        0.053,
        0.021,
        0.009,
      );

    for (const [name, part] of Object.entries({
      thigh,
      shin,
      foot,
      hand,
      upper,
      lower,
    })) {
      part.name = side + name;
      batch(part);
    }
    return {
      s,
      previous: new V(),
      thigh,
      shin,
      foot,
      upper,
      lower,
      hand,
      hip: bone(side + "UpLeg"),
      knee: bone(side + "Leg"),
      ankle: bone(side + "Foot"),
      toe: bone(side + "ToeBase"),
    };
  });
  const connect = (part: T.Group, a: T.Vector3, b: T.Vector3, len: number) => {
    part.position.copy(a);
    const v = b.clone().sub(a);
    part.scale.set(
      len < 0.3 ? 0.762 : 0.84,
      v.length() / len,
      len < 0.3 ? 0.762 : 0.84,
    );
    // Keep the outside seam stable even with the limb pointing straight down.
    const y = v.normalize();
    const x = new V(1, 0, 0).addScaledVector(y, -y.x).normalize();
    if (x.lengthSq() < 0.01) x.set(0, 0, 1);
    part.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(x, y, new V().crossVectors(x, y)),
    );
  };
  batch(body);
  batch(head);
  batch(hat);
  let flashTime = 0;
  let phase = id * 0.85,
    run = 0,
    impact = 0,
    kick = 0,
    focus = 0,
    fall = 0;
  root.userData.dynamic = true;
  actions.forEach((a) => (a.time = id * 0.117));
  root.userData.hit = () => (impact = 1);
  root.userData.burst = (reduce: boolean) => {
    kick = reduce ? 0.24 : 1;
    flashTime = reduce ? 0 : C.fx.flash;
    flare.material.rotation = phase * 8;
    flare.visible = !reduce;
  };
  let change = 0,
    guard = 0,
    swordWeight = 0,
    airborneBlend = 0,
    ready = false;
  let cycle = id * 0.17,
    localX = 0,
    localZ = 1,
    effort = 0,
    landing = 0,
    turnLean = 0;
  root.userData.resetGait = () => {
    run = effort = landing = turnLean = impact = kick = focus = fall = 0;
    weightShift = root.userData.lean = root.userData.draw = 0;
    flashTime = 0;
    flare.visible = false;
    ready = false;
    change = guard = swordWeight = airborneBlend = 0;
    cycle = id * 0.17;
    localX = 0;
    localZ = 1;
  };

  let mode = "gun",
    swing = 0,
    limb = 1,
    lift = 0;
  root.userData.pose = (gear: string, progress = 0, arm = 1, height = 0) => {
    if (mode !== gear && ready) {
      change = 1;
      for (const l of limbs) l.previous.copy(l.hand.position);
    }
    mode = gear;
    swing = progress;
    limb = arm;
    lift = height;
    held.visible = gear === "gun";
    blade.visible = gear === "sword";
    shadow.position.y = 0.036 - height;
  };
  body.scale.set(1, 1.065, 0.96);
  head.scale.set(1, 0.946, 1);

  root.userData.stride = (
    distance: number,
    dt: number,
    aim = 0,
    angle = 0,
    down = false,
    _back = false,
    loading = 0,
    dx = 0,
    dz = 0,
    compression = 0,
    steer = 0,
    cover = 0,
  ) => {
    phase += dt;
    const blink = (phase + id * 0.41) % 3.83;
    eyelids.scale.y = down
      ? 0.015
      : 1 - 0.98 * Math.max(0, 1 - Math.abs(blink - 0.096) / 0.079);
    // Use distance, not clock time, to phase steps. The stance foot travels
    // opposite the local velocity, including during lateral and reverse motion.
    const yaw = root.rotation.y,
      speed = distance / Math.max(0.0001, dt);
    const damp = T.MathUtils.damp;
    if (distance > 0.0001) {
      localX = damp(
        localX,
        (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / distance,
        23,
        dt,
      );
      localZ = damp(
        localZ,
        (dz * Math.cos(yaw) + dx * Math.sin(yaw)) / distance,
        23,
        dt,
      );
    }
    run = damp(run, Math.min(1, speed / 4.7), speed > 1 ? 15 : 22, dt);
    effort = damp(effort, Math.min(1, speed / 1.1), speed > 0.1 ? 22 : 19, dt);
    landing = damp(landing, compression, 21, dt);
    turnLean = damp(turnLean, steer, 15, dt);
    const smooth = T.MathUtils.smoothstep,
      mix = T.MathUtils.lerp;
    const fast = smooth(run, 0.38, 1) * (1 - 0.55 * smooth(-localZ, 0, 1));
    const lateral = Math.abs(localX);
    const stride = mix(1.79, 3.14, fast) * (1 - 0.16 * lateral);
    const last = cycle;
    if (lift < 0.04)
      cycle = (cycle + 1 + ((localZ < -0.35 ? -1 : 1) * distance) / stride) % 1;
    const rhythm = cycle * 2 * Math.PI;
    const contact = (t: number) => Math.floor((t + 0.21 - 0.12 * fast) * 2) % 2;
    root.userData.step =
      distance > 0.001 && lift < 0.04 && contact(last) !== contact(cycle);
    focus = damp(focus, mode === "gun" ? aim : 0, 16, dt);
    fall = down ? Math.min(1, fall + dt * 1.56) : 0;
    const buckle = smooth(fall, 0, 0.64),
      roll = smooth(fall, 0.29, 0.95);
    change = Math.max(
      0,
      change - dt / C[mode as "gun" | "fists" | "sword"].swap,
    );
    const transition = smooth(change, 0, 1);
    guard = mix(
      mode === "fists" ? 1 : 0,
      guard,
      ready ? Math.exp(-20 * dt) : 0,
    );
    swordWeight = mix(
      mode === "sword" ? 1 : 0,
      swordWeight,
      ready ? Math.exp(-20 * dt) : 0,
    );
    ready = true;
    held.visible = mode === "gun" && change < 0.45 && fall < 0.3;
    blade.visible = mode === "sword" && change < 0.45 && fall < 0.3;
    shadow.position.x = -0.38 * roll;
    shadow.scale.x = 1 + 0.6 * roll;
    impact *= Math.exp(-dt * 11);
    uniform.emissive.setHex(0xffb47a);
    uniform.emissiveIntensity = impact * 0.65;
    patch.emissive.setHex(0xffffff);
    patch.emissiveIntensity = impact * 0.8;
    kick *= Math.exp(-dt * 18);
    flashTime = Math.max(0, flashTime - dt);
    flare.visible = flashTime > 0 && !down;
    const light = 0.45 + (0.55 * flashTime) / C.fx.flash;
    flare.scale.setScalar(
      light * [0.27, 0.36, 0.46, 0.38, 0.45, 0.33, 0.21, 0.31][style],
    );

    for (const a of actions) {
      const name = a.getClip().name;
      a.setEffectiveWeight(
        name === "Run" ? fast : name === "Walk" ? 1 - fast : 0,
      );
      a.timeScale = 0;
      a.time = a.getClip().duration * cycle;
    }
    mixer.update(dt);
    rig.updateMatrixWorld(true);
    const motionHip = point(hips),
      n = point(neck);
    // Wind-up, contact, follow-through and recovery have different timing.
    const window = (a: number, b: number, c: number, d: number) =>
      smooth(swing, a, b) - smooth(swing, c, d);
    const wind = window(0, 0.18, 0.18, 0.4),
      attack = window(0.16, 0.45, 0.48, 0.91);
    const follow = window(0.38, 0.61, 0.65, 1);
    const cut = mode === "sword" ? 1 : 0;
    airborneBlend = damp(airborneBlend, smooth(lift, 0, 0.68), 19, dt);
    const air = Math.min(airborneBlend, smooth(lift, 0, 0.52));
    const stepWeight = effort * (1 - air) * (1 - buckle);
    const breath = Math.sin(phase * 2.2),
      shift = Math.sin(phase * 1.28);
    const heft = C.pose.heft[style],
      compact = style >= 6;
    const draw = Math.sin(Math.PI * (root.userData.draw || 0));
    const lean = (root.userData.lean || 0) * C.pose.lean;
    const drive = Math.min(1, speed / C.movement.speed) * localZ;
    weightShift = damp(weightShift, drive, C.pose.weightRate, dt);
    const inertia = (drive - weightShift) * C.pose.weight;
    const stance = 0.047 * guard + 0.012 * swordWeight + 0.03 * focus;
    const h = new V(
      mix(-0.031 + 0.014 * shift, motionHip.x * 0.74, stepWeight) +
        0.024 * attack * limb,
      mix(
        0.96 - stance + 0.003 * breath,
        0.927 + (motionHip.y - 0.98) * 0.76,
        stepWeight,
      ) -
        cover * C.cover.crouch -
        0.122 * landing -
        0.034 * attack -
        0.035 * air,
      -0.015 - 0.083 * cover - 0.064 * landing + 0.054 * attack,
    );
    h.lerp(new V(-0.155, 0.545, -0.16), buckle).lerp(
      new V(-0.225, 0.237, -0.12),
      roll,
    );
    body.position.copy(h);
    const twist =
      -0.2 -
      0.28 * cover -
      0.11 * guard -
      0.09 * swordWeight +
      0.04 * focus +
      (cut
        ? -0.19 * wind + 0.43 * attack + 0.46 * follow
        : limb * 0.11 * wind + (0.31 - 0.15 * limb) * attack);
    const look = T.MathUtils.clamp(angle, -0.94, 0.94);
    body.rotation.set(
      0.05 +
        inertia +
        0.23 * cover +
        0.132 * guard +
        0.064 * swordWeight +
        0.145 * run * Math.max(0.12, localZ) -
        impact * 0.16 +
        0.048 * attack +
        0.155 * air +
        0.012 * breath +
        0.21 * landing +
        0.064 * focus -
        look * 0.35 * focus +
        0.34 * buckle,
      twist +
        (n.x - motionHip.x) * 0.66 * stepWeight +
        0.109 * Math.sin(rhythm) * stepWeight +
        0.092 * turnLean,
      -lean +
        0.027 * shift * (1 - stepWeight) +
        impact * 0.12 -
        0.115 * localX * run -
        0.088 * turnLean +
        0.03 * Math.cos(rhythm) * stepWeight +
        0.24 * buckle,
    );
    // Roll about the pelvis after the knees have given way.
    if (roll)
      body.quaternion.slerp(
        new T.Quaternion().setFromEuler(new T.Euler(0.06, -0.18, 1.695, "ZXY")),
        roll,
      );
    head.rotation.set(
      0.053 -
        look * 0.54 +
        0.01 * breath -
        impact * 0.14 -
        0.118 * run * Math.max(0.12, localZ) -
        0.07 * air +
        0.15 * buckle,
      0.072 * Math.sin(phase * 1.14) * (1 - focus) -
        twist * 0.79 +
        0.16 * turnLean,
      -0.53 * body.rotation.z * (1 - roll) + 0.095 * roll,
    );
    const reload = Math.sin(
      Math.PI * T.MathUtils.clamp(loading / C.gun.reload, 0, 1),
    );
    held.position.set(
      -0.056 - 0.056 * focus + 0.018 * Math.sin(rhythm) * stepWeight,
      0.202 -
        draw * C.pose.swapDip +
        (compact ? 0.042 : 0) +
        0.18 * focus +
        0.007 * breath +
        0.023 * stepWeight * Math.cos(2 * rhythm) -
        0.042 * air +
        0.052 * reload,
      (compact ? 0.377 : 0.304) +
        0.026 * focus -
        0.033 * kick * heft +
        0.026 * reload,
    );
    held.rotation.set(
      draw * 0.94 +
        (compact ? 0.38 : 0.54) * (1 - focus) -
        look * 0.52 * focus -
        0.1 * kick +
        0.24 * reload +
        0.04 * run,
      (compact ? 0.57 : 1.09) * (1 - focus) + 0.16 * focus - 0.35 * reload,
      0.46 * reload * heft + 0.075 + 0.045 * Math.sin(rhythm) * stepWeight,
      "YXZ",
    );
    held.updateMatrix();
    blade.position.set(
      -0.061 - 0.093 * wind + 0.118 * attack + 0.2 * follow,
      0.175 +
        0.172 * wind +
        0.102 * attack -
        0.065 * follow +
        0.01 * breath +
        0.018 * Math.cos(rhythm) * stepWeight,
      0.312 + 0.076 * attack - 0.043 * follow,
    );
    blade.rotation.set(
      -0.62 - 0.57 * wind + 0.42 * attack + 0.987 * follow,
      0.14 - 0.74 * wind - 0.12 * attack + 0.67 * follow,
      0.2 + 0.4 * follow,
      "YXZ",
    );
    blade.updateMatrix();

    for (const l of limbs) {
      const side = l.s;
      // Retarget the source ankle track. Keep the idle feet fixed while the pelvis sways.
      const ankle = point(l.ankle),
        toe = point(l.toe),
        hip = point(l.hip),
        knee = point(l.knee);
      const a = h.clone().add(new V(side * 0.091, -0.038, -0.008));
      a.z += stepWeight * (hip.z - motionHip.z);
      a.lerp(new V(-0.18, 0.21 + side * 0.09, -0.12), roll);
      const width = 0.137 + 0.044 * guard + 0.025 * swordWeight + 0.02 * focus;
      const f = new V(
        side * width,
        0.103,
        side * C.pose.brakeStep * weightShift * (1 - stepWeight) +
          side * (0.107 + 0.067 * guard + 0.045 * swordWeight),
      );
      const travel = ankle.z - motionHip.z;
      const toePitch = T.MathUtils.clamp(
        Math.atan2(ankle.y - toe.y, toe.z - ankle.z) - 0.63,
        -0.4,
        1.17,
      );
      const pitch =
        toePitch * stepWeight * (1 - 0.68 * lateral) +
        air * (side > 0 ? 0.22 : 0.61);
      const height = Math.max(0, ankle.y - 0.14);
      f.lerp(
        new V(
          mix(ankle.x * 0.7 + side * 0.038, side * 0.223, lateral) +
            T.MathUtils.clamp(travel * 0.66, -0.155, 0.155) * localX,
          0.103 +
            height * (1 - 0.58 * lateral) * (1 - 0.32 * Math.max(0, -localZ)),
          travel * Math.abs(localZ) + side * 0.075 * lateral,
        ),
        stepWeight,
      );
      f.lerp(
        new V(side * 0.12, side > 0 ? 0.375 : 0.285, side > 0 ? 0.104 : -0.343),
        air,
      );
      f.y = Math.max(
        f.y,
        0.103 * Math.cos(pitch) +
          Math.max(0.172 * Math.sin(pitch), -0.075 * Math.sin(pitch)),
      );
      f.lerp(new V(side * 0.16, 0.117, -0.21 + side * 0.119), buckle);
      f.lerp(
        new V(0.52 - side * 0.06, 0.121 + side * 0.035, -0.135 + side * 0.165),
        roll,
      );
      const line = f.clone().sub(a),
        length = line.length();
      line.normalize();
      const guide = new V(side * 0.198 + 0.55 * localX * run, 0, 1);
      guide.x += stepWeight * (knee.x - hip.x) * 2;
      guide.addScaledVector(line, -line.dot(guide)).normalize();
      const k = a
        .clone()
        .lerp(f, 0.51)
        .addScaledVector(
          guide,
          Math.sqrt(Math.max(0.001, 0.422 ** 2 - 0.25 * length ** 2)),
        );
      connect(l.thigh, a, k, 0.43);
      connect(l.shin, k, f, 0.424);
      l.foot.position.copy(f);
      l.foot.rotation.set(
        pitch * (1 - buckle),
        side * 0.157 + localX * run * 0.54,
        roll * 1.39,
        "YXZ",
      );
      const shoulder = new V(
        l.s * 0.181,
        0.351 + l.s * 0.009 + 0.011 * stepWeight * Math.sin(rhythm) * l.s,
        0.009,
      );
      const hand = new V(
        compact ? side * 0.023 : 0,
        -0.057,
        l.s > 0 ? C.pose.grips[style] : -0.067,
      ).applyMatrix4(held.matrix);
      if (l.s > 0) hand.y -= reload * 0.146;
      if (mode === "fists") {
        const push = limb === side ? attack : 0;
        const pump = side * stepWeight * Math.sin(rhythm + 0.35);
        hand.set(
          side * (0.126 - 0.046 * push + 0.026 * wind),
          0.394 -
            0.038 * side +
            0.013 * Math.sin(phase * 3 + side) -
            0.155 * run +
            (0.067 + 0.038 * side + 0.084 * run) * push -
            0.066 * air +
            0.022 * pump,
          0.22 +
            0.059 * side +
            (0.388 - 0.059 * side) * push +
            0.076 * pump * (1 - attack) -
            0.043 * wind,
        );
      }
      if (mode === "sword")
        hand.set(0, 0, side * 0.063).applyMatrix4(blade.matrix);
      hand.lerp(l.previous, transition);
      hand.lerp(
        new V(side * 0.122, 0.23 + side * 0.108, 0.4),
        smooth(fall, 0.19, 0.72),
      );
      shoulder.z += 0.044 * guard + 0.046 * attack + 0.026 * focus;
      shoulder.y += 0.022 * focus - 0.024 * run;
      const axis = hand.clone().sub(shoulder);
      const span = Math.min(0.535, axis.length());
      axis.normalize();
      hand.copy(shoulder).addScaledVector(axis, span);
      const bend = new V((0.41 + 0.19 * focus - 0.36 * roll) * side, -1, -0.45);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const elbow = shoulder
        .clone()
        .lerp(hand, 0.51)
        .addScaledVector(
          bend,
          Math.sqrt(Math.max(0, 0.27 ** 2 - (span * 0.5) ** 2)),
        );
      l.hand.rotation.set(
        0.36 * attack,
        mode === "sword"
          ? blade.rotation.y
          : mode === "gun"
            ? held.rotation.y * 0.55
            : 0,
        -l.s * 0.38,
      );

      connect(l.upper, shoulder, elbow, 0.252);
      connect(l.lower, elbow, hand, 0.236);
      l.hand.position.copy(hand);
    }
    figure.position.y = 0.008;
  };
  root.userData.stride(0, 0.016);
  return root;
}
