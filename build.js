import { buildSync } from "esbuild";
import fs from "node:fs";
const read = (f) => fs.readFileSync(f);
let js = buildSync({
  entryPoints: ["app.js"],
  bundle: true,
  loader: { ".mp3": "dataurl" },
  minify: true,
  write: false,
  target: "es2020",
}).outputFiles[0].text;
let html = read("index.template")
  .toString()
  .replace(
    /(horse-hero.jpg|hero.jpg|logo.woff2|racing.woff2)/g,
    (f) =>
      "data:" +
      (f.endsWith("jpg") ? "image/jpeg" : "font/woff2") +
      ";base64," +
      read(f).toString("base64"),
  )
  .replace("</style>", () => read("modes.css").toString() + "</style>")
  .replace("ny-cover.webp",()=> "data:image/webp;base64,"+read("ny-cover.webp").toString("base64"))
  .replace(
    /storm-mincho\.woff2/g,
    () =>
      "data:font/woff2;base64," + read("storm-mincho.woff2").toString("base64"),
  )
  .replace("/*APP*/", () => js.replace(/<\/script/gi, "<\\/script"));
html = html.replace(
  "</body>",
  () =>
    "<template>" +
    read("THIRD_PARTY.txt").toString().replaceAll("<", "&lt;") +
    "</template></body>",
);
fs.writeFileSync("index.html", html);
