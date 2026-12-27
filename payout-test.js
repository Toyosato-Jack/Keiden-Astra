import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import {
  program,
  simulation,
  validTestOrder,
  market,
  settle,
} from "./engine.js";
import { isJackpot, payoutAmount } from "./payout.js";
assert.equal(isJackpot(9_999_999), false);
assert.equal(isJackpot(10_000_000), true);
assert.equal(isJackpot(10_000_001), true);
assert.equal(payoutAmount(12_345_678), "¥12,345,678");
assert.equal(validTestOrder([1, 1, 2]), false);
assert.equal(validTestOrder([0, 1, 2]), false);
function run(P, order) {
  const s = simulation(P, order);
  while (!s.cars.every((x) => x.end) && s.time < 350) s.tick();
  assert.ok(s.cars.every((x) => x.end && x.lap === 2));
  return s.rank();
}
for (let i = 1; i <= 10; i++)
  for (let j = 1; j <= 10; j++)
    for (let k = 1; k <= 10; k++) {
      if (new Set([i, j, k]).size !== 3) continue;
      const P = program((i * 431 + j * 837 + k * 2173) * 1009, i + j + k);
      assert.deepEqual(
        run(P, [i, j, k])
          .slice(0, 3)
          .map((x) => x.n),
        [i, j, k],
      );
    }
// The payout floor only applies to a real winning TOP5 ticket in the test.
{
  const list = Array.from({ length: 5 }, (_, i) =>
    program(14566 + i * 1123, i + 1),
  );
  const order = run(list[4], [3, 2, 1]),
    key = "1-1-1-1-3";
  for (const unit of [1, 7, 100]) {
    const G = {
      money: 5000,
      r: 5,
      i: 4,
      list,
      history: {},
      bets: [],
      top: [{ t: 8, keys: [key], unit }],
      winners: [1, 1, 1, 1],
      carry: 0,
    };
    const normal = structuredClone(G),
      test = structuredClone(G);
    settle(normal, market(normal), order);
    settle(test, market(test), order, { testTop5: true });
    assert.ok(test.result.pays[8][0].price * unit >= 10_000_000);
    assert.equal(test.result.paid, test.result.pays[8][0].price * unit);
    assert.deepEqual(
      test.result.pays.slice(0, 8),
      normal.result.pays.slice(0, 8),
    );
    assert.ok(normal.result.paid < 10_000_000);
    const lost = structuredClone(G);
    lost.top = [{ t: 8, keys: ["1-1-1-1-4"], unit }];
    settle(lost, market(lost), order, { testTop5: true });
    assert.equal(lost.result.paid, 0);
  }
}
const password = process.env.KEIDEN_TEST_PASSWORD;
const original = fs.readFileSync("index.html", "utf8");
// Stub only scene rendering so all 10 trains can be advanced with a virtual
// clock. Production build is used unchanged for the admin/payout preview.
const source = fs
  .readFileSync("app.js", "utf8")
  .replace(
    /import \{ world \} from .*?;/,
    "const world=()=>({draw:()=>Array.from({length:10},()=>({length:()=>5,x:0})),dispose(){}});",
  );
const script = buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  loader: { ".mp3": "dataurl" },
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
const stub = original.replace(
  /<script>[\s\S]*?<\/script>/,
  () => "<script>" + script.replaceAll("</script", "<\\/script") + "</script>",
);
const browser = await chromium.launch({
  executablePath: await bin.executablePath(),
  args: bin.args,
});
const errors = [];
async function page(html, virtual = false, fixture = null) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().url().endsWith("/index.html")
      ? r.fulfill({ contentType: "text/html", body: html })
      : r.abort(),
  );
  await p.addInitScript(
    ({ virtual, fixture }) => {
      window.jackpotStarts = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (
          this.buffer &&
          Math.abs(this.buffer.duration - 9.2) < 0.06 &&
          document.querySelector(".jackpotFilm[open]")
        )
          window.jackpotStarts++;
        return start.apply(this, args);
      };
      if (fixture && !localStorage.keiden3)
        localStorage.keiden3 = JSON.stringify(fixture);
      if (virtual) {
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
      }
    },
    { virtual, fixture },
  );
  await p.goto("http://localhost/index.html");
  return p;
}
const click = (p, action) =>
  p
    .locator('[data-act="' + action + '"]')
    .first()
    .click();
const jsClick = (p, action) =>
  p.evaluate(
    (a) => document.querySelector('[data-act="' + a + '"]').click(),
    action,
  );
async function admin(p) {
  await click(p, "help");
  await click(p, "admin");
  await p.locator("#accessKey").fill(password);
  await p.locator("#accessKey").press("Enter");
  await p.locator("#testRank0-1").waitFor();
}
try {
  if (password) {
    const p = await page(original);
    const old = await p.evaluate(() => localStorage.keiden3);
    await admin(p);
    await p.locator("#testRank0-1").selectOption("9");
    await p.locator("#testRank0-2").selectOption("4");
    await p.locator("#testRank0-3").selectOption("7");
    if (process.env.PAYOUT_PREVIEW)
      await p
        .locator(".settings")
        .screenshot({ path: process.env.PAYOUT_PREVIEW + "-admin.png" });
    await click(p, "previewPayout");
    await p.locator(".jackpotFilm[open]").waitFor();
    await p.waitForFunction(() => window.jackpotStarts === 1, null, {
      polling: 30,
      timeout: 5000,
    });
    assert.equal(await p.locator(".jackpotPlaque").isVisible(), false);
    await p.waitForTimeout(1100);
    if (process.env.PAYOUT_PREVIEW)
      await p.screenshot({
        path: process.env.PAYOUT_PREVIEW + "-fireworks.png",
      });
    await p.locator(".jackpotPlaque").waitFor({ state: "visible" });
    await p.waitForTimeout(800);
    assert.equal(await p.locator(".jackpotValue").textContent(), "¥12,345,678");
    if (process.env.PAYOUT_PREVIEW)
      await p.screenshot({ path: process.env.PAYOUT_PREVIEW + "-award.png" });
    await p.evaluate(() => document.querySelector(".jackpotSkip")?.click());
    await p.locator(".jackpotFilm").waitFor({ state: "detached" });
    assert.equal(await p.evaluate(() => localStorage.keiden3), old);
    await p.close();
    // Start midway through an existing program with real saved tickets, and
    // verify the test starts from the first race without altering the save.
    const midway = {
      money: 32100,
      r: 3,
      i: 2,
      carry: 0,
      history: {},
      winners: [2, 3],
      list: Array.from({ length: 5 }, (_, i) =>
        program(78201 + i * 19573, i + 1),
      ),
      bets: [{ t: 0, keys: ["4"], unit: 1 }],
      top: [{ t: 8, keys: ["2-3-4-5-6"], unit: 2 }],
    };
    const q = await page(stub, true, midway);
    const originalSave = await q.evaluate(() => localStorage.keiden3);
    await admin(q);
    assert.equal(await q.locator(".testRace").count(), 5);
    await q.locator("#testRank0-1").selectOption("9");
    await q.locator("#testRank0-2").selectOption("9");
    await click(q, "startOrderTest");
    assert.match(await q.locator("#testOrderError").textContent(), /異なる/);
    const orders = [
      [9, 4, 7],
      [2, 1, 8],
      [6, 9, 3],
      [8, 10, 5],
      [4, 9, 2],
    ];
    for (let i = 0; i < 5; i++) {
      await q
        .locator(".testRace")
        .nth(i)
        .evaluate((x) => (x.open = true));
      for (let k = 0; k < 3; k++)
        await q
          .locator("#testRank" + i + "-" + (k + 1))
          .selectOption(String(orders[i][k]));
      if (i < 4)
        await q
          .locator(".testRace")
          .nth(i)
          .evaluate((x) => (x.open = false));
    }
    await click(q, "startOrderTest");
    await q.locator(".testBadge").waitFor();
    assert.match(await q.locator(".banner h2").textContent(), /第 1 R/);
    await jsClick(q, "type 8");
    for (let i = 0; i < 5; i++)
      await jsClick(q, "mark " + i + " " + orders[i][0]);
    await jsClick(q, "buy");
    // An incorrect TOP5 ticket must still lose.
    for (let i = 0; i < 5; i++)
      await jsClick(q, "mark " + i + " " + (i === 4 ? 1 : orders[i][0]));
    await jsClick(q, "buy");
    assert.equal(await q.evaluate(() => localStorage.keiden3), originalSave);
    for (let i = 0; i < 5; i++) {
      await jsClick(q, "go");
      await q.locator(".hud").waitFor();
      if (i === 4) {
        await q.locator(".parade").waitFor();
        await q.waitForTimeout(300);
        await q.evaluate(() => {
          jump(0);
          jump(16000);
        });
      }
      await jsClick(q, "skip");
      const rows = await q
        .locator(".grid table tr td:nth-child(2)")
        .allTextContents();
      assert.deepEqual(rows.slice(0, 3), orders[i].map(String));
      assert.equal(await q.locator('[data-act="share"]').count(), 0);
      assert.equal(await q.evaluate(() => localStorage.keiden3), originalSave);
      if (i < 4) {
        assert.equal(await q.locator(".jackpotFilm").count(), 0);
        assert.match(
          await q.locator(".receiptLine").first().textContent(),
          new RegExp("継続 " + (i + 1) + "/5"),
        );
        await jsClick(q, "next");
      } else {
        await q.locator(".jackpotFilm[open]").waitFor();
        await q.waitForFunction(() => window.jackpotStarts === 1, null, {
          polling: 30,
          timeout: 5000,
        });
        const award = await q.locator(".jackpotValue").textContent();
        assert.ok(Number(award.replace(/[^0-9]/g, "")) >= 10_000_000);
        assert.match(
          await q.locator(".receiptLine").first().textContent(),
          /的中/,
        );
        assert.match(
          await q.locator(".receiptLine").last().textContent(),
          /不的中/,
        );
        await q.evaluate(() => jump(20000));
        if (process.env.PAYOUT_PREVIEW)
          await q.screenshot({
            path: process.env.PAYOUT_PREVIEW + "-top5-award.png",
          });
        await q.evaluate(() => document.querySelector(".jackpotSkip")?.click());
        await q.locator(".jackpotFilm").waitFor({ state: "detached" });
        if (process.env.PAYOUT_PREVIEW)
          await q.locator(".receipt").screenshot({
            path: process.env.PAYOUT_PREVIEW + "-top5-receipt.png",
          });
      }
    }
    await q
      .getByRole("button", { name: "テストを終了（通常セーブに戻る）" })
      .click();
    assert.equal(await q.evaluate(() => localStorage.keiden3), originalSave);
    await q.locator(".home").waitFor();
    assert.match(await q.locator(".home footer").textContent(), /3R/);
    await q.close();
  }
  // Real settlement path: prepare a legitimate final TOP5 fixture with a
  // large carry. The original settlement formula determines the exact payout.
  const list = Array.from({ length: 5 }, (_, i) =>
    program(27831 + i * 37219, i + 1),
  );
  const winners = list.slice(0, 4).map((P) => run(P)[0].n);
  const order = run(list[4]),
    key = [...winners, order[0].n].join("-");
  const fixture = {
    money: 5000,
    r: 5,
    i: 4,
    list,
    history: {},
    bets: [],
    top: [{ t: 8, keys: [key], unit: 1 }],
    winners,
    carry: 1_000_000_000,
  };
  const expected = structuredClone(fixture);
  settle(expected, market(expected), order);
  assert.ok(expected.result.paid >= 10_000_000);
  const r = await page(stub, true, fixture);
  await jsClick(r, "open");
  await jsClick(r, "go");
  await r.locator(".parade").waitFor();
  await r.waitForTimeout(300);
  await r.evaluate(() => {
    jump(0);
    jump(16000);
  });
  await jsClick(r, "skip");
  assert.equal(
    (await r.evaluate(() => JSON.parse(localStorage.keiden3))).result.paid,
    expected.result.paid,
  );
  await r.locator(".jackpotFilm[open]").waitFor();
  await r.waitForFunction(() => window.jackpotStarts === 1, null, {
    polling: 30,
    timeout: 5000,
  });
  await r.evaluate(() => jump(20000));
  assert.equal(
    await r.locator(".jackpotValue").textContent(),
    payoutAmount(expected.result.paid),
  );
  await r.locator(".jackpotSkip").click();
  await r.locator(".jackpotFilm").waitFor({ state: "detached" });
  await r.reload();
  await jsClick(r, "open");
  assert.equal(await r.locator(".jackpotFilm").count(), 0);
  await r.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: 720 prescribed orders, exact threshold, isolated five-race test, TOP5 minimum and loss, actual high payout and one-time sequence" +
      (password
        ? ", admin UI and preview"
        : " (admin UI skipped without password)"),
  );
} finally {
  await browser.close();
}
