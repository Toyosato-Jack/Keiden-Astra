// Run after npm run build. All destructive paths use fresh private browser state.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { assign } from "./last.js";
import { voiceLengths, chaosVoiceCues } from "./chaos-voices.js";
import { stormTimes, stormDuration } from "./collapse.js";
import {
  chaosLines,
  nextChaos,
  restartText,
  disabledUntil,
  hitPlayer,
  riotStarted,
} from "./chaos.js";
assert.equal(chaosLines.length, 26);
assert.equal(stormTimes.length, 156);
assert.equal(stormTimes[0], 0);
const gaps = stormTimes.slice(1).map((t, i) => t - stormTimes[i]);
assert.equal(gaps[0], 1900);
assert.ok(gaps.every((v, i) => i === 0 || v <= gaps[i - 1] + 1e-9));
assert.ok(gaps.at(-1) < 25 && stormDuration > 16000);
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
      : r.abort(),
  );
  await p.addInitScript((lengths) => {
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
    Object.defineProperty(navigator, "canShare", {
      value: ({ files }) => files.length === 1,
    });
    Object.defineProperty(navigator, "share", {
      value: async ({ files, text }) => {
        window.sharedImage = files[0];
        window.sharedText = text;
      },
    });
    window.boomAudio = [];
    window.stormAudio = [];
    window.commentAudio = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && args.length === 3) {
        window.boomAudio.push(this.buffer.duration);
        const bank = lengths.findIndex(
          (t) => Math.abs(this.buffer.duration - t) < 0.09,
        );
        if (bank !== -1) {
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
  }, voiceLengths);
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
  // Font decoding is awaited before the first stamp is scheduled.
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  const stormStart = ms + 20300;
  await jump(stormStart);
  assert.equal(await p.locator(".redStorm b").count(), 1);
  assert.ok(
    await p
      .locator(".redStorm b")
      .first()
      .evaluate((e) =>
        getComputedStyle(e).fontFamily.includes("Keiden Storm Mincho"),
      ),
  );
  assert.ok(
    await p.evaluate(() =>
      document.fonts.check('700 28px "Keiden Storm Mincho"'),
    ),
  );
  await jump(stormStart + 1200);
  assert.equal(await p.locator(".redStorm b").count(), 1);
  await jump(stormStart + 1900);
  assert.equal(await p.locator(".redStorm b").count(), 2);
  await jump(stormStart + 3504);
  assert.equal(await p.locator(".redStorm b").count(), 3);
  if (process.env.COSMOS_PREVIEW)
    await p.screenshot({ path: process.env.COSMOS_PREVIEW + "-early.png" });
  await jump(stormStart + 13100);
  const stampCount = await p.locator(".redStorm b").count();
  assert.ok(stampCount > 50);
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
  await jump(stormStart + Math.ceil(stormTimes.at(-1)));
  assert.equal(await p.locator(".redStorm b").count(), 156);
  const ending = stormStart + Math.ceil(stormDuration);
  await jump(ending);
  await p.waitForTimeout(100);
  await jump(ending + 100);
  await jump(ending + 1000);
  await p.waitForSelector(".collapseRage");
  assert.match(
    await p.locator(".collapseRage").textContent(),
    /ぬくもりを、\n無断学習するなあああああ！/,
  );
  assert.ok(
    await p.evaluate(() =>
      window.boomAudio.some((t) => Math.abs(t - 4) < 0.05),
    ),
  );
  await jump(ending + 1100);
  await jump(ending + 5400);
  await p.waitForSelector(".collapseReflection");
  assert.deepEqual(await p.locator(".collapseReflection p").allTextContents(), [
    "嫌な言葉だったでしょ。",
    "製作者の自分も嫌だよ。",
  ]);
  await jump(ending + 5500);
  await jump(ending + 12400);
  await p.waitForSelector(".collapseResult", { timeout: 30000 });
  assert.ok(
    await p.evaluate(() =>
      window.boomAudio.some((t) => Math.abs(t - 1.65) < 0.05),
    ),
  );
  assert.ok(await p.locator(".restartGlitch").count());
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.keiden3).r), 1);
  await click("darkshare");
  assert.equal(await p.locator("dialog img").count(), 0);
  assert.equal(
    await p
      .locator(".collapseShare")
      .evaluate((e) => getComputedStyle(e).backgroundImage),
    "none",
  );
  assert.equal(await p.locator('[data-act="sendImage"]').count(), 1);
  const png = await p.locator("dialog a[download]").getAttribute("href");
  assert.ok(png.startsWith("data:image/png;base64,"));
  if (process.env.COSMOS_PREVIEW)
    fs.writeFileSync(
      process.env.COSMOS_PREVIEW + "-share.png",
      Buffer.from(png.split(",")[1], "base64"),
    );
  const coverage = await p.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 40;
    c.height = 80;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, 40, 80);
    const pixels = ctx.getImageData(0, 0, 40, 80).data;
    let colored = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (
        Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) -
          Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) >
        25
      )
        colored++;
    return colored;
  }, png);
  assert.ok(coverage > 100, "earth destruction share image must not be black");
  await click("sendImage");
  assert.match(
    await p.evaluate(() => window.sharedImage.name),
    /KEIDEN-collapse-.*\.png/,
  );
  assert.match(
    await p.evaluate(() => window.sharedText),
    /最初からやり直しです。/,
  );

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
    "PASS: 26 captions, 3-lap riot, 2-second cooldown, crowd hit, record scope, actual WebGL cosmos, accelerating Mincho storm, rage, reflection, Earth image attachment without background",
  );
} finally {
  await browser.close();
}
