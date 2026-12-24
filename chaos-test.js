// Run after npm run build. All destructive paths use fresh private browser state.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { assign } from "./last.js";
import { chaosVoiceAssets, chaosVoiceCues } from "./chaos-voices.js";
import {
  chaosLines,
  nextChaos,
  restartText,
  disabledUntil,
  hitPlayer,
  riotStarted,
} from "./chaos.js";
assert.equal(chaosLines.length, 26);
for (let i = 0; i < 26; i++)
  for (let j = 0; j < 25; j++) {
    const next = nextChaos(i, () => j / 25);
    assert.notEqual(next, i);
    assert.ok(chaosLines[next]);
  }
const m = { last: true };
assert.equal(riotStarted({ d: 2999 }, 1000), false);
assert.equal(riotStarted({ d: 3000 }, 1000), true);
assert.equal(hitPlayer(m, 100), true);
assert.equal(disabledUntil(m, 2099), 1);
assert.equal(hitPlayer(m, 300), false);
assert.equal(disabledUntil(m, 2100), 0);
assert.equal(hitPlayer({ last: true, hidden: true }, 0), false);
assert.equal(hitPlayer({ last: false }, 0), false);

const source = fs
  .readFileSync("app.js", "utf8")
  .replace(
    /import \{ world \} from .*?;/,
    `const world=(c,p,s,m)=>{window.activeMission=m;return {
      draw:()=>Array.from({length:10},()=>({length:()=>5,x:0})),dispose(){},
      stage:{pick:()=>window.fakeHit||null,fling:()=>window.flung=true,explode(){},catastrophe(){},launch(){}}
    }};`,
  )
  .replace(
    /import \{ loadDrivers \} from .*?;/,
    "const loadDrivers=async()=>[];",
  );
const bundled = buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  loader: { ".mp3": "dataurl" },
  write: false,
  minify: true,
}).outputFiles[0].text;
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script>[\s\S]*?<\/script>/,
    () =>
      "<script>" + bundled.replaceAll("</script", "<\\/script") + "</script>",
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
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error" && /Shader Error|VALIDATE_STATUS/.test(e.text()))
      errors.push(e.text());
  });
  await p.route("**/*", (r) =>
    r.request().url().endsWith("/index.html")
      ? r.fulfill({ contentType: "text/html", body: html })
      : /\/chaos-(deep|clear)\.mp3$/.test(r.request().url())
        ? r.fulfill({
            path: new URL(r.request().url()).pathname.slice(1),
            contentType: "audio/mpeg",
          })
        : r.abort(),
  );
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
    window.boomAudio = [];
    window.stormAudio = [];
    window.commentAudio = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && args.length === 3) {
        window.boomAudio.push(this.buffer.duration);
        if (this.buffer.duration > 75 && this.buffer.duration < 80) {
          const bank = this.buffer.duration > 77.7 ? 0 : 1;
          const stamp = document.querySelector(".redStorm b:last-child");
          const data = {
            bank,
            offset: args[1],
            duration: args[2],
            rate: this.playbackRate.value,
          };
          if (stamp)
            window.stormAudio.push({
              ...data,
              index: Number(stamp.dataset.line),
            });
          else
            window.commentAudio.push({
              ...data,
              text: document.querySelector("#caption")?.textContent,
            });
        }
      }
      return start.apply(this, args);
    };
    // End card still runs through its real Web Animations completion path,
    // but use a high playback rate in the test rather than waiting ten seconds.
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const a = animate.apply(this, args);
      a.playbackRate = 100;
      return a;
    };
  });
  await p.goto("http://localhost/index.html");
  const job = assign({}, null, 74340060, true);
  await p.evaluate((job) => {
    const g = JSON.parse(localStorage.keiden3);
    g.assignment = job;
    localStorage.keiden3 = JSON.stringify(g);
    localStorage["keiden.ending"] = JSON.stringify({
      hits: 3,
      seen: [1, 2, 3],
    });
    localStorage.other = "kept";
  }, job);
  await p.reload();
  const click = (a) =>
    p.evaluate(
      (a) => document.querySelector('[data-act="' + a + '"]').click(),
      a,
    );
  const jump = (n) => p.evaluate((n) => jump(n), n);
  await click("returnLast");
  await click("go");
  await p.waitForSelector(".parade");
  await p.waitForTimeout(350);
  await jump(0);
  await jump(17500);
  await jump(18000);
  await click("aim");
  assert.ok(chaosLines.includes(await p.locator("#caption").textContent()));
  const call = await p.evaluate(() => window.commentAudio[0]);
  assert.ok(call, "special commentary audio should play");
  assert.equal(
    call.offset,
    chaosVoiceCues[call.bank][chaosLines.indexOf(call.text)][0],
  );
  await p.evaluate(() => {
    for (let i = 1; i < 280 && !window.activeMission.riot; i++)
      jump(18000 + i * 500);
  });
  assert.ok(await p.locator(".riot").count());
  assert.ok(chaosLines.includes(await p.locator("#caption").textContent()));
  const ms = await p.evaluate(() => window.ms);
  await p.evaluate(() => activeMission.onCrowdHit(ms));
  assert.equal(await p.locator('[data-act="fire"]').isDisabled(), true);
  await jump(ms + 1999);
  assert.equal(await p.locator('[data-act="fire"]').isDisabled(), true);
  await jump(ms + 2000);
  assert.equal(await p.locator('[data-act="fire"]').isDisabled(), false);
  await p.evaluate(() => (window.fakeHit = { person: {} }));
  await click("fire");
  assert.equal(await p.evaluate(() => window.flung), true);
  await jump(ms + 2500);
  await p.evaluate((n) => (window.fakeHit = { n, point: {} }), job.client);
  await click("fire");
  assert.deepEqual(
    await p.evaluate(() => [
      localStorage.getItem("keiden3"),
      localStorage.getItem("keiden.ending"),
      localStorage.other,
    ]),
    [null, null, "kept"],
  );
  await jump(ms + 8000);
  await p.waitForSelector("#cinematic");
  await jump(ms + 8500);
  assert.equal(await p.locator(".cosmos3D").count(), 1);
  if (process.env.COSMOS_PREVIEW)
    await p.screenshot({ path: process.env.COSMOS_PREVIEW + "-earth.png" });
  await jump(ms + 11100);
  if (process.env.COSMOS_PREVIEW)
    await p.screenshot({ path: process.env.COSMOS_PREVIEW + "-fragments.png" });
  await jump(ms + 13900);
  if (process.env.COSMOS_PREVIEW)
    await p.screenshot({ path: process.env.COSMOS_PREVIEW + "-galaxy.png" });
  await jump(ms + 20200);
  await p.waitForSelector(".redStorm");
  await jump(ms + 20300);
  await jump(ms + 24500);
  const stampCount = await p.locator(".redStorm b").count();
  assert.ok(stampCount > 30);
  const stampAudio = await p.evaluate(() => window.stormAudio);
  assert.equal(
    stampAudio.length,
    stampCount,
    "each visible stamp starts its corresponding voice",
  );
  for (const call of stampAudio)
    assert.equal(call.offset, chaosVoiceCues[call.bank][call.index][0]);
  if (process.env.COSMOS_PREVIEW)
    await p.screenshot({ path: process.env.COSMOS_PREVIEW + "-words.png" });
  await jump(ms + 29500);
  await p.waitForTimeout(100);
  await jump(ms + 29600);
  await jump(ms + 30600);
  await p.waitForSelector(".collapseRage");
  assert.match(
    await p.locator(".collapseRage").textContent(),
    /ぬくもりを\n無断学習するな！/,
  );
  await jump(ms + 30700);
  await jump(ms + 35000);
  await p.waitForSelector(".collapseReflection");
  assert.deepEqual(await p.locator(".collapseReflection p").allTextContents(), [
    "嫌な言葉だったでしょ。",
    "製作者の自分も嫌だよ。",
  ]);
  await jump(ms + 35100);
  await jump(ms + 42000);
  // Wait for asynchronous audio decoding rather than relying on the virtual clock.
  await p.waitForSelector(".collapseResult", { timeout: 30000 });
  assert.ok(await p.locator(".restartGlitch").count());
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.keiden3).r), 1);
  await click("darkshare");
  assert.equal(await p.locator("dialog img").count(), 0);
  assert.equal(
    await p.locator("dialog .restartGlitch").getAttribute("aria-label"),
    restartText,
  );
  assert.equal(await p.locator("dialog").getAttribute("data-s"), restartText);
  await click("close");
  await click("home");
  assert.ok(await p.locator(".home").count());
  assert.deepEqual(errors, []);
  console.log(
    "PASS: 26 captions, 3-lap riot, 2-second cooldown, crowd hit, record scope, actual WebGL cosmos, red storm, rage, reflection, restart share",
  );
} finally {
  await browser.close();
}
