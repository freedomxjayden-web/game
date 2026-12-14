import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 860 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  await page.goto(new URL("./潮汐速遞.html", import.meta.url).href);
  const snap = async (name, full = false) => {
    await page.waitForTimeout(460);
    await page.screenshot({
      path: "/tmp/art-" + name + ".jpg",
      quality: 94,
      clip: full ? undefined : { x: 825, y: 0, width: 615, height: 860 },
    });
  };
  await page.waitForTimeout(850);
  await snap("home", true);
  await page.click("#start");
  await page.click('[data-view="head"]');
  await snap("face");
  await page.click('[data-view="item"]');
  for (const id of [
    "auto",
    "falcon",
    "smg",
    "scatter",
    "trident",
    "tide",
    "shade",
    "onyx",
  ]) {
    await page.click("#" + id);
    await snap(id);
  }
  await page.mouse.move(1140, 410);
  await page.mouse.down();
  await page.mouse.move(1210, 410, { steps: 6 });
  await page.mouse.up();
  await snap("spin");
  await page.click("#sword");
  if (
    (await page.getAttribute('[data-view="full"]', "aria-pressed")) !== "true"
  )
    throw Error("fallback");
  await page.click("#auto");
  await snap("kit", true);
  await page.click("#ready");
  await page.waitForTimeout(480);
  await page.mouse.down();
  await snap("shots", true);
  await page.mouse.up();
  const phone = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  phone.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await phone.goto(process.env.TIDE_URL || "http://127.0.0.1:8783/");
  await phone.tap("#battle");
  await phone.tap("#falcon");
  await phone.tap('[data-view="item"]');
  await phone.waitForTimeout(470);
  await phone.screenshot({ path: "/tmp/art-mobile.jpg", quality: 92 });
  await phone.tap('[data-view="head"]');
  await phone.waitForTimeout(350);
  await phone.screenshot({ path: "/tmp/art-mobilehead.jpg", quality: 92 });
  if (errors.length) throw Error(errors.join(" | "));
  console.log("art previews and gameplay passed");
} finally {
  await browser.close();
}
