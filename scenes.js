import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import bin from "@sparticuz/chromium";
let b = await chromium.launch({
  executablePath: await bin.executablePath(),
  args: bin.args,
});
let p = await b.newPage({ viewport: { width: 600, height: 350 } });
p.on("console", (x) => {
  if (x.type() === "error") console.log(x.text().slice(0, 500));
});
await p.setContent('<style>*{margin:0}</style><canvas id="frame"></canvas>');
await p.addScriptTag({
  content: buildSync({
    stdin: {
      contents: `import{world}from './world.js';import{program,simulation,length}from './engine.js';window.show=(i,t,m)=>{window.view?.dispose();let p=program(91490397,i);p.w=i===3?3:0;let s=simulation(p);while(s.rank()[0].d<length(p.c)*t)s.tick();let v=window.view=world(document.querySelector("canvas"),p,s);v.draw(s.rank()[0],m)}`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  }).outputFiles[0].text,
});
for (let a of [
  [1, 0.09, 1],
  [2, 0.23, 2],
  [3, 0.21, 5],
  [4, 0.8, 4],
]) {
  await p.evaluate((a) => window.show(...a), a);
  await p.screenshot({ path: "/tmp/scene" + a[0] + ".jpg", timeout: 90000 });
  console.log(a[0]);
}
await b.close();
