// Render controlled, repeatable close-ups from the unminified test build.
import { chromium } from "playwright";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await b.newPage({ viewport: { width: 960, height: 560 } });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const src =
    "test-build/assets/" +
    readdirSync("test-build/assets").find((s) => s.endsWith(".js"));
  await page.route("**/*.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body:
        readFileSync(src, "utf8").replace(
          /requestAnimationFrame\(frame\);/g,
          "",
        ) +
        `
 window.captureGallery=()=>{
 const images={};
 opts.sound=false;opts.low=false;opts.reduced=false;
 start();for(let i=0;i<18;i++)update(1/60,i/60);
 renderer.setSize(1120,660);renderer.setPixelRatio(1);
 cam.aspect=1120/660;cam.updateProjectionMatrix();
 me.p.set(3.85,0,14.5);yaw=0;pitch=0;scope=true;
 for(let i=0;i<26;i++)update(1/60,i/60);
 buffer=.1;update(1/60,.46);update(1/60,.48);
 paint(false,.48);
 images.impact=renderer.domElement.toDataURL("image/jpeg",.96);
 if(!scene.children.some(o=>o.isPointLight&&o.intensity>0))throw Error("flash light");
 const studio=new PerspectiveCamera(33,1,.02,10);
 renderer.setSize(480,480);renderer.setClearColor(0x384952);
 hero.visible=false;
 actors.forEach((a,i)=>{
 const o=a.model;
 portrait.add(o);o.visible=true;o.position.set(0,0,0);o.rotation.set(0,-.21,0);o.userData.pose("gun");
 for(let j=0;j<23;j++)o.userData.stride(0,.016);
 const at=o.userData.portraitAnchor(new V());
 studio.position.copy(at);studio.position.z+=.92;studio.position.y+=.04;studio.lookAt(at);
 renderer.clear();renderer.render(portrait,studio);
 images["portrait"+i]=renderer.domElement.toDataURL("image/jpeg",.95);
 o.visible=false
 });
 return images
 }`,
    }),
  );
  await page.goto("http://127.0.0.1:8783");
  await page.waitForFunction(
    () => window.captureGallery !== undefined,
    {},
    { timeout: 5000 },
  );
  const pics = await page.evaluate(() => window.captureGallery());
  for (const [name, data] of Object.entries(pics))
    writeFileSync(
      "/tmp/art-" + name + ".jpg",
      Buffer.from(data.split(",")[1], "base64"),
    );
  if (errors.length) throw Error(errors.join(" | "));
  console.log("6 portraits and active lighting sampled");
} finally {
  await b.close();
}
