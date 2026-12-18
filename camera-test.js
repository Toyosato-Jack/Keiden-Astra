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
    document.querySelector("[data-act=open]").click();
    window.requestAnimationFrame = (cb) => {
      window.nextFrame = cb;
      return 1;
    };
    document.querySelector("[data-act=go]").click();
  });
  for (const key of ["5", "6", "1", "2", "3", "4", "5", "6"]) {
    const byKey = key === "1" || (await page.evaluate(() => window.usingKeys));
    if (byKey) await page.keyboard.press(key);
    else await page.selectOption("#cam", { index: +key - 1 });
    assert.equal(await page.inputValue("#cam"), String(+key - 1));
    if (+key >= 5) {
      await page.evaluate(() => window.nextFrame(performance.now()));
      const name = (byKey ? "key" : "touch") + key;
      await page.screenshot({ path: "/tmp/" + name + ".jpg", timeout: 100000 });
      console.log(name, await page.locator("#cam option:checked").innerText());
    }
    if (key === "6" && !byKey) {
      await page.evaluate(() => (window.usingKeys = true));
      await page.setViewportSize({ width: 820, height: 490 });
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
