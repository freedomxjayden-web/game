import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1280, height: 720 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(process.env.TIDE_URL || "http://127.0.0.1:8783");
    await page.click("#settings");
    await page.selectOption("#difficulty", { label: "新手" });
    await page.selectOption("#level", { label: mobile ? "低" : "高" });
    await page.click("#panel button");
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2"),
        dbg = gl.getExtension("WEBGL_debug_renderer_info");
      return dbg
        ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    });
    console.log(gpu);
    for (const mode of ["start", "battle"]) {
      await page.click("#" + mode);
      if (mode === "battle") await page.click('#sizes button[value="40"]');
      await page.click("#onyx");
      await page.click("#trident");
      await page.click("#primary");
      await page.waitForTimeout(310);
      if (!mobile && mode === "battle")
        await page.screenshot({ path: "/tmp/kit2.jpg", quality: 92 });
      await page.click("#ready");
      await page.waitForSelector("#hud:not([hidden])");
      await page.waitForTimeout(500);
      if (mobile) {
        const session = await page.context().newCDPSession(page);
        const b = await page.locator("#swap").boundingBox(),
          x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        const touch = (type, points) =>
          session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: points,
          });
        await page.tap("#shoulder");
        await page.tap('#belt [data-id="melee"]');
        await page.waitForTimeout(330);
        if ((await page.innerText("#ammo")) !== "拳頭")
          throw Error("mobile belt");
        await page.tap('#belt [data-id="primary"]');
        await page.waitForTimeout(350);
        await touch("touchStart", [{ x, y, id: 1 }]);
        await page.waitForSelector("#wheel:not([hidden])", { timeout: 2500 });
        await touch("touchMove", [{ x: x + 55, y: y + 24, id: 1 }]);
        if ((await page.innerText("#wheelSelection")) !== "黑曜")
          throw Error("touch selection");
        await touch("touchEnd", []);
      } else {
        await page.keyboard.press("v");
        await page.keyboard.down("Tab");
        await page.keyboard.press("d");
        if ((await page.innerText("#wheelSelection")) !== "黑曜")
          throw Error("sidearm select");
        await page.keyboard.up("Tab");
      }
      await page.waitForTimeout(400);
      if (!(await page.innerText("#ammo")).startsWith("06"))
        throw Error("sidearm commit " + (await page.innerText("#ammo")));
      if (!mobile) {
        await page.keyboard.press("1");
        await page.waitForTimeout(340);
        await page.mouse.down();
        await page.waitForTimeout(140);
        await page.mouse.up();
      } else await page.tap("#fire");
      const stats = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const frames = [],
              start = performance.now();
            let prev = start;
            function step() {
              const now = performance.now();
              frames.push(now - prev);
              prev = now;
              if (now - start < 3500) return requestAnimationFrame(step);
              frames.sort((a, b) => a - b);
              resolve({
                fps: ((frames.length * 1000) / (now - start)).toFixed(1),
                p95: Math.round(frames[Math.floor(0.95 * frames.length)]),
                active: !document.querySelector("#hud").hidden,
              });
            }
            requestAnimationFrame(step);
          }),
      );
      console.log({ mode, mobile, ...stats });
      if (mobile) await page.tap("#pause");
      else await page.keyboard.press("Escape");
      await page.getByText("返回主頁").click();
    }
    if (errors.length) throw Error(errors.join(" | "));
    await page.close();
  }
} finally {
  await browser.close();
}
