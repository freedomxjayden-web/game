import type { WeaponId } from "./arsenal";
import { resetAir } from "./atmosphere";
import { COMBAT_TUNING as C } from "./combat";
import * as T from "three";
import { scene } from "./scene";

const MAX_SPARKS = 160;
const sparks = new T.BufferGeometry();
const positions = new Float32Array(MAX_SPARKS * 3);
const colors = new Float32Array(MAX_SPARKS * 3);
const velocity = new Float32Array(MAX_SPARKS * 3);
const life = new Float32Array(MAX_SPARKS);
positions.fill(-500);
const posAttr = new T.BufferAttribute(positions, 3);
const colAttr = new T.BufferAttribute(colors, 3);
sparks.setAttribute("position", posAttr);
sparks.setAttribute("color", colAttr);
const debris = new T.Points(
  sparks,
  new T.PointsMaterial({
    size: C.fx.sparkSize,
    vertexColors: true,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }),
);
debris.frustumCulled = false;
debris.visible = false;
scene.add(debris);
// Each glowing head has a short, fading line behind it. Never join separate hits.
const tails = new T.BufferGeometry(),
  tailPos = new Float32Array(MAX_SPARKS * 6),
  tailRGB = new Float32Array(MAX_SPARKS * 6);
tails.setAttribute("position", new T.BufferAttribute(tailPos, 3));
tails.setAttribute("color", new T.BufferAttribute(tailRGB, 3));
const streaks = new T.LineSegments(
  tails,
  new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.84,
  }),
);
streaks.visible = false;
streaks.frustumCulled = false;
scene.add(streaks);

// Pooled melee slash arc VFX
const slashGroup = new T.Group();
const swordArcGeo = new T.RingGeometry(0.62, 1.52, 22, 1, -0.95, 1.9);
swordArcGeo.rotateX(-Math.PI / 2);
const swordArcMat = new T.MeshBasicMaterial({
  color: 0xaef4ff,
  transparent: true,
  opacity: 0,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const swordArcMesh = new T.Mesh(swordArcGeo, swordArcMat);

const fistArcGeo = new T.RingGeometry(0.28, 0.72, 16, 1, -0.7, 1.4);
fistArcGeo.rotateX(-Math.PI / 2);
const fistArcMat = new T.MeshBasicMaterial({
  color: 0xffd28a,
  transparent: true,
  opacity: 0,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const fistArcMesh = new T.Mesh(fistArcGeo, fistArcMat);

slashGroup.add(swordArcMesh, fistArcMesh);
slashGroup.visible = false;
scene.add(slashGroup);

let slashLife = 0,
  slashMax = 0.16,
  slashDir = 1,
  slashIsSword = true;

export function slashArc(
  origin: T.Vector3,
  yaw: number,
  pitch: number,
  isSword: boolean,
  armDir: number,
) {
  slashGroup.position.copy(origin);
  slashGroup.position.y += 1.12;
  slashGroup.rotation.set(pitch * 0.45, -yaw + Math.PI, armDir * 0.24, "YXZ");
  slashIsSword = isSword;
  slashDir = armDir;
  slashMax = isSword ? C.sword.arcTime : C.fists.arcTime;
  slashLife = slashMax;
  swordArcMesh.visible = isSword;
  fistArcMesh.visible = !isSword;
  swordArcMesh.scale.set(armDir, 1, 1);
  fistArcMesh.scale.set(armDir, 1, 1);
  swordArcMat.opacity = 0.85;
  fistArcMat.opacity = 0.75;
  slashGroup.visible = true;
}

let next = 0,
  noise: AudioBuffer | undefined;

export type SoundKind =
  | WeaponId
  | "crash"
  | "water"
  | "deck"
  | "weak"
  | "swap"
  | "swing"
  | "swordSwing"
  | "wave"
  | "rapid"
  | "pulse"
  | "step"
  | "contact"
  | "kill"
  | "reload"
  | "reloadDone"
  | "empty"
  | "distant"
  | "damage"
  | "jump"
  | "land";

// Sources are single-use in Web Audio. Reuse their downstream nodes once a voice ends.
const voices: { until: number; env: GainNode; filter?: BiquadFilterNode }[] =
  [];
function voice(ctx: AudioContext, until: number, filtered = false) {
  let slot = voices.find(
    (v) => v.until <= ctx.currentTime && !!v.filter === filtered,
  );
  if (!slot) {
    if (voices.length >= C.audio.voices) return;
    const env = ctx.createGain(),
      filter = filtered ? ctx.createBiquadFilter() : undefined;
    filter?.connect(env);
    env.connect(ctx.destination);
    slot = { env, filter, until };
    voices.push(slot);
  }
  slot.until = until + 0.015;
  return slot;
}
// Layered noise + pitched oscillator transients for crisp tactical audio feedback.
export function sound(ctx: AudioContext, kind: SoundKind, volume = 1) {
  if (!ctx) return;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1;
  }
  const burst = (
    frequency: number,
    gain: number,
    duration: number,
    delay = 0,
    q = 1,
  ) => {
    const now = ctx.currentTime + delay;
    const slot = voice(ctx, now + duration, true);
    if (!slot) return;
    const source = ctx.createBufferSource(),
      filter = slot.filter!,
      env = slot.env;
    source.buffer = noise!;
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(
      frequency * (0.91 + Math.random() * 0.16),
      now,
    );
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, frequency * 0.45),
      now + duration,
    );
    env.gain.setValueAtTime(gain * volume, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    source.start(now, Math.random() * 0.32, duration);
  };
  const tone = (
    f0: number,
    f1: number,
    gain: number,
    duration: number,
    type: OscillatorType = "sine",
    delay = 0,
  ) => {
    const now = ctx.currentTime + delay;
    const slot = voice(ctx, now + duration);
    if (!slot) return;
    const osc = ctx.createOscillator(),
      env = slot.env;
    osc.type = type;
    osc.frequency.setValueAtTime(f0 * (0.97 + Math.random() * 0.06), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(25, f1),
      now + duration,
    );
    env.gain.setValueAtTime(gain * volume, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    osc.start(now);
    osc.stop(now + duration);
  };

  if (kind in C.audio.tones) {
    const [base, edge, tail] = C.audio.tones[kind as WeaponId];
    burst(base, 1.5, tail);
    burst(edge, 0.46, 0.08);
    tone(base * 1.4, base * 0.48, 0.16, tail);
    burst(edge * 0.32, 0.29, tail * 0.78, 0.067);
    return;
  }
  if (kind === "crash") {
    burst(140, 1.6, 0.48);
    burst(2400, 0.62, 0.23);
    tone(135, 40, 0.2, 0.34);
  }
  if (kind === "water") {
    burst(1900, 0.57, 0.27);
    burst(570, 0.4, 0.14, 0.043);
  }
  if (kind === "deck") {
    tone(320, 106, 0.095, 0.19);
    burst(990, 0.25, 0.15);
  }
  if (kind === "weak") {
    tone(1280, 2400, 0.12, 0.105, "triangle");
    tone(2380, 1760, 0.08, 0.085, "sine", 0.04);
  }
  if (kind === "swap") {
    burst(1450, 0.19, 0.07);
    tone(410, 650, 0.052, 0.068, "triangle", 0.046);
  }
  if (kind === "swing") {
    burst(560, 0.36, 0.14);
    tone(240, 90, 0.09, 0.11, "triangle");
  }
  if (kind === "swordSwing") {
    burst(1450, 0.42, 0.21, 0, 1.8);
    burst(3200, 0.18, 0.13, 0.025, 3);
    tone(1900, 740, 0.06, 0.14, "sine", 0.01);
  }
  if (kind === "step") {
    burst(118, 0.46, 0.14);
    burst(1300, 0.065, 0.09, 0.01);
  }
  if (kind === "jump") {
    burst(420, 0.24, 0.12);
    tone(130, 260, 0.06, 0.09, "sine");
  }
  if (kind === "land") {
    burst(95, 0.65, 0.16);
    tone(110, 42, 0.12, 0.12, "sine");
  }
  if (kind === "rapid") {
    tone(340, 92, 0.13, 0.08, "triangle");
    burst(1850, 0.5, 0.08);
    burst(320, 0.52, 0.11);
  }
  if (kind === "wave") {
    tone(136, 38, 0.26, 0.23, "sine");
    burst(220, 1.15, 0.32);
    burst(980, 0.63, 0.16);
    burst(2550, 0.34, 0.09);
  }
  if (kind === "pulse") {
    // Sub punch + crisp bolt snap + body tail
    tone(165, 44, 0.24, 0.11, "sine");
    tone(520, 140, 0.09, 0.05, "triangle");
    burst(160, 1.35, 0.22);
    burst(1950, 0.52, 0.09);
    burst(4800, 0.22, 0.045);
    burst(820, 0.16, 0.28, 0.05);
  }
  if (kind === "distant") {
    burst(480, 0.32, 0.21);
    burst(145, 0.58, 0.36);
  }
  if (kind === "contact") {
    // Crisp high-clarity hitmarker tick
    tone(2150, 1320, 0.11, 0.055, "triangle");
    burst(4600, 0.32, 0.07, 0, 2.2);
  }
  if (kind === "kill") {
    // Punchy bass confirm + two-note elimination chime
    tone(140, 48, 0.22, 0.18, "sine");
    tone(880, 920, 0.11, 0.09, "triangle", 0);
    tone(1320, 1380, 0.13, 0.17, "triangle", 0.065);
    burst(3200, 0.24, 0.11, 0.02);
  }
  if (kind === "reload") {
    tone(420, 260, 0.08, 0.06, "square");
    burst(2400, 0.18, 0.06, 0.04, 3);
  }
  if (kind === "reloadDone") {
    tone(560, 780, 0.08, 0.065, "triangle");
    tone(980, 1180, 0.07, 0.08, "triangle", 0.055);
    burst(3600, 0.22, 0.055, 0.05, 3);
  }
  if (kind === "empty") {
    tone(1200, 780, 0.07, 0.03, "square");
  }
  if (kind === "damage") {
    tone(125, 42, 0.24, 0.22, "sawtooth");
    burst(140, 0.85, 0.34);
    burst(740, 0.44, 0.15);
  }
}

const tmpColor = new T.Color();
export function contact(at: T.Vector3, amount: number, hex = 0xffce75) {
  tmpColor.setHex(hex);
  for (let i = 0; i < amount; i++) {
    const index = next++ % MAX_SPARKS,
      j = index * 3;
    at.toArray(positions, j);
    const shade = 0.75 + Math.random() * 0.4;
    colors[j] = Math.min(1, tmpColor.r * shade);
    colors[j + 1] = Math.min(1, tmpColor.g * shade);
    colors[j + 2] = Math.min(1, tmpColor.b * shade);
    velocity[j] = (Math.random() - 0.5) * 6.2;
    velocity[j + 1] = 0.8 + Math.random() * 3.8;
    velocity[j + 2] = (Math.random() - 0.5) * 6.2;
    life[index] = C.fx.sparkLife * (0.55 + 0.45 * Math.random());
  }
  colAttr.needsUpdate = true;
}

export function resetMotion() {
  resetAir();
  streaks.visible = debris.visible = false;
  life.fill(0);
  positions.fill(-500);
  posAttr.needsUpdate = true;
  slashLife = 0;
  slashGroup.visible = false;
}

export function motion(dt: number) {
  let count = 0;
  let active = false;
  for (let i = 0; i < life.length; i++) {
    if (life[i] <= 0) continue;
    active = true;
    life[i] -= dt;
    const j = i * 3;
    velocity[j + 1] -= 11 * dt;
    for (let a = j; a < j + 3; a++) positions[a] += velocity[a] * dt;
    if (life[i] <= 0) positions[j + 1] = -500;
    else {
      const offset = count++ * 6,
        fade = Math.min(1, life[i] * 15);
      for (let k = 0; k < 3; k++) {
        tailPos[offset + k] = positions[j + k];
        tailPos[offset + 3 + k] =
          positions[j + k] - velocity[j + k] * C.fx.trail * fade;
        tailRGB[offset + k] = colors[j + k] * fade;
        tailRGB[offset + 3 + k] = 0;
      }
    }
  }
  tails.setDrawRange(0, count * 2);
  streaks.visible = count > 0;
  if (count) {
    tails.attributes.position.needsUpdate =
      tails.attributes.color.needsUpdate = true;
  }
  debris.visible = active;
  if (active) posAttr.needsUpdate = true;

  if (slashLife > 0) {
    slashLife = Math.max(0, slashLife - dt);
    const progress = 1 - slashLife / slashMax;
    const mat = slashIsSword ? swordArcMat : fistArcMat;
    const mesh = slashIsSword ? swordArcMesh : fistArcMesh;
    mat.opacity = (1 - progress) * (1 - progress) * (slashIsSword ? 0.85 : 0.7);
    mesh.rotation.y = slashDir * (-0.5 + progress * 1.15);
    const s = 0.86 + progress * 0.24;
    mesh.scale.set(slashDir * s, 1, s);
    if (slashLife <= 0) slashGroup.visible = false;
  }
}

let harbour: GainNode | undefined,
  lastGain = -1;
export function ambience(ctx: AudioContext, on: boolean, busy: boolean) {
  if (!ctx) return;
  if (!harbour && on) {
    const bus = (harbour = ctx.createGain());
    bus.gain.value = 0;
    bus.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate),
      v = buf.getChannelData(0);
    let low = 0;
    for (let i = 0; i < v.length; i++) {
      const t = i / ctx.sampleRate,
        wind = Math.random() * 2 - 1;
      low = 0.96 * low + 0.04 * wind;
      v[i] =
        low * (0.88 + 0.52 * Math.sin(t * Math.PI * 0.5)) +
        0.014 * wind +
        0.033 * Math.sin(2 * Math.PI * 59 * t) +
        0.019 * Math.sin(2 * Math.PI * 118 * t) * Math.cos(Math.PI * t);
    }
    const loop = ctx.createBufferSource();
    loop.buffer = buf;
    loop.loop = true;
    loop.connect(bus);
    loop.start();
  }
  if (!harbour) return;
  const target = on ? C.audio.ambient * (busy ? C.audio.duck : 1) : 0;
  if (target === lastGain) return;
  lastGain = target;
  harbour.gain.setTargetAtTime(target, ctx.currentTime, busy ? 0.07 : 0.34);
}
