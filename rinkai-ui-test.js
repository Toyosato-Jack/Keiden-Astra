import { chromium, webkit } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
const isWebkit = !!process.env.WEBKIT_BIN;
const pass = process.env.KEIDEN_TEST_PASSWORD;
delete process.env.KEIDEN_TEST_PASSWORD;
const b = isWebkit
  ? await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  : await chromium.launch({ executablePath: await bin.executablePath(), args: bin.args });
const name = isWebkit ? "wk" : "chrome";
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    timezoneId: "America/New_York",
  });
  const err = [];
  p.on("pageerror", (e) => {
    console.error(e.message.slice(0, 119));
    err.push(e.message.slice(0, 119));
  });
  p.on("console", (c) => {
    if (c.type() === "error") console.log(c.text().slice(0, 175));
  });
  await p.route("**/*", (r) =>
    r.request().url().endsWith("/index.html")
      ? r.fulfill({ contentType: "text/html", path: "index.html" })
      : r.abort(),
  );
  await p.addInitScript(() => {
    window.testTime = Number(sessionStorage.when) || Date.parse("2026-12-30T14:59:00Z");
    Date.now = () => window.testTime;
  });
  const click = (a) => p.evaluate((a) => document.querySelector('[data-act="' + a + '"]').click(), a);
  const get = () => p.evaluate(() => JSON.parse(localStorage.keiden3));
  const reload = async (when) => {
    await p.evaluate((when) => (sessionStorage.when = Date.parse(when)), when);
    await p.reload({ waitUntil: "load" });
  };
  await p.goto("http://localhost/index.html");
  assert.doesNotMatch(await p.innerText("#titleCourse"), /臨海/);
  const original = await get();
  if (pass) {
    await click("help");
    await click("admin");
    await p.fill("#accessKey", pass);
    await p.press("#accessKey", "Enter");
    await p.waitForSelector("#forceRinkai", { state: "attached", timeout: 4500 });
    await p.evaluate(() => document.querySelector("#forceRinkai").click());
    await click("applyAdmin");
    await click("close");
    assert.match(await p.innerText("#titleCourse"), /臨海/);
    await p.reload();
    assert.match(await p.innerText("#titleCourse"), /臨海/);
    await click("help");
    await click("admin");
    await p.fill("#accessKey", pass);
    await p.press("#accessKey", "Enter");
    await p.waitForSelector("#forceRinkai", { state: "attached", timeout: 4500 });
    await p.evaluate(() => document.querySelector("#forceRinkai").click());
    await click("applyAdmin");
    await click("close");
    assert.doesNotMatch(await p.innerText("#titleCourse"), /臨海/);
    assert.deepEqual(await get(), original);
    console.log("admin on, reload, off, bank unchanged");
  }
  await reload("2026-12-30T15:00:00Z");
  assert.match(await p.innerText("#titleCourse"), /臨海/);
  await click("open");
  assert.equal(await p.locator(".bayLine li").count(), 7);
  assert.equal(await p.locator('[data-act^="info "]').count(), 10);
  assert.match(await p.innerText(".banner"), /片道/);
  assert.match(await p.innerText(".banner"), /小雪/);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("program");
  assert.equal(await p.locator("dialog summary").count(), 5);
  assert.equal((await p.innerText("dialog")).match(/臨海副都心/g)?.length, 5);
  await click("close");
  await click("mark 0 1");
  await click("buy");
  assert.equal((await get()).money, original.money - 100);
  await p.reload();
  await click("open");
  assert.equal((await get()).bets.length, 1);
  console.log("JST start, program, purchase persistence");
  if (!isWebkit) {
    await p.evaluate(() => {
      window.requestAnimationFrame = (f) => {
        window.nextframe = f;
        return 1;
      };
      document.querySelector("[data-act=go]").click();
    });
    await p.waitForSelector(".sendoff", { state: "attached", timeout: 30000 });
    await p.evaluate(() => window.nextframe(performance.now() + 500));
    assert.match(await p.innerText("#metrics"), /新橋SL広場前/);
    await click("skip");
    assert.equal(await p.locator(".receiptLine").count(), 1);
    const end = await get();
    assert.equal(end.result.order.length, 10);
    assert.ok(end.result.order.every((x) => x.lap === 1 && x.markers.length === 1));
    await reload("2026-12-31T15:00:00Z");
    await click("open");
    assert.match(await p.innerText(".banner"), /臨海/);
    await click("next");
    assert.doesNotMatch(await p.innerText(".banner"), /臨海/);
    console.log("live WebGL, settlement, durable result, next race after midnight");
  } else {
    await reload("2026-12-31T15:00:00Z");
    await click("open");
    assert.doesNotMatch(await p.innerText(".banner"), /臨海/);
  }
  assert.deepEqual(err, []);
  console.log(name, "PASS");
} finally {
  await b.close();
}
