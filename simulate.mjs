import { chromium } from "playwright";
import { readFileSync, readdirSync } from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  });
  p.on("pageerror", console.error);
  const file =
    "test-build/assets/" +
    readdirSync("test-build/assets").find((s) => s.endsWith(".js"));
  await p.route("**/*.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body:
        readFileSync(file, "utf8") +
        `
window.sim=()=>{
 opts.sound=false
 const out=[]
 function check(ok,name){if(!ok)throw Error(name);out.push(name)}
 start()
 update(.02,0)
 fire(me,toggle.position.clone().sub(eye(me)).normalize())
 check(delay>0,'bridge trigger')
 for(let i=0;i<70;i++)update(.032,0)
 check(cool>0&&side===1,'bridge change')
 start()
 me.p.set(0,0,0);update(.02,0);check(owner===me,'pickup')
 score[0]=4;me.p.set(0,0,15);update(.02,0)
 check(state==='end'&&score[0]===5,'early win')
 start();remaining=.01;update(.02,0);check(state==='end'&&score[1]===0,'draw')
 start()
 actors[3].p.set(.74,0,3);actors[4].dead=actors[5].dead=2
 update(.01,0);turn(.003,.003);check(assistUsed>0,'aim assist')
 const before=assistUsed;turn(-.001,-.001);check(assistUsed===before,'pull away')
 start();update(.02,0)
 me.p.set(3.9,0,8.3);follow(.03)
 check(cam.position.z<8.85,'camera stops before container')
 me.p.set(0,0,15);follow(.02)
 me.load=1;fire(me,new V(0,0,-1),true)
 check(me.load===0&&me.reload>0,'reload begins')
 for(let i=0;i<48;i++)update(.032,i*.032)
 check(me.load===18&&!me.reload,'reload finishes')
 start();update(.02,0)
 const foe=actors[3]
 foe.p.copy(cam.position).add(new V(0,-1.4,-6))
 fire(me,cam.getWorldDirection(new V()),true)
 check(foe.hp===75,'shoulder reticle')
 start();update(.02,0)
 scope=true;update(.03,0);check(zoom>0&&me.load===18,"scope only")
 scope=false;shoot=true;zoom=0;me.cd=0;update(.02,0);check(zoom===0&&me.load===17,"fire only")
 shoot=false;jumpBuffer=.145;update(.03,0);check(airborne&&me.p.y>0,"jump")
 const first=vy;jumpBuffer=.145;update(.03,0);check(vy<first,"no double jump")
 for(let n=0;n<24;n++)update(.032,0)
 check(!airborne&&me.p.y===0,"land")
 for(const gear of ["fists","sword"]){
  start();secondary=gear;equip(gear);foe.p.set(0,0,14);foe.think=1;foe.path.copy(foe.p)
  for(const b of actors.slice(4))b.dead=3
  strike();for(let n=0;n<11;n++)update(.03,0)
  check(foe.hp===(gear==="fists"?65:45),"one hit "+gear)
  me.p.set(3.9,0,8.8);foe.p.set(3.9,0,10.7);const prior=foe.hp;closeHit()
  check(foe.hp===prior,"container blocks "+gear)
 }
 const samples=[]
 for(const rate of [30,60,120]){
   start();keys.add("KeyW")
   for(let i=0;i<rate/2;i++)update(1/rate,i/rate)
   const delta=15-me.p.z;keys.clear()
   for(let i=0;i<rate/2;i++)update(1/rate,.5+i/rate)
   const stop=15-me.p.z-delta
   samples.push([rate,delta,stop]);check(stop<.14&&Math.abs(drift.y)<.001,'stop '+rate)
 }
 out.push(samples)
 check(Math.abs(samples[0][1]-samples[2][1])<.002,"consistent speed")
 start();keys.add('KeyA')
 for(let i=0;i<12;i++)update(.016,i*.016)
 keys.clear();keys.add('KeyD');for(let i=0;i<3;i++)update(.016,.2+i*.016)
 check(drift.x>0,'side reversal')
 keys.clear()
 for(let k=0;k<2;k++){
 start()
 for(let i=0;i<7700&&state==='play';i++){
 update(.032,i*.032)
 if(i%1200===1199)out.push([remaining.toFixed(),score.join(':'),owner?.i,actors.map(a=>[a.p.x.toFixed(1),a.p.z.toFixed(1)].join(','))])
 }
 out.push(score.join(':'));check(state==='end','finished')
 }
 return out
}`,
    }),
  );
  await p.goto("http://127.0.0.1:8783");
  await p.waitForFunction(() => window.sim !== undefined);
  console.log(await p.evaluate(() => window.sim()));
} finally {
  await b.close();
}
