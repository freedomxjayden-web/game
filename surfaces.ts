import * as T from "three";
const loader = new T.TextureLoader();
function tex(path: string, color = false) {
  const map = loader.load(path);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  if (color) map.colorSpace = T.SRGBColorSpace;
  return map;
}
export const steel = {
  map: tex("art/rustyDiffuse.jpg", true),
  normalMap: tex("art/rustynor_gl.jpg"),
  roughnessMap: tex("art/rustyRough.jpg"),
  normalScale: new T.Vector2(0.26, 0.26),
  metalness: 0.35,
  roughness: 0.95,
};
export const concrete = new T.MeshStandardMaterial({
  map: tex("art/concreteDiffuse.jpg", true),
  normalMap: tex("art/concretenor_gl.jpg"),
  roughnessMap: tex("art/concreteRough.jpg"),
  normalScale: new T.Vector2(1.25, 1.25),
  color: 0xe0e3e0,
  roughness: 0.49,
  metalness: 0.23,
});
export function atmosphere(scene: T.Scene, portrait: T.Scene) {
  const sky = loader.load("art/clouds.jpg", () => {
    const c = document.createElement("canvas");
    c.width = 2048;
    c.height = 1024;
    const p = c.getContext("2d")!,
      g = p.createLinearGradient(0, 0, 0, 1024);
    for (const [y, col] of [
      [0, "#16283f"],
      [0.31, "#47587a"],
      [0.427, "#cf8176"],
      [0.484, "#ffbe76"],
      [0.505, "#fed296"],
      [0.59, "#535d68"],
      [1, "#202e40"],
    ] as const)
      g.addColorStop(y, col);
    p.fillStyle = g;
    p.fillRect(0, 0, 2048, 1024);
    p.globalCompositeOperation = "overlay";
    p.drawImage(sky.image, 0, 0, 2048, 1024);
    p.globalCompositeOperation = "screen";
    for (const x of [427, 1451]) {
      const glow = p.createRadialGradient(x, 462, 5, x, 462, 205);
      glow.addColorStop(0, "#ffedc4");
      glow.addColorStop(0.18, "#ff972bba");
      glow.addColorStop(1, "#f0792b00");
      p.fillStyle = glow;
      p.fillRect(x - 210, 250, 420, 420);
    }
    const dusk = new T.CanvasTexture(c);
    dusk.mapping = T.EquirectangularReflectionMapping;
    dusk.colorSpace = T.SRGBColorSpace;
    scene.background = scene.environment = portrait.environment = dusk;
    sky.dispose();
  });
  scene.background = new T.Color(0x87929f);
  scene.backgroundIntensity = 1.18;
  scene.environmentIntensity = 0.82;
  portrait.environmentIntensity = 0.94;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.3;
  scene.fog = new T.FogExp2(0xb59488, 0.021);
}
export function decal(
  parent: T.Object3D,
  text: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  back = false,
) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const p = c.getContext("2d")!;
  p.fillStyle = "#f1eada";
  p.font = "900 93px Arial";
  p.textAlign = "center";
  p.fillText(text, 256, 95, 500);
  p.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1800; i++)
    p.fillRect(
      Math.random() * 512,
      Math.random() * 128,
      Math.random() * 5,
      Math.random() * 2,
    );
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  m.position.set(x, y, z);
  m.rotation.y = back ? Math.PI : 0;
  parent.add(m);
  return m;
}
export function softShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const p = c.getContext("2d")!,
    a = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  a.addColorStop(0, "rgba(0,0,0,.9)");
  a.addColorStop(0.6, "rgba(0,0,0,.38)");
  a.addColorStop(1, "rgba(0,0,0,0)");
  p.fillStyle = a;
  p.fillRect(0, 0, 128, 128);
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
  });
}
// A single atlas keeps the distant port to one draw call.
export function skylineGlass() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const p = c.getContext("2d")!;
  p.fillStyle = "#78848a";
  p.fillRect(0, 0, 512, 1024);
  for (let x = 0; x < 512; x += 32) {
    for (let y = 0; y < 1024; y += 32) {
      p.fillStyle =
        Math.random() > 0.96
          ? "#ffdc91"
          : ["#1c303d", "#263f4c", "#3b5261", "#283238"][
              Math.floor(Math.random() * 4)
            ];
      p.fillRect(x + 1, y + 2, 28, 22);
      p.fillStyle = "#192733";
      p.fillRect(x + 1, y + 2, 28, 3);
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({ map, roughness: 0.31, metalness: 0.37 });
}

// Ground patches share one mesh per map. Also used by the impact and footstep effects.
export function wet(x: number, z: number) {
  return (
    Math.sin(x * 2.3 + Math.cos(z * 2)) +
      0.67 * Math.cos(z * 3.4 + x) +
      0.31 * Math.sin(x * 6 - z * 5) >
    1.11
  );
}
export function pools(group: T.Group, port: boolean) {
  const pos: number[] = [],
    uv: number[] = [];
  const w = port ? 42 : 8,
    d = port ? 51 : 17,
    step = port ? 0.33 : 0.16;
  for (let z = -d; z < d; z += step)
    for (let x = -w; x < w; x += step) {
      if (!wet(x, z) || (!port && Math.abs(z) > 2.8 && Math.abs(z) < 6.2))
        continue;
      const h = !port
        ? 0.002
        : Math.abs(z - Math.round(z / 25) * 25) < 3.45
          ? 0.038
          : Math.abs(x - Math.round(x / 25) * 25) < 3.45
            ? 0.014
            : 0.002;
      for (const [u, v] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 0],
      ]) {
        const a = x + u * step,
          b = z + v * step;
        pos.push(
          a + Math.sin(b * 16) * step * 0.22,
          h,
          b + Math.cos(a * 13) * step * 0.2,
        );
        uv.push(a * 0.21, b * 0.21);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color: 0x62798c,
      roughness: 0.14,
      metalness: 0.77,
      normalMap: concrete.normalMap,
      normalScale: new T.Vector2(0.055, 0.055),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  m.receiveShadow = true;
  group.add(m);
}
