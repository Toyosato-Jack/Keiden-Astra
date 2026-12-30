// G1 presentation regression test, with rendering stubbed for deterministic timings.
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import { buildSync } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
const source = fs.readFileSync("app.js", "utf8").replace(
  /import \{ world \} from .*?;/,
  "const world=()=>({draw:()=>Array.from({length:10},()=>({length:()=>5,x:0})),dispose(){}});",
).replace("prepared = v;", "prepared = v; window.musicReady = true;");
const script = buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  loader: { ".mp3": "dataurl" }, bundle: true, minify: true, write: false
}).outputFiles[0].text;
const html = fs.readFileSync("index.html", "utf8").replace(
  /<script>[\s\S]*?<\/script>/,
  () => "<script>" + script.replaceAll("</script", "<\\/script") + "</script>",
);
const browser = await chromium.launch({ executablePath: await bin.executablePath(), args: bin.args });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.route("**/*", r => r.request().url().endsWith("/index.html")
    ? r.fulfill({ contentType: "text/html", body: html }) : r.abort());
  await p.addInitScript(() => {
    window.ms = 0;
    performance.now = () => window.ms;
    window.requestAnimationFrame = f => { window.frame=f; return 1; };
    window.jump = n => { window.ms=n; window.frame(n); };
  });
  const click = a => p.evaluate(a => document.querySelector('[data-act="' + a + '"]').click(),a);
  await p.goto("http://localhost/index.html");
  await p.evaluate(() => {
    const g=JSON.parse(localStorage.keiden3); g.r=5; g.i=4;
    localStorage.keiden3=JSON.stringify(g);
  });
  await p.reload();
  await click("open");
  const name=await p.locator(".banner h2").textContent();
  await click("go");
  await p.waitForSelector(".parade",{state:"attached",timeout:30000});
  // Advancing the synthetic clock before decoding completes freezes the tour
  // on the first train. Match the in-game start condition on slow devices.
  await p.waitForFunction(() => window.musicReady === true, undefined, { polling: 50, timeout: 60000 });
  const seen=await p.evaluate(() => {
    jump(0);
    const featured=new Set();
    for(let n=0;n<10;n++){
      jump(n*840+420);
      if (!document.querySelector(".g1Title").hidden) throw Error("title too early");
      featured.add(document.querySelector(".tourName").dataset.train);
    }
    jump(10000);
    return featured.size;
  });
  assert.equal(seen,10);
  assert.ok(await p.locator(".g1Title").isVisible());
  assert.match(name, /G1/);
  assert.equal(await p.locator(".g1Race").textContent(),name.replace("G1　",""));
  assert.equal(await p.locator(".g1Grade").textContent(),"G 1");
  assert.equal(await p.locator(".tourName").isVisible(),false);
  assert.equal(await p.locator(".controls").isVisible(),false);
  const before=await p.locator(".g1Grade").evaluate(e=>getComputedStyle(e).transform);
  await p.evaluate(()=>jump(10600));
  assert.notEqual(await p.locator(".g1Grade").evaluate(e=>getComputedStyle(e).transform),before);
  if (process.env.G1_SCREENSHOT) await p.screenshot({path:process.env.G1_SCREENSHOT});
  await p.evaluate(()=>jump(12400));
  assert.equal(await p.locator(".g1Title").count(),0);
  assert.equal(await p.locator(".sendoff strong").textContent(),"3");
  assert.ok(await p.locator(".controls").isVisible());
  assert.deepEqual(errors,[]);
  console.log("PASS: all ten trains, title phase, dancing text, countdown, controls");
} finally { await browser.close(); }
