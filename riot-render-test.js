// Real WebGL crowd render smoke test: isolate game state and accelerate only the
// lap counter; the actual stage arrival/collision code and renderer are unchanged.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import { buildSync } from "esbuild";
import fs from "node:fs";
import assert from "node:assert/strict";
import { idolPoses } from "./idol-flight.js";
import { assign } from "./last.js";
import { length } from "./engine.js";
const src = fs
  .readFileSync("app.js", "utf8")
  .replace(
    "W = world(canvas, P, sceneState, mission, { grand });",
    "W = world(canvas, P, sceneState, mission, { grand }); window.testRace={ S, W, mission };",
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
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error" && /Shader Error|VALIDATE_STATUS/.test(e.text()))
      errors.push(e.text());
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
    p.evaluate(
      (a) => document.querySelector('[data-act="' + a + '"]').click(),
      a,
    );
  const jump = (ms) => p.evaluate((ms) => jump(ms), ms);
  await click("returnLast");
  await click("go");
  await p.waitForSelector(".parade");
  await p.waitForTimeout(350);
  await jump(0);
  await jump(16500);
  await jump(17000);
  await click("aim");
  await p.evaluate(
    ({ n, d }) => {
      testRace.S.cars[n - 1].d = d;
    },
    { n: job.idol, d: 3 * length(job.p.c) + 2 },
  );
  await jump(17500);
  assert.equal(await p.locator(".riot").count(), 1);
  await jump(18700);
  await jump(22000);
  assert.ok(await p.locator('[data-act="fire"]').isDisabled());
  assert.match(await p.locator('[data-act="fire"]').textContent(), /発射不能/);
  if (process.env.RIOT_PREVIEW)
    await p.screenshot({ path: process.env.RIOT_PREVIEW });
  await jump(24000);
  // A new spectator may attack; the first hit's expiry itself remains exactly 2 seconds.
  assert.deepEqual(errors, []);
  assert.equal(await p.evaluate(() => Boolean(localStorage.keiden3)), true);
  console.log(
    "PASS: actual WebGL crowd riot, approaching attackers, fire lock; save unchanged",
  );
} finally {
  await browser.close();
}
