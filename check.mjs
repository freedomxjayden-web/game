import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1120, height: 650 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await p.goto(
      mobile
        ? process.env.TIDE_URL || "http://127.0.0.1:8783"
        : new URL("./潮汐速遞.html", import.meta.url).href,
    );
    await p.waitForTimeout(2050);
    const snap = async (n) =>
      p.screenshot({ path: "/tmp/tide" + mobile + n + ".jpg", quality: 84 });
    await snap(0);
    await p.click("#settings");
    if ((await p.isChecked("#opt-assist")) !== mobile)
      throw Error("assist default");
    await p.click("#opt-assist");
    await p.click("#panel button");
    await p.click("#settings");
    if ((await p.isChecked("#opt-assist")) === mobile)
      throw Error("assist toggle");
    await p.click("#opt-assist");
    await p.click("#panel button");
    await p.click("#start", { timeout: 3000 });
    await p.click("#fists");
    await p.waitForTimeout(250);
    await snap(6);
    await p.click("#sword");
    await p.click("#secondary");
    await p.waitForTimeout(300);
    await snap(3);
    await p.click("#primary");
    await p.click("#ready");
    await p.waitForTimeout(350);
    await snap(1);
    if (mobile) {
      await p.tap("#scope");
      await p.waitForTimeout(210);
      if (
        !(await p.locator("#scope.active").count()) ||
        !(await p.innerText("#ammo")).startsWith("18")
      )
        throw Error("touch aim");
      await p.tap("#jump");
      const client = await p.context().newCDPSession(p);
      for (const [type, touchPoints] of [
        [
          "touchStart",
          [
            { x: 117, y: 303, id: 1 },
            { x: 727, y: 317, id: 2 },
          ],
        ],
        [
          "touchMove",
          [
            { x: 117, y: 257, id: 1 },
            { x: 755, y: 303, id: 2 },
          ],
        ],
      ])
        await client.send("Input.dispatchTouchEvent", { type, touchPoints });
      await p.waitForTimeout(1100);
      await snap(2);
      await client.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await p.tap("#swap");
      await p.waitForTimeout(230);
      if ((await p.innerText("#ammo")) !== "武士刀") throw Error("mobile swap");
      await p.tap("#fire");
      await p.waitForTimeout(210);
      await snap(4);
      await p.tap("#pause");
    } else {
      await p.mouse.down({ button: "right" });
      await p.waitForTimeout(260);
      if (!(await p.innerText("#ammo")).startsWith("18"))
        throw Error("aim fired");
      await p.mouse.down();
      await p.waitForTimeout(180);
      await p.mouse.up();
      await p.mouse.up({ button: "right" });
      if ((await p.innerText("#ammo")).startsWith("18")) throw Error("no shot");
      await p.keyboard.press("Space");
      await p.waitForTimeout(255);
      await snap(5);
      await p.keyboard.press("q");
      await p.waitForTimeout(240);
      await snap(4);
      await p.keyboard.down("w");
      await p.waitForTimeout(1800);
      await p.keyboard.up("w");
      await snap(2);
      await p.keyboard.press("Escape");
    }
    await p.getByText("對戰暫停").waitFor({ timeout: 3000 });
    await p.getByText("重新配裝").click();
    await p.click("#fists");
    await p.click("#secondary");
    await p.click("#ready");
    await p.waitForTimeout(420);
    if ((await p.innerText("#ammo")) !== "拳頭") throw Error("starting gear");
    if (mobile) await p.tap("#fire");
    else await p.mouse.click(400, 200);
    await p.waitForTimeout(140);
    await snap(7);
    await p.locator("#hud").waitFor();
    console.log("passed", p.url());
    await p.close();
  }
} finally {
  await b.close();
}
