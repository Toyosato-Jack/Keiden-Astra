import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { colors, frames, frame, names } from "./engine.js";
const pi = Math.PI,
  V = (...v) => new T.Vector3(...v),
  mix = T.MathUtils.lerp,
  signs = [-1, 1],
  ink = "#101924",
  coal = "#26313e",
  silver = "#b2bfcb",
  chrome = "#dee8f4",
  brass = "#cd9145",
  ivory = "#f6faff";
const cacheKey = (...v) => v.join("/");
// Axial stations [x, half breadth, keel, crown, section power]. Smooth Hermite
// interpolation with a monotonic slope keeps the nose fair at the tip.
const full = [-7.96, 1.46, 0.68, 3.79, 4.7],
  mid = [-7.78, 1.53, 0.59, 3.89, 5.5];
function shape(k, variant) {
  const stations = [
    full,
    mid,
    ...[
      [
        [-0.8, 1.53, 0.59, 3.89, 5.5],
        [0.5, 1.523, 0.59, 3.86, 5.4],
        [1.8, 1.495, 0.595, 3.58, 4.3],
        [3.3, 1.44, 0.61, 2.82, 3.45],
        [4.6, 1.36, 0.635, 2.29, 3.2],
        [6.25, 1.2, 0.68, 2.02, 2.85],
        [7.33, 0.925, 0.76, 1.85, 2.4],
        [7.83, 0.52, 0.88, 1.68, 2],
        [7.99, 0.19, 1.11, 1.47, 2],
        [8, 0.001, 1.29, 1.292, 2],
      ],
      [
        [4.23, 1.53, 0.59, 3.89, 5.5],
        [5.6, 1.52, 0.59, 3.81, 5.1],
        [6.55, 1.49, 0.61, 3.37, 4],
        [7.4, 1.415, 0.62, 2.4, 3.8],
        [7.86, 1.28, 0.67, 2.04, 3.3],
        [8, 1.08, 0.81, 1.86, 3.2],
      ],
      [
        [6.95, 1.53, 0.59, 3.89, 5.5],
        [7.65, 1.51, 0.61, 3.84, 5.5],
        [7.94, 1.43, 0.68, 3.73, 5.4],
        [8, 1.31, 0.8, 3.57, 5],
      ],
      [
        [6.6, 1.53, 0.59, 3.89, 5.5],
        [7.53, 1.49, 0.6, 3.76, 5],
        [7.92, 1.38, 0.68, 3.6, 4.9],
        [8, 1.26, 0.74, 3.5, 4.6],
      ],
      [
        [7.78, 1.53, 0.59, 3.89, 5.5],
        [7.96, 1.46, 0.68, 3.79, 4.7],
      ],
    ][k].map(([x, w, l, h, p]) => [
      k === 0 ? 8 - (8 - x) * [1.06, 0.92, 0.86, 1.1, 0.99][variant] : x,
      w,
      l,
      h,
      p,
    ]),
  ];
  return (x) => {
    let i = 1;
    while (i < stations.length - 1 && x > stations[i][0]) i++;
    const a = stations[i - 1],
      b = stations[i],
      dx = b[0] - a[0],
      t = T.MathUtils.clamp((x - a[0]) / dx, 0, 1);
    function slope(j, n) {
      let l = stations[j - 1],
        r = stations[j + 1],
        v = stations[j];
      if (!l || !r) return (b[n] - a[n]) / dx;
      let m = (v[n] - l[n]) / (v[0] - l[0]),
        q = (r[n] - v[n]) / (r[0] - v[0]);
      return m * q <= 0 ? 0 : (2 * m * q) / (m + q);
    }
    return [1, 2, 3, 4].map(
      (n) =>
        mix(a[n], b[n], t * t * (3 - 2 * t)) +
        dx * t * (1 - t) * ((1 - t) * slope(i - 1, n) - t * slope(i, n)),
    );
  };
}
function grid(U, W, func, flip = false) {
  let g = new T.BufferGeometry(),
    points = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= U; i++)
    for (let j = 0; j <= W; j++) {
      let a = i * (W + 1) + j,
        b = a + W + 1;
      points.push(...func(i / U, j / W));
      uv.push(i / U, j / W);
      if (i < U && j < W)
        idx.push(
          ...(flip
            ? [a, a + 1, b, b, a + 1, b + 1]
            : [a, b, a + 1, b, b + 1, a + 1]),
        );
    }
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function section(f, x, t, offset = 0) {
  let [w, b, h, p] = f(x),
    power = (a) => Math.sign(a) * Math.pow(Math.abs(a), 2 / p);
  return [
    x,
    (h + b) / 2 + ((h - b) / 2 + offset) * power(Math.sin(t)),
    (w + offset) * power(Math.cos(t)),
  ];
}
function top(f, x, r, dy) {
  let [w, b, h, p] = f(x);
  return [
    x,
    (h + b) / 2 +
      ((h - b) / 2) * Math.pow(Math.max(0, 1 - Math.abs(r) ** p), 1 / p) +
      dy,
    w * r,
  ];
}
function side(f, x, y, z, dy) {
  let [w, b, h, p] = f(x),
    v = ((y - b) * 2) / (h - b) - 1;
  return [
    x,
    y,
    z * (w * Math.pow(Math.max(0, 1 - Math.abs(v) ** p), 1 / p) + dy),
  ];
}
export function fleet({
  S,
  part,
  dyn,
  tex,
  mats,
  box,
  ball,
  flat,
  sparks,
  wet,
  night,
}) {
  const memo = new Map(),
    geo = (id, build) => {
      if (!memo.has(id)) memo.set(id, build());
      return memo.get(id);
    };
  const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.13),
    disc = new T.CylinderGeometry(0.5, 0.5, 1, 28).rotateX(pi / 2),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 24),
    boiler = new T.CylinderGeometry(0.5, 0.5, 1, 48).rotateZ(pi / 2),
    wheelRing = new T.TorusGeometry(0.45, 0.05, 8, 32),
    band = new T.TorusGeometry(0.49, 0.01, 6, 48).rotateY(pi / 2),
    sidePlane = new T.PlaneGeometry(),
    frontPlane = new T.PlaneGeometry().rotateY(pi / 2);
  const brushed = tex(256, 512, (g) => {
    for (let y = 0; y < 512; y++) {
      let a = 213 + Math.random() * 40;
      g.fillStyle = "rgb(" + a + "," + a + "," + a + ")";
      g.fillRect(0, y, 256, 1);
    }
  });
  brushed.colorSpace = T.NoColorSpace;
  const std = (m, r, o) =>
    new T.MeshStandardMaterial({ metalness: m, roughness: r, ...o });
  mats.enamel = new T.MeshPhysicalMaterial({
    metalness: 0.32,
    roughness: wet ? 0.14 : 0.23,
    clearcoat: 1,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.35,
  });
  mats.inox = std(0.76, 0.29, {
    roughnessMap: brushed,
    bumpMap: brushed,
    bumpScale: 0.00075,
  });
  mats.rubber = std(0.15, 0.68);
  mats.optic = new T.MeshPhysicalMaterial({
    roughness: 0.09,
    metalness: 0.36,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
  });
  mats.optic.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 rv=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float az=atan(rv.z,rv.x)*69.;
 float floorN=floor(rv.y*111.);
 float skyline=.04+.22*fract(sin(floor(az*.19)*31.)*452.);
 float windowLight=step(.6,fract(sin(dot(vec2(floor(az),floorN),vec2(85.34,39.3)))*431.3))*step(.2,fract(az))*step(.38,fract(rv.y*111.));
 float cityMix=step(.005,rv.y)*step(rv.y,skyline);
 outgoingLight=outgoingLight*(1.-.38*cityMix)+cityMix*windowLight*vec3(.083,.086,.093)+vec3(.036,.061,.098)*smoothstep(.12,.67,rv.y);
 #include <opaque_fragment>`,
    );
  };
  mats.trim = std(0.88, 0.19);
  mats.reflect = std(0.65, 0.34);
  mats.led = new T.MeshBasicMaterial({ color: new T.Color(9, 9, 9) });
  mats.warm = new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.6) });
  function decal(id, w, h, draw, lum = 1) {
    if (!mats[id])
      mats[id] = new T.MeshBasicMaterial({
        map: tex(w, h, draw),
        transparent: true,
        alphaTest: 0.1,
        color: new T.Color(lum, lum, lum),
      });
    return id;
  }
  for (let x of S.cars) {
    let k = x.k,
      id = x.id,
      accent = colors[id],
      fast = k === 0,
      express = k === 1,
      retro = k === 4,
      urban = k === 2 || k === 3;
    let paint = fast
      ? id === 2
        ? "#ffd427"
        : id === 4
          ? "#274375"
          : ivory
      : express
        ? id === 15
          ? "#ffe2ab"
          : accent
        : retro
          ? "#252932"
          : silver;
    let stripe = fast
      ? id === 2
        ? "#153b8f"
        : id === 4
          ? "#da9860"
          : accent
      : express
        ? id === 15
          ? accent
          : ivory
        : retro
          ? brass
          : accent;
    let trim = fast && id === 0 ? "#ec3762" : id === 4 ? "#c5e2ff" : ink;
    let badge = decal("plate" + x.n, 256, 192, (g) => {
      g.fillStyle = "#121d29";
      g.fillRect(0, 0, 256, 192);
      g.fillStyle = frames[frame(x.n) - 1];
      g.fillRect(7, 7, 242, 178);
      g.fillStyle = [1, 5, 8].includes(frame(x.n)) ? "#111a24" : "white";
      g.textAlign = "center";
      g.font = "italic 900 161px sans-serif";
      g.fillText(x.n, 126, 154);
    });
    let dest = decal(
      "led" + x.n,
      512,
      96,
      (g) => {
        g.fillStyle = "#050a12";
        g.fillRect(0, 0, 512, 96);
        g.fillStyle = "#fc5233";
        g.font = "bold 54px sans-serif";
        g.fillText(express ? "特急" : "快速", 12, 69);
        g.fillStyle = "#ffbd62";
        g.fillText(names[id], 144, 69, 350);
        g.fillStyle = "#0006";
        for (let j = 0; j < 512; j += 4) g.fillRect(j, 0, 1, 96);
      },
      1.9,
    );
    let mark = decal("mark" + id, 512, 128, (g) => {
      g.fillStyle = paint === ivory || urban ? "#1a3355" : "#fff";
      g.font = "italic 900 75px sans-serif";
      g.fillText("K D   " + String(100 + id), 5, 78);
      g.font = "700 24px sans-serif";
      g.fillText("KEIDEN   /   RAIL RACING SERIES", 8, 116);
    });
    for (let j = 0; j < 3; j++) {
      let car = new T.Object3D();
      dyn.push({ x, j, car });
      let level = 0;
      function add(p, s, col, material = "base", geometry = box, rot = 0) {
        let item = part(car, p, s, col, material, geometry, rot);
        item.level = level;
        return item;
      }
      function line(p, q, r, col = chrome, m = "trim", g = tube) {
        let a = V(...p),
          b = V(...q),
          d = b.clone().sub(a),
          item = add(a.lerp(b, 0.5).toArray(), [r, d.length(), r], col, m, g);
        item.m.compose(
          a,
          new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
          V(r, d.length(), r),
        );
        return item;
      }
      function sticker(p, w, h, m, z) {
        let item = add(p, [w, h, 1], ivory, m, z ? sidePlane : frontPlane);
        if (z < 0) item.m.multiply(new T.Matrix4().makeRotationY(pi));
        return item;
      }
      const cab = j !== 1,
        steam = cab && retro,
        model = cab ? k : 4,
        serial = cacheKey(model, model === 0 ? id : 0),
        f = shape(model, id),
        finish = urban ? "inox" : "enamel",
        lamp = j === 2 ? "#ff1421" : "#ffefcf";
      function skin(key, m, color, builder) {
        return add([0, 0, 0], [1, 1, 1], color, m, geo(serial + key, builder));
      }
      const stopX = model === 4 ? 7.96 : 8;
      if (!steam) {
        skin("body", finish, paint, () =>
          grid(96, 52, (u, v) =>
            section(f, mix(-7.96, stopX, 1 - (1 - u) ** 1.85), v * pi * 2),
          ),
        );
        for (let z of signs) {
          if (z === 1 && model === 0) continue;
          let end = z > 0 ? stopX : -7.96;
          skin("cap" + z, finish, paint, () =>
            grid(
              1,
              52,
              (u, v) => {
                let [a, b, d] = section(f, end, v * 2 * pi);
                return [a, mix((f(end)[1] + f(end)[2]) / 2, b, u), d * u];
              },
              z === 1,
            ),
          );
        }
        let end = model === 0 ? 7.83 : model === 1 ? 7.92 : 7.88;
        for (let z of signs) {
          for (let [a, b, col, slot] of [
            [0, urban ? 0.37 : 0.205, stripe, 0],
            [-0.099, -0.044, trim, 1],
          ]) {
            skin("sweep" + slot + z, "enamel", col, () =>
              grid(
                104,
                3,
                (u, v) => {
                  let X = mix(-7.89, end, u),
                    [w, l, h] = f(X),
                    s = Math.min(1, (h - l) / 2.8);
                  return side(
                    f,
                    X,
                    l +
                      (0.87 +
                        mix(a, b, v) *
                          (model === 0 || model === 1
                            ? Math.min(1, (1 - u) * 9)
                            : 1)) *
                        s +
                      (model === 0 ? 0.13 * Math.max(0, X / 7) : 0),
                    z,
                    0.012,
                  );
                },
                z < 0,
              ),
            );
          }
          if (model === 0 && [0, 3].includes(id))
            skin("roof" + z, "enamel", accent, () =>
              grid(
                68,
                14,
                (u, v) => {
                  let X = mix(-7.89, 6.55, u);
                  let [w, l, h] = f(X);
                  let t = 0.22 + 1.34 * Math.max(0, (X - 1) / 5.55) ** 1.2;
                  return section(
                    f,
                    X,
                    mix(t, pi / 2, v) * (z > 0 ? 1 : -1) + (z < 0 ? pi : 0),
                    0.01,
                  );
                },
                z < 0,
              ),
            );
        }
        if (cab && (fast || express)) {
          let start = fast ? -0.18 : 5.38,
            end = fast ? 3.94 : 7.44;
          for (let [r, dy, key, col, m] of [
            [1, 0.026, "seal", ink, "rubber"],
            [0.94, 0.045, "glass", "#142b42", "optic"],
          ]) {
            skin(key, m, col, () =>
              grid(
                46,
                32,
                (u, v) => {
                  let q = 2 * v - 1,
                    X = mix(
                      start + (1 - r) * 2 + 0.47 * q ** 4,
                      end - (1 - r) * 1.52 - 0.56 * q * q,
                      u,
                    );
                  return top(
                    f,
                    X,
                    q * r * mix(0.935, 0.756, u),
                    dy + 0.054 * (1 - q * q) * Math.sin(pi * u),
                  );
                },
                true,
              ),
            );
          }
          level = 1;
          for (let z of signs) {
            let a = fast ? 4.62 : 6.67,
              b = fast ? 7.08 : 7.78;
            for (let [width, h, key, col, m] of [
              [0.172, 0.026, "trim", ink, "rubber"],
              [0.125, 0.041, "well", chrome, "trim"],
              [0.056, 0.06, "led", lamp, "led"],
            ]) {
              skin(key + z, m, col, () =>
                grid(
                  30,
                  8,
                  (u, v) => {
                    let X = mix(a + (h - 0.026) * 12, b - (h - 0.026) * 9, u),
                      r =
                        mix(0.82, 0.58, u) +
                        (2 * v - 1) * width * Math.sin(pi * u) ** 0.61;
                    return top(f, X, z * r, h);
                  },
                  z > 0,
                ),
              );
            }
            for (let n = 0; n < 7; n++) {
              let pt = (u) =>
                top(f, end - 0.34 - 0.38 * u, z * (0.085 + u * 0.51), 0.065);
              line(pt(n / 7), pt((n + 1) / 7), 0.036, ink, "rubber");
            }
          }
          if (express) {
            add([8.024, 1.34, 0], [0.081, 0.51, 1.65], ink, "rubber", round);
            for (let i = -3; i <= 3; i++)
              add(
                [8.072, 1.33 + i * 0.056, 0],
                [0.016, 0.022, 1.45],
                silver,
                "trim",
              );
            sticker([8.107, 1.36, 0], 0.435, 0.31, badge);
          }
          if (fast)
            for (let X of [6.08, 7.52])
              skin("hatch" + X, "reflect", "#687387", () =>
                grid(1, 48, (u, v) =>
                  section(f, X + u * 0.015, v * 2 * pi, 0.012),
                ),
              );
          level = 0;
        } else if (cab) {
          let subway = k === 3;
          add([7.986, 2.66, 0], [0.174, 1.78, 2.76], ink, "rubber", round);
          for (let z of signs) {
            add(
              [8.08, 2.66, z * (subway ? 0.822 : 0.646)],
              [0.047, 1.11, subway ? 0.91 : 1.21],
              "#22415b",
              "optic",
              round,
            );
            add(
              [8.036, 1.645, z * 0.04],
              [0.075, 0.29, 2.65],
              stripe,
              "enamel",
              round,
            );
            add(
              [8.035, 1.24, z * 1.01],
              [0.125, 0.4, 0.61],
              ink,
              "rubber",
              round,
            );
            for (let q of [-1, 1]) {
              add(
                [8.112, 1.26, z * 1.01 + 0.13 * q],
                [0.108, 0.237, 0.237],
                chrome,
                "trim",
                boiler,
              );
              add(
                [8.175, 1.26, z * 1.01 + 0.13 * q],
                [0.035, 0.175, 0.175],
                q === z ? lamp : "#a6dcff",
                q === z ? "led" : "warm",
                boiler,
              );
            }
            level = 1;
            line(
              [8.123, 2.06, z * 1.08],
              [8.132, 2.51, z * 0.62],
              0.036,
              ink,
              "rubber",
            );
            line(
              [8.138, 2.29, z * 0.97],
              [8.14, 2.62, z * 0.31],
              0.045,
              ink,
              "rubber",
            );
            level = 0;
          }
          if (subway) {
            add([8.14, 2.025, 0], [0.1, 2.58, 0.715], silver, "inox", round);
            add([8.2, 2.67, 0], [0.06, 1.12, 0.55], "#183550", "optic", round);
          }
          sticker([8.222, 3.357, 0], 1.61, 0.299, dest);
          add([8, 0.83, 0], [0.29, 0.53, 1.6], coal, "reflect", round);
          add([8.25, 0.8, 0], [0.58, 0.27, 0.48], ink, "reflect", round);
          add([8.541, 0.8, 0], [0.12, 0.251, 0.465], coal, "trim", round);
          for (let z of signs) {
            add(
              [8.608, 0.801, z * 0.103],
              [0.046, 0.099, 0.099],
              ink,
              "rubber",
              boiler,
            );
            line(
              [8.101, 0.927, z * 0.39],
              [8.2, 0.404, z * 0.281],
              0.054,
              ink,
              "rubber",
            );
          }

          sticker([8.14, 1.681, subway ? 0.731 : 0], 0.42, 0.278, badge);
        }
        let last = cab ? (fast ? -1.2 : express ? 4.55 : 6.97) : 7.42;
        for (let z of signs) {
          let N = Math.floor((last + 7.7) / (fast ? 1.11 : 1.43)),
            pitch = (last + 7.7) / N;
          for (let n = 0; n < N; n++) {
            let X = -7.7 + (n + 0.5) * pitch,
              door = n === 0 || (!fast && (n === N - 1 || (urban && n === 4)));
            let w = pitch * (door ? 0.81 : fast ? 0.71 : 0.9),
              h = fast ? 0.816 : 1.06;
            if (door) {
              add([X, 2.1, z * 1.526], [w, 2.33, 0.052], ink, "rubber", round);
              add(
                [X, 2.1, z * 1.552],
                [w - 0.054, 2.268, 0.032],
                paint,
                finish,
                round,
              );
              add(
                [X, 1.59, z * 1.578],
                [w - 0.036, urban ? 0.37 : 0.21, 0.026],
                stripe,
                "enamel",
              );
            }
            let dz = door ? 1.586 : 1.528;
            let width = w * (door ? 0.72 : 1);
            add([X, 2.55, z * dz], [width, h, 0.087], ink, "rubber", round);
            add(
              [X, 2.55, z * (dz + 0.04)],
              [width - 0.079, h - 0.082, 0.038],
              "#1b3c57",
              "optic",
              round,
            );
            level = 1;
            add(
              [X, 2.55 + h * 0.37, z * (dz + 0.062)],
              [width * 0.77, 0.026, 0.012],
              night ? "#ffe2a2" : "#91bfdd",
              night ? "warm" : "reflect",
            );
            if (door) {
              add([X, 2.1, z * 1.654], [0.024, 2.26, 0.02], ink, "rubber");
              add([X, 1.01, z * 1.48], [w, 0.082, 0.36], silver, "trim");
            }
            level = 0;
          }
          level = 2;
          for (let X = -7.01; X < last - 1.4; X += 2.8) {
            for (let h of [1.041, 3.145])
              add(
                [X, h, z * (h > 2 ? 1.517 : 1.48)],
                [0.039, 0.039, 0.041],
                chrome,
                "trim",
                ball,
              );
          }
          level = 0;
          let X = last - 0.38;
          sticker([X, 1.194, z * 1.558], 0.57, 0.423, badge, z);
          sticker([X - 1.37, 1.2, z * 1.535], 1.66, 0.406, mark, z);
          if (urban) sticker([X - 2.69, 3.218, z * 1.534], 1.31, 0.24, dest, z);
          level = 1;
          for (let a of [1.05, 3.19])
            add(
              [(last - 7.7) / 2, a, z * (a > 2 ? 1.497 : 1.475)],
              [last + 7.7, 0.034, 0.054],
              silver,
              "trim",
            );
          level = 0;
        }
      } else {
        // Steam locomotive: stepped boiler, smokebox, stack, sand domes and cab.
        add([-5.36, 2.35, 0], [5.2, 3, 2.93], paint, "reflect", round);
        add([-5.36, 3.87, 0], [5.36, 0.23, 3.19], ink, "reflect", round);
        for (let z of signs) {
          for (let X of [-6.74, -5.18, -3.72]) {
            add([X, 2.83, z * 1.473], [1.07, 1.1, 0.09], brass, "trim", round);
            add(
              [X, 2.83, z * 1.532],
              [0.98, 1.01, 0.046],
              "#152e43",
              "optic",
              round,
            );
          }
          sticker([-4.42, 1.84, z * 1.51], 0.78, 0.59, badge, z);
          add([1.94, 1.48, z * 1.24], [11.68, 0.17, 0.6], ink, "reflect");
          line([-2.85, 2.82, z * 1.08], [7.52, 2.82, z * 1.08], 0.06, brass);
          add(
            [5.5, 2.64, z * 1.31],
            [3.78, 1.85, 0.12],
            coal,
            "reflect",
            round,
          );
        }
        add([2.47, 2.49, 0], [10.69, 2.19, 2.19], coal, "reflect", boiler);
        for (let i = -2; i <= 7; i++)
          add(
            [i, 2.49, 0],
            [2.25, 2.25, 2.25],
            i % 3 ? ink : brass,
            "trim",
            band,
          );
        for (let X of [-0.5, 2.3, 6.22]) {
          add([X, 3.72, 0], [0.87, 0.7, 0.87], ink, "reflect", tube);
          add([X, 4.06, 0], [0.9, 0.38, 0.9], coal, "reflect", ball);
        }
        add([6.22, 4.25, 0], [0.72, 0.84, 0.72], ink, "reflect", tube);
        add([6.22, 4.64, 0], [0.94, 0.14, 0.94], coal, "trim", tube);
        for (let [X, r, col] of [
          [7.82, 2.23, ink],
          [7.91, 1.92, chrome],
          [7.99, 1.83, coal],
          [8.078, 0.49, brass],
        ])
          add([X, 2.49, 0], [0.116, r, r], col, "reflect", boiler);
        for (let n = 0; n < 20; n++)
          add(
            [
              8.082,
              2.49 + 0.832 * Math.cos((n * pi) / 10),
              0.832 * Math.sin((n * pi) / 10),
            ],
            [0.08, 0.085, 0.085],
            silver,
            "trim",
            ball,
          );
        add([7.94, 3.69, 0], [0.48, 0.48, 0.48], brass, "trim", boiler);
        add([8.19, 3.69, 0], [0.06, 0.37, 0.37], lamp, "led", boiler);
        for (let z of signs) {
          line([-2.7, 1.78, z * 1.16], [7.67, 1.78, z * 1.16], 0.09, brass);
          for (let n = 0; n < 12; n++)
            add(
              [7.91, 0.29 + n * 0.046, z * (0.12 + n * 0.104)],
              [0.28, 0.67, 0.078],
              ink,
              "reflect",
              box,
              -0.25,
            );
          for (let n = 0; n < 7; n++)
            add(
              [6.95 - n * 0.486, 3.36, z * 1.38],
              [0.052, 0.052, 0.05],
              silver,
              "trim",
              ball,
            );
        }
        add([7.9, 1.12, 0], [0.4, 0.36, 3.06], "#ad3024", "enamel");
        sticker([8.16, 2.96, 0], 0.51, 0.382, badge);
      }
      let narrow = fast && cab;
      add(
        [narrow ? -0.92 : 0, 0.76, 0],
        [narrow ? 12.76 : 14.74, 0.61, 2.19],
        ink,
        "rubber",
        round,
      );
      if (narrow) {
        skin("skirt", "reflect", "#425064", () =>
          grid(44, 28, (u, v) => {
            let X = mix(2.4, 7.74, u),
              [w, b, h] = f(X),
              r = Math.pow(1 - u, 0.42);
            return [
              X,
              mix(0.275 + 0.61 * u ** 5, 1.15 - 0.08 * u, v),
              w * mix(0.71, 0.839, v) * (1 - 0.07 * u),
            ];
          }),
        );
        skin("skirt2", "reflect", "#425064", () =>
          grid(
            44,
            28,
            (u, v) => {
              let X = mix(2.4, 7.74, u),
                [w, b, h] = f(X);
              return [
                X,
                mix(0.275 + 0.61 * u ** 5, 1.15 - 0.08 * u, v),
                -w * mix(0.71, 0.839, v) * (1 - 0.07 * u),
              ];
            },
            true,
          ),
        );
        skin("lip", "reflect", "#303b48", () =>
          grid(24, 12, (u, v) => {
            let X = mix(2.4, 7.74, u);
            return [
              X,
              0.275 + 0.61 * u ** 5,
              (2 * v - 1) * f(X)[0] * 0.71 * (1 - 0.07 * u),
            ];
          }),
        );
      }
      if (!steam) {
        level = 1;
        for (let z of signs) {
          for (let a = -3; a <= (narrow ? 0 : 3); a++) {
            add(
              [a, 0.59, 1.196 * z],
              [0.964, 0.727, 0.36],
              a % 2 ? "#475567" : "#394552",
              "reflect",
              round,
            );
            for (let n = -2; n <= 2; n++)
              add(
                [a, 0.57 + n * 0.081, 1.389 * z],
                [0.74, 0.034, 0.026],
                ink,
                "rubber",
              );
          }
          if (!urban) {
            add(
              [narrow ? -2.55 : -0.83, 0.836, z * 1.361],
              [narrow ? 9.74 : 12.75, 0.28, 0.09],
              paint,
              finish,
              round,
            );
          }
          if (urban) {
            for (let X of [-3.61, 3.61])
              line(
                [X, 0.865, z * 1.28],
                [X - 0.28, 0.49, z * 1.34],
                0.07,
                silver,
              );
            if (cab) {
              add(
                [8.09, 0.62, z * 0.94],
                [0.19, 0.46, 0.78],
                coal,
                "reflect",
                round,
              );
              for (let q = 0; q < 4; q++)
                add(
                  [8.198, 0.49 + 0.071 * q, z * 0.94],
                  [0.025, 0.032, 0.67],
                  ink,
                  "rubber",
                );
            }
          }
        }
        level = 0;
      }
      add([0, 0.09, 0], [22, 1, 5.65], ivory, "ao", flat);
      for (let z of signs) {
        for (let X of steam
          ? [-4.85, -2.46, -0.07, 2.32, 4.71, 6.96]
          : narrow
            ? [-6.2, -4.24, 1.7, 3.66]
            : [-6.2, -4.24, 4.24, 6.2]) {
          let r = steam ? 0.683 : 0.433,
            Z = steam ? 1.17 : 0.79;
          add([X, r, z * Z], [2 * r, 2 * r, 0.178], coal, "reflect", disc);
          level = 1;
          add(
            [X, r, z * (Z + 0.086)],
            [r * 2, r * 2, 0.43],
            chrome,
            "trim",
            wheelRing,
          );
          add(
            [X, r, z * (Z + 0.13)],
            [0.28, 0.28, 0.17],
            steam ? brass : silver,
            "trim",
            disc,
          );
          if (steam)
            for (let n = 0; n < 7; n++)
              add(
                [X, r, z * (Z + 0.115)],
                [r * 1.83, 0.056, 0.043],
                silver,
                "trim",
                box,
                (n * pi) / 7,
              );
          else {
            add([X, r, z * 1.14], [0.43, 0.45, 0.38], coal, "reflect", round);
            add([X, r, z * 1.353], [0.264, 0.264, 0.07], coal, "reflect", disc);
            level = 2;
            add([X, r, z * 1.396], [0.158, 0.158, 0.03], silver, "trim", disc);
            for (let a = 0; a < 6; a++) {
              let u = (a * pi) / 3;
              add(
                [X + 0.105 * Math.cos(u), r + 0.105 * Math.sin(u), z * 1.398],
                [0.027, 0.027, 0.029],
                chrome,
                "trim",
                box,
                u,
              );
            }
          }
          level = 0;
        }
        if (steam) {
          let rod = add(
            [0.91, 0.52, z * 1.418],
            [11.85, 0.108, 0.089],
            chrome,
            "trim",
          );
          rod.rod = true;
        } else
          for (let X of [-5.22, narrow ? 2.68 : 5.22]) {
            add([X, 0.54, z * 1.073], [2.75, 0.223, 0.31], coal, "reflect");
            level = 2;
            for (let u of signs) {
              add(
                [X + u * 0.56, 0.491, z * 1.144],
                [0.167, 0.423, 0.167],
                ink,
                "rubber",
                tube,
              );
              for (let n = 0; n < 6; n++)
                add(
                  [X + u * 0.56, 0.337 + n * 0.062, z * 1.15],
                  [0.217, 0.043, 0.217],
                  "#546475",
                  "trim",
                  tube,
                );
              line(
                [X + u * 1.38, 0.789, z * 1.276],
                [X + u * 0.86, 0.526, z * 1.314],
                0.073,
                silver,
                "reflect",
              );
            }
            add(
              [X, 0.545, z * 1.192],
              [0.69, 0.164, 0.264],
              coal,
              "reflect",
              round,
            );
            add([X, 0.542, z * 1.328], [0.449, 0.061, 0.038], brass, "reflect");

            level = 0;
          }
      }
      if (!steam) {
        if (!cab || !fast) {
          level = 1;
          for (let z of signs)
            line(
              [-7.8, 3.72, z * 1.08],
              [cab ? 4.21 : 7.8, 3.72, z * 1.08],
              0.049,
              chrome,
            );
          level = 0;
        }
        let roofEnd = cab && fast ? -4 : 2;
        if (!fast || !cab) {
          add([roofEnd, 3.95, 0], [3.42, 0.285, 1.82], silver, "inox", round);
          level = 1;
          for (let a = -14; a <= 14; a++)
            add(
              [roofEnd + a * 0.089, 4.098, 0],
              [0.044, 0.018, 1.29],
              coal,
              "rubber",
            );
          level = 0;
        }
        if (!cab) {
          for (let z of signs) {
            for (let n = 0; n < 9; n++)
              add(
                [z * (7.76 + n * 0.07), 2, 0],
                [0.064, 2.69, 2.51],
                n % 2 ? ink : coal,
                "rubber",
              );
          }
          if (!retro) {
            add([-2, 4.17, 0], [1.56, 0.097, 1.4], coal, "reflect", round);
            line([-0.79, 4.84, -0.36], [-0.79, 4.84, 0.36], 0.106, ink);
            line([-2.32, 4.21, 0.23], [-1.87, 4.656, 0.109], 0.067, chrome);
            line([-1.87, 4.656, 0.109], [-2.02, 5.34, 0.19], 0.05, ink);
            line([-2.02, 5.34, -0.89], [-2.02, 5.34, 0.89], 0.059, silver);
            for (let z of signs) {
              for (let q of signs)
                for (let n = 0; n < 4; n++)
                  add(
                    [-2.02 + q * 0.62, 3.97 + n * 0.06, z * 0.6],
                    [0.2, 0.046, 0.2],
                    ivory,
                    "enamel",
                    tube,
                  );
              line(
                [-2.66, 4.18, z * 0.62],
                [-1.32, 4.18, z * 0.62],
                0.087,
                coal,
              );
              line(
                [-2.36, 4.18, z * 0.55],
                [-0.79, 4.84, z * 0.31],
                0.091,
                ink,
              );
              line(
                [-0.79, 4.84, z * 0.31],
                [-2.02, 5.35, z * 0.4],
                0.071,
                silver,
              );
              line(
                [-2.02, 5.397, z * 0.88],
                [-2.02, 5.28, z * 1.11],
                0.045,
                coal,
              );
            }
            for (let dx of [-0.093, 0.093])
              add([-2.02 + dx, 5.403, 0], [0.062, 0.045, 1.87], ink, "trim");
            sparks.push({
              x,
              it: add(
                [-2.02, 5.46, 0],
                [0.21, 0.14, 0.41],
                "#98dbff",
                "led",
                ball,
              ),
            });
          }
        }
      }
    }
  }
}
