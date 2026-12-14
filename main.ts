import { surface, eject, stepAir, tire } from "./atmosphere";
import { wet } from "./surfaces";
import { ambience } from "./feedback";
import {
  catalog,
  specs,
  legacy,
  kit,
  restored,
  icon,
  list,
  fresh,
  type WeaponId,
  type WeaponSlot,
} from "./arsenal";
import { COMBAT_TUNING as C } from "./combat";
import { person } from "./people";
import { motion, resetMotion, sound, contact, slashArc } from "./feedback";
import * as T from "three";
import {
  scene,
  cam,
  renderer,
  box,
  colors,
  bridges,
  core,
  paint,
  walls as dockWalls,
  outerPort,
  toggle,
  quality,
} from "./scene";
import { createPort, X, Z } from "./royale";
const B = C.royale;
let fieldSize = B.sizes[0];

let gun = catalog.auto,
  royale = false,
  port: ReturnType<typeof createPort>,
  boundX = 8.55,
  boundZ = 17.3,
  walls = dockWalls;
let driving: T.Group | null = null,
  velocity = 0,
  zoneTick = 0,
  startingClass: WeaponId = "auto",
  sideId: WeaponId = "shade",
  sideStart = false,
  sidePreview = false,
  spin = 0;
const { fx: effects, movement: M, camera: K, ai: A, difficulty: D } = C;
const $ = (id: string) => document.getElementById(id)!;
const mobile =
  matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
const saved = JSON.parse(localStorage.tide || "{}");
const opts = {
  assist: mobile,
  sound: true,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  low: mobile,
  level: (saved.low ?? mobile) ? 0 : 2,
  difficulty: 1,
  left: false,
  size: 78,
  sens: 1,
  mouseSens: saved.sens ?? 1,
  aimSens: 1,
  ...saved,
};
let state = "home",
  previous = "home",
  yaw = 0,
  pitch = 0,
  remaining = 240,
  score = [0, 0],
  side = 1,
  opening = 1,
  delay = 0,
  cool = 0,
  reset = 0,
  drop = 0,
  kills = 0,
  deliveries = 0;
let dashTime = 0,
  dashCd = 0,
  helpTime = 0;
const dashVector = new T.Vector2();
function dodge() {
  if (
    me.dead ||
    recovery ||
    dashCd ||
    airborne ||
    swingTime ||
    me.reload ||
    switchTime
  )
    return;
  let x = fx + Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  let z = fz + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
  if (!x && !z) z = -1;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  releaseCover();
  dashVector.set(x * c - z * s, z * c + x * s).normalize();
  me.volley = 0;
  dashCd = M.cooldown;
  dashTime = M.dashTime;
  scope = false;
  buffer = jumpBuffer = 0;
  if (opts.sound) sound(audio, "swing", 0.52);
}
let switchTime = 0,
  weakFlash = 0,
  eventTime = 0;
let lastBoard = "",
  msg = "",
  ttl = 0,
  hurt = 0,
  hit = 0,
  killFlash = 0,
  hitstop = 0,
  shake = 0,
  recoilPitch = 0,
  recoilYaw = 0,
  recoilKick = 0,
  spread = effects.hip,
  emptyClickCd = 0,
  assistUsed = 0;
const dmgFrom = new T.Vector3();
const V = T.Vector3,
  keys = new Set<string>();
const drift = new T.Vector2();
let fx = 0,
  fz = 0,
  shoot = false,
  drag = false,
  joy = -1,
  aim = -1,
  ox = 0,
  oy = 0,
  audio: AudioContext;
function beep(f = 550, d = 0.11) {
  if (!opts.sound || !audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(f * 0.45, audio.currentTime + d);
  g.gain.value = 0.07;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + d);
}
function tell(text: string) {
  msg = text;
  ttl = effects.notice;
}
function announce(text: string, frequency: number) {
  $("event").textContent =
    eventTime > effects.notice - 0.09
      ? $("event").textContent + " · " + text
      : text;
  eventTime = effects.notice;
  beep(frequency, 0.19);
}
function makeActor(i: number) {
  const team = +(i >= 3),
    model = person(scene, i % 6);
  model.scale.set(
    [1, 0.92, 1.06, 0.97, 1.05, 0.96][i % 6],
    [1, 1.025, 0.97, 1.01, 0.982, 1.02][i % 6],
    1,
  );
  const ray = box(
    scene,
    0,
    0,
    0,
    effects.width,
    effects.width,
    1,
    0xffe4a8,
    0,
    true,
  );
  ray.material = ray.material.clone();
  ray.material.transparent = true;
  ray.material.depthWrite = false;
  ray.material.opacity = effects.opacity;
  ray.visible = false;
  let hpBar: HTMLDivElement | null = null;
  if (i > 0) {
    hpBar = document.createElement("div");
    hpBar.className = "hpbar" + (team ? "" : " ally");
    hpBar.innerHTML = "<i></i>";
    hpBar.hidden = true;
    $("bars").append(hpBar);
  }
  return {
    i,
    team,
    kit: kit("auto", "shade", "fists"),
    active: "primary" as "primary" | "sidearm",
    volley: 0,
    get kind() {
      return this.kit[this.active].id;
    },
    get cd() {
      return this.kit[this.active].cd;
    },
    set cd(v: number) {
      this.kit[this.active].cd = v;
    },
    get load() {
      return this.kit[this.active].load;
    },
    set load(v: number) {
      this.kit[this.active].load = v;
    },
    model,
    p: model.position,
    ray,
    hpBar,
    bounds: new T.Box3(),
    life: 0,
    shield: 0,
    origin: new V(),
    hp: 100,
    dead: 0,
    fade: 0,

    target: -1,
    lodTime: 0,
    distWalked: 0,
    wasFar: false,
    reaction: 0,
    burstLeft: 0,
    cover: new V(),
    coverTime: 0,
    coverCd: 0,
    path: new V(),
    think: 0,
    focus: 0,

    reload: 0,
    touchingCar: false,
    impactDelay: 0,
    kvx: 0,
    kvz: 0,
  };
}
type Actor = ReturnType<typeof makeActor>;
const pool = Array.from({ length: 6 }, (_, i) => makeActor(i));
let actors = pool.slice();
function profile(a: Actor) {
  return !royale && a.kind === "auto" ? legacy : catalog[a.kind];
}
function activate(a: Actor, slot: "primary" | "sidearm") {
  a.active = slot;
  a.reload = a.volley = 0;
  if (a === me) {
    gun = profile(a);
    names.gun = gun.name;
  }
  a.model.userData.variant(a.kind);
}
const me = actors[0],
  cell = new V();
let owner: Actor | null = null;
type Gear = "gun" | "fists" | "sword";
let secondary: "sword" | "fists" =
  localStorage.tideClose === "sword" ? "sword" : "fists";
let beginClose = localStorage.tideStart === "close",
  weapon: Gear = "gun",
  preview: Gear = "gun";
let scope = false,
  firePointer = -1,
  jumpPointer = -1,
  jumpHeld = false,
  buffer = 0,
  jumpBuffer = 0,
  vy = 0,
  airborne = false,
  grace = 0,
  land = 0;
let recovery = 0,
  swingTime = 0,
  swingLength = 0.4,
  arm = 1,
  quick = false,
  connected = false,
  lungeVx = 0,
  lungeVz = 0,
  lungeTime = 0;
const swingHits = new Set<Actor>();
const names = { gun: "主槍", fists: "拳頭", sword: "武士刀" };
let wheelOpen = false,
  selected: WeaponSlot = "primary",
  timeScale = 1,
  simClock = 0;
const slots: WeaponSlot[] = ["primary", "sidearm", "melee"];
function slotNow(): WeaponSlot {
  return weapon === "gun" ? me.active : "melee";
}
function renderWheel() {
  const p = me.kit.primary,
    b = me.kit.sidearm;
  const dial = $("wheel").querySelector<HTMLElement>(".dial")!;
  for (const [sel, w] of [
    [".ranged", p],
    [".pistol", b],
  ] as const)
    dial.querySelector(sel)!.innerHTML =
      icon(w.id) + "<span>" + catalog[w.id].name + " · " + w.load + "</span>";
  $("wheel").dataset.slot = selected;
  $("wheelSelection").textContent =
    selected === "melee" ? names[secondary] : catalog[me.kit[selected].id].name;
  $("wheelDetail").textContent =
    selected === "melee"
      ? "近戰"
      : me.kit[selected].load +
        " / " +
        (!royale && me.kit[selected].id === "auto"
          ? legacy
          : catalog[me.kit[selected].id]
        ).magazine;
  $("wheelMelee").textContent = names[secondary];
  $("wheelIcons").innerHTML = $(secondary).querySelector("svg")!.outerHTML;
  if (mobile)
    dial.querySelector(".wheelHint")!.textContent = "滑動選擇　放手確認";
}
let wheelPointer = -1,
  wx = 0,
  wy = 0,
  holdTimer = 0;
function pointWheel(x: number, y: number) {
  if (Math.hypot(x, y) < 18) return;
  const next =
    slots[
      (Math.round(((Math.atan2(y, x) + Math.PI / 2) * 3) / (2 * Math.PI)) + 3) %
        3
    ];
  if (next !== selected) {
    selected = next;
    renderWheel();
    beep(660, 0.04);
  }
}
function choose(slot: WeaponSlot) {
  if (slot === "melee") equip(secondary, true);
  else equip("gun", true, slot);
}
function openWheel() {
  if (
    driving ||
    wheelOpen ||
    me.dead ||
    swingTime ||
    dashTime ||
    switchTime ||
    recovery
  )
    return;
  me.volley = 0;
  wheelOpen = true;
  selected = slotNow();
  wx = wy = 0;
  shoot = scope = drag = false;
  buffer = jumpBuffer = 0;
  keys.delete("KeyA");
  keys.delete("KeyD");
  $("wheel").hidden = false;
  $("hud").classList.add("selecting");
  renderWheel();
}
function closeWheel(commit = false) {
  if (!wheelOpen) return;
  wheelOpen = false;
  $("wheel").hidden = true;
  $("hud").classList.remove("selecting");
  if (commit) choose(selected);
}
function advanceTime(seconds: number) {
  // Integrate the slowdown in real time, so the wheel stays responsive at low FPS.
  const target = wheelOpen ? C.wheel.scale : 1;
  const rate = wheelOpen ? C.wheel.enter : C.wheel.exit;
  const decay = Math.exp(-rate * seconds);
  const step = target * seconds + ((timeScale - target) * (1 - decay)) / rate;
  timeScale = target + (timeScale - target) * decay;
  return step;
}
let inspectMode = "full";
const angles = document.querySelectorAll<HTMLButtonElement>("#angles button");
for (const b of angles)
  b.onclick = () => {
    inspectMode = b.dataset.view!;
    spin = 0;
    selectGear();
  };
function selectGear() {
  if (preview !== "gun" && inspectMode === "item") inspectMode = "full";
  for (const b of angles) {
    b.disabled = preview !== "gun" && b.dataset.view === "item";
    b.setAttribute("aria-pressed", String(b.dataset.view === inspectMode));
  }
  for (const [id, chosen] of [
    ["sword", secondary === "sword"],
    ["fists", secondary === "fists"],
    ["primary", !beginClose && !sideStart],
    ["sideStart", sideStart],
    ["secondary", beginClose],
  ] as const)
    $(id).setAttribute("aria-pressed", String(chosen));
  $("secondary").textContent = names[secondary];
  for (const b of document.querySelectorAll<HTMLButtonElement>("#sizes button"))
    b.setAttribute("aria-pressed", String(+b.value === fieldSize));
  $("portKit").hidden = !royale;
  $("mapTitle").textContent = royale
    ? "外港工業區　 /　" + fieldSize + " 人大逃殺"
    : "雨後渡口　 /　3 VS 3";
  $("primary").textContent = catalog[startingClass].name;
  $("sideStart").textContent = catalog[sideId].name;
  for (const w of specs)
    $(w.id).setAttribute(
      "aria-pressed",
      String(w.id === startingClass || w.id === sideId),
    );
  const id = sidePreview ? sideId : startingClass;
  const w = !royale && id === "auto" ? legacy : catalog[id];
  $("stats").innerHTML =
    preview !== "gun"
      ? "<b>" + names[preview] + "</b>"
      : "<b>" +
        w.name +
        "</b>" +
        [
          ["威力", w.damage / 80],
          ["速度", 0.095 / w.interval],
          ["機動", w.move / 1.1],
        ]
          .map(
            ([label, x]) =>
              "<label>" +
              label +
              '<meter min="0" max="1" value="' +
              x +
              '"></meter></label>',
          )
          .join("");
  $("tip").textContent = royale
    ? "單人對 " + (fieldSize - 1) + " 名 AI · 淘汰不重生 · 進入藍圈，活到最後"
    : mobile
      ? "輕觸切換可更換武器。瞄準與射擊分開操作。"
      : "Q 掩體　按住 Tab 用 A／D 選武器　F 近戰";
}
for (const size of B.sizes) {
  const button = document.createElement("button");
  button.textContent = size + " 人";
  button.value = String(size);
  button.onclick = () => {
    fieldSize = size;
    selectGear();
  };
  $("sizes").append(button);
}
function lobby(battle: boolean) {
  fieldSize =
    B.sizes.find((n) => n === Number(localStorage.portSize)) ?? B.sizes[0];
  royale = battle;
  const stored = restored(battle);
  secondary = stored.melee;
  startingClass = stored.primary.id;
  sideId = stored.sidearm.id;
  const first = localStorage[battle ? "portStart" : "tideStart"];
  beginClose = first === "close";
  sideStart = first === "sidearm";
  prepare();
}
for (const w of specs) {
  const b = w.slot === "primary" ? document.createElement("button") : $(w.id);
  b.id = w.id;
  b.innerHTML = icon(w.id) + "<span>" + w.name + "</span>";
  if (w.slot === "primary") $("classes").append(b);
  b.onclick = () => {
    sidePreview = w.slot === "sidearm";
    if (sidePreview) sideId = w.id;
    else startingClass = w.id;
    preview = "gun";
    beginClose = sideStart = false;
    selectGear();
  };
}
$("sideStart").onclick = () => {
  sideStart = sidePreview = true;
  beginClose = false;
  preview = "gun";
  selectGear();
};
$("inspect").onpointerdown = (e) => {
  if ((e.target as Element).closest("button")) return;
  const el = $("inspect");
  el.setPointerCapture(e.pointerId);
  let prev = e.clientX;
  el.onpointermove = (m) => {
    spin += (m.clientX - prev) * 0.016;
    prev = m.clientX;
  };
  el.onlostpointercapture = () => (el.onpointermove = null);
};
function prepare() {
  resetPortView();
  actors.forEach((a) => (a.model.visible = a.ray.visible = false));
  resetMotion();
  inspectMode = "full";
  show("prep");
  spin = 0;
  sidePreview = sideStart;
  preview = beginClose ? secondary : "gun";
  selectGear();
}
for (const key of ["fists", "sword"] as const)
  $(key).onclick = () => {
    secondary = preview = key;
    selectGear();
  };
$("primary").onclick = () => {
  sidePreview = sideStart = beginClose = false;
  preview = "gun";
  selectGear();
};
$("secondary").onclick = () => {
  sideStart = false;
  beginClose = true;
  preview = secondary;
  selectGear();
};
$("ready").onclick = () => {
  const key = royale ? "port" : "tide";
  if (royale) localStorage.portSize = String(fieldSize);
  localStorage[key + "Main"] = startingClass;
  localStorage[key + "Side"] = sideId;
  localStorage[key + "Close"] = secondary;
  localStorage[key + "Start"] = beginClose
    ? "close"
    : sideStart
      ? "sidearm"
      : "gun";
  start();
};
$("cancel").onclick = () => show("home");
function equip(next: Gear, manual = false, slot = me.active) {
  if (manual) {
    if (
      driving ||
      me.dead ||
      recovery ||
      dashTime ||
      switchTime ||
      swingTime ||
      (weapon === next && (next !== "gun" || slot === me.active))
    )
      return;
    swapLength = switchTime =
      next === "gun" ? catalog[me.kit[slot].id].swap : C[next].swap;
    if (opts.sound) sound(audio, "swap");
  }
  if (next === "gun") activate(me, slot);
  weapon = next;
  for (const b of document.querySelectorAll<HTMLElement>("#belt div"))
    b.classList.toggle("active", slotNow() === b.dataset.id);
  shoot = scope = false;
  firePointer = -1;
  buffer = swingTime = 0;
  quick = false;
  me.volley = 0;
  me.reload = 0;
  me.focus = 0;
  me.model.userData.pose(weapon);
  $("swap").textContent =
    next === "gun"
      ? names[secondary]
      : me.active === "primary"
        ? "主槍"
        : "副槍";
  $("fire").textContent =
    next === "gun" ? "射擊" : next === "sword" ? "揮刀" : "出拳";
  $("scope").hidden = next !== "gun";
  $("shortcuts").textContent = mobile
    ? "左移動 · 右轉向 · 點彈量裝填 · 長按切換開輪盤 · Ⅱ 暫停"
    : "WASD 移動 · Shift 衝刺 · 滑鼠轉向 · 右鍵瞄準 · 左鍵攻擊 · 空白跳躍 · E 閃避 · Q 掩體 · V 換肩 · 按住 Tab ＋ A／D 換裝 · F 近戰 · R 裝填 · Esc 暫停";
}
function swap() {
  if (!me.dead) equip(weapon === "gun" ? secondary : "gun", true);
}
function strike(instant = false) {
  if (me.dead || dashTime || switchTime || swingTime || recovery) return;
  releaseCover();
  me.shield = 0;
  const sword = secondary === "sword";
  quick = instant && weapon === "gun";
  arm = -arm;
  me.volley = 0;
  me.reload = 0;
  me.focus = 0;
  scope = false;
  const spec = C[sword ? "sword" : "fists"];
  swingLength = spec.duration;
  swingTime = swingLength;
  connected = false;
  swingHits.clear();
  // Keep motion aligned to input even if the nearest actor is behind cover.
  const bestDir = new V(Math.sin(yaw), 0, -Math.cos(yaw));
  const lungeSpeed = spec.lunge;
  lungeVx = bestDir.x * lungeSpeed;
  lungeVz = bestDir.z * lungeSpeed;
  lungeTime = C.melee.advance;

  if (opts.sound) sound(audio, sword ? "swordSwing" : "swing", 1);
}
function closeHit(used?: Set<Actor>) {
  const sword = secondary === "sword",
    forward = new V(Math.sin(yaw), 0, -Math.cos(yaw));
  if (!sword && used?.size) return;
  const spec = C[sword ? "sword" : "fists"];
  const maxRange = spec.range,
    minDot = Math.cos((spec.arc * Math.PI) / 360);
  const candidates: { b: Actor; d: number; dir: T.Vector3 }[] = [];
  for (const b of actors) {
    if (
      !b.team ||
      b.dead ||
      protectedNow(b) ||
      used?.has(b) ||
      abs(b.p.y - me.p.y) > C.melee.height
    )
      continue;
    const delta = b.p.clone().sub(me.p);
    delta.y = 0;
    const d = delta.length();
    if (d > maxRange) continue;
    const dir = d > 0.001 ? delta.clone().normalize() : forward.clone();
    if (d > 0.25 && dir.dot(forward) < minDot) continue;
    const line = center(b).sub(center(me));
    if (line.length() > reach(center(me), line.clone().normalize())) continue;
    candidates.push({ b, d, dir });
  }
  if (!candidates.length) return;
  candidates.sort((a, b) => a.d - b.d);
  // Katana cleaves all targets in arc; fists hit closest target
  const targets = sword ? candidates : [candidates[0]];
  for (const { b, dir } of targets) {
    used?.add(b);
    connected = true;
    const kb = spec.push;
    b.kvx += dir.x * kb;
    b.kvz += dir.z * kb;
    if (!opts.reduced)
      contact(center(b), sword ? 12 : 8, sword ? 0xaef4ff : 0xffbe66);
    damage(me, b, spec.damage);
  }
  if (!opts.reduced) {
    hitstop = Math.max(hitstop, spec.stop);
    shake = Math.min(1, shake + spec.shake);
  }
}
function stepPlayer(dt: number) {
  const base = floor(me.p.x, me.p.z, me.p.y);
  if (!airborne && me.p.y - base > 0.31) airborne = true;
  grace = airborne ? Math.max(0, grace - dt) : M.grace;
  if (!dashTime && jumpBuffer > 0 && grace > 0) {
    airborne = true;
    releaseCover();
    vy = M.jump;
    grace = jumpBuffer = 0;
    if (opts.sound) sound(audio, "jump", 0.78);
  }
  jumpBuffer = Math.max(0, jumpBuffer - dt);
  if (airborne) {
    // Crisp fall gravity + variable jump height on early release
    const gravity =
      vy < 0 ? M.fall : !jumpHeld && vy > M.release ? M.short : M.rise;
    vy -= gravity * dt;
    me.p.y += vy * dt;
    const landedBase = floor(me.p.x, me.p.z, me.p.y);
    if (me.p.y <= landedBase && vy <= 0) {
      land = Math.min(1, -vy / 8.5);
      airborne = false;
      vy = 0;
      me.p.y = landedBase;
      if (!opts.reduced) shake = Math.min(1, shake + land * M.landShake);
      if (opts.sound) sound(audio, "land", 0.55 + land * 0.55);
    }
  } else me.p.y = base;
  land *= Math.exp(-dt * M.landDecay);
}

function protectedNow(a: Actor) {
  if (
    a.shield > 0 &&
    Math.hypot(a.p.x - a.origin.x, a.p.z - a.origin.z) >= C.spawn.radius
  )
    a.shield = 0;
  return a.shield > 0;
}
function spawn(a: Actor) {
  a.p.set([0, -1.8, 1.8][a.i % 3], 0, a.team ? -15 : 15);
  a.touchingCar = false;
  a.impactDelay = 0;
  if (royale) a.p.set(port.starts[a.i][0], 0, port.starts[a.i][1]);
  a.origin.copy(a.p);
  a.shield = C.spawn.seconds;
  a.life = 0;
  a.ray.visible = false;
  a.ray.scale.set(effects.width, effects.width, 1);
  a.model.userData.far(false);
  a.lodTime = a.distWalked = 0;
  a.wasFar = false;
  a.model.userData.resetGait();
  a.hp = 100;
  for (const slot of ["primary", "sidearm"] as const) {
    const w = a.kit[slot];
    w.load = (!royale && w.id === "auto" ? legacy : catalog[w.id]).magazine;
    w.cd = 0;
  }
  activate(a, a.active);
  a.load = profile(a).magazine;
  a.reload = 0;
  a.focus = 0;
  a.model.rotation.y = a.team ? 0 : Math.PI;
  a.dead = 0;
  a.fade = 0;
  a.cd = a === me ? 0 : C.spawn.ready;
  a.target = -1;
  a.reaction = a.burstLeft = a.coverTime = a.coverCd = 0;
  a.think = 0;
  a.kvx = a.kvz = 0;
  if (a === me) {
    releaseCover();
    coverBlend = 0;
    recovery = dashTime = dashCd = 0;
    hit = weakFlash = killFlash = hurt = emptyClickCd = switchTime = 0;
    swingHits.clear();
    vy = jumpBuffer = grace = land = 0;
    recoilPitch = recoilYaw = recoilKick = shake = hitstop = 0;
    lungeVx = lungeVz = lungeTime = 0;
    spread = effects.hip;
    airborne = false;
    equip(weapon);
    pivotY = me.p.y;
    cameraArm = 3;
    pullback = zoom = 0;
    drift.set(0, 0);
    resetMotion();
    yaw = 0;
    pitch = 0;
    assistUsed = 0;
  }
}
function size() {
  cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 1 ? K.portrait : K.fov;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(
    opts.low
      ? Math.min(1, 1200 / innerWidth)
      : opts.level === 1
        ? Math.min(1.2, 1500 / innerWidth)
        : Math.min(1.6, 2000 / innerWidth),
  );
  renderer.setSize(innerWidth, innerHeight);
}
function apply() {
  opts.low = opts.level === 0;
  Object.assign(D, C.levels[opts.difficulty] ?? C.levels[1]);
  localStorage.tide = JSON.stringify(opts);
  size();
  quality(opts.low, opts.level);
  $("touch").hidden = !mobile;
  document.body.classList.toggle("mobile", mobile);
  document.body.classList.toggle("left", opts.left);
  $("fire").style.width = $("fire").style.height = opts.size + "px";
  document.body.style.setProperty("--padSize", opts.size + "px");
  $("sound").innerHTML =
    '<svg width="23" height="21" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M3 9h4l5-5v16l-5-5H3z"/><path d="' +
    (opts.sound ? "M15 8q4 4 0 8M18 4q8 8 0 16" : "M16 9l6 6m-6 0 6-6") +
    '"/></svg>';
}
apply();
function clear() {
  clearTimeout(holdTimer);
  wheelPointer = -1;
  me.volley = 0;
  engine(false);
  closeWheel();
  timeScale = 1;
  releaseCover();
  drift.set(0, 0);
  dashTime = 0;
  keys.clear();
  shoot = drag = scope = jumpHeld = false;
  firePointer = jumpPointer = -1;
  buffer = jumpBuffer = 0;
  fx = fz = 0;
  joy = aim = -1;
  $("stick").style.transform = "";
  $("pad").style.left = "";
  $("pad").style.top = "";
  $("pad").style.bottom = "";
  $("pad").style.right = "";
  $("jump").classList.remove("active");
  $("swap").classList.remove("active");
}
function show(s: string) {
  state = s;
  ambience(audio, s === "play" && opts.sound, false);
  clear();
  $("home").hidden = s !== "home";
  $("prep").hidden = s !== "prep";
  $("hud").hidden = s !== "play";
  $("overlay").hidden = s === "play" || s === "home" || s === "prep";
  if (s !== "play" && document.pointerLockElement) document.exitPointerLock();
  if (s === "home") {
    resetPortView();
    royale = false;
    resetMotion();
    actors.forEach((a) => (a.model.visible = a.ray.visible = false));
    core.visible = true;
    core.position.set(0, 1, 0);
  }
}
function panel(title: string, body: string, buttons: [string, () => void][]) {
  $("panel").innerHTML = "<h2>" + title + "</h2>" + body;
  buttons.forEach(([name, action], i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = action;
    if (!i) b.className = "primary";
    $("panel").append(b);
  });
  $("panel").scrollTop = 0;
}
function play() {
  if (mobile && innerHeight > innerWidth) {
    show("rotate");
    panel("請橫放手機", "<p>轉到橫向後按繼續，即可使用雙指操作。</p>", [
      ["繼續", play],
      ["返回主頁", () => show("home")],
    ]);
    return;
  }
  show("play");
  if (!mobile)
    try {
      renderer.domElement
        .requestPointerLock()
        ?.catch(() => tell("按住右鍵拖曳轉向"));
    } catch {}
}
function pause() {
  if (state !== "play") return;
  show("pause");
  pauseMenu();
}
function pauseMenu() {
  panel("對戰暫停", "", [
    ["繼續對戰", play],
    ["設定", settings],
    ["重新開始", start],
    ["重新配裝", prepare],
    ["返回主頁", () => show("home")],
  ]);
}
function settings() {
  previous = state;
  show("settings");
  const fields = [
    ["assist", "輕度自動瞄準"],
    ["sound", "音效"],

    ["reduced", "減少動態及閃光"],
    ["left", "左手射擊"],
    ["sens", "觸控轉向", ".4", "2.5", ".1"],
    ["mouseSens", "滑鼠靈敏度", ".4", "2.5", ".1"],
    ["aimSens", "瞄準靈敏度", ".4", "1.6", ".05"],
    ["size", "射擊鍵大小", "60", "112", "2"],
  ];
  panel(
    "設定",
    '<label>畫質<select id="level"><option>低</option><option>中</option><option>高</option></select></label><label>AI 難度<select id="difficulty"><option>新手</option><option>普通</option><option>困難</option></select></label>' +
      fields
        .map(
          ([k, n, min, max, step]) =>
            "<label>" +
            n +
            '<input id="opt-' +
            k +
            '" ' +
            (min
              ? 'type="range" min="' +
                min +
                '" max="' +
                max +
                '" step="' +
                step +
                '" value="' +
                opts[k] +
                '"'
              : 'type="checkbox" ' + (opts[k] ? "checked" : "")) +
            "></label>",
        )
        .join(""),
    [
      [
        "完成",
        () => {
          show(previous);
          if (previous === "pause") pauseMenu();
        },
      ],
    ],
  );
  for (const key of ["level", "difficulty"]) {
    const el = $(key) as HTMLSelectElement;
    el.selectedIndex = opts[key];
    el.onchange = () => {
      opts[key] = el.selectedIndex;
      apply();
    };
  }
  fields.forEach(([k]) => {
    const el = $("opt-" + k) as HTMLInputElement;
    el.oninput = () => {
      opts[k] = el.type === "range" ? +el.value : el.checked;
      apply();
    };
  });
}
function start() {
  audio ??= new AudioContext();
  audio.resume();
  beep();
  initArena();
  actors.forEach((a) => {
    a.team = royale ? a.i : +(a.i >= 3);
    a.hpBar?.classList.toggle("ally", a.team === 0);
    a.kit =
      a === me
        ? kit(startingClass, sideId, secondary)
        : kit(
            royale
              ? list("primary")[a.i % 6].id
              : a.i === 3
                ? "auto"
                : a.i === 1 || a.i === 4
                  ? "smg"
                  : "trident",
            a.i % 2 ? "shade" : "onyx",
            "fists",
          );
    a.active = a === me && sideStart ? "sidearm" : "primary";
    spawn(a);
    a.life = 0;
    a.ray.visible = false;
  });
  equip(beginClose ? secondary : "gun");
  zoom = 0;
  remaining = royale ? B.duration : 240;
  lastBoard = "";
  helpTime = localStorage.tideControlsV3 ? 0 : effects.help;
  if (!royale) localStorage.tideControlsV3 = "1";
  $("shortcuts").style.opacity = helpTime ? "1" : "0";
  score = [0, 0];
  if (!royale) opening = 1 - opening;
  side = opening;
  delay = cool = reset = drop = kills = deliveries = hurt = hit = 0;
  owner = null;
  cell.set(0, 0, 0);
  eventTime = 0;
  $("event").textContent = "";
  if (royale) {
    helpTime = 6;
    $("shortcuts").textContent = mobile
      ? "靠近汽車或補給箱，點互動掣 · 搖桿駕駛"
      : "G 上落車／取補給 · WASD 駕駛 · Tab 換裝";
  }
  tell(royale ? "進入安全圈 · 最後一人勝出" : "跟隨 ◆ 搶奪電芯");
  play();
}
$("start").onclick = () => lobby(false);
$("battle").onclick = () => lobby(true);
$("pause").onclick = pause;
$("settings").onclick = settings;
$("sound").onclick = () => {
  opts.sound = !opts.sound;
  apply();
};
$("guide").onclick = () => {
  show("guide");
  panel(
    "遊玩指南",
    "<p>大逃殺　可選 16、24 或 40 人（包括你和 AI），撞擊傷害隨車速增加。留在藍圈內，最後一人勝出。靠近車輛或補給箱按 G 或點互動掣，WASD 或搖桿駕駛。綠箱補血，彩箱更換相應槍械。</p><p>◆　走近金色電芯自動拾取，帶回藍色基地得分。4 分鐘內先得 5 分或完場領先即勝。</p><p>◇　射中場中央上方的菱形開關，2 秒後光橋會換邊。橋下可沿兩旁斜坡離開。</p><p>電腦　WASD 移動，Shift 衝刺，E 方向閃避，滑鼠轉向，右鍵瞄準，左鍵攻擊，空白鍵跳躍，Q 前往或離開掩體，按住 Tab 減速並以 A／D 選武器，放開確認，1／2／3 主槍、副槍、近戰，V 換肩，F 快速近戰，R 裝填，Esc 暫停。未鎖定游標時可按住右鍵拖曳。</p><p>手機　左側搖桿推盡衝刺，點閃避沿移動方向突進，右側拖曳轉向，點一下瞄準可開關越肩視角，按住射擊可拖曳，輕觸彈量裝填。點武器名稱切換近戰，長按滑動選擇三欄裝備。點掩體快速靠近貨櫃，沿邊移動，再點離開。</p><p class=credits>面部改編自 Lee Perry-Smith 的 Infinite 3D Head Scan（triplegangers.com，<a href='https://creativecommons.org/licenses/by/3.0/' target='_blank' rel='noreferrer'>CC BY 3.0</a>），骨架動作源自 Mixamo。</p>",
    [
      ["戰前配裝", prepare],
      ["返回主頁", () => show("home")],
    ],
  );
};
onresize = () => {
  size();
  if (mobile && innerWidth < innerHeight) pause();
};
onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) pause();
};
onkeydown = (e) => {
  if (
    state === "play" &&
    e.code === "Tab" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    e.preventDefault();
    if (!e.repeat) openWheel();
    return;
  }
  if (wheelOpen) {
    e.preventDefault();
    if (e.code === "Escape") closeWheel();
    if (!e.repeat && (e.code === "KeyA" || e.code === "KeyD")) {
      selected =
        slots[(slots.indexOf(selected) + (e.code === "KeyD" ? 1 : 2)) % 3];
      renderWheel();
      beep(660, 0.04);
    }
    return;
  }
  if (e.code === "Escape") pause();
  if (state === "play") {
    keys.add(e.code);
    if (e.repeat || me.dead) return;
    if (royale && e.code === "KeyG") {
      interact();
      return;
    }
    if (driving) return;
    if (e.code === "KeyV") switchShoulder();
    if (e.code === "KeyE") dodge();
    if (e.code === "KeyR") refill();
    if (e.code === "Space") {
      e.preventDefault();
      jumpBuffer = M.buffer;
      jumpHeld = true;
    }
    if (e.code === "KeyQ") toggleCover();
    if (e.code === "KeyF") strike(true);
    if (e.code === "Digit1") choose("primary");
    if (e.code === "Digit2") choose("sidearm");
    if (e.code === "Digit3") choose("melee");
  }
};
onkeyup = (e) => {
  if (e.code === "Tab" && wheelOpen) {
    e.preventDefault();
    closeWheel(true);
  }
  keys.delete(e.code);
  if (e.code === "Space") jumpHeld = false;
};
oncontextmenu = (e) => e.preventDefault();
function mouseButtons(e: MouseEvent) {
  if (driving) return;
  if (
    wheelOpen ||
    state !== "play" ||
    me.dead ||
    (e.target as Element)?.closest("button")
  )
    return;
  scope = weapon === "gun" && !!(e.buttons & 2);
  if (!shoot && e.buttons & 1) buffer = gun.inputBuffer;
  shoot = !!(e.buttons & 1);
}
onmousedown = onmouseup = mouseButtons;
onpointerdown = (e) => {
  if (
    wheelOpen ||
    state !== "play" ||
    me.dead ||
    (e.target as Element).closest("button")
  )
    return;
  if (e.pointerType !== "mouse") e.preventDefault();
  const belt = (e.target as HTMLElement).closest<HTMLElement>("#belt div");
  if (belt && !driving) {
    choose(belt.dataset.id as WeaponSlot);
    return;
  }
  if (e.target === $("interact")) {
    interact();
    return;
  }
  if (e.target === $("shoulder")) {
    switchShoulder();
    return;
  }
  if (e.target === $("quickHit")) {
    if (!driving) strike(true);
    return;
  }
  if (e.target === $("cover")) {
    toggleCover();
    return;
  }
  if (e.target === $("dodge")) {
    dodge();
    return;
  }
  if (e.target === $("scope")) {
    scope = !scope;
    return;
  }
  if (e.target === $("jump")) {
    jumpPointer = e.pointerId;
    jumpHeld = true;
    jumpBuffer = M.buffer;
    $("jump").classList.add("active");
    return;
  }
  if (e.target === $("swap")) {
    if (wheelPointer !== -1) return;
    $("swap").classList.add("active");
    setTimeout(() => $("swap").classList.remove("active"), 130);
    wheelPointer = e.pointerId;
    oxAim = e.clientX;
    oyAim = e.clientY;
    holdTimer = window.setTimeout(() => {
      if (state === "play" && wheelPointer === e.pointerId) openWheel();
    }, C.wheel.holdMs);
    return;
  }
  if (e.target === $("ammo")) {
    refill();
    return;
  }
  const onPad = !!(e.target as Element).closest("#pad");
  const isMoveSide =
    mobile &&
    e.pointerType !== "mouse" &&
    joy === -1 &&
    e.target !== $("fire") &&
    (opts.left ? e.clientX > innerWidth * 0.5 : e.clientX < innerWidth * 0.5);
  if (onPad || isMoveSide) {
    joy = e.pointerId;
    if (onPad) {
      const b = $("pad").getBoundingClientRect();
      ox = b.left + b.width / 2;
      oy = b.top + b.height / 2;
    } else {
      // Dynamic floating joystick where the thumb lands
      ox = clamp(e.clientX, 62, innerWidth - 62);
      oy = clamp(e.clientY, 62, innerHeight - 62);
      const pad = $("pad");
      pad.style.left = ox - 52 + "px";
      pad.style.top = oy - 52 + "px";
      pad.style.right = "auto";
      pad.style.bottom = "auto";
    }
    stick(e);
    return;
  }
  if (e.target === $("fire")) {
    firePointer = e.pointerId;
    shoot = true;
    buffer = gun.inputBuffer;
    // Only bind fire finger to aiming if no other finger is currently aiming
    if (aim === -1) {
      aim = e.pointerId;
      drag = true;
      oxAim = e.clientX;
      oyAim = e.clientY;
    }
    return;
  }
  if (aim === -1 || e.pointerType === "mouse") {
    aim = e.pointerId;
    drag = true;
    oxAim = e.clientX;
    oyAim = e.clientY;
  }
};
let oxAim = 0,
  oyAim = 0;
function stick(e: PointerEvent) {
  const x = e.clientX - ox,
    y = e.clientY - oy,
    radius = Math.hypot(x, y),
    d = Math.max(1, radius);
  const amount =
    Math.min(1, Math.max(0, (radius - K.stickDead) / K.stickRange)) **
    K.stickCurve;
  fx = (amount * x) / d;
  fz = (amount * y) / d;
  $("stick").style.transform = "translate(" + fx * 38 + "px," + fz * 38 + "px)";
}
onpointermove = (e) => {
  if (wheelOpen) {
    if (e.pointerId === wheelPointer)
      pointWheel(e.clientX - oxAim, e.clientY - oyAim);
    else if (e.pointerType === "mouse")
      pointWheel((wx += e.movementX), (wy += e.movementY));
    return;
  }
  if (wheelOpen || state !== "play" || me.dead) return;
  if (e.pointerId === joy) return stick(e);
  if (driving) return;
  const lock = !!document.pointerLockElement;
  if (!lock && (!drag || aim !== e.pointerId)) return;
  const dx = lock ? e.movementX : e.clientX - oxAim,
    dy = lock ? e.movementY : e.clientY - oyAim;
  oxAim = e.clientX;
  oyAim = e.clientY;
  const v =
    e.pointerType === "touch" ? opts.sens * K.touch : opts.mouseSens * K.mouse;
  const speed = v * (1 - (1 - K.aim * opts.aimSens) * zoom);
  turn(
    dx * speed,
    dy * speed * (e.pointerType === "touch" ? K.touchVertical : K.vertical),
  );
};
onpointerup = onpointercancel = (e) => {
  if (e.pointerId === wheelPointer) {
    clearTimeout(holdTimer);
    wheelPointer = -1;
    if (wheelOpen) closeWheel(e.type === "pointerup");
    else if (e.type === "pointerup" && state === "play") swap();
    return;
  }
  if (e.type === "pointercancel" && e.pointerType === "mouse")
    shoot = scope = false;
  if (e.pointerId === joy) {
    joy = -1;
    fx = fz = 0;
    $("stick").style.transform = "";
    $("pad").style.left = "";
    $("pad").style.top = "";
    $("pad").style.bottom = "";
    $("pad").style.right = "";
  }
  if (e.pointerId === jumpPointer) {
    jumpPointer = -1;
    jumpHeld = false;
    $("jump").classList.remove("active");
  }
  if (e.pointerId === firePointer) {
    firePointer = -1;
    shoot = false;
  }
  if (e.pointerId === aim) {
    aim = -1;
    drag = false;
  }
};
const abs = Math.abs,
  clamp = T.MathUtils.clamp;
function gap(x: number, z: number) {
  return (
    !royale &&
    abs(z) > 3 &&
    abs(z) < 6 &&
    abs(x) < 5 &&
    (z > 0 ? 0 : 1) !== side
  );
}
function floor(x: number, z: number, y = 0) {
  let top = gap(x, z) ? -1.6 * clamp((5 - abs(x)) / 3, 0, 1) : 0;
  for (const [u, v, w, d, h] of walls)
    if (y >= h - 0.26 && abs(x - u) < w + 0.35 && abs(z - v) < d + 0.35)
      top = Math.max(top, h);
  return top;
}
function blocked(x: number, z: number, y = 0) {
  return walls.some(
    ([u, v, w, d, h]) =>
      y < h - 0.15 && abs(x - u) < w + 0.39 && abs(z - v) < d + 0.39,
  );
}
function parked(x: number, z: number) {
  if (!royale) return false;
  for (const { model } of port.cars) {
    if (model === driving) continue;
    const dx = x - model.position.x,
      dz = z - model.position.z;
    if (Math.abs(dx) > 2.7 || Math.abs(dz) > 2.7) continue;
    const c = Math.cos(model.rotation.y),
      s = Math.sin(model.rotation.y);
    if (abs(dx * c - dz * s) < 1.3 && abs(dx * s + dz * c) < 2.2) return true;
  }
  return false;
}
function move(a: Actor, x: number, z: number) {
  const p = a.p;
  const ok = (u: number, v: number) =>
    !blocked(u, v, p.y) && !parked(u, v) && floor(u, v, p.y) <= p.y + 0.34;
  if (ok(p.x + x, p.z)) p.x = clamp(p.x + x, -boundX, boundX);
  else if (a === me && abs(x) > 0.001 && abs(z) < 0.002) {
    // Gentle corner slide when grazing a crate edge
    for (const s of [-1, 1])
      if (ok(p.x + x, p.z + s * 0.22)) {
        p.z = clamp(p.z + s * Math.min(abs(x) * 0.65, 0.08), -boundZ, boundZ);
        break;
      }
  }
  if (ok(p.x, p.z + z)) p.z = clamp(p.z + z, -boundZ, boundZ);
  else if (a === me && abs(z) > 0.001 && abs(x) < 0.002) {
    for (const s of [-1, 1])
      if (ok(p.x + s * 0.22, p.z + z)) {
        p.x = clamp(p.x + s * Math.min(abs(z) * 0.65, 0.08), -boundX, boundX);
        break;
      }
  }
  if (a !== me) p.y = floor(p.x, p.z, p.y);
}
// Cardinal faces of the existing cargo boxes. A cover move never bypasses move().
type CoverFace = { x: number; z: number; nx: number; nz: number; half: number };
const faces: CoverFace[] = [];
function rebuildFaces() {
  faces.length = 0;
  for (const [x, z, w, d] of walls)
    for (const sign of [-1, 1]) {
      faces.push(
        { x: x + sign * (w + C.cover.offset), z, nx: sign, nz: 0, half: d },
        { x, z: z + sign * (d + C.cover.offset), nx: 0, nz: sign, half: w },
      );
    }
}
let coverFace: CoverFace | null = null,
  coverBlend = 0,
  attached = false,
  alongSpeed = 0,
  coverTimer = 0;
const destination = new T.Vector2();
function releaseCover() {
  alongSpeed = 0;
  coverFace = null;
  attached = false;
  coverTimer = 0;
  $("cover").textContent = "掩體";
  $("cover").classList.remove("active");
}
function toggleCover() {
  if (coverFace) {
    releaseCover();
    return;
  }
  if (me.dead || swingTime || dashTime || recovery) return;
  if (airborne || me.p.y !== 0) {
    tell("返回地面後再進入掩體");
    return;
  }
  const p = me.p;
  const sx = fx + Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  const sz = fz + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
  const input = Math.hypot(sx, sz);
  const heading = yaw + (input > 0.12 ? Math.atan2(sx, -sz) : 0);
  let best = Infinity;
  for (const face of faces) {
    const { x, z, nx, nz, half } = face;
    if ((p.x - x) * nx + (p.z - z) * nz < -0.13) continue;
    const slide = clamp(
      (p.x - x) * nz - (p.z - z) * nx,
      -half + 0.16,
      half - 0.16,
    );
    const gx = x + slide * nz,
      gz = z - slide * nx;
    const dx = gx - p.x,
      dz = gz - p.z,
      d = Math.hypot(dx, dz);
    if (d > C.cover.radius || abs(gx) > boundX - 0.05 || abs(gz) > boundZ - 0.1)
      continue;
    const alignment =
      (Math.sin(heading) * dx - Math.cos(heading) * dz) / Math.max(0.01, d);
    if (d > 1.45 && alignment < -0.2) continue;
    const front = nz * Math.cos(heading) - nx * Math.sin(heading);
    const cost = d * (1 - 0.38 * alignment) - C.cover.facingBias * front;
    if (cost >= best) continue;
    let valid = true;
    const steps = Math.max(1, Math.ceil(d / 0.16));
    for (let i = 1; i <= steps; i++) {
      const u = p.x + (dx * i) / steps,
        v = p.z + (dz * i) / steps;
      if (blocked(u, v) || parked(u, v) || gap(u, v)) {
        valid = false;
        break;
      }
    }
    if (valid) {
      coverFace = face;
      best = cost;
      destination.set(gx, gz);
    }
  }
  if (!coverFace) {
    tell("前方沒有可到達的掩體");
    return;
  }
  shoot = false;
  buffer = 0;
  coverTimer = C.cover.timeout;
  scope = false;
  drift.set(0, 0);
  $("cover").textContent = "離開";
  $("cover").classList.add("active");
}
function updateCover(dt: number, x: number, z: number) {
  if (!coverFace) return;
  const { nx, nz, half, x: cx, z: cz } = coverFace;
  const p = me.p,
    dx = destination.x - p.x,
    dz = destination.y - p.z;
  if (!attached) {
    coverTimer -= dt;
    if (coverTimer <= 0 || shoot || scope || airborne) {
      releaseCover();
      return;
    }
    if (Math.hypot(dx, dz) < 0.055) {
      attached = true;
      drift.set(0, 0);
      beep(285, 0.06);
    }
  }
  if (!attached) return;
  const wx = x * Math.cos(yaw) - z * Math.sin(yaw),
    wz = z * Math.cos(yaw) + x * Math.sin(yaw);
  if (
    wx * nx + wz * nz > 0.55 ||
    airborne ||
    Math.abs((p.x - cx) * nx + (p.z - cz) * nz) > 0.35
  ) {
    releaseCover();
    return;
  }
  const along = (p.x - cx) * nz - (p.z - cz) * nx;
  const limit = half + C.cover.edge;
  const wanted = clamp(wx * nz - wz * nx, -1, 1) * C.cover.slide;
  alongSpeed = T.MathUtils.damp(alongSpeed, wanted, C.cover.slideResponse, dt);
  const step = clamp(along + alongSpeed * dt, -limit, limit);
  destination.set(cx + step * nz, cz - step * nx);
}
let blocks: T.Box3[] = [],
  cameraBlocks: T.Box3[] = [];
function rebuildBounds() {
  rebuildFaces();
  blocks = walls.map(
    ([x, z, w, d, h]) =>
      new T.Box3(new V(x - w, 0, z - d), new V(x + w, h, z + d)),
  );
  if (royale) blocks.push(new T.Box3(new V(-X, -2, -Z), new V(X, 0, Z)));
  else {
    for (const sign of [-1, 1]) {
      blocks.push(
        new T.Box3(new V(-9, -2, sign * 9 - 3), new V(9, 0, sign * 9 + 3)),
      );
    }
    blocks.push(new T.Box3(new V(-9, -2, -3), new V(9, 0, 3)));
    // Expand static collision boxes once to protect the near-plane corners.
  }
  cameraBlocks = blocks.map((b) => b.clone().expandByScalar(K.padding));
}
rebuildBounds();
const probe = new T.Ray(),
  probePoint = new V();
function reach(p: T.Vector3, v: T.Vector3, obstacles = blocks) {
  const ray = probe.set(p, v),
    q = probePoint;
  let length = 90;
  for (const b of obstacles)
    if (ray.intersectBox(b, q)) length = Math.min(length, p.distanceTo(q));
  return length;
}
const eye = (a: Actor) =>
  a.p
    .clone()
    .add(new V(0, 1.42 - (a === me ? coverBlend * C.cover.crouch : 0), 0));
const center = (a: Actor) => a.p.clone().add(new V(0, 1.08, 0));
function turn(x: number, y: number) {
  let dx = x,
    dy = y;
  if (opts.assist && weapon === "gun") {
    const p = cam.position.clone(),
      dir = cam.getWorldDirection(new V());
    const near = actors
      .filter((a) => a.team && !a.dead)
      .map((a) => center(a).sub(p))
      .filter(
        (v) =>
          v.angleTo(dir) < K.assistCone &&
          v.length() < reach(p, v.clone().normalize()),
      );
    if (!near.length) assistUsed = 0;
    if (
      near.length === 1 &&
      (royale ||
        !new T.Ray(p, dir).intersectsSphere(
          new T.Sphere(toggle.position, 0.87),
        ))
    ) {
      const v = near[0],
        u = Math.atan2(v.x, -v.z) - yaw,
        h = Math.atan2(Math.sin(u), Math.cos(u)),
        k = pitch - Math.asin(v.y / v.length());
      if (h * x + k * y > 0) {
        const dist = Math.hypot(h, k),
          step = Math.min(
            K.assistMax - assistUsed,
            dist * K.assistPull,
            Math.hypot(x, y) * K.assistInput,
          );
        dx = K.assistSlow * x + (step * h) / dist;
        dy = K.assistSlow * y + (step * k) / dist;
        assistUsed += step;
      }
    }
  }
  yaw += dx;
  pitch = clamp(pitch - dy, -1.38, 1.38);
}
function hitBox(a: Actor) {
  const box = a.bounds;
  box.min.set(-0.32, 0, -0.31).add(a.p);
  box.max
    .set(0.32, 1.77 - (a === me ? coverBlend * C.cover.crouch : 0), 0.31)
    .add(a.p);
  return box;
}
function refill() {
  if (
    weapon === "gun" &&
    !swingTime &&
    !dashTime &&
    !recovery &&
    !switchTime &&
    me.load < gun.magazine &&
    !me.reload &&
    !me.dead
  ) {
    me.volley = 0;
    me.reload = gun.reload;
    scope = false;
    if (opts.sound) sound(audio, "reload", 0.85);
  }
}
let shoulder = 1,
  sideGoal = 1,
  swapLength = 0.2;
function switchShoulder() {
  if (!driving && !me.dead) {
    sideGoal *= -1;
    $("shoulder").textContent = sideGoal < 0 ? "左肩" : "右肩";
    tell(sideGoal < 0 ? "左肩視角" : "右肩視角");
  }
}
let pivotY = 0,
  zoom = 0,
  pullback = 0,
  cameraArm = 3;
function follow(dt: number) {
  zoom = T.MathUtils.damp(
    zoom,
    weapon === "gun" &&
      scope &&
      !swingTime &&
      !me.reload &&
      !switchTime &&
      !dashTime
      ? 1
      : 0,
    gun.aimSpeed,
    dt,
  );
  recoilPitch = T.MathUtils.damp(recoilPitch, 0, gun.returnRate, dt);
  recoilYaw = T.MathUtils.damp(recoilYaw, 0, gun.returnRate, dt);
  recoilKick = T.MathUtils.damp(recoilKick, 0, 16, dt);
  shake = Math.max(0, shake - dt * effects.shakeDecay);
  const shakeAmp = opts.reduced ? 0 : shake * shake * effects.amplitude;
  const shakeP = (Math.random() - 0.5) * shakeAmp;
  const shakeY = (Math.random() - 0.5) * shakeAmp;
  const view = (cam.aspect < 1 ? K.portrait : K.fov) - zoom * K.narrow;
  if (Math.abs(cam.fov - view) > 0.01) {
    cam.fov = view;
    cam.updateProjectionMatrix();
  }
  cam.rotation.set(
    clamp(pitch + (opts.reduced ? 0 : recoilPitch) + shakeP, -1.38, 1.38),
    -yaw + (opts.reduced ? 0 : recoilYaw) + shakeY,
    0,
    "YXZ",
  );
  const pivot = me.p
    .clone()
    .add(new V(0, K.height - (opts.reduced ? 0 : land * K.landing), 0));
  pivotY = clamp(
    T.MathUtils.damp(pivotY, me.p.y, K.verticalFollow, dt),
    me.p.y - 0.14,
    me.p.y + 0.14,
  );
  pivot.y += pivotY - me.p.y - coverBlend * C.cover.crouch;
  pullback = T.MathUtils.damp(
    pullback,
    weapon === "gun" ? 0 : K.melee,
    K.follow,
    dt,
  );
  const extra = pullback + (opts.reduced ? 0 : recoilKick);
  shoulder = T.MathUtils.damp(shoulder, sideGoal, K.shoulderRate, dt);
  const offset = new V(
    shoulder * (K.shoulder - K.inset * zoom - extra * 0.34),
    K.lift,
    K.distance - K.close * zoom + extra,
  ).applyQuaternion(cam.quaternion);
  const direction = offset.clone().normalize();
  let limit = Math.min(
    offset.length(),
    reach(pivot, direction, cameraBlocks) - 0.045,
  );
  for (const axis of ["x", "z"] as const) {
    const edge = axis === "x" ? boundX + 0.32 : boundZ + 0.27;
    if (Math.abs(direction[axis]) > 0.001)
      limit = Math.min(
        limit,
        (Math.sign(direction[axis]) * edge - pivot[axis]) / direction[axis],
      );
  }
  // Retract on contact immediately. Ease back out when the view clears.
  cameraArm = Math.max(
    0.04,
    Math.min(limit, T.MathUtils.damp(cameraArm, limit, K.restore, dt)),
  );
  cam.position.copy(pivot).addScaledVector(direction, cameraArm);
  // Gently lift camera when compressed against a wall so the character stays framed
  if (cameraArm < 0.72) cam.position.y += (0.72 - cameraArm) * 0.22;
  cam.position.y = Math.max(cam.position.y, me.p.y + 0.28);
  cam.updateMatrixWorld();
  me.model.visible =
    cameraArm > 0.42 && !me.dead && (abs(shoulder) > 0.28 || zoom < 0.55);
}
// Shared scratch values are local to a synchronous shot. Effects copy their endpoints.
const shotRay = new T.Ray(),
  shotOffset = new V(),
  shotPoint = new V(),
  shotEnd = new V(),
  shotRight = new V(),
  shotFrom = new V(),
  shotNearest = new V(),
  shotDelta = new V();
const flashSource = new V();
const shotDirection = new V();
const switchSphere = new T.Sphere(toggle.position, 0.77);
function fire(a: Actor, v: T.Vector3, screen = false) {
  if (a.reload || a.dead || a.load <= 0) return;
  const gun = profile(a);
  if (screen) {
    const scatter =
      (gun.spread +
        gun.travelSpread * Math.min(1, drift.length() / M.speed) +
        Math.max(0, spread - effects.hip) * gun.bloomSpread) *
        (1 - zoom * (1 - gun.aimSpread)) +
      (airborne ? gun.airSpread : 0);
    const theta = Math.random() * Math.PI * 2,
      radius = scatter * Math.sqrt(Math.random());
    v.add(
      shotOffset
        .set(Math.cos(theta) * radius, Math.sin(theta) * radius, 0)
        .applyQuaternion(cam.quaternion),
    ).normalize();
    const sight = shotRay.set(cam.position, v),
      hitPoint = shotPoint;
    let distance = reach(cam.position, v);
    for (const other of actors)
      if (
        other.team !== a.team &&
        !other.dead &&
        !protectedNow(other) &&
        sight.intersectBox(hitBox(other), hitPoint)
      )
        distance = Math.min(distance, hitPoint.distanceTo(cam.position));
    if (!royale && sight.intersectSphere(switchSphere, hitPoint))
      distance = Math.min(distance, hitPoint.distanceTo(cam.position));
    v = sight
      .at(distance + 0.025, new V())
      .sub(eye(a))
      .normalize();
  }
  a.model.userData.burst(opts.reduced);
  a.focus = gun.hold;
  a.shield = 0;
  if (--a.load <= 0) {
    if (a === me) refill();
    else a.reload = gun.reload;
  }

  const p = eye(a),
    q = shotPoint,
    ray = shotRay.set(p, v);
  let d = Math.min(gun.range, reach(p, v)),
    target: Actor | undefined;
  const sw =
    !royale && ray.intersectSphere(switchSphere, q)
      ? p.distanceTo(q)
      : Infinity;
  d = Math.min(sw, d);
  for (const b of actors) {
    if (b.team === a.team || b.dead || protectedNow(b)) continue;
    if (ray.intersectBox(hitBox(b), q) && q.distanceTo(p) < d) {
      target = b;
      d = q.distanceTo(p);
    }
  }
  // A short fan of virtual hits shares the same cooldown and feedback.
  if (a.kind === "scatter") {
    for (const b of actors) {
      if (b.team === a.team || b === target || b.dead || protectedNow(b))
        continue;
      const delta = center(b).sub(p),
        distance = delta.length();
      if (
        distance > gun.range ||
        delta.normalize().dot(v) < 0.986 ||
        reach(p, delta) < distance
      )
        continue;
      damage(a, b, Math.round(gun.damage * 0.42 * (a === me ? 1 : D.damage)));
      if (!opts.reduced) contact(center(b), effects.sparks, 0xffcf8a);
    }
  }
  const end = shotEnd.copy(p).addScaledVector(v, d);
  const right = shotRight.set(-v.z, 0, v.x);
  if (right.lengthSq() > 0.001) right.normalize();
  const from = shotFrom
    .copy(p)
    .addScaledVector(v, 0.56)
    .addScaledVector(right, 0.16)
    .add(new V(0, -0.07, 0));
  if (
    !opts.reduced &&
    !opts.low &&
    (a === me || p.distanceToSquared(me.p) < 81)
  )
    eject(a.model.userData.flashPosition(flashSource), right, a === me);
  // One unit cube per actor. Keep width in world units, even on reuse.
  const length = Math.min(effects.length, from.distanceTo(end));
  from.sub(end).setLength(length).add(end);
  const segment = q.copy(from).sub(end);
  const nearest = shotNearest
    .copy(end)
    .lerp(
      from,
      clamp(
        shotDelta.copy(cam.position).sub(end).dot(segment) /
          Math.max(0.0001, length * length),
        0,
        1,
      ),
    );
  a.ray.position.lerpVectors(from, end, 0.5);
  a.ray.scale.set(effects.width, effects.width, length);
  a.ray.material.opacity = effects.opacity;
  a.ray.lookAt(end);
  a.life =
    opts.reduced ||
    d < 0.65 ||
    nearest.distanceTo(cam.position) < effects.clearance
      ? 0
      : effects.lifetime;
  a.ray.visible = a.life > 0;
  a.cd = a === me ? gun.interval : Math.max(gun.interval, A.interval);
  if (a === me) {
    const adsFactor = 1 - (1 - gun.aimRecoil) * zoom;
    recoilPitch = Math.min(gun.maxRecoil, recoilPitch + gun.recoil * adsFactor);
    recoilYaw += (Math.random() - 0.5) * gun.sideKick * adsFactor;
    recoilKick = Math.min(gun.maxKick, recoilKick + gun.kick * adsFactor);
    spread = Math.min(effects.maxSpread, spread + effects.bloom * adsFactor);
    if (!opts.reduced) shake = Math.min(1, shake + effects.shake * adsFactor);
    if (opts.sound) sound(audio, a.kind);
  } else if (opts.sound) {
    const dist = p.distanceTo(me.p);
    if (dist < C.audio.range)
      sound(
        audio,
        dist < 9 ? a.kind : "distant",
        (1 - dist / C.audio.range) * 0.34,
      );
  }
  if (!opts.reduced) {
    if (target && end.distanceTo(cam.position) > effects.clearance)
      contact(
        end,
        target.hp <= gun.damage ? effects.sparks * 2 : effects.sparks,
        target.hp <= gun.damage ? 0xffb84d : 0xff6b35,
      );
    else if (
      !target &&
      d < gun.range &&
      end.distanceTo(cam.position) > effects.clearance
    )
      contact(
        end,
        effects.sparks,
        surface(end, blocks, walls.length, opts.low),
      );
  }
  if (!target) {
    if (sw === d && !cool && !delay && !reset) {
      delay = 2;
      beep(960, 0.3);
    }
    return;
  }
  const weak = a === me && end.y - target.p.y >= gun.weakHeight;
  damage(
    a,
    target,
    Math.round(
      gun.damage *
        (a === me ? 1 : D.damage) *
        (weak ? gun.weakMultiplier : 1) *
        (1 -
          (1 - gun.minDamage) *
            T.MathUtils.smoothstep(d, gun.fadeStart, gun.fadeEnd)),
    ),
    weak,
  );
}
function damage(a: Actor, target: Actor, points: number, weak = false) {
  if (
    target.dead ||
    (a !== target && target.team === a.team) ||
    protectedNow(target)
  )
    return;
  target.model.userData.hit();
  target.hp = Math.max(0, target.hp - points);
  const fatal = target.hp <= 0;
  if (a === me && a !== target) {
    hit = effects.hit;
    weakFlash = weak ? effects.weak : 0;
    if (fatal) {
      killFlash = effects.kill;
      if (!opts.reduced) shake = Math.min(1, shake + effects.killShake);
      if (opts.sound) sound(audio, "kill");
    } else if (opts.sound) sound(audio, weak ? "weak" : "contact");
  }
  if (target === me) {
    hurt = effects.hurt;
    dmgFrom.copy(a.p);
    if (!opts.reduced) shake = Math.min(1, shake + effects.hurtShake);
    if (opts.sound) sound(audio, "damage");
  }
  if (fatal) {
    target.dead = royale ? Infinity : 3;
    for (const bot of actors)
      if (bot.target === target.i) {
        bot.target = -1;
        bot.focus = bot.reaction = bot.burstLeft = 0;
      }
    if (target === me) {
      clear();
      switchTime = lungeTime = swingTime = me.reload = 0;
      announce("你已被擊倒", 156);
    }

    if (target === owner) {
      owner = null;
      cell.copy(target.p);
      drop = 10;
      announce("電芯掉落", 380);
    }
    if (a === me && a !== target) {
      kills++;
      announce(weak ? "弱點擊殺" : "擊殺對手", 1210);
    }
  }
}
// Breadth-first search on a one-metre grid, avoiding the open channel.
function waypoint(a: Actor, dest: T.Vector3) {
  const p = a.p;
  if (gap(p.x, p.z) && !(gap(dest.x, dest.z) && dest.z * p.z > 0))
    return new V(p.x >= 0 ? 5.6 : -5.6, 0, p.z);
  const tx = Math.round(dest.x),
    tz = Math.round(dest.z);
  if (gap(dest.x, dest.z) && !gap(p.x, p.z) && abs(p.x) < 5) {
    return waypoint(a, new V(p.x >= 0 ? 6 : -6, 0, dest.z));
  }
  const queue = [[Math.round(p.x), Math.round(p.z), 0, 0]],
    seen = new Set<number>();
  for (let n = 0; n < queue.length; n++) {
    const [x, z, u, v] = queue[n],
      key = x * 40 + z;
    if (seen.has(key)) continue;
    seen.add(key);
    if (
      (x === tx && z === tz) ||
      (blocked(tx, tz) && Math.hypot(x - dest.x, z - dest.z) < 1.05)
    )
      return n ? new V(u, 0, v) : dest.clone();
    for (const [i, j] of [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
    ]) {
      const X = x + i,
        Z = z + j;
      if (
        abs(X) > 8 ||
        abs(Z) > 17 ||
        blocked(X, Z) ||
        (gap(X, Z) && !gap(tx, tz)) ||
        (delay > 0 && abs(Z) > 3 && abs(Z) < 6 && abs(X) < 5 && !gap(tx, tz))
      )
        continue;
      queue.push([X, Z, n ? u : X, n ? v : Z]);
    }
  }
  return dest.clone();
}
// Keep objective routing independent from the visible opponent.
function objective(a: Actor) {
  const home = a.team ? -1 : 1;
  if (a === owner) return new V(0, 0, home * 15);
  const goal = (owner?.p ?? cell).clone();
  const lane =
    owner && owner.team === a.team
      ? (a.i - owner.i + 3) % 3 === 1
        ? 1
        : -1
      : a.i % 2
        ? 1
        : -1;
  if (owner) {
    if (owner.team === a.team) {
      goal.x += lane * A.escort;
      goal.z += home * (a.i % 2 ? 0.85 : -0.85);
    } else if (a.i % 3 !== 1) {
      goal.z -= home * A.intercept;
      goal.x += lane * 0.62;
    }
  } else if (!drop && a.i % 3 !== 1 && goal.distanceTo(a.p) > 4) goal.x += lane;
  goal.x = clamp(goal.x, -8, 8);
  goal.z = clamp(goal.z, -16, 16);
  if (blocked(goal.x, goal.z)) goal.copy(owner?.p ?? cell);
  return goal;
}
// Only use nearby reachable shelter. Never delay a delivery for cover.
function seekCover(a: Actor, foe: Actor) {
  const from = eye(foe),
    origin = eye(a);
  let best = A.coverRange;
  for (const [x, z, w, d] of walls) {
    if (abs(x - a.p.x) > w + best || abs(z - a.p.z) > d + best) continue;
    for (const sign of [-1, 1]) {
      for (const candidate of [
        new V(x + sign * (w + 0.62), 0, z),
        new V(x, 0, z + sign * (d + 0.62)),
      ]) {
        const distance = candidate.distanceTo(a.p);
        if (
          distance >= best ||
          abs(candidate.x) > boundX ||
          abs(candidate.z) > boundZ ||
          parked(candidate.x, candidate.z) ||
          gap(candidate.x, candidate.z) ||
          blocked(candidate.x, candidate.z)
        )
          continue;
        const point = candidate.clone();
        point.y = 1.15;
        if (reach(origin, point.clone().sub(origin).normalize()) < distance)
          continue;
        if (
          reach(from, point.clone().sub(from).normalize()) >=
          point.distanceTo(from)
        )
          continue;
        a.cover.copy(candidate);
        best = distance;
        a.coverTime = A.coverTime;
      }
    }
  }
  if (a.coverTime) a.think = 0;
  a.coverCd = A.coverTime * 3;
}
function supplies(a: Actor) {
  let choice: (typeof port.spares)[number] | undefined,
    best = A.supplies;
  for (const box of port.spares) {
    if (
      !box.g.visible ||
      box.g.position.distanceTo(port.zone) > port.radius - 2
    )
      continue;
    const d = box.g.position.distanceTo(a.p);
    if (d >= best) continue;
    if (
      box.kind === "health"
        ? a.hp > 65
        : a.kit[catalog[box.kind].slot].id === box.kind || a.i % 3 !== 0
    )
      continue;
    const dir = box.g.position.clone().sub(a.p);
    dir.y = 0;
    if (reach(eye(a), dir.normalize()) < d) continue;
    choice = box;
    best = d;
  }
  if (!choice) return false;
  if (best > 1.45) {
    a.path.copy(choice.g.position);
    return true;
  }
  choice.g.visible = false;
  if (choice.kind === "health") a.hp = Math.min(100, a.hp + 40);
  else {
    const slot = catalog[choice.kind].slot;
    a.kit[slot] = fresh(choice.kind);
    activate(a, slot);
    a.cd = profile(a).swap;
  }
  return false;
}
const aiLine = new V();
function ai(a: Actor, dt: number) {
  const p = a.p,
    e = eye(a);
  let foe: Actor | undefined,
    best = Infinity;
  for (const b of actors) {
    if (b.team === a.team || b.dead || protectedNow(b)) continue;
    const line = aiLine.copy(b.p).sub(e);
    line.y += 1.08;
    if (line.lengthSq() > A.range * A.range * (royale ? 1.83 : 1)) continue;
    const d = line.length();
    if (d > Math.min(profile(a).range, A.range * (royale ? 1.35 : 1))) continue;
    if (
      !royale &&
      b !== owner &&
      b.p.distanceTo(b.origin) < A.spawnMargin &&
      d > A.spawnRange
    )
      continue;
    const cost =
      d -
      (a.target === b.i ? A.switchBias : 0) -
      (b === owner ? A.carrierBias : 0);
    if (cost < best && reach(e, line.normalize()) > d) {
      foe = b;
      best = cost;
    }
  }
  if ((foe?.i ?? -1) !== a.target) {
    a.target = foe?.i ?? -1;
    a.reaction = foe ? (A.reaction + Math.random() * A.jitter) * D.reaction : 0;
    a.burstLeft = 0;
    a.focus = 0;
    a.think = 0;
  }
  if (
    a.active === "primary" &&
    a.reload &&
    foe &&
    a.kit.sidearm.load &&
    p.distanceTo(foe.p) < A.sideRange
  ) {
    activate(a, "sidearm");
    a.cd = Math.max(a.cd, profile(a).swap);
    a.reaction = A.reaction * 0.5;
  } else if (a.active === "sidearm" && !foe && !a.focus) {
    activate(a, "primary");
    if (!a.load) a.reload = profile(a).reload;
  }
  a.reaction = Math.max(0, a.reaction - dt);
  a.coverTime = Math.max(0, a.coverTime - dt);
  a.coverCd = Math.max(0, a.coverCd - dt);
  if (a === owner || (drop && !owner)) a.coverTime = 0;
  else if (foe && !a.coverCd && (a.reload || a.hp <= A.coverHp))
    seekCover(a, foe);
  const dest = a.coverTime ? a.cover : royale ? port.zone : objective(a);
  if ((a.think -= dt) <= 0) {
    if (royale) {
      const d = p.distanceTo(port.zone);
      if (d > port.radius * 0.7) {
        a.coverTime = 0;
        a.path.copy(port.next(p));
      } else if (a.coverTime) a.path.copy(a.cover);
      else if (!foe && supplies(a)) {
        /* Route to visible supply. */
      } else if (d > 8 && !foe) a.path.copy(port.next(p));
      else if (foe && best > 6) a.path.copy(foe.p);
      else {
        const theta = a.i * 2.4 + remaining * 0.22,
          rad = Math.min(7, port.radius * 0.57);
        a.path.set(
          port.zone.x + Math.sin(theta) * rad,
          0,
          port.zone.z + Math.cos(theta) * rad,
        );
      }
    } else a.path.copy(waypoint(a, dest));
    a.think = A.think;
  }
  const v = a.path.clone().sub(p);
  if (driving && abs(velocity) > 3) {
    const dx = p.x - me.p.x,
      dz = p.z - me.p.z,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      side = dx * c + dz * s,
      ahead = (dx * s - dz * c) * Math.sign(velocity);
    if (ahead > 0 && ahead < A.avoid && abs(side) < 1.95)
      v.set(c * Math.sign(side || 1), 0, s * Math.sign(side || 1));
  }
  v.y = 0;
  if (v.length() > 0.1) {
    v.normalize().multiplyScalar(
      dt * (owner === a ? A.carry : foe ? A.fight : A.run),
    );
    if (gap(p.x + v.x, p.z + v.z) && !gap(p.x, p.z) && !gap(dest.x, dest.z)) {
      if (abs(p.x) < 5.1) move(a, p.x >= 0 ? 0.15 : -0.15, 0);
      else move(a, 0, v.z);
    } else if (royale && parked(p.x + v.x, p.z + v.z)) {
      const sign = a.i % 2 ? 1 : -1;
      move(a, sign * v.z, -sign * v.x);
    } else move(a, v.x, v.z);
  }
  // Separate overlapping runners without pushing them off the walkway.
  for (const b of actors) {
    if (a === b || b.dead) continue;
    const dx = p.x - b.p.x,
      dz = p.z - b.p.z,
      d = Math.hypot(dx, dz);
    if (d < 0.67 && d > 0.001) {
      const force = ((0.67 - d) * Math.min(0.38, dt * 11)) / d;
      if (!gap(p.x + dx * force, p.z + dz * force))
        move(a, dx * force, dz * force);
    }
  }
  const look = foe ? foe.p : a.path;
  const delta = Math.atan2(look.x - p.x, look.z - p.z) - a.model.rotation.y;
  a.model.rotation.y +=
    Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-A.turn * dt));
  if (!foe || a.reaction > 0 || a.reload || a.coverTime) return;
  a.focus = 0.37;
  if (a.cd > 0 || Math.cos(delta) < A.aimDot) return;
  const origin = eye(a),
    aim = center(foe).sub(origin),
    distance = aim.length();
  if (
    distance > Math.min(profile(a).range, A.range * (royale ? 1.35 : 1)) ||
    reach(origin, aim.clone().normalize()) < distance
  )
    return;
  const error =
    ((A.error + A.distanceError * distance) *
      (a.burstLeft ? 1 : A.firstError)) /
    D.accuracy;
  const horizontal = (Math.random() * 2 - 1) * error;
  const heading = Math.atan2(aim.x, aim.z);
  aim.x += horizontal * Math.cos(heading);
  aim.z -= horizontal * Math.sin(heading);
  aim.y += (Math.random() * 2 - 1) * error * A.verticalError;
  if (!a.burstLeft)
    a.burstLeft =
      profile(a).mode === "burst"
        ? 3
        : profile(a).mode === "single"
          ? 1
          : A.burst;
  fire(a, aim.normalize());
  if (--a.burstLeft <= 0)
    a.cd = Math.max(a.cd, A.pause + Math.random() * A.pauseJitter);
}
let motor: OscillatorNode | undefined;
function engine(on: boolean) {
  if (!on || !opts.sound) {
    motor?.stop();
    motor = undefined;
    return;
  }
  if (motor) return;
  motor = audio.createOscillator();
  const env = audio.createGain();
  env.gain.value = 0.046;
  motor.type = "triangle";
  motor.frequency.value = 54;
  motor.connect(env).connect(audio.destination);
  motor.start();
}
const radar = ($("radar") as HTMLCanvasElement).getContext("2d")!;
function resetPortView() {
  if (port) port.world.visible = false;
  outerPort(false);
  bump = 0;
  driving = null;
  velocity = 0;
  $("hud").classList.remove("battle", "driving", "outside");
  $("interact").hidden = true;
  $("marker").hidden = false;
  for (const a of pool) {
    a.model.visible = a.ray.visible = false;
    if (a.hpBar) a.hpBar.hidden = true;
  }
}
function initArena() {
  resetPortView();
  if (royale) {
    port ??= createPort();
    while (pool.length < fieldSize) pool.push(makeActor(pool.length));
    port.world.visible = true;
    port.reset(fieldSize);
    outerPort(true);
    zoneTick = B.zoneTick;
    $("hud").classList.add("battle");
    $("marker").hidden = true;
  }
  actors = pool.slice(0, royale ? fieldSize : 6);
  boundX = royale ? X : 8.55;
  boundZ = royale ? Z : 17.3;
  walls = royale ? port.walls : dockWalls;
  rebuildBounds();
  quality(opts.low, opts.level);
}
function nearby() {
  const car = port.cars.find((c) => {
    const delta = c.model.position.clone().sub(me.p);
    const d = delta.length();
    return d < B.board && reach(eye(me), delta.normalize()) >= d;
  });
  const kit = port.spares.find(
    (k) => k.g.visible && k.g.position.distanceTo(me.p) < 2.2,
  );
  return { car, kit };
}
function interact() {
  if (
    !royale ||
    me.dead ||
    airborne ||
    swingTime ||
    switchTime ||
    dashTime ||
    wheelOpen
  )
    return;
  if (driving) {
    const angle = -driving.rotation.y;
    for (const side of [1, -1]) {
      const x = me.p.x + side * 1.75 * Math.cos(angle),
        z = me.p.z + side * 1.75 * Math.sin(angle);
      if (blocked(x, z) || parked(x, z) || abs(x) > X || abs(z) > Z) continue;
      me.p.set(x, 0, z);
      driving = null;
      velocity = 0;
      $("hud").classList.remove("driving");
      clear();
      pitch = 0;
      beep(350);
      return;
    }
    tell("兩邊受阻，先駛開");
    return;
  }
  const { car, kit } = nearby();
  if (car) {
    clear();
    me.reload = 0;
    me.shield = 0;
    coverBlend = 0;
    for (const a of actors) a.touchingCar = false;
    driving = car.model;
    me.p.copy(driving.position);
    yaw = -driving.rotation.y;
    pitch = -0.16;
    velocity = 0;
    $("hud").classList.add("driving");
    beep(190, 0.3);
  } else if (kit) {
    if (kit.kind === "health") {
      if (me.hp === 100) {
        tell("生命值已滿");
        return;
      }
      me.hp = Math.min(100, me.hp + 40);
      announce("已恢復生命", 850);
    } else {
      const slot = catalog[kit.kind].slot;
      me.kit[slot] = fresh(kit.kind);
      equip("gun", false, slot);
      swapLength = switchTime = gun.swap;
      announce("取得 " + names.gun, 730);
    }
    kit.g.visible = false;
  }
}
let bump = 0;
function collisionFX(p: T.Vector3) {
  if (bump > 0) return;
  bump = 0.23;
  if (opts.sound) sound(audio, "crash");
  if (!opts.reduced)
    contact(shotEnd.copy(p).add(new V(0, 0.72, 0)), 14, 0xffb44b);
}
function vehicleContacts() {
  const speed = abs(velocity),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    spec = B.impact;
  for (const a of actors) {
    if (a === me || a.dead) continue;
    const dx = a.p.x - me.p.x,
      dz = a.p.z - me.p.z;
    const side = dx * c + dz * s,
      front = dx * s - dz * c;
    const inside = abs(side) < 1.3 && abs(front) < 2.2;
    const entered = inside && !a.touchingCar;
    a.touchingCar = inside;
    if (
      !entered ||
      speed < spec.threshold ||
      front * velocity <= 0 ||
      a.impactDelay > 0 ||
      protectedNow(a)
    )
      continue;
    a.impactDelay = spec.cooldown;
    const push = spec.push * speed,
      lateral = side < 0 ? -1 : 1;
    a.kvx = push * (s * Math.sign(velocity) + c * lateral);
    a.kvz = push * (-c * Math.sign(velocity) + s * lateral);
    const before = a.hp;
    damage(me, a, Math.round(speed * spec.damagePerSpeed));
    collisionFX(a.p);
    tell(a.dead ? "撞擊淘汰" : "撞擊 −" + (before - a.hp));
  }
}
function drive(dt: number, x: number, z: number) {
  if (!driving) return;
  engine(true);
  if (motor) motor.frequency.value = 54 + abs(velocity) * 4;
  const input = clamp(-z, -1, 1);
  if (!opts.low && !opts.reduced)
    tire(me.p, yaw, velocity, input * velocity <= 0, dt);
  velocity = T.MathUtils.damp(
    velocity,
    input * (input < 0 ? B.reverse : B.drive),
    input * velocity > 0 ? B.acceleration : B.brake,
    dt,
  );
  const turn = clamp(x, -1, 1) * B.steer * dt * clamp(velocity / 4, -1, 1);
  const free = (x: number, z: number, a: number) => {
    for (const end of [-1, 0, 1]) {
      const u = x + Math.sin(a) * end,
        v = z - Math.cos(a) * end;
      if (
        abs(u) > X - 1.13 ||
        abs(v) > Z - 1.13 ||
        walls.some(
          ([cx, cz, w, d]) => abs(u - cx) < w + 1.13 && abs(v - cz) < d + 1.13,
        )
      )
        return false;
      if (
        port.cars.some(
          (c) =>
            c.model !== driving &&
            Math.hypot(c.model.position.x - u, c.model.position.z - v) < 2.6,
        )
      )
        return false;
    }
    return true;
  };
  if (free(me.p.x, me.p.z, yaw + turn)) yaw += turn;
  const px = me.p.x + Math.sin(yaw) * velocity * dt,
    pz = me.p.z - Math.cos(yaw) * velocity * dt;
  if (free(px, pz, yaw)) me.p.set(px, 0, pz);
  else {
    if (abs(velocity) > 4)
      collisionFX(
        shotPoint.set(
          px + Math.sin(yaw) * Math.sign(velocity) * 1.9,
          0,
          pz - Math.cos(yaw) * Math.sign(velocity) * 1.9,
        ),
      );
    velocity = 0;
  }
  vehicleContacts();
  driving.position.copy(me.p);
  driving.rotation.y = -yaw;
  me.model.visible = false;
  const pivot = me.p.clone().add(new V(0, 2, 0)),
    offset = new V(-Math.sin(yaw) * 6, 1.35, Math.cos(yaw) * 6).normalize();
  const limit = Math.min(6.15, reach(pivot, offset, cameraBlocks) - 0.2);
  cameraArm = Math.min(limit, T.MathUtils.damp(cameraArm, 6.15, 7, dt));
  cam.position.copy(pivot).addScaledVector(offset, Math.max(0.2, cameraArm));
  cam.position.y += Math.max(0, 4 - cameraArm) * 0.68;
  cam.lookAt(me.p.x + Math.sin(yaw) * 3, 1.12, me.p.z - Math.cos(yaw) * 3);
  bump = Math.max(0, bump - dt);
  if (!opts.reduced)
    cam.position.y += (0.075 * Math.sin(70 * bump) * bump) / 0.23;
  cam.fov = K.fov + Math.abs(velocity) * 0.35;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
function stepZone(dt: number) {
  port.shrink(B.duration - remaining);
  zoneTick -= dt;
  if (zoneTick > 0) return;
  zoneTick += B.zoneTick;
  for (const a of actors)
    if (
      !a.dead &&
      (remaining <= 0 ||
        Math.hypot(a.p.x - port.zone.x, a.p.z - port.zone.z) > port.radius)
    ) {
      damage(a, a, port.radius < 10 ? B.finalDamage : B.zoneDamage);
      if (a === me) dmgFrom.copy(port.zone);
    }
}
function drawRadar() {
  const ctx = radar;
  ctx.setTransform(2, 0, 0, 2, 100, 112);
  ctx.fillStyle = "#071929";
  ctx.fillRect(-50, -56, 100, 112);
  ctx.fillStyle = "#243647";
  for (const x of [-25, 0, 25]) {
    ctx.fillRect(x - 3, -Z, 6, 2 * Z);
    ctx.fillRect(-X, x - 3, 2 * X, 6);
  }
  ctx.fillStyle = "#728595";
  for (const [x, z, w, d] of walls) ctx.fillRect(x - w, z - d, 2 * w, 2 * d);
  ctx.beginPath();
  ctx.rect(-50, -56, 100, 112);
  ctx.arc(port.zone.x, port.zone.z, port.radius, 0, Math.PI * 2);
  ctx.fillStyle = "#c04e434d";
  ctx.fill("evenodd");
  ctx.beginPath();
  ctx.arc(port.zone.x, port.zone.z, port.radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#66efff";
  ctx.stroke();
  for (const kit of port.spares)
    if (kit.g.visible) {
      ctx.fillStyle = kit.kind === "health" ? "#57ef89" : "#dcdfee";
      ctx.fillRect(kit.g.position.x - 1.3, kit.g.position.z - 1.3, 2.6, 2.6);
    }
  ctx.fillStyle = "#ffae44";
  for (const { model } of port.cars)
    ctx.fillRect(model.position.x - 1.6, model.position.z - 1.6, 3.2, 3.2);
  ctx.translate(me.p.x, me.p.z);
  ctx.rotate(yaw);
  ctx.fillStyle = "#7fffff";
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(3.6, 3.5);
  ctx.lineTo(0, 2);
  ctx.lineTo(-3.6, 3.5);
  ctx.closePath();
  ctx.fill();
}
function portHud() {
  const alive = actors.filter((a) => !a.dead).length;
  if (me.dead || alive <= 1) {
    show("end");
    panel(
      !alive
        ? "無人倖存"
        : !me.dead
          ? "最後倖存者"
          : "第 " + Math.min(actors.length, alive + 1) + " 名",
      "<p>外港工業區 · 單人大逃殺</p><p>淘汰 " +
        kills +
        " 人　生存 " +
        Math.floor(B.duration - remaining) +
        " 秒</p>",
      [
        ["再玩一局", start],
        ["重新配裝", prepare],
        ["返回主頁", () => show("home")],
      ],
    );
    return true;
  }
  const outside =
    Math.hypot(me.p.x - port.zone.x, me.p.z - port.zone.z) > port.radius;
  $("hud").classList.toggle("outside", outside);
  const board =
    "<b>剩餘 " +
    alive +
    "/" +
    actors.length +
    "</b>　" +
    Math.floor(remaining / 60) +
    ":" +
    String(Math.floor(remaining % 60)).padStart(2, "0") +
    "　<b>淘汰 " +
    kills +
    "</b>";
  if (board !== lastBoard) {
    lastBoard = board;
    $("score").innerHTML = board;
  }
  $("goal").textContent = outside
    ? "圈外扣血 · 返回藍圈"
    : remaining > B.duration - B.wait
      ? "開始縮圈 " + Math.ceil(remaining - B.duration + B.wait) + " 秒"
      : "安全圈半徑 " + Math.ceil(port.radius) + " m";
  const { car, kit } = nearby();
  const label = driving
    ? "下車"
    : car
      ? "上車"
      : kit
        ? kit.kind === "health"
          ? "補血"
          : "取用 " + catalog[kit.kind].name
        : "";
  $("interact").hidden = !label;
  $("interact").textContent = (mobile ? "" : "G　") + label;
  $("className").textContent = driving
    ? Math.round(abs(velocity) * 3.6) + " km/h"
    : weapon === "gun"
      ? names.gun
      : names[weapon];
  drawRadar();
  return false;
}

function update(dt: number, t: number) {
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt);
    motion(dt);
    stepAir(dt, t, me.p, !opts.low && !opts.reduced);
    follow(dt);
    return;
  }
  remaining = Math.max(0, remaining - dt);
  recovery = Math.max(0, recovery - dt);
  dashCd = Math.max(0, dashCd - dt);
  helpTime = Math.max(0, helpTime - dt);
  $("shortcuts").style.opacity = String(Math.min(1, helpTime));
  switchTime = Math.max(0, switchTime - dt);
  eventTime -= dt;
  weakFlash -= dt;
  ttl -= dt;
  hit -= dt;
  killFlash -= dt;
  hurt -= dt;
  emptyClickCd = Math.max(0, emptyClickCd - dt);
  cool = Math.max(0, cool - dt);
  if (delay > 0 && (delay -= dt) <= 0) {
    side = 1 - side;
    cool = 6;
    delay = 0;
    beep(670, 0.3);
  }
  bridges.forEach((b, i) => {
    b.visible = !royale && (i === side || delay > 0);
    b.scale.x = i === side ? 1 : 0.05;
  });
  toggle.rotation.z = 0.785 + Math.sin(t * 5) * (delay ? 0.35 : 0.04);
  ((toggle.children[0] as T.Mesh).material as T.MeshBasicMaterial).color.set(
    cool ? 0x607d8a : delay ? 0xff6830 : colors[1 - side],
  );
  if (royale) stepZone(dt);
  let walked = 0;
  for (const a of actors) {
    a.kit.primary.cd -= dt;
    a.kit.sidearm.cd -= dt;
    a.focus -= dt;
    if (a.reload > 0 && (a.reload -= dt) <= 0) {
      a.reload = 0;
      a.load = profile(a).magazine;
      if (a === me && opts.sound) sound(audio, "reloadDone", 0.9);
    }
    a.impactDelay = Math.max(0, a.impactDelay - dt);
    a.shield = Math.max(0, a.shield - dt);
    protectedNow(a);
    a.life -= dt;
    a.ray.visible = a.life > 0;
    if (a.life > 0) {
      const fade = clamp(a.life / effects.lifetime, 0, 1);
      a.ray.scale.x = a.ray.scale.y = effects.width * (0.4 + 0.6 * fade);
      a.ray.material.opacity = effects.opacity * fade;
    }
    if (!a.dead && (abs(a.kvx) > 0.02 || abs(a.kvz) > 0.02)) {
      move(a, a.kvx * dt, a.kvz * dt);
      const kd = Math.exp(-C.melee.knockDecay * dt);
      a.kvx *= kd;
      a.kvz *= kd;
    }
    if (a.dead > 0) {
      if (a.wasFar) {
        a.model.userData.far(false);
        a.wasFar = false;
      }
      if (royale) {
        a.ray.visible = false;
        if (a.model.visible) {
          a.fade += dt;
          a.model.userData.stride(0, dt, 0, 0, true);
          a.model.visible = a.fade < 1.25;
        }
        continue;
      }
      a.dead -= dt;
      if (a.dead > 0) {
        if (a === me) {
          const ground = floor(me.p.x, me.p.z, me.p.y);
          vy = Math.min(0, vy) - 20 * dt;
          me.p.y = Math.max(ground, me.p.y + vy * dt);
          me.model.userData.pose(
            quick ? secondary : weapon,
            0,
            arm,
            me.p.y - ground,
          );
        }
        a.model.userData.stride(0, dt, 0, 0, true);
        a.model.visible = a.dead > 1.75;
        continue;
      }
      spawn(a);
      if (a === me) announce("已重生", 1040);
    }
    a.model.visible = true;
    const px = a.p.x,
      pz = a.p.z;
    if (a !== me) {
      ai(a, dt);
      const dx = a.p.x - px,
        dz = a.p.z - pz,
        distanceSq = a.p.distanceToSquared(me.p);
      const far = royale && distanceSq > C.lod.distance[opts.level] ** 2;
      if (far || a.wasFar)
        a.model.userData.far(far, t, Math.hypot(dx, dz) > 0.001);
      a.wasFar = far;
      if (far) {
        a.lodTime = a.distWalked = 0;
        continue;
      }
      a.lodTime += dt;
      a.distWalked += Math.hypot(dx, dz);
      if (royale && distanceSq > 144 && a.lodTime < C.lod.interval[opts.level])
        continue;
      const back =
        dx * Math.sin(a.model.rotation.y) + dz * Math.cos(a.model.rotation.y) <
        0;
      const ratio = a.lodTime / dt;
      a.model.userData.stride(
        a.distWalked,
        a.lodTime,
        a.focus > 0 && !a.reload ? 1 : 0,
        0,
        false,
        back,
        (a.reload * C.gun.reload) / profile(a).reload,
        dx * ratio,
        dz * ratio,
        0,
        0,
        a.coverTime ? 0.75 : 0,
      );
      a.lodTime = a.distWalked = 0;
      continue;
    }
    let x = fx + Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      z = fz + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
    if (driving) {
      drive(dt, x, z);
      continue;
    }
    if (wheelOpen) x = z = 0;
    updateCover(dt, x, z);
    coverBlend = T.MathUtils.damp(
      coverBlend,
      attached && !shoot && !scope ? 1 : 0,
      C.cover.transition,
      dt,
    );
    const sprint =
      (keys.has("ShiftLeft") ||
        keys.has("ShiftRight") ||
        (mobile && Math.hypot(fx, fz) > 0.96)) &&
      !scope &&
      !shoot &&
      !swingTime &&
      !me.reload;
    const speed =
        (M.speed *
          (swingTime || recovery ? C.melee.slow : 1) *
          (weapon === "gun" ? gun.move : C[weapon].move) *
          (1 - zoom * (1 - gun.aimMove)) *
          (owner === me ? M.carry : 1) *
          (sprint ? M.sprint : shoot && weapon === "gun" ? M.shoot : 1)) /
        Math.max(1, Math.hypot(x, z)),
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    const vx = (x * c - z * s) * speed,
      vz = (z * c + x * s) * speed;
    const reversing = drift.x * vx + drift.y * vz < 0;
    const response = airborne
      ? M.airControl
      : !x && !z
        ? M.brake
        : reversing
          ? M.reverse
          : M.accel;
    // Integrate the full exponential velocity curve, even on a slow frame.
    const decay = Math.exp(-response * dt),
      travel = (1 - decay) / response;
    let mx = vx * dt + (drift.x - vx) * travel,
      mz = vz * dt + (drift.y - vz) * travel;
    if (lungeTime > 0) {
      const stepL = Math.min(lungeTime, dt);
      mx += lungeVx * stepL;
      mz += lungeVz * stepL;
      lungeTime = Math.max(0, lungeTime - dt);
      const ld = Math.exp(-C.melee.drag * dt);
      lungeVx *= ld;
      lungeVz *= ld;
    }
    if (dashTime > 0) {
      const part = Math.min(dt, dashTime);
      const boost = part * M.dash * (owner === me ? M.carry : 1);
      mx = mx * (1 - part / dt) + dashVector.x * boost;
      mz = mz * (1 - part / dt) + dashVector.y * boost;
      dashTime = Math.max(0, dashTime - dt);
    }
    if (coverFace) {
      const dx = destination.x - me.p.x,
        dz = destination.y - me.p.z;
      const d = Math.max(0.0001, Math.hypot(dx, dz));
      const factor = attached
        ? 1
        : Math.min(1 - Math.exp(-C.cover.brake * dt), (C.cover.speed * dt) / d);
      mx = dx * factor;
      mz = dz * factor;
    }
    move(me, mx, mz);
    drift.x = vx + (drift.x - vx) * decay;
    drift.y = vz + (drift.y - vz) * decay;
    if (coverFace) drift.set(0, 0);
    if (Math.abs(me.p.x - px) < 1e-6) drift.x = 0;
    if (Math.abs(me.p.z - pz) < 1e-6) drift.y = 0;
    // Prevent player from clipping through other actors in close quarters
    for (const b of actors) {
      if (b === me || b.dead || abs(me.p.y - b.p.y) > 1.4) continue;
      const dx = me.p.x - b.p.x,
        dz = me.p.z - b.p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.68 && d > 0.001) {
        const push = ((0.68 - d) * Math.min(0.45, dt * 14)) / d;
        if (!gap(me.p.x + dx * push, me.p.z + dz * push))
          move(me, dx * push, dz * push);
      }
    }
    stepPlayer(dt);
    protectedNow(me);
    walked = Math.hypot(me.p.x - px, me.p.z - pz);

    const facing = Math.PI - yaw,
      delta = facing - me.model.rotation.y;
    const turnGap = Math.atan2(Math.sin(delta), Math.cos(delta));
    const lag = clamp(
      turnGap * Math.exp(-dt * (scope || shoot ? M.aimTurn : M.turn)),
      -M.turnLimit,
      M.turnLimit,
    );
    me.model.rotation.y = facing - lag;
    if (
      weapon !== "gun" &&
      (shoot || buffer > 0) &&
      !dashTime &&
      !switchTime &&
      !swingTime &&
      !recovery
    ) {
      strike();
      buffer = 0;
    }
    if (swingTime > 0) {
      swingTime = Math.max(0, swingTime - dt);
      const prog = 1 - swingTime / swingLength;
      const spec = C[secondary === "sword" ? "sword" : "fists"];
      if (
        !opts.reduced &&
        prog >= spec.start &&
        prog - dt / swingLength < spec.start
      )
        slashArc(me.p, yaw, pitch, secondary === "sword", arm);
      if (prog >= spec.start && prog <= spec.end) closeHit(swingHits);
      if (!swingTime && !connected) recovery = spec.miss;
      if (!swingTime) {
        quick = false;
        swingHits.clear();
      }
    }
    const height = Math.max(0, me.p.y - floor(me.p.x, me.p.z, me.p.y));
    me.model.userData.pose(
      quick ? secondary : weapon,
      swingTime ? 1 - swingTime / swingLength : 0,
      arm,
      height,
    );
    follow(dt);
    me.model.userData.lean = attached ? shoulder * (1 - coverBlend) : 0;
    me.model.userData.draw = switchTime / swapLength;
    me.model.userData.stride(
      walked,
      dt,
      (shoot || me.focus > 0 || zoom > 0.4) && !me.reload ? 1 : 0,
      pitch,
      false,
      z > 0.1,
      (me.reload * C.gun.reload) / gun.reload,
      me.p.x - px,
      me.p.z - pz,
      land,
      lag * 2,
      coverBlend,
    );
    if (weapon === "gun" && !me.load && !me.reload && !swingTime) refill();
    if (
      weapon === "gun" &&
      !swingTime &&
      !recovery &&
      ((gun.mode === "auto" && shoot) || buffer > 0 || me.volley > 0) &&
      !dashTime &&
      !switchTime &&
      me.cd <= 0 &&
      !me.reload
    ) {
      if (gun.mode === "burst" && !me.volley) me.volley = Math.min(3, me.load);
      fire(me, cam.getWorldDirection(shotDirection), true);
      if (me.volley > 0) {
        me.volley--;
        if (!me.volley) me.cd = C.burstGap;
      }
      buffer = 0;
    } else if (
      weapon === "gun" &&
      (shoot || buffer > 0) &&
      me.reload > 0 &&
      emptyClickCd <= 0
    ) {
      if (opts.sound) sound(audio, "empty", 0.7);
      emptyClickCd = 0.36;
      buffer = 0;
    }
    buffer = Math.max(0, buffer - dt);
  }
  motion(dt);
  stepAir(dt, t, me.p, !opts.low && !opts.reduced);
  if (me.model.userData.step && opts.sound && !airborne && !me.dead)
    sound(
      audio,
      wet(me.p.x, me.p.z)
        ? "water"
        : !royale && abs(me.p.z) > 3 && abs(me.p.z) < 6
          ? "deck"
          : "step",
      0.5 + Math.min(1, walked / dt / 6) * 0.47,
    );
  $("scope").classList.toggle("active", scope);
  $("fire").classList.toggle("active", shoot);
  $("equipped").textContent =
    weapon === "gun"
      ? (me.active === "primary" ? "01　" : "02　") + names.gun
      : "03　近戰";
  $("ammo").textContent =
    weapon !== "gun"
      ? names[weapon]
      : me.reload
        ? "裝填中 " + me.reload.toFixed(1)
        : String(me.load).padStart(2, "0") + "  /  " + gun.magazine;
  $("ammo").classList.toggle(
    "empty",
    weapon === "gun" && (me.load < 5 || me.reload > 0),
  );
  if (!royale) {
    reset = Math.max(0, reset - dt);
    if (!owner && !reset) {
      if (drop > 0 && (drop -= dt) <= 0) cell.set(0, 0, 0);
      cell.y = floor(cell.x, cell.z);
      for (const a of actors)
        if (!a.dead && cell.distanceTo(a.p) < 1.1) {
          owner = a;
          announce(
            a === me ? "取得電芯" : a.team ? "對方取得電芯" : "隊友取得電芯",
            a.team ? 460 : 980,
          );
          break;
        }
    }
    if (
      owner &&
      abs(owner.p.x) < 2.55 &&
      owner.p.z * (owner.team ? -1 : 1) > 13
    ) {
      score[owner.team]++;
      if (side === owner.team) delay = 2;
      else delay = 0;
      cool = 0;
      if (owner === me) deliveries++;
      announce(
        owner.team ? "對方交付電芯 +1" : "我方交付電芯 +1",
        owner.team ? 270 : 1400,
      );
      owner = null;
      drop = 0;
      reset = 3;
      cell.set(0, 0, 0);
    }
    core.visible = !reset && owner !== me;
    core.position.copy(owner ? owner.p : cell);
    core.position.y += (owner ? 2.55 : 1.12) + Math.sin(t * 3) * 0.11;
    core.rotation.y = t * 2;
    const seconds = Math.ceil(remaining);
    const board =
      "<b>" +
      score[0] +
      "</b>　" +
      Math.floor(seconds / 60) +
      ":" +
      String(seconds % 60).padStart(2, "0") +
      "　<b>" +
      score[1] +
      "</b>";
    if (board !== lastBoard) {
      $("score").innerHTML = board;
      lastBoard = board;
    }
  } else {
    if (portHud()) return;
  }
  $("dodge").textContent = dashCd ? dashCd.toFixed(1) : "閃避";
  $("dodge").classList.toggle("cooling", dashCd > 0);
  $("event").hidden = eventTime <= 0;
  $("status").textContent = me.dead
    ? ""
    : dashTime
      ? "閃避"
      : switchTime
        ? "切換 · " + names[weapon]
        : swingTime
          ? secondary === "sword"
            ? "揮刀"
            : "出拳"
          : recovery
            ? "落空 · 收勢"
            : me.shield > 0
              ? "出生保護 " + me.shield.toFixed(1) + " 秒"
              : coverFace
                ? attached
                  ? mobile
                    ? "掩體中 · 點離開"
                    : "掩體中 · Q 離開"
                  : "前往掩體"
                : dashCd && !mobile
                  ? "閃避 " + dashCd.toFixed(1) + " 秒"
                  : "";
  const low = me.hp <= effects.low && !me.dead;
  $("hp").classList.toggle("low", low);
  $("hp").textContent = (low ? "低血量 " : "✚　") + me.hp + " / 100";
  $("hp").style.borderColor = low ? "salmon" : "cyan";
  if (!royale)
    $("goal").textContent = reset
      ? "電芯重置中"
      : owner === me
        ? "帶回藍色基地"
        : owner
          ? owner.team
            ? "攔截對方電芯"
            : "護送隊友"
          : "搶奪電芯";
  $("notice").textContent = me.dead
    ? "重生倒數 " + Math.ceil(me.dead)
    : me.p.y < -0.25
      ? "← 沿兩側斜坡返回橋面 →"
      : delay
        ? "光橋切換 " + Math.ceil(delay)
        : ttl > 0
          ? msg
          : "";
  // Dynamic crosshair bloom, weapon mode, parallax occlusion & hit/kill markers
  const moveSpeed = walked / Math.max(0.001, dt);
  const baseSpread =
    (weapon === "gun" ? (scope ? effects.scoped : effects.hip) : 4) +
    Math.min(7, moveSpeed * effects.moving) +
    (airborne ? effects.jumping : 0);
  spread = T.MathUtils.damp(spread, baseSpread, effects.settle, dt);
  const cross = $("cross");
  cross.style.setProperty("--spread", spread.toFixed(1) + "px");
  cross.classList.toggle("ads", weapon === "gun" && zoom > 0.45);
  cross.classList.toggle("melee", weapon !== "gun");
  cross.classList.toggle("hit", (hit > 0 || weakFlash > 0) && killFlash <= 0);
  cross.classList.toggle("weak", weakFlash > 0 && killFlash <= 0);
  cross.classList.toggle("kill", killFlash > 0);
  let parallaxBlocked = false;
  if (weapon === "gun" && !me.dead && !driving) {
    const cDir = cam.getWorldDirection(new V());
    const cRay = new T.Ray(cam.position, cDir);
    const hp = new V();
    let camDist = reach(cam.position, cDir);
    let seesTarget = false;
    for (const b of actors)
      if (b.team && !b.dead && cRay.intersectBox(hitBox(b), hp)) {
        const d = hp.distanceTo(cam.position);
        if (d < camDist) {
          camDist = d;
          seesTarget = true;
        }
      }
    if (seesTarget) {
      const aimPt = cRay.at(camDist, new V());
      const mEye = eye(me);
      const mDir = aimPt.clone().sub(mEye);
      const mDist = mDir.length();
      if (reach(mEye, mDir.normalize()) < mDist - 0.45) parallaxBlocked = true;
    }
  }
  cross.classList.toggle("blocked", parallaxBlocked);

  // Reload progress bar under crosshair
  const rBar = $("reloadBar");
  rBar.hidden = !!me.dead || !(switchTime || (weapon === "gun" && me.reload));
  if (!rBar.hidden) {
    (rBar.firstElementChild as HTMLElement).style.width =
      Math.round(
        (1 - (switchTime ? switchTime / swapLength : me.reload / gun.reload)) *
          100,
      ) + "%";
  }

  // Directional damage indicator
  const dArc = $("dmgDir");
  if (hurt > 0) {
    const relX = dmgFrom.x - me.p.x,
      relZ = dmgFrom.z - me.p.z;
    const bearing = Math.atan2(relX, -relZ) - yaw;
    dArc.style.opacity = String(clamp((hurt / effects.hurt) * 1.6, 0, 0.95));
    dArc.style.transform = "rotate(" + bearing.toFixed(3) + "rad)";
  } else {
    dArc.style.opacity = "0";
  }

  // World-space health bars for visible enemies (and damaged allies)
  const myEye = eye(me);
  for (const a of actors) {
    if (!a.hpBar) continue;
    const showBar = !a.dead && (royale || a.team === 1 || a.hp < 100);
    if (!showBar) {
      a.hpBar.hidden = true;
      continue;
    }
    const headPos = a.p.clone().add(new V(0, 2.02, 0));
    const inFront = headPos.clone().applyMatrix4(cam.matrixWorldInverse).z < 0;
    const toTarget = center(a).sub(myEye);
    const dist = toTarget.length();
    const visible =
      inFront && dist < 24 && reach(myEye, toTarget.normalize()) > dist - 0.5;
    if (!visible) {
      a.hpBar.hidden = true;
      continue;
    }
    headPos.project(cam);
    a.hpBar.hidden = abs(headPos.x) > 1.05 || abs(headPos.y) > 1.05;
    if (!a.hpBar.hidden) {
      a.hpBar.style.left = 50 + headPos.x * 50 + "%";
      a.hpBar.style.top = 50 - headPos.y * 50 + "%";
      (a.hpBar.firstElementChild as HTMLElement).style.width = a.hp + "%";
    }
  }

  $("hud").classList.toggle(
    "critical",
    me.hp <= effects.low && !me.dead && !opts.reduced,
  );
  $("hp").style.setProperty("--shield", me.hp + "%");
  $("hud").style.boxShadow =
    hurt > 0 && !opts.reduced
      ? "inset 0 0 100px rgba(222,49,17," +
        Math.min(0.75, hurt / effects.hurt) +
        ")"
      : low
        ? "inset 0 0 52px #d52c172e"
        : "none";
  if (royale) return;
  const m = $("marker"),
    pos = owner === me ? new V(0, 1.6, 15) : core.position.clone();
  const back = pos.clone().applyMatrix4(cam.matrixWorldInverse).z >= 0;
  pos.project(cam);
  m.hidden = reset > 0;
  m.style.left =
    clamp(back ? (pos.x < 0 ? 95 : 5) : 50 + pos.x * 50, 5, 95) + "%";
  m.style.top = clamp(back ? 50 : 50 - pos.y * 50 - 6, 18, 85) + "%";
  m.textContent =
    back || abs(pos.x) > 0.94
      ? parseFloat(m.style.left) < 50
        ? "◀"
        : "▶"
      : "◆";
  if (!remaining || Math.max(...score) >= 5) {
    show("end");
    panel(
      score[0] === score[1]
        ? "平局"
        : score[0] > score[1]
          ? "我方勝出"
          : "對方勝出",
      "<p>藍隊 " +
        score[0] +
        "　：　" +
        score[1] +
        " 紅隊</p><p>個人交付 " +
        deliveries +
        "　成功攔截 " +
        kills +
        "</p>",
      [
        ["再玩一局", start],
        ["重新配裝", prepare],
        ["返回主頁", () => show("home")],
      ],
    );
  }
}
show("home");
let last = performance.now();
function frame(now: number) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (state === "play") {
    ambience(audio, opts.sound, me.focus > 0 || hurt > 0 || swingTime > 0);
    const scaled = advanceTime(elapsed);
    const n = Math.ceil(scaled / 0.033);
    for (let i = 0; i < n && state === "play"; i++) {
      simClock += scaled / n;
      update(scaled / n, simClock);
    }
  }
  paint(
    state === "home" ||
      state === "prep" ||
      state === "guide" ||
      (state === "settings" && previous === "home"),
    now / 1000,
    state === "prep" ? preview : "",
    state === "prep" ? (sidePreview ? sideId : startingClass) : "auto",
    state === "prep" ? spin : 0,
    inspectMode,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
