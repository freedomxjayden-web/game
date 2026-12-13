import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1152, height: 670 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.setDefaultTimeout(5000);
    await p.goto(
      mobile
        ? process.env.TIDE_URL || "http://127.0.0.1:8783"
        : new URL("./潮汐速遞.html", import.meta.url).href,
    );
    const snap = async (n) => {
      await p.waitForTimeout(430);
      await p.screenshot({
        path: "/tmp/port" + mobile + n + ".jpg",
        quality: 88,
      });
    };
    await snap(0);
    await p.click("#battle");
    const choice = mobile
      ? '#sizes button[value="24"]'
      : '#sizes button[value="40"]';
    if (mobile) await p.tap(choice);
    else await p.click(choice);
    await p.click("#sword");
    await p.click("#smg");
    await p.click("#primary");
    await snap(1);
    await p.click("#ready");
    await p.waitForSelector("#radar", { state: "visible" });
    await snap(2);
    const action = () => (mobile ? p.tap("#interact") : p.keyboard.press("g"));
    await action();
    await p.waitForSelector("#hud.driving");
    const client = await p.context().newCDPSession(p);
    if (mobile) {
      const pad = await p.locator("#pad").boundingBox();
      const x = pad.x + pad.width / 2,
        y = pad.y + pad.height / 2;
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 42, id: 1 }],
      });
    } else await p.keyboard.down("w");
    await snap(3);
    if (parseInt(await p.innerText("#className")) < 5)
      throw Error("stationary car");
    if (mobile)
      await client.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    else await p.keyboard.up("w");
    await action();
    await p.waitForSelector("#hud:not(.driving)");
    if (mobile) await p.tap("#pause");
    else await p.keyboard.press("Escape");
    await p.getByText("返回主頁").click();
    await p.click("#battle");
    if (
      (await p.getAttribute(choice, "aria-pressed")) !== "true" ||
      (await p.getAttribute("#smg", "aria-pressed")) !== "true" ||
      (await p.getAttribute("#sword", "aria-pressed")) !== "true"
    )
      throw Error("royale loadout");
    await p.click("#cancel");
    await p.click("#start");
    if (
      (await p.getAttribute("#fists", "aria-pressed")) !== "true" ||
      (await p.isVisible("#classes"))
    )
      throw Error("relay loadout changed");
    await p.click("#ready");
    await p.waitForSelector("#hud:not(.battle)");
    await snap(4);
    if (errors.length) throw Error(errors.join(" | "));
    await p.close();
    console.log("mode switch and vehicles passed", mobile);
  }
} finally {
  await browser.close();
}
