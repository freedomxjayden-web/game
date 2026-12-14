import { chromium } from "playwright";
import { readFileSync, readdirSync } from "node:fs";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 460 } });
  p.on("pageerror", console.error);
  const src =
    "test-build/assets/" +
    readdirSync("test-build/assets").find((f) => f.endsWith(".js"));
  await p.route("**/*.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body:
        readFileSync(src, "utf8").replace(
          /requestAnimationFrame\(frame\);/g,
          "",
        ) +
        `
document.querySelectorAll('section').forEach(s=>s.hidden=true)
const actor=me.model
actors.forEach(a=>a.model.visible=false)
actor.visible=true;actor.position.set(0,0,0);actor.rotation.y=0
portrait.add(actor);hero.visible=false
renderer.setPixelRatio(1);renderer.setSize(360,460)
const camera=cam;camera.fov=34;camera.aspect=360/460;camera.updateProjectionMatrix()
window.samples=(gear,rot,speed,frames,other={})=>{
const u=actor.userData
u.variant(other.style??"auto");u.resetGait()
const results=[]
const side=other.side||0
const dt=1/60
for(let i=0;i<=frames.at(-1);i++){
 const t=(i-30)/60
 const progress=other.swing?Math.max(0,Math.min(1,t/(gear==="fists"?.365:.61))):0
 const lift=other.jump?Math.max(0,6.75*t-10*t*t):0
 u.pose(gear,progress,other.arm||-1,lift);actor.position.y=lift
 u.stride(Math.hypot(speed,side)*dt,dt,other.reload&&t>=0?0:other.aim||0,other.pitch||0,other.down&&t>=0,speed<0,other.reload&&t>=0?Math.max(0,1.46-t):0,side*dt,speed*dt,other.jump&&t>.675?Math.exp(-13*(t-.675)):0)
 actor.updateMatrixWorld(true)
 for(const sideName of ["Left","Right"]){
   for(const part of ["thigh","shin","foot","hand","upper","lower"]){
     const obj=actor.getObjectByName(sideName+part)
     if(!obj.matrixWorld.elements.every(Number.isFinite))throw Error("Invalid "+part)
     if(part==="foot"&&obj.position.y<.102&&!other.down)throw Error("Foot below surface")
     if(["thigh","shin"].includes(part)&&obj.scale.y>1.13)throw Error("Leg stretch "+[gear,i,speed,obj.scale.y])
   }
 }
 if(!frames.includes(i))continue
 const d=other.jump?5.55:other.down?4.3:3.7,x=other.down?-.31:0,y=other.jump?1.4:.89
 camera.position.set(x+d*Math.sin(rot),y+.34,d*Math.cos(rot))
 camera.lookAt(x,y,0)
 renderer.setClearColor(0x667482);renderer.clear();renderer.render(portrait,camera)
 results.push(renderer.domElement.toDataURL("image/jpeg",.91))
}
return results}`,
    }),
  );
  await p.goto("http://127.0.0.1:8783");
  await p.waitForFunction(() => window.samples !== undefined);
  const rows = [
    ...["gun", "fists", "sword"].map((g) =>
      [0, 0.96, 1.63, 3].map((r) => [g, r, 0, [35]]),
    ),
    [["gun", 1.55, 5.85, [31, 37, 44, 51]]],
    [["gun", 0, 2, [31, 41, 54, 64]]],
    [["gun", 0.72, 0, [30, 43, 54, 73], { down: true }]],
    [["gun", 0.65, 0, [30, 52, 74, 111], { aim: 1, reload: true }]],
    [["fists", 0.9, 0, [33, 37, 40, 47], { swing: true }]],
    [["sword", 0.45, 0, [32, 39, 46, 54], { swing: true }]],
    [["gun", 1.5, 0, [33, 40, 51, 64], { jump: true }]],
    [["gun", 0, 0, [30, 38, 46, 54], { side: 4 }]],
    [
      ["gun", 1.4, 0, [32], { aim: 1, pitch: -1 }],
      ["gun", 1.4, 0, [32], { aim: 1, pitch: 1 }],
      ["gun", 0, 0, [32], { aim: 1 }],
      ["gun", 3, 0, [32], { aim: 1 }],
    ],
    [["fists", -0.86, 0, [33, 37, 40, 47], { swing: true, arm: 1 }]],
    [["gun", 1.42, -4, [31, 38, 45, 52]]],
    [["sword", 1.12, 0, [66, 71, 75, 83], { jump: true }]],
    [["gun", 0, 0, [53, 60, 66, 74], { down: true }]],
    ...[
      "smg",
      "auto",
      "scatter",
      "falcon",
      "tide",
      "trident",
      "shade",
      "onyx",
    ].map((style) =>
      [0, 1.36, 3].map((rot) => ["gun", rot, 0, [36], { aim: 1, style }]),
    ),
  ];
  const { writeFileSync } = await import("node:fs");
  let n = 0;
  for (const row of rows)
    for (const args of row) {
      const out = await p.evaluate((args) => window.samples(...args), args);
      for (const data of out)
        writeFileSync(
          "/tmp/pose" + n++ + ".jpg",
          Buffer.from(data.split(",")[1], "base64"),
        );
    }
  console.log(n, "pose samples");
} finally {
  await browser.close();
}
