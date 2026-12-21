// Run after npm run build. A private browser context hosts only local build artifacts.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { makeContract, prompts } from "./contract.js";
import {
  advance,
  finale,
  flightAt,
  impactAt,
  memories,
  newCut,
  poolAt,
  resetRecords,
  sceneTime,
  verdict,
} from "./ending.js";

assert.equal(finale.turn - finale.landing, 20);
assert.equal(finale.contacts.length, 4);
assert.equal(finale.contacts.at(-1), finale.landing);
assert.equal(sceneTime(finale.blast), finale.blast);
assert.ok(Math.abs(sceneTime(finale.blast + 1) - finale.blast - 0.4) < 1e-6);
assert.ok(
  Math.abs(sceneTime(finale.landing + 1) - sceneTime(finale.landing) - 1) <
    1e-6,
);
let apex = Infinity;
let distance = Infinity;
for (const [i, end] of finale.contacts.entries()) {
  const start = i ? finale.contacts[i - 1] : finale.blast;
  const bounce = flightAt((start + end) / 2);
  assert.ok(bounce.lift > 0 && bounce.lift < apex);
  apex = bounce.lift;
  const contact = flightAt(end);
  assert.equal(contact.lift, 0);
  assert.equal(Math.abs(contact.pitch), 0);
  assert.ok(contact.remaining < distance);
  distance = contact.remaining;
  assert.equal(poolAt(end), 0);
}
assert.equal(distance, 0);
assert.ok(
  poolAt(finale.photo) > 0 && poolAt(finale.photo) < poolAt(finale.turn),
);
assert.equal(memories.length, 6);
for (let i = 0; i < 6; i++) {
  assert.equal(newCut("idol", 0, () => (i + 0.5) / 6).line, i);
}
assert.ok(finale.photo > finale.landing && finale.photo < finale.turn);
assert.equal(finale.strikes.length, 4);
assert.ok(finale.fade > finale.strikes.at(-1));
let cut = newCut("idol", 0);
for (const point of [
  finale.blast,
  ...finale.contacts,
  finale.photo,
  finale.turn,
  finale.rush,
  ...finale.strikes,
  finale.fade,
  finale.black,
]) {
  assert.equal(advance(cut, cut.previous + 30000), point);
}
assert.deepEqual(
  finale.strikes.map((t) => impactAt(t).count),
  [1, 2, 3, 4],
);
const other = new Map([
  ["keiden3", "old"],
  ["keiden.title", "4"],
  ["other", "kept"],
]);
resetRecords({ removeItem: (k) => other.delete(k) });
assert.deepEqual([...other], [["other", "kept"]]);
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
    if (e.type() === "error" && e.text().includes("Shader Error"))
      errors.push(e.text());
  });
  await p.route("**/*", (route) => {
    const filename = new URL(route.request().url()).pathname.slice(1);
    if (
      ![
        "index.html",
        "train_driver.glb",
        "train_driver_downed.glb",
        "IMG_5482.jpeg",
        "IMG_5484.jpeg",
        "IMG_5485.jpeg",
      ].includes(filename)
    )
      return route.abort();
    return route.fulfill({ path: filename });
  });
  await p.addInitScript(() => {
    // Control the frame clock without changing any game logic or sending shares.
    window.tick = 0;
    window.clips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        args.length === 3 &&
        this.buffer?.duration >= 3 &&
        this.buffer.duration < 6
      ) {
        window.clips.push({
          length: this.buffer.duration,
          offset: args[1],
          delay: Math.max(0, args[0] - this.context.currentTime),
          channels: this.buffer.numberOfChannels,
        });
      }
      if (this.buffer && Math.abs(this.buffer.duration - 10) < 0.08) {
        window.music = {
          seconds: this.buffer.duration,
          offset: args[1],
          duration: args[2],
        };
      }
      return start.apply(this, args);
    };
    performance.now = () => window.tick;
    window.requestAnimationFrame = (f) => {
      window.paint = f;
      return 1;
    };
    Object.defineProperty(navigator, "canShare", {
      value: ({ files }) => files.length === 1,
    });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }) => (window.attachment = files[0]),
    });
  });
  const click = (act) =>
    p.evaluate(
      (a) => document.querySelector('[data-act="' + a + '"]').click(),
      act,
    );
  const frame = (ms) =>
    p.evaluate((ms) => {
      window.tick = ms;
      window.paint(ms);
    }, ms);
  await p.goto("http://localhost/index.html");
  // In this draw the idol starts in the near lane, along the standard camera ray.
  const job = makeContract(74340060, 1);
  await p.evaluate((job) => {
    const g = JSON.parse(localStorage.keiden3);
    g.history = { 3: 5 };
    g.assignment = job;
    g.bets = [{ t: 0, keys: ["3"], unit: 1 }];
    localStorage.keiden3 = JSON.stringify(g);
    localStorage["keiden.title"] = "4";
    localStorage.other = "kept";
  }, job);
  await p.reload();
  assert.equal(await p.isDisabled('[data-act="mystery"]'), true);
  await p.evaluate(() => document.querySelector("#adult").click());
  await click("mystery");
  for (let i = 0; i < 6; i++) {
    assert.equal(
      await p.locator('dialog [data-act="decline"]').count(),
      i === 5 ? 0 : 1,
    );
    assert.equal(
      await p
        .locator("dialog " + (i === 5 ? ".dispatchBody p" : "h2"))
        .textContent(),
      prompts[i],
    );
    await click("agree " + i);
  }
  await click("go");
  await p.waitForSelector("#watch", { state: "attached" });
  await frame(0);
  await frame(18000);
  await click("aim");
  await frame(18050);
  assert.match(await p.locator("#readout").textContent(), /♥/);
  await p.evaluate(() => {
    window.clips = [];
  });
  await click("fire");
  assert.deepEqual(
    await p.evaluate(() => [
      localStorage.getItem("keiden3"),
      localStorage.getItem("keiden.title"),
      localStorage.other,
    ]),
    [null, null, "kept"],
  );
  const play = (t) => frame(18050 + 1000 * t + 1);
  for (const t of [
    finale.blast,
    ...finale.contacts,
    finale.photo,
    finale.turn,
    finale.rush,
  ])
    await play(t);
  for (let i = 0; i < 4; i++) {
    await play(finale.strikes[i]);
    assert.equal(
      await p.locator("#horror").getAttribute("data-hits"),
      String(i + 1),
    );
  }
  await play(finale.fade);
  await play(finale.black);
  assert.equal(
    await p.locator(".fadeOut").evaluate((e) => getComputedStyle(e).opacity),
    "1",
  );
  await play(finale.end);
  assert.equal(
    await p.locator(".vengeanceText").textContent(),
    "うらむぞおりゃ！",
  );
  await p.waitForSelector(".confession", { state: "attached" });
  assert.equal(
    await p.locator(".confession p").first().textContent(),
    "実はあの運転手は、俺の婚約者だった・・・",
  );
  const chosen = memories.indexOf(
    await p.locator(".confession p").last().textContent(),
  );
  assert.ok(chosen >= 0);
  const clips = await p.evaluate(() => window.clips);
  assert.equal(clips.length, 3);
  assert.ok(clips[0].length > 3.5 && clips[0].offset === 0);
  assert.ok(clips[1].channels === 2 && clips[1].length > 3.1);
  assert.ok(
    Math.abs(clips[2].length - [5.83, 4.85, 4.43, 5.07, 5.39, 5.46][chosen]) <
      0.09,
  );
  assert.ok(Math.abs(clips[2].delay - 2.1) < 0.04);
  await p.waitForSelector(".epilogue", { state: "attached" });
  const title = await p.evaluate(() => {
    const panel = document.querySelector(".epilogue > div");
    return {
      word: panel.querySelector("b").textContent,
      line: panel.querySelector("p").textContent,
      duration: panel.getAnimations()[0].effect.getTiming().duration,
      delays: Array.from(
        panel.querySelectorAll("span"),
        (s) => s.getAnimations()[0].effect.getTiming().delay,
      ),
      music: window.music,
    };
  });
  assert.equal(title.word, "完");
  assert.equal(title.line, "全データを消しました・・・");
  assert.equal(title.duration, 10000);
  assert.equal(title.delays.length, title.line.length);
  assert.ok(
    title.delays.every((v, i, a) => v > 0 && v < 10000 && (!i || v > a[i - 1])),
  );
  assert.ok(Math.abs(title.music.seconds - 10) < 0.08);
  assert.equal(title.music.offset, 0);
  assert.equal(title.music.duration, 10);
  await p.waitForSelector(".television", { state: "attached" });
  assert.equal(await p.locator(".television img").count(), 3);
  assert.equal(await p.locator(".television button").count(), 1);
  await click("darkshare");
  assert.ok(
    (await p.locator(".preview").getAttribute("alt")).includes(verdict),
  );
  await click("sendImage");
  assert.equal(await p.evaluate(() => window.attachment.type), "image/png");
  assert.ok(await p.evaluate(() => window.attachment.size > 100000));
  assert.equal(await p.evaluate(() => localStorage.getItem("keiden3")), null);
  await p.reload();
  assert.deepEqual(
    await p.evaluate(() => {
      const g = JSON.parse(localStorage.keiden3);
      return [g.r, g.bets, g.history, g.money >= 5000 && g.money <= 50000];
    }),
    [1, [], {}, true],
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: real hit, slow motion, 3 bounces, 20s hold, 4 strikes, scream, shout, reply " +
      (chosen + 1) +
      ", ten-second epilogue, PNG share and local reset",
  );
} finally {
  await browser.close();
}
