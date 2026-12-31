import * as T from "three";
import { rand } from "./engine.js";
import {
  MOUNT as L,
  SUMMIT,
  leap,
  wrap,
  smooth,
  split,
  single,
  mountStops,
  landmarks,
} from "./takao.js";

const both = [-1, 1],
  red = 0xd42a17,
  gold = 0xffbf4b,
  night = 0x192230,
  wood = 0x5e3022,
  ice = 0xf4f7ff;
const heights = [
  [0, 12],
  [150, 12],
  [565, 2],
  [1060, 6],
  [1510, 77],
  [1960, 149],
  [2460, 166],
  [2890, 181],
  [3540, 218],
  [3900, 243],
  [4020, 243],
  [4370, 106],
  [4450, 59],
  [4510, 67],
  [4720, 17],
  [4830, 7],
  [5050, 12],
  [L, 12],
];
function height(d) {
  const s = wrap(d);
  if (s >= leap[0] && s <= leap[1]) {
    const t = (s - leap[0]) / 210;
    return 67 - 50 * t + 113 * t * (1 - t);
  }
  for (let j = 1; j < heights.length; j++) {
    const [a, x] = heights[j - 1],
      [b, y] = heights[j];
    if (s <= b) {
      const u = (s - a) / (b - a);
      if (a === 1060 || a === 1510 || a === 4020 || a === 4370)
        return x + (y - x) * (0.42 * smooth(u) + 0.58 * u);
      return x + (y - x) * smooth(u);
    }
  }
}
// Antipodal tangents close the horizontal curve exactly. Cache metre samples;
// the train and the rail mesh interpolate from the same continuous centreline.
export function mountPath() {
  const theta = (s) => {
    const a = (2 * Math.PI * s) / L;
    return (
      a -
      0.415 * Math.sin(2 * a) -
      0.042 * Math.sin(4 * a) +
      0.106 * Math.sin(6 * a) * (1 - Math.cos(2 * a))
    );
  };
  const xs = new Float64Array(L + 1),
    zs = new Float64Array(L + 1),
    ys = new Float64Array(L + 1);
  ys[0] = height(0);
  for (let i = 1; i <= L; i++) {
    const a = theta(i - 0.5);
    xs[i] = xs[i - 1] + Math.cos(a);
    zs[i] = zs[i - 1] + Math.sin(a);
    ys[i] = height(i);
  }
  return (d, l = 0, y = 0) => {
    const s = wrap(d),
      n = Math.floor(s),
      u = s - n,
      a = theta(s),
      curvature = (theta(s + 2) - theta(s - 2)) * 0.25;
    const interp = (arr) => arr[n] + (arr[n + 1] - arr[n]) * u;
    const grade = (ys[(n + 4) % L] - ys[(n - 4 + L) % L]) / 8;
    const pos = new T.Vector3(
      interp(xs) - Math.sin(a) * l * 4.6,
      interp(ys) + y,
      interp(zs) + Math.cos(a) * l * 4.6,
    );
    return {
      pos,
      theta: a,
      pitch: Math.atan(grade),
      curvature,
      turn: Math.abs(curvature) > 0.001,
      bank: T.MathUtils.clamp(curvature * 24, -0.085, 0.085),
    };
  };
}
export const dawnShader = `varying vec3 p;
uniform float dawn;
void main(){
 vec3 ray=normalize(p);
 float horizon=smoothstep(-.10,.55,ray.y);
 float clouds=sin(37.*ray.x+2.*sin(ray.z*13.)+ray.y*101.)*.016+sin(31.*ray.y+sin(ray.z*7.))*.018;
 float u=clamp(dawn,0.,1.);
 vec3 sun=normalize(vec3(-1.,-.09+.32*u,-.31));
 float a=max(0.,dot(sun,ray));
 vec3 sky=mix(vec3(.043,.067,.152),vec3(.003,.006,.034),horizon);
 float star=fract(sin(dot(floor(ray*630.),vec3(37.11,49.03,91.271)))*7564.32);
 sky+=step(.998,star)*smoothstep(.02,.4,ray.y)*vec3(.66,.75,1.);
 vec3 light=mix(vec3(1.,.376,.142),vec3(.108,.31,.64),smoothstep(.045,.55,ray.y+clouds));
 light+=vec3(1.,.519,.118)*pow(a,28.)+vec3(2.,1.35,.39)*pow(a,255.);
 light+=vec3(5.,4.6,3.5)*smoothstep(.9989,.99916,a)*smoothstep(0.,.06,ray.y);
 sky=mix(sky,light,smoothstep(.0,.92,u));
 // Distant forested ridges below the rising sun.
 for(int j=0;j<4;j++) {
   float i=float(j);
   float ridge=-.018-i*.039+.031*sin(ray.z*12.+i*6.9)+.009*sin(ray.z*48.+i*31.)+.006*cos(ray.z*124.+i*42.)+.002*sin(ray.z*770.);
   vec3 valley=mix(vec3(.016,.023,.055),mix(vec3(.48,.184,.15),vec3(.057,.061,.102),i/3.),u);
   sky=mix(sky,valley,1.-smoothstep(ridge-.0008,ridge+.0008,ray.y));
 }
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
}`;
export function mountainLight({ scene, dome, sun, hemi, gl }, at, cars) {
  const sky = dome.material.uniforms.dawn;
  if (sky.start === undefined && cars.some((x) => !x.out && x.d >= SUMMIT))
    sky.start = at;
  const age = sky.start === undefined ? -1 : at - sky.start,
    u = smooth(age / 8);
  sky.value = u;
  scene.fog.color.set(0x39456b).lerp(new T.Color(0xf8ad79), u);
  scene.fog.density = 0.0029 - 0.0013 * u;
  sun.position
    .copy(sun.target.position)
    .add(new T.Vector3(-83, 48 - 15 * u, -26));
  sun.color.set(0xb4cbff).lerp(new T.Color(0xffc777), u);
  sun.intensity = 1.18 + 2.7 * u;
  hemi.intensity = 0.62 + 1.11 * u;
  scene.environmentIntensity = 0.45 + 0.58 * u;
  gl.toneMappingExposure = 0.95 + 0.1 * u;
  return age;
}
function lantern({ put, ball, pole }, d, z, y, large = 1) {
  put(
    d,
    z,
    y,
    [0.69 * large, 0.94 * large, 0.69 * large],
    0xff5219,
    "lit",
    ball,
  );
  for (const a of both)
    put(
      d,
      z,
      y + 0.423 * a * large,
      [0.39 * large, 0.11, 0.39 * large],
      night,
      "base",
      pole,
    );
  put(d, z, y, [0.695 * large, 0.075, 0.695 * large], gold, "lit", pole);
}
export function holidayLine(kit, length, mountain) {
  const { put, pole, ball, label } = kit;
  const wish = label("迎 春   2 0 2 7", "#8d1021", "#ffe49e");
  const leaf = new T.ConeGeometry(0.5, 1, 8);
  const reed = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const pos = reed.attributes.position;
  for (let i = 0; i < pos.count; i++)
    if (pos.getY(i) > 0) pos.setY(i, 0.5 + pos.getZ(i) * 0.13);
  reed.computeVertexNormals();
  for (let i = 0; i < length / 32; i++) {
    const d = i * 32 + 9;
    if (mountain && d > 4480 && d < 4750) continue;
    for (const side of both) {
      if ((d < 50 && side < 0) || (d > length - 115 && side < 0)) continue;
      const l =
        side *
        (mountain && !mountStops.some((m) => Math.abs(m - d) < 119)
          ? 1.6
          : 2.39);
      if ((i + side) % 3 === 0) {
        put(d, l, 0.24, [1.54, 0.69, 1.5], red);
        put(d, l, 0.62, [1.69, 0.11, 1.65], gold);
        for (let j = 0; j < 2; j++)
          put(
            d,
            l,
            1 + j * 0.56,
            [1.82 - j * 0.56, 0.81, 1.82 - j * 0.56],
            ice,
            "base",
            ball,
          );
        put(d, l, 2.028, [0.45, 0.4, 0.45], 0xff7611, "base", ball);
        put(d + 0.1, l, 2.26, [0.43, 0.12, 0.28], 0x459133, "base", ball);
      } else {
        put(d, l, 0.43, [1.23, 1.48, 1.23], 0xc49d54, "base", pole);
        for (let k = 0; k < 3; k++) {
          const x = d + 0.29 * (k - 1),
            h = [1.7, 2.58, 2.11][k];
          put(
            x,
            l + k * 0.017,
            h * 0.5 + 0.94,
            [0.31, h, 0.31],
            0x5e9d38,
            "base",
            reed,
          );
          put(
            x,
            l + k * 0.017,
            h + 0.91,
            [0.317, 0.07, 0.317],
            0xffe597,
            "base",
            pole,
          );
          put(
            d,
            l,
            0.35 + k * 0.28,
            [1.26, 0.077, 1.26],
            k === 1 ? red : wood,
            "base",
            pole,
          );
        }
        for (const k of both) {
          put(
            d + 0.42 * k,
            l,
            1.48,
            [0.78, 1.37, 0.76],
            0x195542,
            "base",
            leaf,
          );
          put(
            d + 0.29 * k,
            l - side * 0.102,
            1.38,
            [0.4, 0.4, 0.37],
            k > 0 ? red : ice,
            "base",
            ball,
          );
        }
      }
      put(d + 3.2, l, 1.95, [0.11, 4.6, 0.11], night);
      lantern(kit, d + 3.2, l, 3.8, 1.36);
      if (i % 3 === 0) put(d + 1.48, l, 4.95, [5.5, 1.05, 0.095], ice, wish);
    }
  }
}
function hillside({ scene, path, part, mats, pole, ball }) {
  const r = rand(12027),
    pine = new T.ConeGeometry(0.5, 1, 8),
    rock = new T.DodecahedronGeometry(0.5, 0);
  const geo = new T.BufferGeometry(),
    verts = [],
    colors = [],
    idx = [];
  const bands = [
    -730, -420, -210, -105, -65, -39, -22, -13, 0, 13, 22, 39, 65, 105, 210,
    420, 730,
  ];
  function terrain(d, z) {
    const s = wrap(d),
      dist = Math.abs(z),
      summit = Math.max(0, 1 - Math.abs(s - SUMMIT) / 460);
    const valley = smooth((s - 4460) / 55) * (1 - smooth((s - 4700) / 100));
    const space = Math.max(0, dist - 19);
    const ridge =
      Math.sin(s * 0.023 + 0.045 * z) * 0.16 +
      Math.sin(0.061 * s + z * 0.123) * 0.082;
    const drop = smooth(space / 170);
    const slope = z < 0 ? -0.3 - 0.58 * summit : 0.19 - 0.56 * summit;
    return (
      -0.66 -
      valley * (height(s) + 12) -
      smooth((180 - Math.min(s, L - s)) / 45) * 13 +
      Math.min(200, space) * (slope + ridge) +
      drop * (Math.sin(s * 0.012) * 23 + 14)
    );
  }
  for (let d = 0; d <= L; d += 10) {
    for (const [j, z] of bands.entries()) {
      const h = terrain(d, z),
        p = path(d, z / 4.6, h).pos;
      const color = new T.Color(
        Math.abs(z) < 21 ? 0x625749 : h > 20 ? 0x40515b : 0x25423a,
      );
      color.lerp(
        new T.Color(0xbac5ce),
        Math.abs(z) > 40 ? 0.1 + r() * 0.34 : r() * 0.12,
      );
      const n = verts.length / 3;
      verts.push(...p.toArray());
      colors.push(color.r, color.g, color.b);
      if (d && j)
        idx.push(
          n - bands.length - 1,
          n - 1,
          n,
          n - bands.length - 1,
          n,
          n - bands.length,
        );
    }
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  mats.peak = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 1,
  });
  const mesh = new T.Mesh(geo, mats.peak);
  mesh.receiveShadow = true;
  scene.add(mesh);
  for (let i = 0; i < 5500; i++) {
    const s = r() * L,
      side = r() < 0.5 ? -1 : 1,
      z = side * (18 + Math.pow(r(), 1.45) * 220);
    if (
      (s > 3750 && s < 4100 && (side < 0 || z < 92)) ||
      (s > 4430 && s < 4930 && Math.abs(z) < 70) ||
      ((s < 1090 ||
        s > 4950 ||
        landmarks.some(([d]) => Math.abs(s - d) < 88)) &&
        Math.abs(z) < 54)
    )
      continue;
    const p = path(s, z / 4.6, terrain(s, z) - 1.75).pos,
      h = 7 + r() * 18;
    if (i % 6 === 0) {
      part(null, p.toArray(), [h * 0.75, h * 0.7, h], 0x66737b, "base", rock);
      continue;
    }
    if (Math.abs(z) < 54)
      part(
        null,
        [p.x, p.y + h * 0.27, p.z],
        [0.61, h * 0.55, 0.61],
        wood,
        "base",
        pole,
      );
    for (let k = 0; k < 2; k++) {
      const a = h * (0.59 - k * 0.15);
      part(
        null,
        [p.x, p.y + h * (0.48 + k * 0.26), p.z],
        [a, h * 0.73, a],
        k && i % 4 === 0 ? 0xb8c7d4 : [0x184139, 0x213941, 0x2b5744][i % 3],
        "base",
        pine,
      );
    }
  }
}
export function buildTakao(kit) {
  const { put, path, pole, ball, label, box, signals } = kit;
  hillside(kit);
  const plaque = (s, bg = "#571223") => label(s, bg, "#fff0bd");
  const eave = new T.CylinderGeometry(0.23, 0.68, 1, 4).rotateY(Math.PI / 4);
  function roof(d, l, h, w, z) {
    put(d, l, h, [w, 2.35, z], 0x253446, "metal", eave);
    put(d, l, h - 1.19, [w, 0.19, z], gold, "base");
    put(d, l, h - 1.38, [w * 0.95, 0.24, z * 0.95], red);
    put(d, l, h + 1.22, [w * 0.38, 0.23, z * 0.31], ice);
    for (const j of both)
      put(d + w * 0.2 * j, l, h + 1.41, [0.62, 0.52, 0.7], gold, "metal", ball);
  }
  function torii(d, width = 17) {
    for (const z of both) {
      put(d, (z * width) / 11, 5.35, [0.86, 12.1, 0.86], red, "base", pole);
      put(d, (z * width) / 11, 0.56, [1.04, 2.05, 1.04], night, "base", pole);
      lantern(kit, d, (z * width) / 12.9, 7.17, 1.57);
    }
    put(d, 0, 10.6, [1.03, 0.84, width * 1.12], red);
    put(d, 0, 11.18, [1.42, 0.4, width * 1.19], night);
    put(d, 0, 8.64, [0.52, 0.69, width * 1.03], red);
    put(d, 0, 9.52, [0.79, 1.72, 1.26], gold);
    for (let n = -3; n <= 3; n++)
      put(d, n * 0.26, 7.93, [0.085, 0.63, 0.24], ice);
  }
  const goal = plaque("迎 春   ／   KO 高尾");
  for (let d = -172; d < 168; d += 10) {
    put(d, 0, -1.18, [10.5, 1.32, 16.2], 0x738394);
    if (d % 30 === -22 || d % 30 === 8)
      put(d, 0, -7.4, [3.4, 13, 8.3], 0x788290);
  }
  put(0, 0, 9.25, [0.22, 2.52, 14.6], ice, goal, box, Math.PI / 2);
  for (const side of both) put(0, side * 1.56, 4, [0.75, 10, 0.75], red);
  for (const d of [0, ...mountStops, 1960, 2460, 3530, 4370, 4830]) {
    const name = landmarks.find((x) => x[0] === d)[1];
    const sign = plaque(name, d === 2890 ? "#350626" : "#112942");
    for (const side of both) {
      if (!d && side < 0) continue;
      const z = side * (mountStops.includes(d) ? 2.55 : 1.72);
      for (let j = -68; j < 24; j += 6) {
        put(d + j, z, 0.24, [6.28, 1.64, 4.4], 0x929da6);
        put(d + j, z - side * 0.39, 1.08, [6.28, 0.035, 0.32], gold);
        if (d === SUMMIT && side < 0) continue;
        put(d + j, z, 5.69, [6.23, 0.32, 5.61], night, "metal");
        put(d + j, z, 5.47, [5.47, 0.105, 0.12], 0xffcc81, "lit");
        put(d + j, z + side * 0.25, 3.12, [0.18, 4.86, 0.18], red);
        if (j % 12 === -8) lantern(kit, d + j, z, 4.16, 1.12);
      }
      for (const j of [-52, -8, 13])
        put(d + j, z, 3.39, [6.41, 1.29, 0.18], ice, sign);
    }
  }
  for (const d of [
    405, 730, 1000, 2030, 2370, 3470, 3494, 3518, 3760, 4410, 4990,
  ])
    torii(d, d === 1000 ? 23 : 16);
  const shopWords = [
    "高尾そば",
    "開運だんご",
    "天狗焼",
    "縁起物",
    "とろろ蕎麦",
    "初詣",
  ].map((s) => plaque(s));
  function shop(d, side, curse = false) {
    const z = side * (curse ? 4.4 : 3.38);
    put(d, z, 2.81, [12, 7.17, 8], curse ? 0x361321 : wood);
    roof(d, z, 7.45, 14.93, 10.5);
    for (let i = -5; i <= 5; i++) {
      put(
        d + i,
        z - side * 0.879,
        2,
        [0.89, 3.45, 0.19],
        curse ? 0x661725 : 0xff9b47,
        "lit",
      );
      if (i % 2 === 0) lantern(kit, d + i, z - side * 1.14, 4.16);
      put(d + i, z - side * 0.97, 1.8, [0.1, 4.32, 0.15], wood);
    }
    put(
      d,
      z - side * 1.04,
      5.55,
      [10.8, 1.97, 0.2],
      ice,
      curse
        ? plaque("呪われた駄菓子屋", "#420022")
        : shopWords[Math.floor(d / 15) % 6],
    );
    if (curse)
      for (const eye of both)
        put(
          d + eye * 0.84,
          z - side * 1.22,
          2.93,
          [0.56, 0.33, 0.27],
          0xff0016,
          "lit",
          ball,
        );
  }
  for (let d = 662; d < 969; d += 15) for (const s of both) shop(d, s);
  shop(2880, -1, true);
  // Cable loop and a local funicular stopped on the opposite road.
  const fun = plaque("高尾登山  ／  清滝");
  put(1510, 0.5, 1.98, [16.8, 3.1, 3.03], 0x08754c, "metal");
  put(1510, 0.5, 3.6, [17.12, 0.38, 3.14], ice);
  put(1510, 0.5, 1.07, [16.93, 0.31, 3.12], gold);
  for (let i = -7; i <= 7; i += 2)
    put(1510 + i, 0.5, 2.48, [1.65, 1.63, 3.07], 0xefa347, "lit");
  for (const n of both) {
    put(1510 + 8.43 * n, 0.5, 2.56, [0.16, 1.28, 2.6], 0x354c66, "glass");
    put(
      1510 + 8.54 * n,
      0.5,
      3.13,
      [0.06, 0.5, 2.71],
      ice,
      fun,
      box,
      Math.PI / 2,
    );
    for (const m of both)
      put(
        1510 + 8.49 * n,
        0.5 + m * 0.21,
        1.39,
        [0.12, 0.34, 0.34],
        0xffb86b,
        "lit",
        ball,
      );
  }
  for (let d = 1090; d < 1940; d += 4) {
    const p = path(d, -split(d), 0.09);
    const cable = put(d, -split(d), 0.09, [4.18, 0.13, 0.12], 0x88785c, "rail");
    cable.m.compose(
      p.pos,
      new T.Quaternion().setFromEuler(new T.Euler(0, -p.theta, p.pitch, "YXZ")),
      new T.Vector3(4.18, 0.13, 0.12),
    );
  }
  // Monkey sanctuary on a rocky ledge.
  for (let i = 0; i < 22; i++) {
    const d = 2418 + 4 * i,
      z = -2.88 - 0.6 * Math.sin(i),
      h = 1.4 + Math.sin(i * 2);
    put(d, z, 0, [5, 2 * h, 5], 0x74757a, "stone", ball);
    put(d, z, h + 0.61, [1.08, 1.57, 0.9], 0x926047, "base", ball);
    put(d, z, h + 1.54, [1.06, 1.11, 1.02], 0xb0886a, "base", ball);
    put(d, z + 0.084, h + 1.55, [0.87, 0.8, 0.45], 0xe16b55, "base", ball);
    for (const a of both)
      put(
        d + a * 0.2,
        z + 0.127,
        h + 1.65,
        [0.105, 0.15, 0.12],
        night,
        "base",
        ball,
      );
  }
  for (const side of both) {
    const z = side * 7.21;
    for (let j = 0; j < 4; j++) {
      const w = 27 - 4 * j;
      put(3530, z, 3.58 + 6 * j, [w - 4.2, 6.72, w - 4.2], red);
      for (let m = -2; m <= 2; m++)
        put(
          3530 + m * w * 0.146,
          z,
          3.4 + 6 * j,
          [w * 0.107, 3, w - 4],
          0xff912b,
          "lit",
        );
      roof(3530, z, 7 + 6 * j, w, w);
    }
    put(3530, z, 28.46, [0.67, 7, 0.67], gold, "metal", pole);
    for (let i = 0; i < 6; i++)
      put(
        3530,
        z,
        27 + i * 0.63,
        [2.4 - i * 0.31, 0.31, 2.4 - i * 0.31],
        gold,
        "metal",
        pole,
      );
  }
  // Timber louvres of the museum and glass atrium.
  const museum = plaque("TAKAO   599   MUSEUM", "#343935");
  put(4830, 7, 6, [79, 14, 23], 0x5194aa, "glass");
  for (let d = 4791; d < 4870; d += 1.85)
    put(d, 4.48, 6, [0.28, 13, 0.47], 0xb38b64);
  put(4830, 7, 13, [83, 0.63, 29], ice);
  put(4830, 4.34, 8.7, [26, 4, 0.2], ice, museum);
  for (const d of [4488, 4498, 4508, 4722, 4732])
    for (const s of both) put(d, s * 1.11, 0.1, [6, 0.42, 0.5], gold, "lit");
  for (let d = 0; d < L; d += 32) {
    if (d >= 4490 && d < 4740) continue;
    const span = mountStops.some((m) => Math.abs(m - d) < 128) ? 3.2 : 1.41;
    for (const s of both)
      put(d, s * span, 3.18, [0.18, 7.84, 0.18], 0x728490, "metal");
    put(d, 0, 6.95, [0.24, 0.23, span * 9.2], 0x7e858f, "metal");
    for (const s of both)
      put(d, s * split(d), 6.16, [0.143, 1.57, 0.143], night);
    if (d > 150 && d < 5090 && d % 64 === 0)
      for (const s of both) lantern(kit, d, s * span, 4.18, 1.28);
  }
  for (const [a] of single) {
    const d = a - 55;
    for (const s of both) {
      put(d, s * 1.32, 1.86, [0.2, 4.61, 0.2], night);
      put(d, s * 1.32, 4.03, [0.45, 1.78, 0.69], night);
      signals.push({
        d,
        lane: s * 0.5,
        lights: [0, 1, 2].map((i) =>
          put(
            d - 0.26,
            s * 1.32,
            4.55 - 0.51 * i,
            [0.19, 0.36, 0.36],
            ice,
            "signal",
            ball,
          ),
        ),
      });
    }
  }
}
