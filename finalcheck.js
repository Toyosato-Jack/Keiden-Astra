import bin from "@sparticuz/chromium";
import { chromium } from "playwright-core";
let browser = await chromium.launch({
  executablePath: await bin.executablePath(),
  args: [
    ...bin.args,
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
let p = await browser.newPage({ viewport: { width: 1200, height: 720 } });
p.on("pageerror", console.error);
p.on("console", (x) => {
  if (x.type() === "error") console.log(x.text().slice(0, 1400));
});
await p.goto("file://" + process.cwd() + "/index.html");
let shot = async (name) => {
    await p.screenshot({ path: "/tmp/" + name + ".jpg" });
  },
  click = async (a) => p.click('[data-act="' + a + '"]', { timeout: 20000 });
await p.evaluate(() => document.fonts.ready);
await shot("title");
await p.setViewportSize({ width: 390, height: 844 });
await shot("phone");
await click("open");
await shot("mobile");
await p.setViewportSize({ width: 900, height: 600 });
await click("mark 0 1");
await click("buy");
await click("type 8");
await click("mode 2");
await click("buy");
await p.reload();
await click("open");
await shot("bets");
console.log("start");
await p.evaluate(() => {
  let f = window.requestAnimationFrame,
    n = 0;
  window.requestAnimationFrame = (cb) => {
    if (n++ < 1) return f.call(window, cb);
  };
  document.querySelector("[data-act=go]").click();
});
console.log("go");
await p.waitForTimeout(3200);
await shot("run4");
console.log("shot");
await p.evaluate(() => document.querySelector("[data-act=skip]").click());
await shot("result");
await p.evaluate(() => document.querySelector("[data-act=next]").click());
console.log("OK");
await browser.close();
