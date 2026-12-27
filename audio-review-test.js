import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, webkit } from "playwright-core";
import bin from "@sparticuz/chromium";
import { chaosLines, rageText } from "./chaos.js";
import {
  chaosVoiceCues,
  firstTransient,
  voiceLengths,
  soundLineNumbers,
} from "./chaos-voices.js";
import { isJackpot } from "./payout.js";
assert.equal(isJackpot(9_999_999), false);
assert.equal(isJackpot(10_000_000), true);
assert.equal(isJackpot(10_000_001), true);
assert.equal(chaosLines.length, 26);
assert.equal(
  rageText.replace("\n", ""),
  "ぬくもりを、無断学習するなあああああ！",
);
for (const bank of [0, 1]) {
  let last = 0;
  assert.equal(chaosVoiceCues[bank].length, 26);
  for (const [start, end] of chaosVoiceCues[bank]) {
    assert.ok(start >= last && end > start && end <= voiceLengths[bank]);
    last = end;
  }
}
const html = fs.readFileSync("index.html", "utf8");
for (const key of [
  "chaos-male",
  "chaos-female",
  "collapse-rage",
  "collapse-cry",
  "jackpot",
]) {
  assert.ok(
    html.includes(fs.readFileSync(key + ".mp3").toString("base64")),
    key + " must be embedded",
  );
}
const wk = process.argv.includes("--webkit");
const browser = wk
  ? await webkit.launch({
      headless: true,
      executablePath: process.env.WEBKIT_BIN,
    })
  : await chromium.launch({
      args: bin.args,
      executablePath: await bin.executablePath(),
      headless: true,
    });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(11000);
  const errors = [],
    external = [];
  p.on("pageerror", (e) => {
    console.log("pageerror", e.message);
    errors.push(e.message);
  });
  await p.route("**/*", (r) => {
    if (r.request().url() === "http://localhost/review")
      return r.fulfill({
        contentType: "text/html",
        path: "Keiden-Astra-Preview.html",
      });
    if (r.request().url().startsWith("http"))
      external.push(r.request().url().slice(0, 80));
    return r.abort();
  });
  await p.addInitScript(() => {
    localStorage.keiden3 = "review-sentinel";
    localStorage["keiden.ending"] = "untouched";
    window.hits = [];
    window.cuts = 0;
    window.visibleAt = 0;
    const original = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 0.01) {
        let sample = null;
        if (this.buffer.duration > 70) {
          const data = this.buffer.getChannelData(0);
          let n = 0;
          while (n < this.buffer.sampleRate && Math.abs(data[n]) <= 0.1) n++;
          sample = n / this.buffer.sampleRate;
        }
        window.hits.push([
          this.buffer.duration,
          args[1] || 0,
          this.playbackRate.value,
          this.context.state,
          performance.now(),
          this.context.currentTime,
          args[0],
          sample,
          args[2],
        ]);
      }
      return original.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.cuts++;
      return stop.apply(this, args);
    };
    new MutationObserver(() => {
      if (!window.visibleAt && document.querySelector(".jackpotReveal"))
        window.visibleAt = performance.now();
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
  await p.goto("http://localhost/review");
  await p.waitForSelector("#lines article");
  assert.equal(await p.locator("#lines button").count(), 52);
  await p.locator('[data-block="latest"]').tap();
  assert.equal(await p.locator("#lines button:visible").count(), 6);
  assert.deepEqual(
    await p.locator("#lines article:visible strong").allTextContents(),
    ["16", "17", "18", "19", "20", "21"],
  );
  assert.equal(await p.locator("#lines button.latest:visible").count(), 6);
  assert.equal(await p.locator("#lines button.legacy:visible").count(), 0);
  await p.locator('[data-block="rest"]').tap();
  assert.equal(await p.locator("#lines article:visible button").count(), 32);
  assert.equal(
    await p.locator("#lines article:visible strong").first().textContent(),
    "11",
  );
  await p.locator('[data-block="first"]').tap();
  assert.equal(await p.locator("#lines article:visible button").count(), 20);
  await p.locator('[data-block="all"]').tap();
  assert.equal(await p.locator("#lines button:visible").count(), 52);
  await p.evaluate(() => window.scrollTo(0, 0));
  const last = () => p.evaluate(() => window.hits.at(-1));
  const shot = async (name) => {
    if (process.env.REVIEW_SHOTS)
      await p.screenshot({
        path: process.env.REVIEW_SHOTS + "-" + name + ".png",
      });
  };
  await shot("main");
  await p.locator("#jackpot").tap();
  await p.waitForSelector(".jackpotReveal");
  const fan = await last();
  console.log(
    "fanfare",
    fan?.slice(0, 4),
    await p.evaluate(() => window.visibleAt),
  );
  assert.ok(Math.abs(fan[0] - 9.2) < 0.06);
  assert.ok(
    Math.abs(
      ((await p.evaluate(() => window.visibleAt)) - fan[4]) / 1000 +
        fan[1] -
        3.02,
    ) < 0.23,
  );
  await p.locator(".jackpotSkip").tap();
  await p.waitForSelector(".jackpotFilm", { state: "detached" });
  assert.ok((await p.evaluate(() => window.cuts)) > 0);
  for (let i = 0; i < 26; i++)
    for (let b = 0; b < 2; b++) {
      const n = await p.evaluate(() => window.hits.length);
      await p.locator("#lines article").nth(i).locator("button").nth(b).tap();
      await p.waitForFunction((n) => window.hits.length > n, n, {
        timeout: 5000,
      });
      const hit = await last();
      assert.ok(
        Math.abs(hit[0] - voiceLengths[b]) < 0.09,
        "Bank " + i + "," + b + " " + hit[0],
      );
      assert.ok(Math.abs(hit[1] - chaosVoiceCues[b][i][0]) < 0.001);
      assert.ok(
        Math.abs(hit[7] - firstTransient[b] / 24000) < 0.001,
        "decoder padding " + hit[7],
      );
      assert.ok(Math.abs(hit[1] + hit[8] - chaosVoiceCues[b][i][1]) < 0.001);
      assert.equal(hit[2], 1);
      assert.equal(hit[3], "running");
    }
  console.log("52 cues passed");
  await p.evaluate(() => window.scrollTo(0, 0));
  for (const [mode, rate] of [
    ["low", 0.46],
    ["high", 2.15],
    ["alien", 1.16],
  ]) {
    await p.locator("#tone").selectOption(mode);
    await p.locator("#lines article button").first().tap();
    await p.waitForFunction(
      (rate) => Math.abs((window.hits.at(-1)?.[2] ?? 0) - rate) < 0.001,
      rate,
    );
  }
  await p.locator("#stop").tap();
  await p.locator("#storm").tap();
  await p.waitForSelector(".redStorm b");
  await p.locator("#back").tap();
  await p.locator("#rage").tap();
  await p.waitForSelector(".collapseRage");
  assert.ok(Math.abs((await last())[0] - 4) < 0.09);
  assert.equal(await p.locator(".collapseRage").textContent(), rageText);
  await shot("rage");
  if (await p.locator("#panel").isVisible()) await p.locator("#back").tap();
  await p.waitForSelector("#panel", { state: "hidden" });
  const count = await p.evaluate(() => window.hits.length);
  await p.locator("#cry").tap();
  await p.waitForSelector(".epilogue b");
  assert.equal(await p.locator(".epilogue b").textContent(), "滅");
  await p.waitForFunction((n) => window.hits.length === n + 2, count);
  await p.locator("#back").tap();
  await p.waitForTimeout(230);
  assert.deepEqual(
    await p.evaluate(() => [
      localStorage.keiden3,
      localStorage["keiden.ending"],
    ]),
    ["review-sentinel", "untouched"],
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    wk ? "webkit" : "chromium",
    "PASS",
    soundLineNumbers.map((a) => a.length),
  );
} finally {
  await browser.close();
}
