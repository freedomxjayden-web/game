import * as T from "three";
import type { WeaponId } from "./arsenal";

// Stable marks on every instance, independent of the game's random stream.
function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const maps = new Map<string, T.CanvasTexture>();
function map(
  name: string,
  w: number,
  h: number,
  paint: (p: CanvasRenderingContext2D) => void,
) {
  const old = maps.get(name);
  if (old) return old;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const m = new T.CanvasTexture(canvas);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  maps.set(name, m);
  return m;
}
export function complexion(base: T.Texture, id: number) {
  return map("face" + id, 1024, 1024, (p) => {
    const rand = rng(500 + id);
    p.drawImage(base.image as CanvasImageSource, 0, 0, 1024, 1024);
    // Hair follows the cheek and chin lines of the scan's UV islands.
    const beard = [0.65, 0.06, 0.32, 1.46, 0.27, 0.02][id];
    for (let i = 0; i < 29000 * beard; i++) {
      const x = rand() * 365 - 182,
        y = 315 + rand() * 360,
        d = Math.abs(x);
      if (
        y < 534 - 1.16 * d + 8 * Math.sin(d * 0.05) ||
        y > 636 - 0.004 * d * d ||
        d > 172 - (y - 385) * 0.18
      )
        continue;
      if ((d < 69 && y < 521) || (d < 36 && y < 542)) continue;
      p.strokeStyle =
        "rgba(34,22,19," + (0.08 + rand() * (id === 3 ? 0.5 : 0.25)) + ")";
      p.lineWidth = rand() * 1.45 + 0.5;
      p.beginPath();
      p.moveTo(x + 511, y);
      p.lineTo(x + 511 - 2 * Math.sign(x) * rand(), y + 2 + rand() * beard * 6);
      p.stroke();
    }
    for (const side of [-1, 1]) {
      p.save();
      p.translate(510, 0);
      p.scale(side, 1);
      for (let i = 0; i < [510, 45, 100, 1250, 320, 0][id]; i++) {
        const x = 5 + rand() * 64,
          y = 439 + Math.pow(rand(), 0.7) * 21 + x * 0.23;
        p.strokeStyle = "rgba(34,19,17," + (0.09 + rand() * 0.21) + ")";
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + rand() * 5, y + 3 + rand() * 5);
        p.stroke();
      }
      for (let j = 0; j < 430; j++) {
        const x = 22 + rand() * 96,
          y = 263 + rand() * 12 + Math.pow((x - 73) / 46, 2) * 9;
        p.beginPath();
        p.strokeStyle = "rgba(42,25,18," + (0.1 + rand() * 0.4) + ")";
        p.moveTo(x, y);
        p.lineTo(x + rand() * 10, y + (x - 78) * 0.16);
        p.stroke();
      }
      const shadow = p.createRadialGradient(72, 303, 7, 72, 303, 57);
      shadow.addColorStop(0, "#260f094d");
      shadow.addColorStop(0.6, "#55262124");
      shadow.addColorStop(1, "#4b191500");
      p.fillStyle = shadow;
      p.fillRect(0, 244, 138, 120);
      p.restore();
    }
    if (id === 0 || id === 5) {
      p.lineWidth = 2;
      p.strokeStyle = "#652f2550";
      p.beginPath();
      p.moveTo(602, 237);
      p.lineTo(591, 264);
      p.lineTo(587, 285);
      p.stroke();
      p.translate(2, 0);
      p.strokeStyle = "#ffd3bca1";
      p.stroke();
      p.resetTransform();
    }
    for (let i = 0; i < 760; i++) {
      p.fillStyle = rand() < 0.8 ? "#4c261715" : "#ffdcb71c";
      p.beginPath();
      p.arc(512 + rand() * 320 - 160, 346 + rand() * 82, rand() * 1.7, 0, 7);
      p.fill();
    }
    const shade = p.createLinearGradient(0, 160, 0, 336);
    shade.addColorStop(0, "#22131996");
    shade.addColorStop(1, "#28161500");
    p.fillStyle = shade;
    p.fillRect(0, 0, 1024, 340);
  });
}

function iris(id: number) {
  return map("eyes" + id, 256, 96, (p) => {
    const rnd = rng(id + 60);
    p.beginPath();
    p.moveTo(5, 55);
    p.bezierCurveTo(73, 10, 126, 4, 246, 44);
    p.bezierCurveTo(184, 82, 86, 89, 5, 55);
    p.closePath();
    p.strokeStyle = "#522e29";
    p.lineWidth = 11;
    p.stroke();
    p.clip();
    p.fillStyle = "#b9a89e";
    p.fillRect(0, 0, 256, 96);
    const x = 126,
      y = 44;
    p.fillStyle = "#1b1413";
    p.beginPath();
    p.arc(x, y, 47, 0, 7);
    p.fill();
    for (let i = 0; i < 420; i++) {
      const a = rnd() * Math.PI * 2,
        r = 32 + rnd() * 8;
      p.strokeStyle = id % 2 ? "#7180787d" : "#905b317d";
      p.lineWidth = 1.5;
      p.beginPath();
      p.moveTo(x + 16 * Math.cos(a), y + 16 * Math.sin(a));
      p.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      p.stroke();
    }
    p.fillStyle = "#100e0d";
    p.beginPath();
    p.arc(x, y, 25, 0, 7);
    p.fill();
    const shade = p.createLinearGradient(0, 18, 0, 62);
    shade.addColorStop(0, "#1f1214ed");
    shade.addColorStop(1, "#2e121200");
    p.fillStyle = shade;
    p.fillRect(0, 0, 256, 96);
    p.fillStyle = "#fcf3e9";
    p.beginPath();
    p.arc(x - 16, y - 6, 6, 0, 7);
    p.fill();
    p.fillStyle = "#e0effc99";
    p.fillRect(x + 15, y + 8, 9, 4);
  });
}
export function eyes(head: T.Group, id: number) {
  const pair = new T.Group();
  pair.position.y = 0.092;
  head.add(pair);
  if (id === 2 || id === 4) return pair;
  const material = new T.MeshStandardMaterial({
    map: iris(id),
    roughness: 0.3,
    alphaTest: 0.3,
    side: T.DoubleSide,
  });
  for (const sign of [-1, 1]) {
    const geo = new T.PlaneGeometry(0.031, 0.013, 18, 5),
      v = geo.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        k = x / 0.0155,
        y = v.getY(i);
      v.setXYZ(
        i,
        sign * (0.03 + x),
        y + 0.0014 * k,
        0.1075 - 0.0041 * k - 0.003 * k * k - 0.001 * (y / 0.0065) ** 2,
      );
    }
    geo.computeVertexNormals();
    pair.add(new T.Mesh(geo, material));
  }
  return pair;
}

export function insignia(code: string, accent: string) {
  return map(code + accent, 512, 160, (p) => {
    p.fillStyle = "#171f23";
    p.fillRect(0, 0, 512, 160);
    p.strokeStyle = "#bcc8c699";
    p.lineWidth = 3;
    p.setLineDash([10, 6]);
    p.strokeRect(9, 9, 494, 142);
    p.fillStyle = accent;
    p.beginPath();
    p.moveTo(30, 116);
    p.lineTo(75, 41);
    p.lineTo(104, 41);
    p.lineTo(58, 116);
    p.fill();
    p.beginPath();
    p.moveTo(70, 116);
    p.lineTo(115, 41);
    p.lineTo(144, 41);
    p.lineTo(98, 116);
    p.fill();
    p.fillStyle = "#ebe9dc";
    p.font = "900 86px Arial";
    p.fillText(code, 159, 110, 320);
  });
}
export function livery(
  id: WeaponId,
  code: string,
  accent: string,
  style: number,
) {
  return map("paint" + id, 1024, 256, (p) => {
    const rand = rng(345 + style),
      dark = [
        "#21373b",
        "#393d3e",
        "#552d21",
        "#3d4757",
        "#575441",
        "#224240",
        "#303f4a",
        "#302931",
      ][style];
    const grad = p.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#8b9092");
    grad.addColorStop(0.08, dark);
    grad.addColorStop(0.75, dark);
    grad.addColorStop(1, "#101416");
    p.fillStyle = grad;
    p.fillRect(0, 0, 1024, 256);
    p.fillStyle = "#151b1e";
    p.beginPath();
    p.moveTo(0, 165);
    p.lineTo(563, 165);
    p.lineTo(688, 0);
    p.lineTo(790, 0);
    p.lineTo(608, 256);
    p.lineTo(0, 256);
    p.fill();
    p.fillStyle = accent;
    for (let i = 0; i < 3; i++) {
      const x = 664 + i * 51;
      p.beginPath();
      p.moveTo(x, 180);
      p.lineTo(x + 152, -3);
      p.lineTo(x + 187, -3);
      p.lineTo(x + 35, 180);
      p.fill();
    }
    p.fillStyle = "#ede6d3";
    p.font = "italic 900 67px Arial";
    p.fillText(code, 63, 116, 484);
    p.fillStyle = accent;
    p.fillRect(64, 136, 356, 6);
    p.font = "bold 25px monospace";
    p.fillText("T R   /   0" + (style + 1), 65, 205);
    for (let i = 0; i < 41; i++) p.fillRect(826 + i * 4, 186, rand() * 4, 27);
    for (let i = 0; i < 18500; i++) {
      p.fillStyle = rand() > 0.5 ? "#cad6db29" : "#00000032";
      p.fillRect(rand() * 1024, rand() * 256, rand() * 3 + 1, 1);
    }
    for (let i = 0; i < 730; i++) {
      const x = rand() * 1024,
        y = rand() < 0.5 ? rand() ** 3 * 30 : 255 - rand() ** 4 * 242;
      p.strokeStyle = rand() > 0.5 ? "#e3ddcc60" : "#08090761";
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(x + rand() ** 4 * 62, y + rand() * 4);
      p.stroke();
    }
  });
}
export function flareMap() {
  return map("flash", 256, 256, (p) => {
    const rand = rng(88);
    p.translate(128, 128);
    const halo = p.createRadialGradient(0, 0, 0, 0, 0, 128);
    halo.addColorStop(0, "#fffedc");
    halo.addColorStop(0.12, "#ffb047c9");
    halo.addColorStop(0.5, "#ff661722");
    halo.addColorStop(1, "#ff540000");
    p.fillStyle = halo;
    p.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 45; i++) {
      p.rotate(rand() * 6.28);
      p.fillStyle = i % 3 ? "#ff9d2a65" : "#ffe680c7";
      p.beginPath();
      p.moveTo(-rand() * 18, 8);
      p.lineTo(rand() * 10 - 5, -16 - rand() ** 3 * 100);
      p.lineTo(rand() * 18, 3);
      p.fill();
    }
    p.fillStyle = "#fffde6";
    p.beginPath();
    p.arc(0, 0, 12, 0, Math.PI * 2);
    p.fill();
  });
}

export function studioWall() {
  return map("wall", 768, 1024, (p) => {
    const grad = p.createRadialGradient(390, 480, 12, 390, 512, 580);
    grad.addColorStop(0, "#67808c");
    grad.addColorStop(0.4, "#405765");
    grad.addColorStop(1, "#101f2b");
    p.fillStyle = grad;
    p.fillRect(0, 0, 768, 1024);
    p.fillStyle = "#ccf3ff19";
    for (let x = 24; x < 768; x += 32)
      for (let y = 0; y < 1024; y += 32) p.fillRect(x, y, 2, 2);
    for (const sign of [-1, 1]) {
      p.fillStyle = "#e9f5ff7a";
      for (let i = -18; i <= 18; i++) {
        const long = i % 6 === 0 ? 14 : 5;
        p.fillRect(384 + sign * 337, 512 + i * 14, -sign * long, 2);
      }
    }
  });
}

export function satin() {
  const tex = map("satin", 512, 512, (p) => {
    const rand = rng(481);
    p.fillStyle = "#bec5cb";
    p.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 11500; i++) {
      p.fillStyle = rand() > 0.5 ? "#1421340c" : "#ffffff15";
      p.fillRect(rand() * 512, rand() * 512, rand() * 110, 0.3 + rand());
    }
    for (let j = 0; j < 120; j++) {
      const x = rand() * 512,
        y = rand() * 512;
      p.strokeStyle = "#f5ede23b";
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(x + rand() ** 3 * 74, y + rand() ** 3 * 32);
      p.stroke();
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
export function harbourLight() {
  return map("harbourLight", 128, 128, (p) => {
    const r = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "#ffffff");
    r.addColorStop(0.08, "#ffffffc0");
    r.addColorStop(0.24, "#ffffff55");
    r.addColorStop(0.5, "#ffffff19");
    r.addColorStop(1, "#ffffff00");
    p.fillStyle = r;
    p.fillRect(0, 0, 128, 128);
  });
}
