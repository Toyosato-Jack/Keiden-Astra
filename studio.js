import * as T from "three";
import { rand } from "./engine.js";
// High dynamic range sky and reflected city lights with a neutral fill strip.
export function lightProbe(gl, night, weather) {
  const r = rand(16534),
    W = 1024,
    H = 512,
    data = new Float32Array(W * H * 4);
  let x = 0;
  while (x < W) {
    let size = 7 + ((r() * 35) | 0),
      tower = night ? 14 + r() * 105 : 7 + r() * 21;
    for (let i = x; i < Math.min(W, x + size); i++)
      for (let j = 0; j < H; j++) {
        let y = j - 256,
          u = i / W,
          v = Math.max(0, y / 256),
          s = 1 - Math.pow(v, 0.52);
        let rr = night ? 0.24 + s * 0.56 : 0.51 + s * 0.83,
          gg = night ? 0.39 + 0.21 * s : 0.89 + s * 0.58,
          bb = night ? 0.91 - 0.22 * s : 1.63;
        if (y < tower) {
          let lit =
            y > 0 &&
            y % 6 < 3 &&
            (i - x) % 7 < 5 &&
            Math.sin(
              Math.floor((i - x) / 7) * 832 + Math.floor(y / 6) * 115 + x,
            ) > 0;
          rr = lit ? (night ? 4.7 : 0.55) : 0.074;
          gg = lit ? (night ? 2.8 : 0.61) : 0.1;
          bb = lit ? (night ? 1.7 : 0.87) : 0.147;
        }
        if (y < 0) {
          rr = 0.093;
          gg = 0.113;
          bb = 0.152;
        }
        if (y > tower && y < tower + 4) {
          rr += 1.45;
          gg += 1.69;
          bb += 2.04;
        }
        if (y > 82 && y < 103 && Math.cos(u * 18) > 0.35) {
          rr += 4;
          gg += 5;
          bb += 7;
        }
        let sun =
          Math.exp(-((u - 0.19) ** 2 + (v - 0.32) ** 2 * 0.17) * 3200) *
          (weather ? 2 : 38);
        data.set(
          [rr + sun, gg + sun * 0.78, bb + sun * 0.52, 1],
          (j * W + i) * 4,
        );
      }
    x += size;
  }
  let src = new T.DataTexture(data, W, H, T.RGBAFormat, T.FloatType);
  src.mapping = T.EquirectangularReflectionMapping;
  src.needsUpdate = true;
  const pm = new T.PMREMGenerator(gl),
    env = pm.fromEquirectangular(src);
  pm.dispose();
  src.dispose();
  return env;
}
