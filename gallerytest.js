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
await p.evaluate(() => document.querySelector('[data-act="info 1"]').click());
await p.evaluate(() =>
  document.querySelector("#dialog [data-act^=showCar]").click(),
);
await shot("mobileHQ");
await p.evaluate(() => document.querySelector("[data-act=nextCar]").click());
await p.setViewportSize({ width: 970, height: 570 });
await p.evaluate(() =>
  document.querySelector('[data-act="carView 1"]').click(),
);
await shot("roofHQ");
await p.evaluate(() =>
  document.querySelector('[data-act="carView 2"]').click(),
);
await shot("bogieHQ");
await p.evaluate(() =>
  document.querySelector('[data-act="carView 3"]').click(),
);
await shot("longHQ");
await p.evaluate(() => document.querySelector('[data-act="backCars"]').click());
await p.waitForSelector("[data-act=go]");
console.log("PASS");
await browser.close();
