// npm run build && node menu-test.js. Use WEBKIT_BIN for a WebKit run.
import { chromium, webkit } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
import fs from "node:fs";
import { assign } from "./last.js";

const browser = process.env.WEBKIT_BIN
  ? await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  : await chromium.launch({
      executablePath: await bin.executablePath(),
      args: bin.args,
    });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(24000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (/Menu BGM unavailable|Using classic menu music/.test(msg.text()))
      errors.push(msg.text());
  });
  const html = fs.readFileSync("index.html", "utf8");
  await p.route("**/*", (r) =>
    r.request().url().endsWith("index.html")
      ? r.fulfill({ body: html, contentType: "text/html" })
      : r.abort(),
  );
  await p.addInitScript(() => {
    window.started = [];
    window.active = new Set();
    const proto = AudioBufferSourceNode.prototype;
    const start = proto.start,
      stop = proto.stop;
    proto.start = function (...args) {
      if (this.loop && this.buffer.duration > 25) {
        const a = this.buffer.getChannelData(0),
          b = this.buffer.getChannelData(1);
        let power = 0,
          peak = 0,
          zeros = 0,
          stereo = false;
        for (let i = 0; i < a.length; i++) {
          power += a[i] * a[i];
          peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]));
          if (Math.abs(a[i]) + Math.abs(b[i]) < 0.00005) zeros++;
          if (Math.abs(a[i] - b[i]) > 0.08) stereo = true;
        }
        const rms = Math.sqrt(power / a.length);
        const studio = this.buffer.duration === 32;
        started.push({
          studio,
          rms,
          // Both studio cues run exactly 32 seconds. Compare their measured
          // energy with the four reference masters rather than the current UI.
          scene: (studio ? rms < 0.136 : this.buffer.duration < 32)
            ? "title"
            : "paddock",
          peak,
          stereo,
          broken: zeros > a.length * 0.05,
          offset: args[1],
          seam: Math.abs(a[0] - a[a.length - 1]),
        });
        active.add(this);
      }
      return start.apply(this, args);
    };
    proto.stop = function (...args) {
      active.delete(this);
      return stop.apply(this, args);
    };
    // Only exercise the race handoff here. 3D rendering is tested separately.
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl2") return null;
      return get.call(this, type, ...args);
    };
  });
  const tap = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .tap();
  async function playing(n, scene, broken = false, studio = true) {
    await p
      .waitForFunction(
        (n) =>
          started.length >= n &&
          active.size === 1 &&
          [...active][0].context.state === "running",
        n,
      )
      .catch(async (e) => {
        console.log(
          n,
          scene,
          errors,
          await p.evaluate(() => ({
            location: document.querySelector("#app")?.innerText.slice(0, 60),
            started: started.map((s) => s.scene),
            active: [...active].map((v) => v.context.state),
            hidden: document.hidden,
          })),
        );
        throw e;
      });
    const list = await p.evaluate(() => started);
    assert.equal(list.length, n);
    const v = list.at(-1);
    assert.equal(v.studio, studio, JSON.stringify(v));
    assert.equal(v.scene, scene, JSON.stringify(v));
    if (studio) {
      const expected =
        scene === "title"
          ? broken
            ? 0.1227
            : 0.1286
          : broken
            ? 0.1456
            : 0.1669;
      assert.ok(Math.abs(v.rms - expected) < 0.0025, JSON.stringify(v));
    }
    assert.equal(v.broken, broken);
    assert.ok(
      v.rms > 0.11 && v.rms < 0.34 && v.peak <= 1 && v.stereo && v.seam < 0.05,
      JSON.stringify(v),
    );
    return v;
  }
  async function silent() {
    assert.equal(await p.evaluate(() => active.size), 0);
  }
  const fit = async () => {
    for (const w of [320, 375, 390]) {
      await p.setViewportSize({ width: w, height: 844 });
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector(".tools").getBoundingClientRect().right <=
            innerWidth,
        ),
        "header at " + w,
      );
    }
  };
  await p.goto("http://localhost/index.html");
  await silent();
  await fit();
  await tap("music");
  const title = await playing(1, "title");
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + "/title.png" });
  await tap("music");
  await silent();
  await tap("music");
  await playing(2, "title");
  await tap("open");
  const table = await playing(3, "paddock");
  await fit();
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + "/table.png" });
  await tap("mark 0 1");
  await tap("buy");
  assert.equal(await p.locator(".slip").count(), 1);
  await playing(3, "paddock");
  await tap("help");
  await tap("close");
  await tap("mute");
  await silent();
  await tap("mute");
  assert.ok((await playing(4, "paddock")).offset > 0);
  const hide = (hidden) =>
    p.evaluate((val) => {
      Object.defineProperty(document, "hidden", {
        value: val,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await silent();
  await hide(false);
  await playing(5, "paddock");
  await tap("go");
  await silent();
  await tap("skip");
  await silent();
  await p.locator(".homeLink").tap();
  await playing(6, "title");
  await tap("open");
  await silent(); // saved results
  await p.getByRole("button", { name: "タイトル", exact: true }).tap();
  await playing(7, "title");
  await tap("open");
  await silent();
  await tap("next");
  await playing(8, "paddock");
  await tap("help");
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + "/settings.png" });
  await tap("soundtrack 1");
  await playing(9, "paddock", false, false);
  await p.reload();
  await tap("music");
  await playing(1, "title", false, false);
  await tap("help");
  assert.equal(
    await p.locator('[data-act="soundtrack 1"]').getAttribute("aria-pressed"),
    "true",
  );
  await tap("soundtrack 0");
  await playing(2, "title");
  await tap("close");
  const job = assign({}, null, 763, true);
  await p.evaluate((job) => {
    const g = JSON.parse(localStorage.keiden3);
    g.assignment = job;
    localStorage.keiden3 = JSON.stringify(g);
  }, job);
  await p.reload();
  assert.equal(await p.locator(".home button").count(), 1);
  await p.touchscreen.tap(28, 104);
  const damagedTitle = await playing(1, "title", true);
  await tap("returnLast");
  const damagedTable = await playing(2, "paddock", true);
  await tap("help");
  await tap("soundtrack 1");
  await playing(3, "paddock", true, false);
  await tap("close");
  await tap("home");
  await playing(4, "title", true, false);
  await tap("returnLast");
  await playing(5, "paddock", true, false);
  await tap("help");
  await tap("soundtrack 0");
  await playing(6, "paddock", true);
  await tap("close");
  await tap("home");
  await playing(7, "title", true);
  await p.evaluate(() => localStorage.removeItem("keiden3"));
  await p.reload();
  await tap("open");
  await playing(1, "paddock");
  await p.reload();
  await tap("open");
  await p
    .locator('[data-act="go"]')
    .first()
    .evaluate((b) => b.click());
  await p.waitForTimeout(1000);
  await silent();
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    browser.browserType().name(),
    "4 studio masters, 4 classic loops, switch & persist, mute, hide, results, next, Last Chance, reload, quick departure",
    [title, table, damagedTitle, damagedTable].map((v) => [
      v.scene,
      v.broken,
      v.rms.toFixed(3),
      v.peak.toFixed(3),
    ]),
  );
} finally {
  await browser.close();
}
