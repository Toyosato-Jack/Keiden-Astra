import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: await bin.executablePath(),
  args: bin.args,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  await page.goto("file://" + process.cwd() + "/index.html");
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.keiden3);
    g.bets = [
      { t: 0, keys: g.list[0].trains.map((x) => String(x.n)), unit: 1 },
    ];
    g.money -= 1000;
    localStorage.keiden3 = JSON.stringify(g);
  });
  await page.reload();
  await page.evaluate(() => {
    document.querySelector("[data-act=open]").click();
    window.requestAnimationFrame = (cb) => {
      window.frame7 = cb;
      return 1;
    };
    document.querySelector("[data-act=go]").click();
  });
  await page.selectOption("#cam", "6");
  const frame = async (name) => {
    await page.evaluate(() => window.frame7(performance.now() + 350));
    await page.screenshot({ path: "/tmp/" + name + ".jpg", timeout: 100000 });
    console.log(name);
  };
  await frame("stand");
  assert.equal(await page.locator("#liveSlips .hot").count(), 1);
  await page.mouse.move(135, 420);
  await page.mouse.down();
  await page.mouse.move(225, 435);
  await page.mouse.up();
  assert.match(await page.innerText("#centerView"), /戻す/);
  await frame("turned");
  await page.evaluate(() => document.querySelector("#centerView").click());
  assert.match(await page.innerText("#centerView"), /ドラッグ/);
  await page.keyboard.press("6");
  assert.equal(await page.inputValue("#cam"), "5");
  await page.keyboard.press("7");
  assert.equal(await page.inputValue("#cam"), "6");
  await page.setViewportSize({ width: 844, height: 390 });
  await frame("wide7");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector("[data-act=skip]").click());
  assert.equal(await page.locator(".receiptLine").count(), 10);
  assert.equal(await page.locator(".receiptLine.hot").count(), 1);
  await page.screenshot({ path: "/tmp/report.jpg" });
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
