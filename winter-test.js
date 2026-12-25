// Verify the exact one-time JST window and real WebGL render transitions.
// Tests use throwaway pages, never the owner's game save.
import assert from "node:assert/strict";
import fs from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import {
  christmasActive,
  christmasColor,
  winterStart,
  winterEnd,
} from "./winter.js";
assert.equal(winterEnd - winterStart, 86400000);
for (const [time, want] of [
  [winterStart - 1, false],
  [winterStart, true],
  [winterEnd - 1, true],
  [winterEnd, false],
  [winterEnd + 86400000, false],
  [Date.parse("2027-12-25T12:00:00+09:00"), false],
])
  assert.equal(christmasActive(time), want);
assert.equal(christmasColor(4, 4), "#14151b");
assert.equal(christmasColor(4, 3), "#dc122c");
assert.equal(christmasColor(undefined, 1), "#dc122c");

const code = await build({
  stdin: {
    contents: `
import { world } from "./world.js";
import { program, simulation } from "./engine.js";
import * as T from "three";
window.make=(grand,missionMode,date)=>{
  window.current= date; Date.now=()=>window.current;
  window.view?.dispose();
  const p=program(91490397,5);p.c=1;p.w=0;
  const s=simulation(p);
  for(let i=0;i<70;i++)s.tick();
  const mission=missionMode?{client:1,idol:2,last:false,models:[new T.Group(),new T.Group()],aim:false,started:true,hidden:false,cut:null}:null;
  window.s=s;window.mission=mission;
  window.view=world(document.querySelector("canvas"),p,s,mission,{grand});
  window.draw=(mode=1,n=1)=>{window.view.draw(s.cars[n-1],mode);return window.inspectWinter()};
  return draw(1,1);
}
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  plugins: [
    {
      name: "observe-winter-test-only",
      setup(b) {
        b.onLoad({ filter: /\/world\.js$/ }, () => {
          let contents = fs.readFileSync("world.js", "utf8");
          contents = contents.replace(
            "    fx.render();",
            `    window.inspectWinter=()=>({
      active:winterOn,heavy:heavySnow,flakes:winter?.flakes.visible||false,spray:winter?.clouds.visible||false,
      sprayPoints:winter?.clouds.geometry.drawRange.count||0,snowGround:mats.land.map===snowLand,
      hats:Object.values(batches).filter(b=>b.geo===hats?.body&&b.mesh.visible).flatMap(b=>b.items.filter(i=>i.parent).map(i=>i.col.getHexString())),
      peopleHats:Object.values(batches).filter(b=>b.geo===hats?.body&&b.mat==="people").reduce((n,b)=>n+b.items.length,0),
      visibleHatBatches:Object.values(batches).filter(b=>b.geo.userData.christmas&&b.mesh.visible).length,
      snowBanks:Object.values(batches).filter(b=>b.geo===snowBank).reduce((n,b)=>n+b.items.length,0)
    });
    fx.render();`,
          );
          return { contents, loader: "js" };
        });
      },
    },
  ],
});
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
  await p.setContent(
    "<style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>",
  );
  await p.addScriptTag({ content: code.outputFiles[0].text });
  const stats = await p.evaluate(
    (t) => make(true, false, t),
    winterStart + 60000,
  );
  assert.equal(stats.active, true);
  assert.equal(stats.heavy, true);
  assert.equal(stats.snowGround, true);
  assert.equal(stats.flakes, true);
  assert.equal(stats.spray, true);
  assert.ok(stats.sprayPoints > 0);
  assert.equal(stats.hats.length, 10);
  assert.ok(stats.hats.every((c) => c === "dc122c"));
  assert.ok(stats.peopleHats > 2500);
  assert.ok(stats.snowBanks > 100);
  if (process.env.WINTER_PREVIEW)
    await p.screenshot({ path: process.env.WINTER_PREVIEW + "-g1.png" });
  await p.evaluate(() => draw(6, 1));
  if (process.env.WINTER_PREVIEW)
    await p.screenshot({ path: process.env.WINTER_PREVIEW + "-crowd.png" });
  const expired = await p.evaluate((t) => {
    window.current = t;
    return draw(1, 1);
  }, winterEnd);
  assert.equal(expired.active, false);
  assert.equal(expired.snowGround, false);
  assert.equal(expired.flakes, false);
  assert.equal(expired.spray, false);
  assert.equal(expired.visibleHatBatches, 0);
  if (process.env.WINTER_PREVIEW)
    await p.screenshot({ path: process.env.WINTER_PREVIEW + "-expired.png" });
  const regular = await p.evaluate(
    (t) => make(false, true, t),
    winterStart + 100000,
  );
  assert.equal(regular.active, true);
  assert.equal(regular.heavy, false);
  assert.equal(regular.flakes, true);
  assert.equal(regular.spray, false);
  assert.equal(regular.snowGround, false);
  assert.equal(regular.hats.filter((c) => c === "14151b").length, 1);
  assert.equal(regular.hats.filter((c) => c === "dc122c").length, 9);
  if (process.env.WINTER_PREVIEW)
    await p.screenshot({ path: process.env.WINTER_PREVIEW + "-client.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: one-off JST expiry, 10 3D train hats, all crowd hats, black client only, regular snowfall, G1 snow cover/spray, mid-race restoration",
  );
} finally {
  await browser.close();
}
