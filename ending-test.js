// Run after npm run build. A private browser context hosts only local build artifacts.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { staff } from "./credits.js";
import { idolPoses } from "./idol-flight.js";
import { assign, finalStake } from "./last.js";
import { makeContract, prompts } from "./contract.js";
import {
  advance,
  collectionKey,
  countAttack,
  readCollection,
  revealLine,
  remainingLabel,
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
assert.equal(memories.length, 20);
const override = process.argv.includes("--override");
const full = override || process.argv.includes("--complete");
const silent = process.argv.includes("--silent");
const data = new Map([[collectionKey, '{"seen":[0,21,5,5,"3"],"hits":-2}']]);
const db = {
  getItem: (key) => data.get(key),
  setItem: (key, value) => data.set(key, value),
  removeItem: (key) => data.delete(key),
};
assert.deepEqual(readCollection(db), { seen: [5], hits: 1 });
data.set(collectionKey, "broken");
const interrupted = newCut("idol", 0);
countAttack(interrupted, db);
resetRecords(db);
assert.deepEqual(readCollection(db), { seen: [], hits: 1 });
for (let i = 1; i <= 20; i++) {
  const scene = newCut("idol", 0);
  if (i === 20) scene.last = true;
  countAttack(scene, db, () => 0);
  assert.equal(scene.line, i - 1);
  revealLine(scene, db);
  revealLine(scene, db);
  resetRecords(db);
  assert.equal(scene.remaining, 20 - i);
  assert.deepEqual(readCollection(db), {
    seen: Array.from({ length: i }, (_, k) => k + 1),
    hits: i + 1,
  });
  if (i >= 11 && i < 20)
    assert.ok(
      remainingLabel(scene.remaining).includes("残り" + scene.remaining + "個"),
    );
  else assert.equal(remainingLabel(scene.remaining), "");
}
const encore = newCut("idol", 0);
countAttack(encore, db, () => 0.99);
revealLine(encore, db);
assert.equal(encore.line, 19);
assert.equal(encore.remaining, 0);
assert.equal(readCollection(db).hits, 22);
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
        "last-train.mp3",
        ...[0, 1, 2].flatMap((n) => [
          "memory-" + n + ".webp",
          "journey-" + n + ".mp4",
        ]),
        "train_driver.glb",
        ...idolPoses,
        "IMG_5482.jpeg",
        "IMG_5484.jpeg",
        "IMG_5485.jpeg",
        "terminus-angel.jpeg",
      ].includes(filename)
    )
      return route.abort();
    return route.fulfill({ path: filename });
  });
  await p.addInitScript(() => {
    // This suite exercises the standard course. air-ui-test covers December 31.
    Date.now = () => Date.parse("2026-12-30T00:00:00Z");
    // Control the frame clock without changing any game logic or sending shares.
    window.tick = 0;
    window.clips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        args.length === 3 &&
        this.buffer?.duration >= 3 &&
        this.buffer.duration < 9.5
      ) {
        window.clips.push({
          length: this.buffer.duration,
          offset: args[1],
          delay: Math.max(0, args[0] - this.context.currentTime),
          channels: this.buffer.numberOfChannels,
        });
      }
      if (this.buffer?.duration > 209) window.song = this.buffer.duration;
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
      value: async ({ files, text }) => {
        window.sharedText = text;
        window.attachment = files[0];
      },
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
  const job = override
    ? assign({}, null, 74340060, true)
    : full
      ? assign(
          {},
          {
            getItem: () =>
              JSON.stringify({
                seen: Array.from({ length: 19 }, (_, i) => i + 1),
                hits: 19,
                turns: 2,
              }),
          },
          74340060,
        )
      : makeContract(74340060, 1);
  const initial = override ? 0 : full || silent ? 19 : 10;
  await p.evaluate(
    ({ job, initial, full }) => {
      localStorage["keiden.ending"] = JSON.stringify({
        seen: Array.from({ length: initial }, (_, k) => k + 1),
        hits: initial,
        ...(full && initial === 19 ? { turns: 2 } : {}),
      });
      const g = JSON.parse(localStorage.keiden3);
      g.history = { 3: 5 };
      g.assignment = job;
      g.bets = [{ t: 0, keys: ["3"], unit: 1 }];
      localStorage.keiden3 = JSON.stringify(g);
      localStorage["keiden.title"] = "4";
      localStorage.other = "kept";
    },
    { job, initial, full },
  );
  await p.reload();
  if (full) {
    assert.equal(job.stake, finalStake);
    assert.equal(await p.locator("#app button").count(), 1);
    await click("returnLast");
    assert.equal(
      await p.locator(".omen strong").textContent(),
      "LAST CHANS( ◠‿◠ )",
    );
    await click("help");
    assert.equal(await p.locator(".archive li.read").count(), initial);
    assert.equal(
      await p.locator(".archive li.unknown").count(),
      override ? 0 : 1,
    );
    await click("close");
    await click("home");
    assert.equal(await p.locator("#app button").textContent(), "ラスト");
    await p.reload();
    await click("returnLast");
  } else {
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
  }
  await click("go");
  await p.waitForSelector("#watch", { state: "attached" });
  await frame(0);
  if (full) {
    assert.equal(await p.locator("#app button:visible").count(), 0);
    assert.equal(await p.locator(".tourName").count(), 1);
    await frame(12400);
    assert.ok(await p.locator("#watch").isVisible());
  }
  await frame(18000);
  await click("aim");
  await frame(18050);
  assert.match(await p.locator("#readout").textContent(), /♥/);
  await p.evaluate(() => {
    window.clips = [];
  });
  await click("fire");
  if (full) {
    assert.equal(await p.locator("#horror.prism").count(), 1);
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.keiden3).assignment.last),
      true,
    );
  } else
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
  let chosen;
  if (full) {
    await p.waitForSelector("#cinematic", { state: "attached" });
    assert.equal(await p.locator(".signalLoss").count(), 0);
    chosen = memories.indexOf(await p.locator(".lastWords").textContent());
    if (override) assert.ok(chosen >= 0 && chosen < 20);
    else assert.equal(chosen, 19);
    const stamp = await p.evaluate(() => window.tick);
    for (const n of [5, 14, 22, 26, 34, 39.8]) await frame(stamp + n * 1000);
    assert.equal(await p.locator("#cinematic canvas").count(), 2);
    assert.equal(await p.locator(".credits").count(), 0);
    await frame(stamp + 40002);
  } else if (silent) {
    await p.waitForSelector(".epilogue", { state: "attached" });
    assert.deepEqual(await p.evaluate(() => window.clips), []);
    assert.equal(await p.locator(".confession").count(), 0);
  } else {
    assert.equal(
      await p.locator(".vengeanceText").textContent(),
      "うらむぞおりゃ！",
    );
    await p.waitForSelector(".confession", { state: "attached" });
    assert.equal(
      await p.locator(".confession p").first().textContent(),
      "実はあの運転手は、俺の婚約者だった・・・",
    );
    chosen = memories.indexOf(
      await p.locator(".confession p").last().textContent(),
    );
    assert.ok(chosen >= initial);
    const clips = await p.evaluate(() => window.clips);
    assert.equal(clips.length, 3);
    assert.ok(clips[0].length > 3.5 && clips[0].offset === 0);
    assert.ok(clips[1].channels === 2 && clips[1].length > 3.1);
    assert.ok(
      Math.abs(
        clips[2].length -
          [
            5.83, 4.85, 4.43, 5.07, 5.39, 5.46, 5.129, 4.202, 8.186, 5.056,
            6.223, 4.982, 5.277, 5.307, 5.137, 7.087, 7.116, 7.659, 5.494,
            6.273,
          ][chosen],
      ) < 0.09,
    );
    assert.ok(Math.abs(clips[2].delay - 2.1) < 0.04);
  }
  if (!full) {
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
      title.delays.every(
        (v, i, a) => v > 0 && v < 10000 && (!i || v > a[i - 1]),
      ),
    );
    assert.ok(Math.abs(title.music.seconds - 10) < 0.08);
    assert.equal(title.music.offset, 0);
    assert.equal(title.music.duration, 10);
    await p.waitForSelector(".television", { state: "attached" });
    assert.equal(await p.locator(".television img").count(), 3);
    assert.equal(await p.locator(".television button").count(), 1);
    assert.equal(
      await p.locator(".unread").textContent(),
      silent ? "残り1個" : "残り9個",
    );
    assert.equal(await p.evaluate(() => window.song), undefined);
  } else {
    await p.waitForSelector(".credits", { state: "attached" });
    assert.equal(await p.locator(".epilogue").count(), 0);
    assert.ok(Math.abs((await p.evaluate(() => window.song)) - 210) < 0.08);
    assert.deepEqual(await p.locator(".staffRoll h3").allTextContents(), staff.map(([en]) => en));
    const start = await p.evaluate(() => window.tick);
    for (const t of [
      13, 25, 45, 60, 82, 95, 110, 132, 149, 161, 178, 190, 202,
    ]) {
      await frame(start + t * 1000);
      if (t === 13)
        assert.match(await p.locator(".verse").textContent(), /雨のホーム/);
      if (t === 25) assert.equal(await p.locator(".cinema video").count(), 1);
      if (t === 45)
        assert.match(
          await p.locator(".cinema img").getAttribute("src"),
          /5482/,
        );
      if (t >= 178)
        assert.equal(
          await p
            .locator(t === 178 ? ".special" : t === 190 ? ".fiction" : ".thank")
            .evaluate((e) => e.style.opacity),
          "1",
        );
    }
    await frame(start + 210010);
    await p.waitForSelector(".terminus", { state: "attached" });
    assert.equal(await p.locator(".terminus button").count(), 1);
    assert.equal(await p.locator(".terminus h2").textContent(), "終　点");
    assert.equal(
      await p.locator(".terminus p").textContent(),
      "引き続きの賭博は、できません",
    );
  }
  await click("darkshare");
  const phrase = "これが正規のエンディングです";
  assert.equal(
    (await p.locator("#dialog").getAttribute("data-s")).includes(phrase),
    full,
  );
  const links = await p
    .locator('dialog a[target="_blank"]')
    .evaluateAll((links) => links.map((l) => decodeURIComponent(l.href)));
  assert.equal(links.length, 2);
  for (const link of links) assert.equal(link.includes(phrase), full);
  assert.ok(
    (await p.locator(".preview").getAttribute("alt")).includes(
      full ? "終点" : verdict,
    ),
  );
  if (full) {
    assert.equal(await p.locator(".shareCard h2").textContent(), "終点を共有");
    assert.match(
      await p.locator("a[download]").getAttribute("download"),
      /^KEIDEN-terminus-/,
    );
    await p.locator(".preview").evaluate((i) => i.decode());
    assert.ok(
      await p
        .locator(".preview")
        .evaluate((i) => i.naturalHeight > i.naturalWidth),
    );
    assert.equal(
      (await p.locator(".preview").getAttribute("alt")).includes(verdict),
      false,
    );
  }
  await click("sendImage");
  assert.equal(
    (await p.evaluate(() => window.sharedText)).includes(phrase),
    full,
  );
  assert.equal(await p.evaluate(() => window.attachment.type), "image/png");
  assert.ok(
    await p.evaluate(async () => {
      const png = await (
        await fetch(document.querySelector(".preview").src)
      ).blob();
      return (
        png.size === window.attachment.size &&
        window.attachment.name ===
          document.querySelector("a[download]").download
      );
    }),
  );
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
  const saved = await p.evaluate(() =>
    JSON.parse(localStorage["keiden.ending"]),
  );
  assert.deepEqual(saved, {
    hits: initial + 1,
    seen: [
      ...Array.from({ length: initial }, (_, k) => k + 1),
      ...(silent ? [] : [chosen + 1]),
    ],
    ...(silent ? { turns: 1 } : {}),
    ...(override ? { terminus: true } : {}),
  });
  if (full) {
    await click("help");
    assert.equal(await p.locator(".archive li.read").count(), initial + 1);
    const before = await p.evaluate(() => localStorage.keiden3);
    await click("clearMessages");
    await click("backToHelp");
    assert.equal(await p.locator(".archive li.read").count(), initial + 1);
    await click("clearMessages");
    await click("eraseMessages");
    assert.equal(await p.locator(".archive").count(), 0);
    assert.equal(await p.evaluate(() => localStorage.keiden3), before);
    await p.reload();
    await click("help");
    assert.equal(await p.locator('[data-act="clearMessages"]').count(), 0);
    assert.deepEqual(
      await p.evaluate(() => JSON.parse(localStorage["keiden.ending"])),
      { hits: initial + 1, seen: [] },
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: real hit, slow motion, 3 bounces, 20s hold, 4 strikes, " +
      (silent
        ? "silent, one left"
        : "reply " +
          (chosen + 1) +
          (full
            ? ", 40s prelude, full song, credits and terminus"
            : ", ten-second epilogue, 9 left")) +
      ", PNG, X, LINE and saved collection",
  );
} finally {
  await browser.close();
}
