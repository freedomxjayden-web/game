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
  walls,
  toggle,
  quality,
} from "./scene";
const $ = (id: string) => document.getElementById(id)!;
const mobile =
  matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
const opts = {
  assist: mobile,
  sound: true,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  low: mobile,
  left: false,
  size: 78,
  sens: 1,
  ...JSON.parse(localStorage.tide || "{}"),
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
  spread = 6,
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
  ttl = 1.55;
}
const actors = Array.from({ length: 6 }, (_, i) => {
  const team = +(i >= 3),
    model = person(scene, i);
  model.scale.set(
    [1, 0.92, 1.06, 0.97, 1.05, 0.96][i],
    [1, 1.025, 0.97, 1.01, 0.982, 1.02][i],
    1,
  );
  const ray = box(scene, 0, 0, 0, 0.018, 0.018, 1, 0xffe4a8, 0, true);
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
    model,
    p: model.position,
    ray,
    hpBar,
    life: 0,
    hp: 100,
    dead: 0,
    cd: 0,
    path: new V(),
    think: 0,
    focus: 0,
    load: 18,
    reload: 0,
    kvx: 0,
    kvz: 0,
  };
});
type Actor = (typeof actors)[number];
const me = actors[0],
  cell = new V();
let owner: Actor | null = null;
type Gear = "gun" | "fists" | "sword";
let secondary: Gear = localStorage.tideClose === "sword" ? "sword" : "fists";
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
let swingTime = 0,
  swingLength = 0.4,
  arm = 1,
  quick = false,
  connected = false,
  lungeVx = 0,
  lungeVz = 0,
  lungeTime = 0;
const swingHits = new Set<Actor>();
const names = { gun: "主槍", fists: "拳頭", sword: "武士刀" };
function selectGear() {
  for (const [id, chosen] of [
    ["sword", secondary === "sword"],
    ["fists", secondary === "fists"],
    ["primary", !beginClose],
    ["secondary", beginClose],
  ] as const)
    $(id).setAttribute("aria-pressed", String(chosen));
  $("secondary").textContent = names[secondary];
  $("tip").textContent = mobile
    ? "輕觸切換可更換武器。瞄準與射擊分開操作。"
    : "Q 切換武器　 F 快速近戰　 空白鍵跳躍";
}
function prepare() {
  actors.forEach((a) => (a.model.visible = a.ray.visible = false));
  resetMotion();
  show("prep");
  preview = beginClose ? secondary : "gun";
  selectGear();
}
for (const key of ["fists", "sword"] as const)
  $(key).onclick = () => {
    secondary = preview = key;
    selectGear();
  };
$("primary").onclick = () => {
  beginClose = false;
  preview = "gun";
  selectGear();
};
$("secondary").onclick = () => {
  beginClose = true;
  preview = secondary;
  selectGear();
};
$("ready").onclick = () => {
  localStorage.tideClose = secondary;
  localStorage.tideStart = beginClose ? "close" : "gun";
  start();
};
$("cancel").onclick = () => show("home");
function equip(next: Gear) {
  weapon = next;
  shoot = scope = false;
  firePointer = -1;
  buffer = swingTime = 0;
  quick = false;
  me.reload = 0;
  me.focus = 0;
  me.model.userData.pose(weapon);
  $("swap").textContent = names[next === "gun" ? secondary : "gun"];
  $("fire").textContent =
    next === "gun" ? "射擊" : next === "sword" ? "揮刀" : "出拳";
  $("scope").hidden = next !== "gun";
  $("shortcuts").textContent =
    next === "gun"
      ? "右鍵 瞄準　左鍵 射擊　空白鍵 跳躍　Q " + names[secondary] + "　F 近戰"
      : "左鍵 " + $("fire").textContent + "　空白鍵 跳躍　Q 主槍";
}
function swap() {
  if (!me.dead && (!swingTime || swingTime < swingLength * 0.25))
    equip(weapon === "gun" ? secondary : "gun");
}
function strike(instant = false) {
  if (me.dead || swingTime > swingLength * 0.18) return;
  const sword = secondary === "sword";
  quick = instant && weapon === "gun";
  arm = -arm;
  me.reload = 0;
  me.focus = 0;
  scope = false;
  swingLength = sword ? 0.56 : 0.34;
  swingTime = swingLength;
  connected = false;
  swingHits.clear();
  // Forward lunge with light magnetism toward an enemy directly ahead
  const fwd = new V(Math.sin(yaw), 0, -Math.cos(yaw));
  let bestDir = fwd;
  let bestDist = sword ? 3.4 : 2.6;
  for (const b of actors) {
    if (!b.team || b.dead || abs(b.p.y - me.p.y) > 1.2) continue;
    const dVec = b.p.clone().sub(me.p);
    dVec.y = 0;
    const dist = dVec.length();
    if (dist > 0.65 && dist < bestDist) {
      const dir = dVec.clone().normalize();
      if (dir.dot(fwd) > 0.62) {
        bestDist = dist;
        bestDir = dir;
      }
    }
  }
  const lungeSpeed = sword ? 5.2 : 3.8;
  lungeVx = bestDir.x * lungeSpeed;
  lungeVz = bestDir.z * lungeSpeed;
  lungeTime = 0.13;
  if (!opts.reduced) slashArc(me.p, yaw, pitch, sword, arm);
  if (opts.sound) sound(audio, sword ? "swordSwing" : "swing", 1);
}
function closeHit(used?: Set<Actor>) {
  const sword = secondary === "sword",
    forward = new V(Math.sin(yaw), 0, -Math.cos(yaw));
  const maxRange = sword ? 2.45 : 1.68;
  const minDot = sword ? 0.22 : 0.42;
  const candidates: { b: Actor; d: number; dir: T.Vector3 }[] = [];
  for (const b of actors) {
    if (!b.team || b.dead || used?.has(b) || abs(b.p.y - me.p.y) > 1.25)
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
    const kb = sword ? 6.2 : 4.2;
    b.kvx += dir.x * kb;
    b.kvz += dir.z * kb;
    if (!opts.reduced)
      contact(center(b), sword ? 12 : 8, sword ? 0xaef4ff : 0xffbe66);
    damage(me, b, sword ? 55 : 35);
  }
  if (!opts.reduced) {
    hitstop = Math.max(hitstop, sword ? 0.038 : 0.025);
    shake = Math.min(1, shake + (sword ? 0.34 : 0.22));
  }
}
function stepPlayer(dt: number) {
  const base = floor(me.p.x, me.p.z, me.p.y);
  if (!airborne && me.p.y - base > 0.31) airborne = true;
  grace = airborne ? Math.max(0, grace - dt) : 0.095;
  if (jumpBuffer > 0 && grace > 0) {
    airborne = true;
    vy = 7.35;
    grace = jumpBuffer = 0;
    if (opts.sound) sound(audio, "jump", 0.78);
  }
  jumpBuffer = Math.max(0, jumpBuffer - dt);
  if (airborne) {
    // Crisp fall gravity + variable jump height on early release
    const gravity = vy < 0 ? 28 : !jumpHeld && vy > 2.2 ? 36 : 20;
    vy -= gravity * dt;
    me.p.y += vy * dt;
    const landedBase = floor(me.p.x, me.p.z, me.p.y);
    if (me.p.y <= landedBase && vy <= 0) {
      land = Math.min(1, -vy / 8.5);
      airborne = false;
      vy = 0;
      me.p.y = landedBase;
      if (!opts.reduced) shake = Math.min(1, shake + land * 0.14);
      if (opts.sound) sound(audio, "land", 0.55 + land * 0.55);
    }
  } else me.p.y = base;
  land *= Math.exp(-dt * 13);
}

function spawn(a: Actor) {
  a.p.set([0, -1.8, 1.8][a.i % 3], 0, a.team ? -15 : 15);
  a.model.userData.resetGait();
  a.hp = 100;
  a.load = 18;
  a.reload = 0;
  a.focus = 0;
  a.model.rotation.y = a.team ? 0 : Math.PI;
  a.dead = 0;
  a.cd = 0.38;
  a.think = 0;
  a.kvx = a.kvz = 0;
  if (a === me) {
    vy = jumpBuffer = grace = land = 0;
    recoilPitch = recoilYaw = recoilKick = shake = hitstop = 0;
    lungeVx = lungeVz = lungeTime = 0;
    spread = 6;
    airborne = false;
    equip(weapon);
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
  cam.fov = cam.aspect < 1 ? 80 : 66;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(
    opts.low
      ? Math.min(1, 1200 / innerWidth)
      : Math.min(1.6, 2000 / innerWidth),
  );
  renderer.setSize(innerWidth, innerHeight);
}
function apply() {
  localStorage.tide = JSON.stringify(opts);
  size();
  quality(opts.low);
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
  drift.set(0, 0);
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
  clear();
  $("home").hidden = s !== "home";
  $("prep").hidden = s !== "prep";
  $("hud").hidden = s !== "play";
  $("overlay").hidden = s === "play" || s === "home" || s === "prep";
  if (s !== "play" && document.pointerLockElement) document.exitPointerLock();
  if (s === "home") {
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
    ["low", "低畫質"],
    ["reduced", "減少動態及閃光"],
    ["left", "左手射擊"],
    ["sens", "轉向靈敏度", ".4", "2.5", ".1"],
    ["size", "射擊鍵大小", "60", "112", "2"],
  ];
  panel(
    "設定",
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
  actors.forEach((a) => {
    spawn(a);
    a.life = 0;
    a.ray.visible = false;
  });
  equip(beginClose ? secondary : "gun");
  zoom = 0;
  remaining = 240;
  score = [0, 0];
  opening = 1 - opening;
  side = opening;
  delay = cool = reset = drop = kills = deliveries = hurt = hit = 0;
  owner = null;
  cell.set(0, 0, 0);
  tell("跟隨 ◆ 搶奪電芯");
  play();
}
$("start").onclick = prepare;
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
    "<p>◆　走近金色電芯自動拾取，帶回藍色基地得分。4 分鐘內先得 5 分或完場領先即勝。</p><p>◇　射中場中央上方的菱形開關，2 秒後光橋會換邊。橋下可沿兩旁斜坡離開。</p><p>電腦　WASD 移動，滑鼠轉向，右鍵瞄準，左鍵攻擊，空白鍵跳躍，Q 切換武器，F 快速近戰，R 裝填，Esc 暫停。未鎖定游標時可按住右鍵拖曳。</p><p>手機　左側搖桿移動，右側拖曳轉向，點一下瞄準可開關越肩視角，按住射擊可拖曳，輕觸彈量裝填。點武器名稱切換近戰。</p><p class=credits>面部改編自 Lee Perry-Smith 的 Infinite 3D Head Scan（triplegangers.com，<a href='https://creativecommons.org/licenses/by/3.0/' target='_blank' rel='noreferrer'>CC BY 3.0</a>），骨架動作源自 Mixamo。</p>",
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
  if (e.code === "Escape") pause();
  if (state === "play") {
    keys.add(e.code);
    if (e.repeat || me.dead) return;
    if (e.code === "KeyR") refill();
    if (e.code === "Space") {
      e.preventDefault();
      jumpBuffer = 0.145;
      jumpHeld = true;
    }
    if (e.code === "KeyQ") swap();
    if (e.code === "KeyF") strike(true);
    if (e.code === "Digit1" && (!swingTime || swingTime < swingLength * 0.25))
      equip("gun");
    if (e.code === "Digit2" && (!swingTime || swingTime < swingLength * 0.25))
      equip(secondary);
  }
};
onkeyup = (e) => {
  keys.delete(e.code);
  if (e.code === "Space") jumpHeld = false;
};
oncontextmenu = (e) => e.preventDefault();
function mouseButtons(e: MouseEvent) {
  if (state !== "play" || me.dead || (e.target as Element)?.closest("button"))
    return;
  scope = weapon === "gun" && !!(e.buttons & 2);
  if (!shoot && e.buttons & 1) buffer = 0.135;
  shoot = !!(e.buttons & 1);
}
onmousedown = onmouseup = mouseButtons;
onpointerdown = (e) => {
  if (state !== "play" || me.dead || (e.target as Element).closest("button"))
    return;
  if (e.pointerType !== "mouse") e.preventDefault();
  if (e.target === $("scope")) {
    scope = !scope;
    return;
  }
  if (e.target === $("jump")) {
    jumpPointer = e.pointerId;
    jumpHeld = true;
    jumpBuffer = 0.145;
    $("jump").classList.add("active");
    return;
  }
  if (e.target === $("swap")) {
    $("swap").classList.add("active");
    setTimeout(() => $("swap").classList.remove("active"), 130);
    swap();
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
    buffer = 0.135;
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
  const amount = Math.min(1, Math.max(0, (radius - 4) / 34)) ** 1.27;
  fx = (amount * x) / d;
  fz = (amount * y) / d;
  $("stick").style.transform = "translate(" + fx * 38 + "px," + fz * 38 + "px)";
}
onpointermove = (e) => {
  if (state !== "play" || me.dead) return;
  if (e.pointerId === joy) return stick(e);
  const lock = !!document.pointerLockElement;
  if (!lock && (!drag || aim !== e.pointerId)) return;
  const dx = lock ? e.movementX : e.clientX - oxAim,
    dy = lock ? e.movementY : e.clientY - oyAim;
  oxAim = e.clientX;
  oyAim = e.clientY;
  const v = opts.sens * (e.pointerType === "touch" ? 0.005 : 0.0023);
  const speed = v * (1 - 0.43 * zoom);
  turn(dx * speed, dy * speed * (e.pointerType === "touch" ? 0.81 : 0.9));
};
onpointerup = onpointercancel = (e) => {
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
  return abs(z) > 3 && abs(z) < 6 && abs(x) < 5 && (z > 0 ? 0 : 1) !== side;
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
function move(a: Actor, x: number, z: number) {
  const p = a.p;
  const ok = (u: number, v: number) =>
    !blocked(u, v, p.y) && floor(u, v, p.y) <= p.y + 0.34;
  if (ok(p.x + x, p.z)) p.x = clamp(p.x + x, -8.55, 8.55);
  else if (a === me && abs(x) > 0.001 && abs(z) < 0.002) {
    // Gentle corner slide when grazing a crate edge
    for (const s of [-1, 1])
      if (ok(p.x + x, p.z + s * 0.22)) {
        p.z = clamp(p.z + s * Math.min(abs(x) * 0.65, 0.08), -17.3, 17.3);
        break;
      }
  }
  if (ok(p.x, p.z + z)) p.z = clamp(p.z + z, -17.3, 17.3);
  else if (a === me && abs(z) > 0.001 && abs(x) < 0.002) {
    for (const s of [-1, 1])
      if (ok(p.x + s * 0.22, p.z + z)) {
        p.x = clamp(p.x + s * Math.min(abs(z) * 0.65, 0.08), -8.55, 8.55);
        break;
      }
  }
  if (a !== me) p.y = floor(p.x, p.z, p.y);
}
const blocks = walls.map(
  ([x, z, w, d, h]) =>
    new T.Box3(new V(x - w, 0, z - d), new V(x + w, h, z + d)),
);
for (const sign of [-1, 1]) {
  blocks.push(
    new T.Box3(new V(-9, -2, sign * 9 - 3), new V(9, 0, sign * 9 + 3)),
  );
}
blocks.push(new T.Box3(new V(-9, -2, -3), new V(9, 0, 3)));
function reach(p: T.Vector3, v: T.Vector3) {
  const ray = new T.Ray(p, v),
    q = new V();
  let length = 48;
  for (const b of blocks)
    if (ray.intersectBox(b, q)) length = Math.min(length, p.distanceTo(q));
  return length;
}
const eye = (a: Actor) => a.p.clone().add(new V(0, 1.42, 0));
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
          v.angleTo(dir) < 0.05236 &&
          v.length() < reach(p, v.clone().normalize()),
      );
    if (!near.length) assistUsed = 0;
    if (
      near.length === 1 &&
      !new T.Ray(p, dir).intersectsSphere(new T.Sphere(toggle.position, 0.87))
    ) {
      const v = near[0],
        u = Math.atan2(v.x, -v.z) - yaw,
        h = Math.atan2(Math.sin(u), Math.cos(u)),
        k = pitch - Math.asin(v.y / v.length());
      if (h * x + k * y > 0) {
        const dist = Math.hypot(h, k),
          step = Math.min(
            0.00872 - assistUsed,
            dist * 0.13,
            Math.hypot(x, y) * 0.32,
          );
        dx = 0.84 * x + (step * h) / dist;
        dy = 0.84 * y + (step * k) / dist;
        assistUsed += step;
      }
    }
  }
  yaw += dx;
  pitch = clamp(pitch - dy, -1.38, 1.38);
}
function hitBox(a: Actor) {
  return new T.Box3(
    a.p.clone().add(new V(-0.32, 0, -0.31)),
    a.p.clone().add(new V(0.32, 1.77, 0.31)),
  );
}
function refill() {
  if (
    weapon === "gun" &&
    !swingTime &&
    me.load < 18 &&
    !me.reload &&
    !me.dead
  ) {
    me.reload = 1.46;
    scope = false;
    if (opts.sound) sound(audio, "reload", 0.85);
  }
}
let zoom = 0,
  pullback = 0,
  cameraArm = 3;
function follow(dt: number) {
  zoom = T.MathUtils.damp(
    zoom,
    weapon === "gun" && scope && !swingTime && !me.reload ? 1 : 0,
    15,
    dt,
  );
  recoilPitch = T.MathUtils.damp(recoilPitch, 0, 14, dt);
  recoilYaw = T.MathUtils.damp(recoilYaw, 0, 14, dt);
  recoilKick = T.MathUtils.damp(recoilKick, 0, 16, dt);
  shake = Math.max(0, shake - dt * 2.8);
  const shakeAmp = opts.reduced ? 0 : shake * shake * 0.022;
  const shakeP = (Math.random() - 0.5) * shakeAmp;
  const shakeY = (Math.random() - 0.5) * shakeAmp;
  const view = cam.aspect < 1 ? 80 : 65 - zoom * 12;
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
    .add(new V(0, 1.49 - (opts.reduced ? 0 : land * 0.075), 0));
  pullback = T.MathUtils.damp(pullback, weapon === "gun" ? 0 : 0.61, 13, dt);
  const extra = pullback + (opts.reduced ? 0 : recoilKick);
  const offset = new V(
    0.64 - 0.12 * zoom - extra * 0.34,
    0.19,
    2.1 - 1.06 * zoom + extra,
  ).applyQuaternion(cam.quaternion);
  const direction = offset.clone().normalize();
  let limit = Math.min(offset.length(), reach(pivot, direction) - 0.19);
  for (const axis of ["x", "z"] as const) {
    const edge = axis === "x" ? 8.87 : 17.57;
    if (Math.abs(direction[axis]) > 0.001)
      limit = Math.min(
        limit,
        (Math.sign(direction[axis]) * edge - pivot[axis]) / direction[axis],
      );
  }
  // Retract on contact immediately. Ease back out when the view clears.
  cameraArm = Math.max(
    0.04,
    Math.min(limit, T.MathUtils.damp(cameraArm, limit, 15, dt)),
  );
  cam.position.copy(pivot).addScaledVector(direction, cameraArm);
  // Gently lift camera when compressed against a wall so the character stays framed
  if (cameraArm < 0.72) cam.position.y += (0.72 - cameraArm) * 0.22;
  cam.position.y = Math.max(cam.position.y, me.p.y + 0.28);
  cam.updateMatrixWorld();
  me.model.visible = cameraArm > 0.34 && !me.dead;
}
function fire(a: Actor, v: T.Vector3, screen = false) {
  if (a.reload || a.dead || a.load <= 0) return;
  if (screen) {
    const sight = new T.Ray(cam.position, v),
      hitPoint = new V();
    let distance = reach(cam.position, v);
    for (const other of actors)
      if (
        other.team !== a.team &&
        !other.dead &&
        sight.intersectBox(hitBox(other), hitPoint)
      )
        distance = Math.min(distance, hitPoint.distanceTo(cam.position));
    if (sight.intersectSphere(new T.Sphere(toggle.position, 0.77), hitPoint))
      distance = Math.min(distance, hitPoint.distanceTo(cam.position));
    v = sight
      .at(distance + 0.025, new V())
      .sub(eye(a))
      .normalize();
  }
  a.model.userData.burst(opts.reduced);
  a.focus = 1.12;
  if (--a.load <= 0) a.reload = 1.46;

  const p = eye(a),
    q = new V(),
    ray = new T.Ray(p, v);
  let d = reach(p, v),
    target: Actor | undefined;
  const sw = ray.intersectSphere(new T.Sphere(toggle.position, 0.77), q)
    ? p.distanceTo(q)
    : Infinity;
  d = Math.min(sw, d);
  for (const b of actors) {
    if (b.team === a.team || b.dead) continue;
    if (ray.intersectBox(hitBox(b), q) && q.distanceTo(p) < d) {
      target = b;
      d = q.distanceTo(p);
    }
  }
  const end = p.clone().addScaledVector(v, d);
  const right = new V(-v.z, 0, v.x);
  if (right.lengthSq() > 0.001) right.normalize();
  const from = p
    .clone()
    .addScaledVector(v, 0.56)
    .addScaledVector(right, 0.16)
    .add(new V(0, -0.07, 0));
  a.ray.position.lerpVectors(from, end, 0.5);
  a.ray.scale.set(1, 1, from.distanceTo(end));
  a.ray.lookAt(end);
  a.life = opts.reduced ? 0 : 0.065;
  a.ray.visible = a.life > 0;
  a.cd = a === me ? 0.153 : 0.48 + Math.random() * 0.44;
  if (a === me) {
    const adsFactor = 1 - 0.38 * zoom;
    recoilPitch = Math.min(0.085, recoilPitch + 0.018 * adsFactor);
    recoilYaw += (Math.random() - 0.5) * 0.01 * adsFactor;
    recoilKick = Math.min(0.15, recoilKick + 0.062 * adsFactor);
    spread = Math.min(24, spread + 4.8 * adsFactor);
    if (!opts.reduced) shake = Math.min(1, shake + 0.12 * adsFactor);
    if (opts.sound) sound(audio, "pulse");
  } else if (opts.sound)
    sound(audio, "distant", Math.max(0.05, 1 - p.distanceTo(me.p) / 21) * 0.48);
  if (!opts.reduced) {
    if (target)
      contact(end, target.hp <= 25 ? 16 : 9, target.hp <= 25 ? 0xffb84d : 0xff6b35);
    else if (d < 47) contact(end, 6, 0xffce75);
  }
  if (!target) {
    if (sw === d && !cool && !delay && !reset) {
      delay = 2;
      beep(960, 0.3);
    }
    return;
  }
  damage(a, target, 25);
}
function damage(a: Actor, target: Actor, points: number) {
  target.model.userData.hit();
  target.hp = Math.max(0, target.hp - points);
  const fatal = target.hp <= 0;
  if (a === me) {
    hit = 0.16;
    if (fatal) {
      killFlash = 0.34;
      if (!opts.reduced) shake = Math.min(1, shake + 0.28);
      if (opts.sound) sound(audio, "kill");
    } else if (opts.sound) sound(audio, "contact");
  }
  if (target === me) {
    hurt = 0.42;
    dmgFrom.copy(a.p);
    if (!opts.reduced) shake = Math.min(1, shake + 0.34);
    if (opts.sound) sound(audio, "damage");
  }
  if (fatal) {
    target.dead = 3;
    if (target === me) clear();

    if (target === owner) {
      owner = null;
      cell.copy(target.p);
      drop = 10;
      tell("電芯掉落");
    }
    if (a === me) {
      kills++;
      tell("攔截成功");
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
function ai(a: Actor, dt: number) {
  const p = a.p,
    e = eye(a);
  let foe: Actor | undefined,
    range = 18;
  for (const b of actors) {
    if (b.team === a.team || b.dead) continue;
    const v = center(b).sub(e),
      d = v.length();
    if (d < range && reach(e, v.normalize()) > d) {
      foe = b;
      range = d;
    }
  }
  const dest =
    owner === a
      ? new V(0, 0, a.team ? -15 : 15)
      : owner
        ? owner.p.clone()
        : cell.clone();
  if (owner && owner !== a && owner.team === a.team)
    dest.x += a.i % 2 ? 1.6 : -1.6;
  if (!owner && a.i % 3 !== 1 && dest.distanceTo(p) > 4)
    dest.x += a.i % 2 ? 1 : -1;
  if ((a.think -= dt) <= 0) {
    a.path.copy(waypoint(a, dest));
    a.think = 0.13;
  }
  const v = a.path.clone().sub(p);
  v.y = 0;
  if (v.length() > 0.1) {
    v.normalize().multiplyScalar(dt * (owner === a ? 3.95 : foe ? 3.2 : 4.35));
    if (gap(p.x + v.x, p.z + v.z) && !gap(p.x, p.z) && !gap(dest.x, dest.z)) {
      if (abs(p.x) < 5.1) move(a, p.x >= 0 ? 0.15 : -0.15, 0);
      else move(a, 0, v.z);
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
    Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-12 * dt));
  if (foe) a.focus = 0.37;
  if (foe && a.cd <= 0 && Math.cos(delta) > 0.78) {
    const aim = center(foe).sub(e);
    aim.x += (Math.random() - 0.5) * 1.8;
    aim.y += (Math.random() - 0.5) * 1.95;
    aim.z += (Math.random() - 0.5) * 1.8;
    fire(a, aim.normalize());
  }
}
function update(dt: number, t: number) {
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt);
    motion(dt);
    follow(dt);
    return;
  }
  remaining = Math.max(0, remaining - dt);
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
    b.visible = i === side || delay > 0;
    b.scale.x = i === side ? 1 : 0.05;
  });
  toggle.rotation.z = 0.785 + Math.sin(t * 5) * (delay ? 0.35 : 0.04);
  ((toggle.children[0] as T.Mesh).material as T.MeshBasicMaterial).color.set(
    cool ? 0x607d8a : delay ? 0xff6830 : colors[1 - side],
  );
  let walked = 0;
  for (const a of actors) {
    a.cd -= dt;
    a.focus -= dt;
    if (a.reload > 0 && (a.reload -= dt) <= 0) {
      a.reload = 0;
      a.load = 18;
      if (a === me && opts.sound) sound(audio, "reloadDone", 0.9);
    }
    a.life -= dt;
    a.ray.visible = a.life > 0;
    if (a.life > 0) {
      const w = clamp(a.life / 0.065, 0.2, 1);
      a.ray.scale.x = a.ray.scale.y = w;
    }
    if (!a.dead && (abs(a.kvx) > 0.02 || abs(a.kvz) > 0.02)) {
      move(a, a.kvx * dt, a.kvz * dt);
      const kd = Math.exp(-12 * dt);
      a.kvx *= kd;
      a.kvz *= kd;
    }
    if (a.dead > 0) {
      a.dead -= dt;
      if (a.dead > 0) {
        if (a === me) {
          const ground = floor(me.p.x, me.p.z);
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
    }
    a.model.visible = true;
    const px = a.p.x,
      pz = a.p.z;
    if (a !== me) {
      ai(a, dt);
      const back =
        (a.p.x - px) * Math.sin(a.model.rotation.y) +
          (a.p.z - pz) * Math.cos(a.model.rotation.y) <
        0;
      a.model.userData.stride(
        Math.hypot(a.p.x - px, a.p.z - pz),
        dt,
        a.focus > 0 && !a.reload ? 1 : 0,
        0,
        false,
        back,
        a.reload,
        a.p.x - px,
        a.p.z - pz,
      );
      continue;
    }
    let x = fx + Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      z = fz + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
    const speed =
        (5.85 - zoom * 1.45) / Math.max(1, Math.hypot(x, z)),
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    const vx = (x * c - z * s) * speed,
      vz = (z * c + x * s) * speed;
    const reversing = drift.x * vx + drift.y * vz < 0;
    const response = airborne ? 9.5 : !x && !z ? 44 : reversing ? 37 : 27;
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
      const ld = Math.exp(-14 * dt);
      lungeVx *= ld;
      lungeVz *= ld;
    }
    move(me, mx, mz);
    drift.x = vx + (drift.x - vx) * decay;
    drift.y = vz + (drift.y - vz) * decay;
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
    walked = Math.hypot(me.p.x - px, me.p.z - pz);

    const facing = Math.PI - yaw,
      delta = facing - me.model.rotation.y;
    const turnGap = Math.atan2(Math.sin(delta), Math.cos(delta));
    const lag = clamp(
      turnGap * Math.exp(-dt * (scope || shoot ? 38 : 24)),
      -0.18,
      0.18,
    );
    me.model.rotation.y = facing - lag;
    if (
      weapon !== "gun" &&
      (shoot || buffer > 0) &&
      swingTime <= swingLength * 0.18
    ) {
      strike();
      buffer = 0;
    }
    if (swingTime > 0) {
      swingTime = Math.max(0, swingTime - dt);
      const prog = 1 - swingTime / swingLength;
      if (prog >= 0.24 && prog <= 0.64) closeHit(swingHits);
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
    me.model.userData.stride(
      walked,
      dt,
      (shoot || me.focus > 0 || zoom > 0.4) && !me.reload ? 1 : 0,
      pitch,
      false,
      z > 0.1,
      me.reload,
      me.p.x - px,
      me.p.z - pz,
      land,
      lag * 2,
    );
    if (weapon === "gun" && !me.load && !me.reload && !swingTime) refill();
    if (
      weapon === "gun" &&
      (!swingTime || (quick && swingTime < swingLength * 0.22)) &&
      (shoot || buffer > 0) &&
      me.cd <= 0 &&
      !me.reload
    ) {
      if (swingTime) {
        swingTime = 0;
        quick = false;
      }
      fire(me, cam.getWorldDirection(new V()), true);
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
  if (me.model.userData.step && opts.sound && !airborne && !me.dead)
    sound(audio, "step", 0.5 + Math.min(1, walked / dt / 6) * 0.47);
  $("scope").classList.toggle("active", scope);
  $("fire").classList.toggle("active", shoot);
  $("ammo").textContent =
    weapon !== "gun"
      ? names[weapon]
      : me.reload
        ? "裝填中 " + me.reload.toFixed(1)
        : String(me.load).padStart(2, "0") + "  /  18";
  $("ammo").classList.toggle(
    "empty",
    weapon === "gun" && (me.load < 5 || me.reload > 0),
  );
  reset = Math.max(0, reset - dt);
  if (!owner && !reset) {
    if (drop > 0 && (drop -= dt) <= 0) cell.set(0, 0, 0);
    cell.y = floor(cell.x, cell.z);
    for (const a of actors)
      if (!a.dead && cell.distanceTo(a.p) < 1.1) {
        owner = a;
        beep(980);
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
    tell(owner.team ? "對方得分" : "我方得分！");
    beep(owner.team ? 270 : 1400, 0.48);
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
  $("hp").textContent = "✚　" + me.hp + " / 100";
  $("hp").style.borderColor = me.hp <= 25 ? "salmon" : "cyan";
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
    (weapon === "gun" ? (scope ? 1.5 : 5.5) : 4) +
    Math.min(7, moveSpeed * 0.85) +
    (airborne ? 6 : 0);
  spread = T.MathUtils.damp(spread, baseSpread, 14, dt);
  const cross = $("cross");
  cross.style.setProperty("--spread", spread.toFixed(1) + "px");
  cross.classList.toggle("ads", weapon === "gun" && zoom > 0.45);
  cross.classList.toggle("melee", weapon !== "gun");
  cross.classList.toggle("hit", hit > 0 && killFlash <= 0);
  cross.classList.toggle("kill", killFlash > 0);
  let parallaxBlocked = false;
  if (weapon === "gun" && !me.dead) {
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
  rBar.hidden = !(weapon === "gun" && me.reload > 0 && !me.dead);
  if (!rBar.hidden) {
    (rBar.firstElementChild as HTMLElement).style.width =
      Math.round((1 - me.reload / 1.46) * 100) + "%";
  }

  // Directional damage indicator
  const dArc = $("dmgDir");
  if (hurt > 0 && !opts.reduced) {
    const relX = dmgFrom.x - me.p.x,
      relZ = dmgFrom.z - me.p.z;
    const bearing = Math.atan2(relX, -relZ) - yaw;
    dArc.style.opacity = String(clamp(hurt * 2.4, 0, 0.95));
    dArc.style.transform = "rotate(" + bearing.toFixed(3) + "rad)";
  } else {
    dArc.style.opacity = "0";
  }

  // World-space health bars for visible enemies (and damaged allies)
  const myEye = eye(me);
  for (const a of actors) {
    if (!a.hpBar) continue;
    const showBar = !a.dead && (a.team === 1 || a.hp < 100);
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

  $("hp").style.setProperty("--shield", me.hp + "%");
  $("hud").style.boxShadow =
    hurt > 0 && !opts.reduced
      ? "inset 0 0 100px rgba(222,49,17," + hurt * 1.55 + ")"
      : "none";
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
    const n = Math.ceil(elapsed / 0.033);
    for (let i = 0; i < n && state === "play"; i++)
      update(elapsed / n, now / 1000);
  }
  paint(
    state === "home" ||
      state === "prep" ||
      state === "guide" ||
      (state === "settings" && previous === "home"),
    now / 1000,
    state === "prep" ? preview : "",
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
