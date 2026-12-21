// npm run build && node broadcast-test.js
import assert from "node:assert/strict";
import fs from "node:fs";
import bin from "@sparticuz/chromium";
import { chromium, webkit } from "playwright-core";
import { buildSync } from "esbuild";

const html = fs.readFileSync("index.html", "utf8");
assert.doesNotMatch(html, /speechSynthesis|SpeechSynthesisUtterance/);
const src = buildSync({
  stdin: {
    contents: `
    import {createBroadcast,raceCalls} from "./broadcast.js";
    import {dispatch} from "./contract.js";
    import {names,program,simulation,length} from "./engine.js";
    import {recordings} from "./voices.js";
    import {sound} from "./sound.js";
    import {memories,playEpilogue} from "./ending.js";
    Object.assign(window,{memories,playEpilogue});
    Object.assign(window,{createBroadcast,raceCalls,dispatch,names,program,simulation,courseLength:length,recordings,sound});`,
    resolveDir: process.cwd(),
  },
  loader: { ".mp3": "dataurl" },
  write: false,
  bundle: true,
  minify: true,
}).outputFiles[0].text;
const browser = process.env.WEBKIT_BIN
  ? await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  : await chromium.launch({
      args: bin.args,
      executablePath: await bin.executablePath(),
    });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: undefined,
    });
  });
  await page.goto("about:blank");
  await page.addScriptTag({ content: src });
  const report = await page.evaluate(async () => {
    const assert = (v, msg) => {
      if (!v) throw new Error(msg);
    };
    const all = new Set(),
      trains = names.map((_, id) => ({ id }));
    const ctx = new OfflineAudioContext(1, 10 * 24000, 24000);
    const radio = createBroadcast(ctx, ctx.createGain());
    assert(await radio.prepare(trains), "preload");
    // Record actual buffer selections, then render the final three arrivals.
    const original = ctx.createBufferSource.bind(ctx),
      calls = [];
    ctx.createBufferSource = () => {
      const src = original(),
        start = src.start.bind(src);
      src.start = (when, offset, duration) => {
        calls.push({ when, offset, duration, buffer: src.buffer });
        return start(when, offset, duration);
      };
      return src;
    };
    assert(recordings.length === names.length + 1, "roster size");
    for (const [name, url, cues] of recordings) {
      assert(url.startsWith("data:audio/mpeg;base64,"), "not embedded " + name);
      assert(name === "common" || names.includes(name), "unknown train");
      let last = 0;
      for (const [line, [offset, duration]] of Object.entries(cues)) {
        assert(!all.has(line), "duplicate " + line);
        all.add(line);
        assert(name === "common" || line.includes(name), "wrong train " + line);
        assert(radio.say(line), line);
        const event = calls.pop(),
          { buffer } = event;
        assert(
          event.offset === offset &&
            event.duration === duration &&
            offset >= last &&
            offset + duration <= buffer.duration + 0.01,
          line + " timing",
        );
        const y = buffer
          .getChannelData(0)
          .subarray(
            Math.round(offset * buffer.sampleRate),
            Math.round((offset + duration) * buffer.sampleRate),
          );
        assert(
          y.reduce((sum, v) => sum + v * v, 0) / y.length > 0.0025,
          line + " silent",
        );
        assert(!radio.say(line), "overlap");
        radio.stop();
        last = offset + duration;
      }
    }
    for (let i = 0; i < 24; i++) {
      const p = program(183477 + i, (i % 4) + 1),
        sim = simulation(p),
        call = raceCalls(),
        dist = 2 * courseLength(p.c);
      while (!sim.rank()[0].end && sim.time < 300) {
        const order = sim.rank();
        const lines = call(
          order,
          sim.time,
          dist,
          dist - order[0].d,
          [1, 2, 4][i % 3],
        );
        if (lines)
          for (const line of lines) assert(all.has(line), "unrecorded " + line);
        for (let s = 0; s < 5; s++) sim.tick();
      }
    }
    const podium = [
      { id: 7, end: 101 },
      { id: 12, end: 101.01 },
      { id: 3, end: 101.02 },
    ];
    const goals = dispatch(podium, 0);
    assert(radio.say("各編成、一斉に発車しました！"), "opening");
    calls.length = 0;
    goals.forEach((line, i) => assert(radio.say(line, i + 1), line));
    const rendered = (await ctx.startRendering()).getChannelData(0);
    let tail = 0;
    for (const [i, { when, offset, duration, buffer }] of calls.entries()) {
      assert(when >= tail - 0.00001, "overlap at finish");
      const wanted = recordings.find(([n]) => n === names[podium[i].id])[2][
        goals[i]
      ];
      assert(
        wanted[0] === offset && wanted[1] === duration,
        "wrong podium audio",
      );
      tail = when + duration;
      const y = rendered.subarray(
        Math.round(when * 24000),
        Math.round(tail * 24000),
      );
      assert(
        y.some((v) => Math.abs(v) > 0.1),
        "missing output",
      );
    }
    const fx = sound();
    await fx.prepare(false, trains.slice(0, 10));
    assert(fx.say(names[0]), "first voice");
    fx.mute(true);
    assert(!fx.speaking() && !fx.say(names[0]), "mute");
    fx.mute(false);
    assert(fx.say(names[0]), "unmute");
    fx.end(0, false);
    assert(!fx.speaking(), "skip");
    await fx.prepare(true, trains.slice(6));
    assert(fx.say(names[15]), "changed roster");
    fx.stop();
    // Check every random branch without touching the live game's storage.
    const panel = document.createElement("div");
    document.body.append(panel);
    const heard = new Set();
    for (let line = 0; line < memories.length; line++) {
      const tracks = fx.prepareEnding(line);
      const [scream, shout, reply, score] = await Promise.all([
        tracks.scream,
        tracks.shout,
        tracks.line,
        tracks.score,
      ]);
      for (const clip of [scream, shout, reply]) {
        assert(
          clip?.duration > 3 &&
            clip.getChannelData(0).some((x) => Math.abs(x) > 0.1),
          "silent ending clip",
        );
        heard.add(clip);
      }
      fx.mute(true);
      assert(!fx.playClip(scream, 0, 1), "ending mute");
      fx.mute(false);
      const started = [];
      const audio = {
        playClip(clip, ...args) {
          started.push(clip);
          return fx.playClip(clip, ...args);
        },
      };
      const done = playEpilogue(panel, audio, { tracks, line });
      for (const name of ["vengeanceText", "confession", "epilogue"]) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const card = panel.querySelector("." + name + " > div");
        assert(card, "missing " + name);
        if (name === "confession")
          assert(
            card.lastElementChild.textContent === memories[line],
            "caption",
          );
        card.getAnimations()[0].finish();
      }
      await done;
      assert(
        started.length === 3 &&
          started[0] === shout &&
          started[1] === reply &&
          started[2] === score,
        "ending order",
      );
    }
    panel.remove();
    assert(heard.size === 22, "missing or repeated ending clip");
    return { clips: all.size, goals, seconds: tail };
  });
  assert.equal(report.clips, 213);
  assert.equal(report.goals.length, 3);
  // Open the actual published HTML with no speech engine. Both preview buttons
  // should play distinct parts of the same train's recording.
  await page.route("**/*", (r) =>
    r.fulfill({ body: html, contentType: "text/html" }),
  );
  await page.addInitScript(() => {
    window.sample = [];
    const fn = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3) sample.push(args.slice(1));
      return fn.apply(this, args);
    };
  });
  await page.goto("http://localhost/index.html");
  await page.locator('[data-act="open"]').tap();
  await page.locator('[data-act="info 1"] .voiceDetails').tap();
  await page.getByRole("button", { name: /編成名を聞く/ }).tap();
  await page.waitForFunction(() => window.sample.length === 1);
  await page.getByRole("button", { name: /ゴール実況/ }).tap();
  await page.waitForFunction(() => window.sample.length === 2);
  const [name, goal] = await page.evaluate(() => sample);
  assert.ok(name[0] < 0.1 && goal[0] > 10 && name[1] < goal[1]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    report,
    "MP3, mute, skip, roster replacement, mobile preview, all 20 voiced endings",
  );
} finally {
  await browser.close();
}
