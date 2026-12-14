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
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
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
 const out=[];let count=0
 function check(ok,name){if(!ok)throw Error(name);count++;out.push(name)}
 start()
 update(.02,0)
 fire(me,toggle.position.clone().sub(eye(me)).normalize())
 check(delay>0,'bridge trigger')
 check(!me.shield&&me.ray.visible&&me.ray.scale.x===.018&&me.ray.scale.z<=7,'thin shot releases shield')
 update(.02,0);check(me.ray.scale.x<.018&&me.ray.scale.y===me.ray.scale.x,'thin decay')
 update(.05,0);check(!me.ray.visible,'trace expires')
 fire(me,new V(0,0,-1));check(me.ray.scale.x===.018,'trace reuse')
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
 start();update(.01,0);damage(foe,me,90)
 check(me.hp===100&&document.getElementById("status").textContent.includes("出生保護"),"protected")
 me.p.z=11;update(.01,0);damage(foe,me,75);update(.02,0)
 check(!me.shield&&me.hp===25&&document.getElementById('hp').classList.contains('low')&&+document.getElementById("dmgDir").style.opacity>0,'exit shield + damage HUD')
 damage(foe,me,50);check(me.dead>0,'death')
 for(let i=0;i<96;i++)update(.032,0)
 check(!me.dead&&me.shield>1.3&&me.hp===100,'respawn')
 for(let i=0;i<48;i++)update(.032,0)
 check(!me.shield,'protection expires')
 start();foe.p.set(0,0,12);fire(me,new V(0,.08,-1).normalize())
 check(foe.hp===62&&weakFlash>0,'weak hit')
 damage(me,foe,100);check(kills===1&&killFlash>0,'kill')
 remaining=0;update(.01,0);document.querySelector('#panel button').click()
 check(state==="play"&&!kills&&me.shield>0&&!killFlash,'replay')
 start();keys.add("KeyD");dodge();const initialDash=dashCd
 for(let i=0;i<7;i++)update(.03,0)
 keys.clear();dodge();check(me.p.x>1.7&&!dashTime&&dashCd<initialDash,'directional dash and cooldown')
 start();scope=true;for(let i=0;i<12;i++)update(.03,0)
 const narrowed=cam.fov;scope=false;update(.03,0)
 check(narrowed<55&&cam.fov>narrowed&&cam.fov<65,'smooth FOV')
 start();airborne=true;grace=.08;jumpBuffer=.1;me.p.y=.1;update(.02,0)
 check(vy>0&&!grace,'coyote jump')
 start();me.load=4;refill();swap()
 check(!me.reload&&switchTime>0,"swap cancels reload")
 for(let i=0;i<10;i++)update(.03,0)
 strike();for(let i=0;i<19;i++)update(.03,0)
 strike();check(!swingTime&&recovery>0,"miss recovery")
 for(let i=0;i<9;i++)update(.03,0)
 strike();check(swingTime>0,"attack recovers")
 start();secondary="fists";equip(secondary)
 actors[4].p.set(.2,0,13.8);foe.p.set(0,0,14)
 strike();closeHit(swingHits);closeHit(swingHits)
 check(foe.hp===65&&actors[4].hp===100&&!me.shield,"single target fists release shield")
 secondary="sword";swingHits.clear();closeHit(swingHits);closeHit(swingHits)
 check(foe.hp===10&&actors[4].hp===45,"one contact each in arc")
 start();foe.p.set(0,0,-8);fire(me,new V(0,0,-1))
 check(foe.hp>75&&foe.hp<100,'range falloff')
 start();opts.reduced=true;fire(me,new V(0,0,-1));check(!me.ray.visible&&!shake,"reduced motion");opts.reduced=false
 start();actors[1].dead=actors[2].dead=3;me.shield=0
 foe.p.set(0,0,6);ai(foe,.01)
 check(foe.target===-1,'no distant spawn lock')
 me.p.z=10;foe.cd=0;foe.model.rotation.y=0;ai(foe,.02)
 check(foe.target===0&&foe.reaction>0&&foe.load===18,'AI reaction delay')
 foe.reaction=0;ai(foe,.02);check(foe.load===17&&foe.burstLeft===1,'AI first shot')
 foe.cd=0;ai(foe,.02);check(foe.load===16&&foe.cd>=.87,'AI pauses')
 me.p.set(3.9,0,12);foe.p.set(3.9,0,8);ai(foe,.01)
 check(foe.target===-1&&!foe.focus,'break line of sight')
 foe.p.set(1.6,0,10);me.p.set(6,0,10);seekCover(foe,me)
 check(foe.coverTime>0&&!blocked(foe.cover.x,foe.cover.z),'reachable cover')
 start();owner=me;me.p.set(0,0,0)
 check(objective(actors[1]).x*objective(actors[2]).x<0&&objective(foe).z>0,'escort and intercept')
 damage(foe,me,100)
 check(!owner&&drop>0&&objective(actors[2]).equals(cell),'retrieve dropped core')
 actors[2].p.copy(cell);update(.01,0);check(owner===actors[2],'ally picks up drop')
 start();update(.02,0);fire(me,new V(0,0,-1));const peak=spread
 for(let i=0;i<15;i++)update(.032,0)
 check(peak>spread&&Math.abs(spread-effects.hip)<.05,"bloom returns")
 start();me.p.set(0,0,10);foe.p.set(0,0,6);foe.shield=0
 fire(foe,center(me).sub(eye(foe)).normalize())
 check(me.hp===83,"AI damage scaling")
 start();update(.01,0);me.shield=0;cam.position.set(0,1.42,13);foe.p.set(0,0,8);fire(foe,new V(0,0,1))
 check(!foe.ray.visible,"near camera trace culled")
 start();openWheel();const simStep=advanceTime(.5)
 check(wheelOpen&&simStep<.15&&timeScale<.21,'smooth slow motion')
 closeWheel();advanceTime(.45);check(timeScale>.99,'normal speed returns')
 openWheel();clear();check(!wheelOpen&&timeScale===1,'wheel reset')
 start();toggleCover()
 check(coverFace?.nz===1,"prefer front cover from spawn")
 start();me.p.set(3.9,0,14);toggleCover()
 for(let i=0;i<30;i++)update(.03,0)
 check(attached&&coverBlend>.9&&me.p.z>11.55&&me.p.z<11.8&&!blocked(me.p.x,me.p.z),'cover approach and crouch')
 const anchor=me.p.x;keys.add('KeyA')
 for(let i=0;i<10;i++)update(.03,0)
 check(me.p.x<anchor-.65&&attached,'cover travel')
 keys.clear();keys.add('KeyS');update(.03,0);check(!coverFace,'back out of cover')
 start();me.p.set(0,0,4.5);side=1;toggleCover();check(!coverFace,'no cover from gap')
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
 lobby(true);beginClose=false;startingClass="smg";
 for(const size of [24,40,16]){
 document.querySelector('#sizes button[value="'+size+'"]').click()
 start();update(.016,0)
 check(actors.length===size&&actors.every(a=>!blocked(a.p.x,a.p.z)&&!parked(a.p.x,a.p.z)&&actors.every(b=>a===b||a.p.distanceTo(b.p)>5)),"spaced field "+size)
 }
 interact();foe.p.copy(me.p);foe.p.z-=2;foe.origin.copy(foe.p)
 velocity=10;drive(.01,0,-1);check(foe.hp===100,"car respects shield")
 foe.shield=0;foe.p.z-=4;drive(.01,0,-1);foe.p.copy(me.p);foe.p.z-=2
 velocity=6;drive(.01,0,-1);const afterCar=foe.hp
 check(afterCar>0&&afterCar<100&&foe.kvz<0,"vehicle damage and push")
 drive(.01,0,-1);check(foe.hp===afterCar,"no duplicate damage")
 start();interact();foe.shield=0;foe.p.copy(me.p);foe.p.z+=2
 drive(.01,0,0);check(foe.hp===100,"stationary car")
 foe.p.z+=3;drive(.01,0,0);foe.p.z-=3;velocity=-6;drive(.01,0,1)
 check(foe.hp<100&&foe.kvz>0,"reverse impact")
 start();interact();foe.shield=0;foe.p.copy(me.p);foe.p.z-=2.4;velocity=17;drive(.03,0,-1)
 check(foe.dead&&kills===1,"vehicle elimination")
 start();update(.016,0)
 check(actors.length===16&&new Set(actors.map(a=>a.team)).size===16,"solo field")
 check(Math.abs(boundX*boundZ/(8.55*17.3)-15)<1e-6&&!core.visible&&bridges.every(b=>!b.visible),"15x arena, relay disabled")
 check(actors.every(a=>!blocked(a.p.x,a.p.z)&&!parked(a.p.x,a.p.z)),"clear starts")
 check(port.cars.length===6&&parked(2.7,44),"parked vehicle")
 interact();check(driving&&me.p.equals(driving.position),"enter car")
 keys.add("KeyW");for(let i=0;i<24;i++)update(.03,0)
 check(me.p.z<38&&!me.model.visible,"drive")
 keys.add("KeyD");update(.03,0);check(yaw>0,"steer")
 interact();check(!driving&&!blocked(me.p.x,me.p.z)&&!parked(me.p.x,me.p.z),"safe exit")
 for(const [i,ammo] of [30,24,6].entries()){
  startingClass=["smg","auto","scatter"][i];start()
  fire(me,new V(0,0,-1));check(me.load===ammo-1,"class "+i)
  me.load=1;fire(me,new V(0,0,-1));check(me.reload>0,"class reload "+i)
 }
 start();me.p.copy(port.spares[0].g.position);interact()
 check(me.kind==="smg"&&!port.spares[0].g.visible&&me.load===30,"loot swap")
 start();me.p.copy(port.spares[3].g.position);me.hp=45;interact()
 check(me.hp===85&&!port.spares[3].g.visible,"med kit")
 start();me.shield=0;remaining=9;zoneTick=0;update(.016,0)
 check(port.radius<6&&me.hp<100,"shrinking zone")
 start();foe.shield=0;damage(me,foe,100)
 for(let i=0;i<110;i++)update(.03,0)
 check(foe.dead>0&&!foe.model.visible&&kills===1,"no respawn")
 for(const bot of actors.slice(1)){bot.shield=0;damage(me,bot,100)}
 update(.016,0);check(state==="end"&&document.querySelector("#panel").textContent.includes("最後倖存者"),"royale victory")
 document.querySelector("#panel button").click()
 check(actors.length===16&&actors.every(a=>!a.dead)&&port.spares.every(k=>k.g.visible)&&!kills,"royale replay")
 for(let i=0;i<5100&&state==="play";i++)update(.032,i*.032)
 check(state==="end"&&me.dead>0&&document.querySelector("#panel").textContent.includes("名"),"royale survival ranking")
 lobby(false);start();update(.016,0)
 check(actors.length===6&&!port.world.visible&&core.visible&&me.load===18&&boundX===8.55,"restore relay")
 for(const spec of specs){
  startingClass=spec.slot==="primary"?spec.id:"auto";sideId=spec.slot==="sidearm"?spec.id:"shade";sideStart=spec.slot==="sidearm";
  start();const full=me.load;buffer=.13;shoot=true;
  for(let i=0;i<16;i++)update(.02,.02*i)
  check(me.kind===spec.id&&(spec.mode==="auto"?full-me.load>=2:full-me.load===(spec.mode==="burst"?3:1)),"trigger "+spec.id)
  shoot=false;me.load=1;me.cd=0;fire(me,new V(0,0,-1));check(me.reload>0,"empty reload "+spec.id)
 }
 startingClass="auto";sideStart=false;sideId="onyx";start();me.load=5;me.cd=.52;refill();choose("sidearm");
 check(me.kind==="onyx"&&me.load===6&&!me.reload,"sidearm cancels reload")
 for(let i=0;i<14;i++)update(.02,.02*i)
 me.load=3;choose("primary");check(me.load===5&&me.cd>0&&me.kit.sidearm.load===3,"independent timers and ammo")
 start();switchShoulder();for(let i=0;i<20;i++)follow(.02);check(cam.position.x<me.p.x,"left shoulder")
 switchShoulder();for(let i=0;i<20;i++)follow(.02);check(cam.position.x>me.p.x,"right shoulder")
 startingClass="scatter";start();const ally=actors[1];ally.shield=0;ally.p.set(.22,0,11);foe.shield=0;foe.p.set(0,0,12)
 fire(me,new V(0,0,-1));check(ally.hp===100&&foe.hp<100,"scatter excludes teammate")
 lobby(true);start();me.kit.primary.load=4;me.p.copy(port.spares[9].g.position);interact()
 check(me.kind==="onyx"&&me.kit.primary.load===4,"sidearm crate preserves primary")
 start();foe.hp=29;foe.p.copy(port.spares[3].g.position);supplies(foe);check(foe.hp===69&&!port.spares[3].g.visible,"bot health")
 start();me.shield=0;foe.p.set(0,0,40);foe.reload=1;foe.load=0;ai(foe,.01);check(foe.active==="sidearm","bot switches")
 for(const [index,value] of [.52,.68,.84].entries()){opts.difficulty=index;apply();check(D.damage===value,"difficulty "+index)}
 opts.difficulty=1;apply()
 out.push({checks:count});return out
}`,
    }),
  );
  await p.goto("http://127.0.0.1:8783");
  await p.waitForFunction(() => window.sim !== undefined);
  const result = await p.evaluate(() => window.sim());
  console.log(result.at(-1));
  if (errors.length) throw Error(errors.join(" | "));
} finally {
  await b.close();
}
