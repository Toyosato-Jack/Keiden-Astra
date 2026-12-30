// Run after node build.js. Test the actual navigation, storage, schedules and race loop.
// Substitute only rendering and GLB I/O so a full 20-lap run can use a virtual clock.
import { chromium, webkit } from "playwright-core";
import bin from "@sparticuz/chromium";
import { buildSync } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
import { rescuePrompts } from "./last.js";
// Optional end-to-end login test, supplied locally and never bundled.
const password = process.env.KEIDEN_TEST_PASSWORD;
delete process.env.KEIDEN_TEST_PASSWORD;
let source = fs
  .readFileSync("app.js", "utf8")
  .replace(
    /import \{ world \} from .*?;/,
    "const world=()=>({draw:()=>Array.from({length:10},()=>({length:()=>5,x:0})),dispose(){},stage:{pick:()=>null}});",
  )
  .replace(
    /import \{ loadDrivers \} from .*?;/,
    "const loadDrivers=async()=>[];",
  );
const script = buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  loader: { ".mp3": "dataurl" },
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script>[\s\S]*?<\/script>/,
    () =>
      "<script>" + script.replaceAll("</script", "<\\/script") + "</script>",
  );
if (password)
  assert.ok(
    !html.includes(password) &&
      !fs.readFileSync("index.html", "utf8").includes(password),
  );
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
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().url().endsWith("/index.html")
      ? r.fulfill({ contentType: "text/html", body: html })
      : r.abort(),
  );
  await p.addInitScript(() => {
    // This suite exercises the standard course. air-ui-test covers December 31.
    Date.now = () => Date.parse("2026-12-30T00:00:00Z");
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
  const click = (a) =>
    p.evaluate(
      (a) => document.querySelector('[data-act="' + a + '"]').click(),
      a,
    );
  await p.goto("http://localhost/index.html");
  await click("help");
  assert.equal(await p.locator('[data-act="clearMessages"]').count(), 0);
  await click("admin");
  assert.equal(await p.evaluate(() => document.activeElement.id), "accessKey");
  const field = p.locator("#accessKey");
  await field.fill("incorrect for this test");
  await field.press("Enter");
  await p.waitForSelector("#accessError:not(:empty)", {
    state: "attached",
    timeout: 4000,
  });
  assert.match(await p.locator("#accessError").textContent(), /違います/);
  assert.equal(await field.inputValue(), "");
  assert.equal(await p.locator("#forceLast").count(), 0);
  await click("backToHelp");
  await click("close");
  await p.evaluate(() => {
    const g = JSON.parse(localStorage.keiden3);
    Object.assign(g, { r: 6, offerRace: 6, money: 1900, missionR: 2 });
    localStorage.keiden3 = JSON.stringify(g);
    localStorage["keiden.ending"] = JSON.stringify({
      seen: Array.from({ length: 19 }, (_, i) => i + 1),
      hits: 20,
      turns: 2,
    });
  });
  await p.reload();
  await click("open");
  await click("rescue");
  await click("decline");
  await p.reload();
  await click("open");
  await click("rescue");
  for (const [i, text] of rescuePrompts.entries()) {
    assert.equal(await p.locator("dialog h2").textContent(), text);
    await click("acceptRescue " + i);
  }
  assert.equal(await p.locator(".finalRules").count(), 1);
  assert.match(await p.locator(".brief").textContent(), /5000兆円/);
  await click("home");
  assert.equal(await p.locator(".home button").count(), 1);
  await p.reload();
  await click("returnLast");
  await click("go");
  await p.waitForSelector(".parade", { state: "attached", timeout: 30000 });
  const result = await p.evaluate(() => {
    const featured = new Set();
    jump(0);
    for (let n = 0; n < 10; n++) {
      jump(n * 840 + 420);
      if (
        [...document.querySelectorAll("#app button")].some(
          (e) => e.getClientRects().length,
        )
      )
        throw Error("button in fanfare");
      featured.add(document.querySelector(".tourName").dataset.train);
    }
    jump(10000);
    if (!document.querySelector(".g1Title")?.getClientRects().length ||
        document.querySelector(".g1Grade").textContent !== "G 1" ||
        document.querySelector(".tourName").getClientRects().length)
      throw Error("missing G1 title phase");
    jump(12400);
    if (document.querySelector(".g1Title")) throw Error("title leaks into countdown");
    return [
      featured.size,
      document.querySelector(".sendoff strong").textContent,
      !!document.querySelector("#watch")?.getClientRects().length,
    ];
  });
  assert.deepEqual(result, [10, "3", true]);
  await p.evaluate(() => jump(16100));
  await click("aim");
  await click("speed 4");
  await p.evaluate(() => {
    for (let i = 1; i <= 30; i++) jump(16100 + 500 * i);
  });
  assert.equal(await p.locator("#risk").textContent(), "0%");
  assert.ok((await p.locator(".board").textContent()).includes("1000"));
  assert.equal(await p.locator('[data-act="skip"]').isVisible(), false);
  await p.evaluate(() => {
    for (let i = 31; i < 340 && document.querySelector(".hud"); i++)
      jump(16100 + 500 * i);
  });
  assert.equal(await p.locator(".signalLoss,.finalRules").count(), 0);
  assert.equal(await p.locator(".assignment").count(), 1);
  assert.deepEqual(
    await p.evaluate(() => {
      const g = JSON.parse(localStorage.keiden3),
        record = JSON.parse(localStorage["keiden.ending"]);
      return [
        g.money,
        g.assignment.r,
        !!g.assignment.last,
        record.seen.length,
        record.turns || 0,
      ];
    }),
    [1900, 3, false, 19, 0],
  );
  if (password) {
    // A pending regular contract and partial collection survive an escape.
    await p.evaluate(() => {
      localStorage["keiden.ending"] = JSON.stringify({ seen: [4, 9], hits: 7 });
    });
    const before = await p.evaluate(() => JSON.parse(localStorage.keiden3));
    await click("home");
    await click("help");
    await click("admin");
    await field.fill(password);
    await field.press("Enter");
    await p.waitForSelector("#forceLast", { state: "attached", timeout: 5000 });
    await click("applyAdmin");
    assert.equal(await p.locator(".assignment").count(), 0);
    await click("admin");
    await p.evaluate(() => document.querySelector("#forceLast").click());
    assert.equal(await p.locator(".lastCaution").isVisible(), true);
    await click("applyAdmin");
    assert.ok(await p.locator(".finalRules").isVisible());
    assert.match(await p.locator(".finalRules").textContent(), /時速1000km/);
    assert.ok(
      !(await p.evaluate(
        (s) => JSON.stringify(localStorage).includes(s),
        password,
      )),
    );
    await click("go");
    await p.waitForSelector(".parade", { state: "attached", timeout: 30000 });
    await p.evaluate(() => {
      jump(200000);
      jump(216000);
      for (let i = 1; i < 400 && document.querySelector(".hud"); i++)
        jump(216000 + i * 500);
    });
    assert.equal(await p.locator(".assignment").count(), 1);
    assert.equal(await p.locator(".finalRules").count(), 0);
    const after = await p.evaluate(() => JSON.parse(localStorage.keiden3));
    assert.deepEqual(after, before);
    assert.deepEqual(
      await p.evaluate(() => JSON.parse(localStorage["keiden.ending"])),
      { seen: [4, 9], hits: 7 },
    );
    await click("home");
    await click("help");
    await click("admin");
    assert.equal(await field.count(), 1);
    assert.equal(await field.inputValue(), "");
    console.log(
      "PASS: password, one-race override, restored assignment, relock, no stored password",
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: rescue cancel, reload, five prompts, title lock, G1, fixed risk, escape and next contract",
  );
} finally {
  await browser.close();
}
