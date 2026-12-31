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
    await p.selectOption("#forceRinkai","spring");
    assert.deepEqual(await p.locator(".testCourse").allTextContents(), ["オフィス街","住宅地","トンネル","田舎","高尾周回"]);
    await p.selectOption("#forceRinkai","bay");
    const preview = await p.locator(".testCourse").allTextContents();
    assert.deepEqual(preview, ["お台場", "勝どき・晴海", "豊洲", "有明", "臨海副都心"]);
    await click("applyAdmin");
    await click("close");
    assert.match(await p.innerText("#titleCourse"), /お台場/);
    await p.reload();
    assert.match(await p.innerText("#titleCourse"), /お台場/);
    await click("help");
    await click("admin");
    await p.fill("#accessKey", pass);
    await p.press("#accessKey", "Enter");
    await p.waitForSelector("#forceRinkai", { state: "attached", timeout: 4500 });
    await p.selectOption("#forceRinkai","auto");
    await click("applyAdmin");
    await click("close");
    assert.doesNotMatch(await p.innerText("#titleCourse"), /臨海/);
    assert.deepEqual(await get(), original);
    console.log("admin on, reload, off, bank unchanged");
  }
  await reload("2026-12-30T15:00:00Z");
  assert.match(await p.innerText("#titleCourse"), /お台場/);
  await click("open");
  assert.equal(await p.locator(".circuitCard li").count(), 4);
  assert.equal(await p.locator(".circuitCard circle").count(), 5);
  assert.match(await p.innerText(".circuitCard"), /お台場テレビ局前/);
  assert.equal(await p.locator('[data-act^="info "]').count(), 10);
  assert.match(await p.innerText(".banner"), /2周/);
  assert.match(await p.innerText(".banner"), /小雪/);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("program");
  assert.equal(await p.locator("dialog summary").count(), 5);
  const schedule = ["お台場", "勝どき・晴海", "豊洲", "有明", "臨海副都心"];
  const summaries = await p.locator("dialog summary").allTextContents();
  summaries.forEach((s, i) => {
    assert.ok(s.includes(schedule[i]));
    assert.equal(s.includes("G1"), i === 4);
  });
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
    await p.waitForSelector(".sendoff", { state: "attached", timeout: 85000 });
    await p.evaluate(() => window.nextframe(performance.now() + 500));
    assert.match(await p.innerText("#metrics"), /テレビ局前/);
    assert.match(await p.innerText("#metrics"), /LAP 1 \/ 2/);
    await click("skip");
    assert.equal(await p.locator(".receiptLine").count(), 1);
    const end = await get();
    assert.equal(end.result.order.length, 10);
    assert.ok(end.result.order.every((x) => x.lap === 2 && x.markers.length === 2));
    await reload("2026-12-31T15:00:00Z");
    await click("open");
    assert.match(await p.innerText(".banner"), /お台場/);
    await click("next");
    assert.equal(await p.locator(".bayBanner").count(), 0);
    console.log("live WebGL, settlement, durable result, next race after midnight");
  } else {
    await reload("2026-12-31T15:00:00Z");
    await click("open");
    assert.equal(await p.locator(".bayBanner").count(), 0);
  }
  assert.equal(await p.locator(".springBanner").count(),1);
  await reload("2027-01-02T18:00:00Z");
  assert.equal(await p.locator(".home.spring").count(),1);
  await p.evaluate((g)=>{g.i=4;g.r=5;localStorage.keiden3=JSON.stringify(g)},original);
  await p.reload();
  await click("open");
  assert.match(await p.innerText(".banner"),/高尾周回[\s\S]*1周/);
  assert.match(await p.innerText(".mountRoute"),/稲荷山/);
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await reload("2027-01-03T15:00:00Z");
  assert.equal(await p.locator(".home.spring").count(),0);
  assert.doesNotMatch(await p.innerText("#titleCourse"),/高尾周回/);
  // Restore pre-built cards in this isolated browser. 5R and 10R alone are G1.
  for (let race of [2, 3, 4, 5, 6, 10]) {
    await p.evaluate(
      ([g, r]) => {
        g.r = r;
        g.i = (r - 1) % 5;
        g.winners = Array(g.i).fill(1);
        localStorage.keiden3 = JSON.stringify(g);
      },
      [original, race],
    );
    await reload("2026-12-31T02:00:00Z");
    await click("open");
    const banner = await p.innerText(".banner");
    const g1 = race % 5 === 0;
    assert.ok(banner.includes(schedule[(race - 1) % 5]));
    assert.equal(banner.includes("G1"), g1);
    assert.equal(banner.includes("片道"), g1);
    assert.equal(await p.locator(".bayLine li").count(), g1 ? 7 : 0);
    assert.equal(await p.locator(".circuitCard li").count(), g1 ? 0 : 4);
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  assert.deepEqual(err, []);
  console.log(name, "PASS");
} finally {
  await b.close();
}
