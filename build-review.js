import { buildSync } from "esbuild";
import fs from "node:fs";
const read = (file) => fs.readFileSync(file, "utf8");
const css = read("modes.css");
const js = buildSync({
  entryPoints: ["audio-review.js"],
  bundle: true,
  minify: true,
  target: "es2020",
  loader: { ".mp3": "dataurl" },
  write: false,
}).outputFiles[0].text;
const html = read("review.template")
  .replace("/*STYLE*/", () => css)
  .replace(
    /(storm-mincho|racing)\.woff2/g,
    (file) =>
      "data:font/woff2;base64," + fs.readFileSync(file).toString("base64"),
  )
  .replace("/*SCRIPT*/", () => js.replaceAll("</script", "<\\/script"));
fs.writeFileSync("Keiden-Astra-Preview.html", html);
