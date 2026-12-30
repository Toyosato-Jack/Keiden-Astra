// Isolated end credits and Web Audio, with no access to the player's records.
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { chromium, webkit } from "playwright-core";
import bin from "@sparticuz/chromium";
import { bayRoll, plateCrop } from "./bay-roll.js";
import { staff, duration } from "./credits.js";

assert.equal(duration, 210);
assert.equal(bayRoll.length, 8);
for (const section of ["SPECIAL EVENTS", "LAST CHANCE", "ENDING ART"])
  assert.ok(staff.some((r) => r[0] === section));
for (const a of [0.31, 390 / 844, 844 / 390, 4 / 3, 16 / 9, 3.4])
  for (const shot of bayRoll) {
    const [x, y, w, h] = plateCrop(1672, 941, shot, a);
    const u = x - (shot[2] % 2) * 836,
      v = y - (shot[2] >> 1) * 470.5;
    assert.ok(u >= 5.999 && v >= 5.999 && u + w <= 830.001 && v + h <= 464.501);
    assert.ok(Math.abs(w / h - a) < 1e-8);
  }

const script = buildSync({
  stdin: {
    contents: `
    import {createCredits,playCredits} from "./credits.js";
    import {bayStills} from "./bay-roll.js";
    import {sound} from "./sound.js";
    import {program} from "./engine.js";
    Object.assign(window,{createCredits,playCredits,bayStills,sound,program});
  `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  loader: { ".mp3": "dataurl" },
  minify: true,
}).outputFiles[0].text;
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script>[\s\S]*?<\/script>/,
    () => "<script>" + script.replaceAll("</script", "<\\/script") + "</script>",
  );
const browser = process.env.WEBKIT_BIN
  ? await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  : await chromium.launch({ executablePath: await bin.executablePath(), args: bin.args });
try {
  const p = await browser.newPage({
    viewport: { width: 1180, height: 664 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [],
    seen = new Set();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", async (r) => {
    const name = new URL(r.request().url()).pathname.slice(1);
    seen.add(name);
    if (name === "index.html") return r.fulfill({ body: html, contentType: "text/html" });
    if (["bay-odaiba.webp", "bay-fair.webp", "memory-0.webp"].includes(name))
      return r.fulfill({ path: name, contentType: "image/webp" });
    return r.abort();
  });
  await p.goto("http://localhost/index.html");
  const audio = await p.evaluate(async () => {
    const fx = sound(),
      trains = program(918271, 1).trains;
    const regular = await fx.prepare(false, trains);
    const g1 = await fx.prepare(true, trains);
    const last = await fx.prepare(true, trains, true);
    if (!g1 || !regular || !last) throw Error("audio decode failed");
    fx.fanfare(last, true);
    const a = g1.getChannelData(0),
      b = last.getChannelData(0);
    let delta = 0;
    for (let i = 0; i < a.length; i++) delta += (a[i] - b[i]) ** 2;
    fx.stop();
    return [
      regular.duration,
      g1.duration,
      last.duration,
      Math.sqrt(delta / a.length),
      (await fx.prepare(true, trains)) === g1,
    ];
  });
  assert.ok(audio[0] > 3 && audio[0] < 4 && audio[1] > 12 && Math.abs(audio[1] - audio[2]) < 0.03);
  assert.ok(audio[3] > 0.12 && audio[4]);
  console.log("audio", audio);
  await p.evaluate(() => {
    const host = document.getElementById("app");
    const plain = createCredits(host);
    plain.paint(3);
    if (!host.querySelector('img[src="./memory-0.webp"]')) throw Error("lost original timeline");
    plain.remove();
  });
  assert.ok(!seen.has("bay-odaiba.webp") && !seen.has("bay-fair.webp"));
  await p.evaluate(async () => {
    const images = bayStills();
    await Promise.all([...images.values()].map((im) => im.decode()));
    window.roll = createCredits(document.getElementById("app"), images);
  });
  assert.deepEqual(
    await p.locator(".staffRoll h3").allTextContents(),
    staff.map((s) => s[0]),
  );
  const next = (t) => p.evaluate((t) => window.roll.paint(t), t);
  const capture = async (label) => {
    if (process.env.ROLL_PREVIEW)
      await p.screenshot({ path: process.env.ROLL_PREVIEW + "/" + label + ".jpg", quality: 88 });
  };
  for (const [width, height] of [
    [1180, 664],
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))),
    );
    const samples = new Set();
    for (const [start] of bayRoll) {
      await next(start + 6);
      const info = await p.locator(".cinema canvas").evaluate((el) => {
        const c = el.getContext("2d");
        const x = c.getImageData(el.width >> 1, el.height >> 1, 3, 3);
        return [el.width, el.height, x.data.join(","), getComputedStyle(el.parentNode).opacity];
      });
      assert.ok(Math.abs(info[0] / info[1] - width / height) < 0.007);
      assert.equal(info[3], "1");
      samples.add(info[2]);
      if ([0, 59, 107, 149].includes(start)) await capture("roll-" + width + "-" + start);
    }
    assert.equal(samples.size, 8);
    assert.equal(await p.locator(".cinema video,.cinema img").count(), 0);
    assert.ok(await p.locator(".staffRoll").evaluate((el) => el.scrollWidth <= el.clientWidth + 2));
  }
  await next(13);
  assert.match(await p.locator(".verse").textContent(), /雨のホーム/);
  for (const [t, selector] of [
    [178, ".special"],
    [190, ".fiction"],
    [202, ".thank"],
  ]) {
    await next(t);
    assert.equal(await p.locator(selector).evaluate((e) => e.style.opacity), "1");
    assert.equal(await p.locator(".cinema").evaluate((e) => e.style.opacity), "0");
  }
  await p.evaluate(() => window.roll.remove());
  assert.equal(await p.locator(".cinema canvas").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS: 48 crops, 8 images in 3 sizes, normal credits, subtitles and closing cards");
} finally {
  await browser.close();
}
