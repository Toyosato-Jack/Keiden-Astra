import assert from "node:assert/strict";
import fs from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
import {
  horseStart,
  horseEnd,
  horseActive,
  leapHeight,
  horseSpeed,
  horseSpeedKmh,
  horseProgress,
} from "./horses.js";
assert.equal(horseEnd - horseStart, 86400000);
assert.equal(horseSpeedKmh, 300);
const L = 1800,
  H = 300,
  R = (L / 2 - H) / Math.PI;
for (const lane of [-18, -0.5, 0.5, 18]) {
  assert.ok(Math.abs(horseProgress(0, 1, lane, L, H) - horseSpeed) < 1e-7);
  const curveStart = H / 2 + 35,
    factor = 1 - (lane * 4.6) / R;
  assert.ok(
    Math.abs(
      (horseProgress(curveStart, 0.1, lane, L, H) - curveStart) * factor -
        horseSpeed * 0.1,
    ) < 1e-7,
  );
  const lap = (L - lane * 4.6 * 2 * Math.PI) / horseSpeed;
  assert.ok(Math.abs(horseProgress(-40, lap, lane, L, H) - (-40 + L)) < 1e-6);
}
for (const [date, want] of [
  [horseStart - 1, false],
  [horseStart, true],
  [horseEnd - 1, true],
  [horseEnd, false],
  [Date.parse("2027-12-27T12:00:00+09:00"), false],
])
  assert.equal(horseActive(date, false), want);
assert.equal(horseActive(horseEnd, true), true);
const car = { d: 18, out: false, express: true, side: 1 };
assert.equal(leapHeight(0, 0.5, [car], 1800), 5.6);
assert.equal(leapHeight(-25, -0.5, [car], 1800), 0);

const code = await build({
  stdin: {
    contents: `
 import {world} from "./world.js";
 import {program,simulation} from "./engine.js";
 import {setHorseOverride} from "./horses.js";
 import * as T from "three";
 window.force=setHorseOverride;
 window.make=(grand,last,date,course=0)=>{
   window.current=date;Date.now=()=>window.current;window.view?.dispose();
   const p=program(91490397,5);p.c=course;p.w=0;
   const sim=simulation(p),s={cars:sim.cars,time:0};const mission=last?{client:1,idol:2,last:true,models:[new T.Group(),new T.Group()],aim:false,started:true,hidden:false,cut:null,onHorseHit(){window.hits++}}:null;
   window.hits=0;window.s=s;window.view=world(document.querySelector("canvas"),p,s,mission,{grand});
   window.draw=(t,mode=6)=>{s.time=t;view.draw(s.cars[0],mode);return window.inspectHorse();};
   return draw(.45,6);
 };
 `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  plugins: [
    {
      name: "inspect-real-world",
      setup(b) {
        b.onLoad({ filter: /\/world\.js$/ }, () => ({
          contents: fs.readFileSync("world.js", "utf8").replace(
            "    fx.render();",
            `
  window.inspectHorse=()=>({
    active:horseOn,count:horses?.animals.length??0,track:horses?.animals.filter(h=>h.track).length??0,
    visible:horses?.animals.filter(h=>h.visible).length??0,
    speeds:horses?.animals.map(h=>h.speed*3.6)??[],
    jumped:horses?.animals.filter(h=>h.track&&h.pos.y>4.6).length??0,
    charging:horses?.animals.filter(h=>h.charge).length??0,
    broken:horses?.destroyed.size??0,debris:horses?.debris.count??0,
    body:(horses?.batches[6].count??0)+(horses?.batches[7].count??0),hits:window.hits,
    hiddenParts:horses?[...horses.destroyed.keys()].every(h=>h.parts.every(i=>{const a=new T.Matrix4();i.b.mesh.getMatrixAt(i.i,a);return a.elements[0]===0&&a.elements[5]===0&&a.elements[10]===0})):false
  });
  window.targetHorse=()=>{
    const h=horses.animals.find(h=>h.visible);
    cam.position.copy(h.pos).add(new T.Vector3(0,1.4,4));
    cam.lookAt(h.pos.clone().add(new T.Vector3(0,1.35,0)));
    cam.updateMatrixWorld();
    return horses.pick(cam,null)?.horse===true;
  };
  window.horseClose=()=>{
    const h=horses.animals.find(h=>h.visible&&h.pos.y<1)||horses.animals.find(h=>h.visible);
    cam.position.copy(h.pos).add(new T.Vector3(4,2.3,6));
    cam.lookAt(h.pos.clone().add(new T.Vector3(.2,1.2,0)));
    cam.updateMatrixWorld();fx.render();
  };
  window.horseJump=()=>{
    const h=horses.animals.find(h=>h.track&&h.pos.y>4.6);
    if(!h)return false;
    cam.position.copy(h.pos).add(new T.Vector3(7,2.8,8));
    cam.lookAt(h.pos.clone().add(new T.Vector3(-1,-1.9,0)));
    cam.updateMatrixWorld();fx.render();return true;
  };
  window.horseHerd=()=>{
    const herd=horses.animals.filter(h=>!h.track&&Math.abs(h.lane)<8);
    const d=herd[Math.floor(herd.length/2)].prevD;
    const target=path(d,0,1.3).pos;
    cam.position.copy(path(d-29,0,36).pos);
    cam.lookAt(target);cam.fov=58;cam.updateProjectionMatrix();cam.updateMatrixWorld();fx.render();
  };
  window.horseDemolition=()=>{
    const candidates=horses.animals.filter(h=>!h.track&&Math.abs(h.lane)>11&&h.visible);
    const destroyed=[...horses.destroyed.keys()].filter(b=>b.height<=10&&b.pos.distanceTo(cam.position)<230);
    const building=destroyed.sort((a,b)=>a.pos.distanceTo(cam.position)-b.pos.distanceTo(cam.position))[0];
    const h=building?candidates.sort((a,b)=>a.pos.distanceTo(building.pos)-b.pos.distanceTo(building.pos))[0]:candidates[0];
    if(!h)return false;
    const d=h.prevD,lane=h.lane;
    const insideLane=Math.sign(lane)*Math.max(1,Math.abs(lane)-3.8);
    const target=path(d+4,lane,1.4).pos;
    cam.position.copy(path(d-12,insideLane,7.5).pos);
    cam.lookAt(target);cam.fov=54;cam.updateProjectionMatrix();cam.updateMatrixWorld();fx.render();
  };
  fx.render();`,
          ),
          loader: "js",
        }));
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
    viewport: { width: 844, height: 480 },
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
  let x = await p.evaluate((t) => make(false, false, t, 1), horseStart - 1);
  assert.equal(x.active, false);
  assert.equal(x.count, 0);
  x = await p.evaluate((t) => {
    current = t;
    return draw(0.45);
  }, horseStart);
  assert.equal(x.active, true);
  assert.equal(x.count, 5);
  assert.equal(x.track, 5);
  assert.ok(x.body > 0);
  await p.evaluate(() => horseClose());
  if (process.env.HORSE_PREVIEW)
    await p.screenshot({ path: process.env.HORSE_PREVIEW + "-close.png" });
  if (process.env.HORSE_PREVIEW) {
    const jump = await p.evaluate(() => horseJump());
    if (jump)
      await p.screenshot({ path: process.env.HORSE_PREVIEW + "-jump.png" });
  }
  x = await p.evaluate((t) => make(true, false, t, 0), horseStart + 1000);
  assert.equal(x.count, 105);
  assert.ok(x.speeds.every((v) => v === 300));
  assert.equal(x.track, 5);
  assert.ok(x.visible > 65);
  assert.ok(x.broken > 0);
  assert.ok(x.hiddenParts);
  assert.ok(x.debris > 0);
  if (process.env.HORSE_PREVIEW) {
    await p.evaluate(() => horseHerd());
    await p.screenshot({ path: process.env.HORSE_PREVIEW + "-g1.png" });
  }
  x = await p.evaluate((t) => {
    current = t;
    return draw(0.55);
  }, horseEnd);
  assert.equal(x.active, false);
  assert.equal(x.body, 0);
  assert.equal(x.broken, 0);
  assert.equal(x.debris, 0);
  x = await p.evaluate(() => {
    force(true);
    return draw(2);
  });
  assert.equal(x.active, true);
  assert.equal(x.count, 105);
  x = await p.evaluate(() => {
    force(false);
    return draw(2);
  });
  assert.equal(x.active, false);
  x = await p.evaluate((t) => make(true, true, t, 1), horseStart + 1000);
  for (const t of [0.46, 0.65, 0.9, 1.2, 1.5, 2.2]) {
    x = await p.evaluate((t) => draw(t), t);
    if (t === 0.46 && process.env.HORSE_PREVIEW)
      await p.screenshot({ path: process.env.HORSE_PREVIEW + "-attack.png" });
  }
  assert.ok(x.hits > 0);
  if (process.env.HORSE_PREVIEW) {
    await p.evaluate(() => horseDemolition());
    await p.screenshot({ path: process.env.HORSE_PREVIEW + "-demolition.png" });
  }
  assert.ok(await p.evaluate(() => targetHorse()));
  // A shot ray can hit the immortal horse, and repeated calls don't remove it.
  assert.ok(await p.evaluate(() => targetHorse()));
  assert.equal(x.count, 105);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: exact JST boundaries, five track horses, 100 G1 extras, actual building parts hidden and rubble rendered, restoration, override, attack and invulnerability",
  );
} finally {
  await browser.close();
}
