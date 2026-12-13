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
  roughness: 0.78,
  metalness: 0.13,
});
export function atmosphere(scene: T.Scene, portrait: T.Scene) {
  const sky = loader.load("art/clouds.jpg", () => {
    sky.mapping = T.EquirectangularReflectionMapping;
    sky.colorSpace = T.SRGBColorSpace;
    scene.background = scene.environment = portrait.environment = sky;
  });
  scene.background = new T.Color(0x87929f);
  scene.backgroundIntensity = 1.18;
  scene.environmentIntensity = 0.74;
  portrait.environmentIntensity = 0.94;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.3;
  scene.fog = new T.FogExp2(0x929fa9, 0.021);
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
