// Real WebGL, isolated save and a manual frame clock. No test hooks reach the game build.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import { buildSync } from "esbuild";
import fs from "node:fs";
import assert from "node:assert/strict";
import { idolPoses } from "./idol-flight.js";
import { assign } from "./last.js";
import { finale } from "./ending.js";
import { bookTimes } from "./air-finale.js";
import { FINISH } from "./rinkai.js";
const src = fs
  .readFileSync("app.js", "utf8")
  .replace(
    "W = world(canvas, P, sceneState, mission, { grand });",
    "W = world(canvas, P, sceneState, mission, { grand }); window.testRace={ S, W, mission, sceneState, shoot, move:c=>{selected=c} };",
  );
const js = buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  loader: { ".mp3": "dataurl" },
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script>[\s\S]*?<\/script>/,
    () => "<script>" + js.replaceAll("</script", "<\\/script") + "</script>",
  );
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
  p.setDefaultTimeout(49000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message, e.stack?.slice(0, 280));
    errors.push(e.message);
  });
  p.on("console", (e) => {
    if (e.type() === "error" && /Shader Error|VALIDATE_STATUS/.test(e.text())) {
      console.log(e.text().slice(0, 620));
      errors.push(e.text());
    }
  });
  await p.route("**/*", (r) => {
    const name = new URL(r.request().url()).pathname.slice(1);
    return name === "index.html"
      ? r.fulfill({ contentType: "text/html", body: html })
      : ["train_driver.glb", ...idolPoses].includes(name)
        ? r.fulfill({ path: name })
        : r.abort();
  });
  await p.addInitScript(() => {
    Date.now = () => Date.parse("2026-12-31T00:00:00Z");
    window.ms = 0;
    performance.now = () => window.ms;
    window.requestAnimationFrame = (f) => {
      window.frame = f;
      return 1;
    };
    window.jump = (n) => {
      window.ms = n;
      window.frame(n);
    };
  });
  await p.goto("http://localhost/index.html");
  const job = assign({}, null, 74340060, true);
  await p.evaluate((job) => {
    const g = JSON.parse(localStorage.keiden3);
    g.assignment = job;
    localStorage.keiden3 = JSON.stringify(g);
  }, job);
  await p.reload();
  const click = (a) =>
    p.evaluate((a) => document.querySelector('[data-act="' + a + '"]').click(), a);
  const jump = (ms) => p.evaluate((ms) => jump(ms), ms);
  await click("returnLast");
  const shot = async (name) => {
    if (process.env.FLIGHT_PREVIEW)
      await p.screenshot({ path: process.env.FLIGHT_PREVIEW + "/" + name + ".jpg", quality: 87 });
  };
  const step = async (ms = 60) => {
    await p.evaluate((ms) => jump(window.ms + ms), ms);
    assert.deepEqual(errors, []);
  };
  assert.match(
    await p.locator(".flightRules").innerText(),
    /20往復[\s\S]*1,000 km\/h、ほかは200〜500 km\/h/,
  );
  await shot("paddock");
  await click("help");
  assert.match(await p.locator("dialog").innerText(), /20往復/);
  await click("close");
  await click("go");
  await p.waitForSelector(".parade");
  await p.waitForFunction(() => !!window.testRace && !!window.frame, undefined, { polling: 50 });
  await jump(0);
  // Jump past the actual fanfare and countdown even on a cold audio decode.
  for (let i = 1; i <= 5 && !(await p.evaluate(() => testRace.mission.started)); i++)
    await jump(i * 18000);
  await step();
  assert.ok(await p.evaluate(() => testRace.mission.started));
  assert.equal(await p.locator(".riot").count(), 0);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.match(await p.locator("#range").innerText(), /自由飛行/);
  await shot("helicopter");
  for (let i = 0; i < 3; i++) await step(460);
  // The leader has left Shimbashi, but no tracking request has been made.
  assert.ok(await p.evaluate(() => testRace.S.rank()[0].s > 200));
  const isIdle = () =>
    p.evaluate(() => testRace.mission.flight.free && testRace.mission.flight.s === 0);
  assert.ok(await isIdle());
  assert.ok(await p.locator(".attach").isHidden());
  await p.keyboard.press("r");
  await step(10);
  assert.ok(await isIdle());
  await click("follow " + job.idol);
  await step(20);
  const held = await p.evaluate(() => testRace.mission.flight.s);
  assert.ok(held > 100);
  await click("follow " + job.idol);
  await step(140);
  assert.ok(
    await p.evaluate((s) => testRace.mission.flight.free && testRace.mission.flight.s === s, held),
  );
  await shot("released");
  console.log("mobile HUD and helicopter");
  const move = async (n, d) => {
    await p.evaluate(
      ([n, d]) => {
        const { S, sceneState, move, mission } = testRace;
        move(n);
        mission.flight.free = false;
        const a = S.cars[n - 1];
        a.d = d;
        sceneState.tick();
        sceneState.sample(0);
      },
      [n, d],
    );
    await step(1);
  };
  await move(job.idol, 990);
  await click("aim");
  await step(1);
  await click("fire");
  await step(400);
  await shot("blocked");
  assert.ok(await p.evaluate(() => testRace.mission.flight.protect > 0 && !testRace.mission.cut));
  await click("aim");
  await p.evaluate(() => {
    let f = testRace.mission.flight;
    f.protect = 0;
    f.next = f.clock;
  });
  await step(50);
  await step(490);
  await step(490);
  await step(490);
  await shot("attack");
  const button = await p.locator("[data-act=cover]").boundingBox();
  await p.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
  assert.ok(await p.evaluate(() => testRace.mission.flight.evade > 0));
  await step(480);
  assert.equal(await p.evaluate(() => testRace.mission.flight.hits), 0);
  await p.keyboard.down("w");
  await step(35);
  await p.keyboard.up("w");
  assert.ok(await p.evaluate(() => testRace.mission.flight.free));
  await click("attach");
  await step(35);
  assert.ok(await p.evaluate(() => !testRace.mission.flight.free));
  await p.evaluate(() => {
    const f = testRace.mission.flight;
    f.evade = 0;
    f.wave = [];
  });
  await p.setViewportSize({ width: 844, height: 390 });
  await move(job.idol, 4544);
  await shot("hall");
  console.log("bridge, evade, free flight, hall");
  await p.setViewportSize(
    process.env.PORTRAIT ? { width: 390, height: 844 } : { width: 844, height: 470 },
  );
  const kind = process.env.FLIGHT_END || "client";
  if (kind === "escape") {
    await move(job.idol, 40 * FINISH - 12);
    await step(100);
    assert.ok(await p.evaluate(() => !JSON.parse(localStorage.keiden3).assignment?.last));
    assert.equal(await p.locator(".airMission").count(), 0);
    console.log("PASS", kind);
  } else {
    const actor = kind === "water" || kind === "land" ? job.idol : job.client;
    await move(actor, kind === "water" ? 404 : kind === "land" ? 2320 : FINISH + 1820);
    await click("aim");
    await step(10);
    await shot("aim");
    assert.equal(await p.evaluate(() => testRace.W.stage.pick()?.n), actor);
    if (kind === "hits") {
      await p.evaluate(() => {
        const f = testRace.mission.flight;
        f.hits = 29;
        f.wave = [{ at: f.clock + 0.01, side: f.side, index: 1, done: false }];
      });
      await step(40);
    } else await click("fire");
    await step(80);
    if (actor === job.client) {
      assert.equal(await p.evaluate(() => testRace.mission.cut?.type), "collapse");
      assert.equal(await p.evaluate(() => localStorage.getItem("keiden3")), null);
      for (const [label, ms] of [
        ["blast", 410],
        ["missile", 1990],
        ["impact", 2160],
        ["wave", 2230],
      ]) {
        await step(ms);
        await shot(label);
      }
    } else {
      assert.equal(await p.evaluate(() => testRace.mission.cut?.type), "idol");
      const at = async (t, label) => {
        await p.evaluate((t) => {
          testRace.mission.cut.t = t;
          testRace.mission.cut.previous = null;
        }, t);
        await step();
        if (label) await shot(kind + "-" + label);
      };
      for (const [label, t] of [
        ["driver", 0.86],
        ["launch", 3.55],
        ["flight", 4.6],
        ["touch", finale.contacts[0]],
        ["bounce", 7.14],
        ["final", finale.landing],
        ["rest", finale.turn - 0.02],
        ["turn", finale.rush],
        ["rush", finale.rush + 0.65],
        ["throw", bookTimes[0] - 0.088],
      ])
        await at(t, label);
      const lens = p.locator("#horror canvas.inkLens");
      await lens.waitFor({ state: "attached" });
      const painted = () =>
        lens.evaluate((e) =>
          e
            .getContext("2d")
            .getImageData(0, 0, e.width, e.height)
            .data.some((v) => v !== 0),
        );
      assert.equal(await painted(), false);
      const impacts = [...bookTimes, ...finale.strikes].sort((a, b) => a - b);
      let punches = 0,
        books = 0;
      for (const when of impacts) {
        // Even if the browser skips half a second, no direct contact can be skipped.
        await step(600);
        assert.equal(await p.evaluate(() => testRace.mission.cut.t), when);
        if (bookTimes.includes(when)) {
          assert.equal(Number(await p.locator("#horror").getAttribute("data-books")), ++books);
        } else {
          assert.equal(Number(await p.locator("#horror").getAttribute("data-hits")), ++punches);
        }
        if (books === 1 && !punches) {
          assert.ok(await painted());
          await step(100);
          await shot(kind + "-splat");
        }
        if (when === finale.strikes[0]) await shot(kind + "-punch");
        if (when === finale.strikes[1] || when === bookTimes[4])
          await shot(kind + "-attack" + books);
      }
      assert.equal(books, 9);
      assert.equal(punches, 4);
      assert.equal(await p.evaluate(() => testRace.mission.cut.water), undefined);
      await step(350);
      await step(670);
      await shot(kind + "-fade");
      await step(910);
      assert.equal(await p.locator(".fadeOut").evaluate((e) => getComputedStyle(e).opacity), "1");
      await shot(kind + "-black");
      await step(620);
      await p.locator("#cinematic").waitFor({ state: "attached", timeout: 15000 });
      assert.equal(await p.locator("#horror").count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log("PASS", kind);
  }
} finally {
  await browser.close();
}
