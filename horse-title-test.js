// Actual built title, date changes and the real admin form. The credential
// is supplied from the environment and never written into the project.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import { horseStart, horseEnd } from "./horses.js";
const browser = await chromium.launch({
  executablePath: await bin.executablePath(),
  args: bin.args,
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const html = fs.readFileSync("index.html", "utf8");
  await p.route("**/*", (r) =>
    r.request().url().endsWith("index.html")
      ? r.fulfill({ contentType: "text/html", body: html })
      : r.abort(),
  );
  await p.addInitScript((t) => {
    window.horseDate = t;
    Date.now = () => window.horseDate;
  }, horseStart);
  await p.goto("http://localhost/index.html");
  await p.locator(".home.horse-title").waitFor();
  let bg = await p
    .locator(".home")
    .evaluate((e) => getComputedStyle(e, "::before").backgroundImage);
  assert.ok(bg.startsWith('url("data:image/jpeg;base64,'));
  if (process.env.HORSE_PREVIEW)
    await p.screenshot({ path: process.env.HORSE_PREVIEW + "-title.png" });
  await p.evaluate((t) => (horseDate = t), horseEnd);
  await p.locator(".home:not(.horse-title)").waitFor();
  let normal = await p
    .locator(".home")
    .evaluate((e) => getComputedStyle(e, "::before").backgroundImage);
  assert.notEqual(bg, normal);
  const password = process.env.KEIDEN_TEST_PASSWORD;
  if (password) {
    await p.locator('[data-act="help"]').click();
    await p.locator('[data-act="admin"]').click();
    await p.locator("#accessKey").fill(password);
    await p.locator("#accessKey").press("Enter");
    await p.locator("#forceHorse").waitFor({ state: "attached" });
    await p.locator("#forceHorse").check({ force: true });
    if (process.env.HORSE_PREVIEW)
      await p.screenshot({ path: process.env.HORSE_PREVIEW + "-admin.png" });
    await p.locator('[data-act="applyAdmin"]').click();
    await p.locator(".home.horse-title").waitFor();
    await p.locator('[data-act="admin"]').click();
    await p.locator("#forceHorse").uncheck({ force: true });
    await p.locator('[data-act="applyAdmin"]').click();
    await p.locator(".home:not(.horse-title)").waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: built title art, one-day date switch" +
      (password ? ", actual admin enable/disable" : ""),
  );
} finally {
  await browser.close();
}
