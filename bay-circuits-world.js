import * as T from "three";
import { circuitLine, wrap } from "./bay-courses.js";
import { bayKit, televisionCenter, conferenceCenter } from "./rinkai-world.js";
import { stops, tracksAt } from "./engine.js";

const pi = Math.PI,
  both = [-1, 1];
const ice = "#e3ebf2",
  navy = "#132b43",
  grey = "#728697",
  blue = "#325c78",
  amber = "#ffb74d",
  red = "#ee443d",
  warm = "#ffe6ad";
const V = (...p) => new T.Vector3(...p);

export function circuitPath(route) {
  const sample = circuitLine(route);
  return (d, l = 0, y = 0) => {
    const { x, z, theta, curvature } = sample(d, l * 4.6);
    return {
      pos: V(x, y, z),
      theta,
      turn: Math.abs(curvature) > 0.0001,
      curvature,
      bank: T.MathUtils.clamp(curvature * 6, 0, 0.078),
    };
  };
}

// Camera offsets are expressed in track metres. The two laps alternate between
// waterfront establishing shots and closer low views along the running rails.
export function circuitCamera(r, path, x, mode, pos, target, aspect) {
  const L = r.length,
    d = x.d,
    u = wrap(d, L) / L,
    m = wrap(d, L) - L / 2;
  const lap = d >= L,
    portrait = aspect < 0.87,
    k = portrait ? 1.39 : 1,
    z = x.lane * 4.6;
  const shot = (a, b, h, c, e, f) => ({
    pos: path(d + a, b / 4.6, h).pos,
    target: path(d + c, e / 4.6, f).pos,
  });
  if (mode === 6) return shot(5 - d, -13.4, 4.95, -12 - d, 0, 2.2);
  if (mode === 5 || mode === 1 || mode === 4) return { pos, target };
  if (mode === 2) return shot(-62, z, 6.2, -18, z, 2.4);
  if (mode === 3) return shot(40 - wrap(d, 48), z + (z < 0 ? 5.5 : -5.5), 4.4, -6, z, 1.86);
  if (d > 2 * L - 60) return shot(2 * L - d + 9, 12 * k, 6.1, 2 * L - d - 4, z, 2.6);
  if (d < 64 || u > 0.928 || (u < 0.027 && lap)) {
    const wide = r.id === 5,
      park = r.id === 8;
    if (lap && u < 0.027) return shot(18, 6, 3.7, -6, z, 2.1);
    return shot(
      (wide ? 82 : 64) * k,
      (wide ? 84 : 65) * k,
      park ? 43 : wide ? 24 : 18,
      -9,
      -14,
      park ? 3 : wide ? 22 : 9,
    );
  }
  if (r.id === 7 && Math.abs(m) < 225) {
    if (m < -115) return shot(-53, 5, 10, 45, 0, 6);
    if (m < 62) return shot(-61, z * 1.4, 6.24, 36, 0, 3.35);
    return shot(17, 6.3, 3.6, -11, z, 2.4);
  }
  if (r.id === 6 && Math.abs(m) < 265) {
    if (m < -82) return shot(-100 * k, -23, 18, 70, 0, 42);
    if (m < 62) return shot(-61, z * 1.2, 6.18, 61, 0, 6);
    return shot(117 * k, 38, 22, -55, 0, 41);
  }
  if (r.id === 8 && Math.abs(m) < 213) {
    if (lap && m > 30) return shot(14, 6.9, 4.3, -7, z, 2.1);
    return shot((m < 0 ? -62 : 62) * k, -92 * k, 23, -m * 0.39, 30, 18);
  }
  if (r.id === 5 && Math.abs(m) < 175)
    return shot((m < 0 ? -60 : 60) * k, 86 * k, 21, -m * 0.38, -25, 20);
  if (u > 0.19 && u < 0.3) return shot(-74 * k, -38 * k, 24, 5, 6, 3);
  if (u > 0.69 && u < 0.79) return shot(46 * k, -34 * k, 18, -12, 4, 3.5);
  if ((u > 0.32 && u < 0.4) || (u > 0.8 && u < 0.865)) return shot(-68, z * 0.7, 6.19, 24, 0, 3);
  if (lap || u < 0.13) return shot(16, z > 0 ? -4.8 : 4.8, 3.37, -5, z, 1.9);
  return shot(-67, -17, 13, -6, 0, 3.7);
}

// Rigid local coordinates for a building with its own façade orientation.
// Nearby bends must never shear architecture or machinery.
function site(kit, d, z, angle = 0) {
  const { path, part, box, label, mats } = kit;
  const anchor = path(d, z / 4.6, 0),
    a = anchor.theta + angle,
    c = Math.cos(a),
    s = Math.sin(a);
  const xyz = (x, b, y) => V(anchor.pos.x + c * x - s * b, y, anchor.pos.z + s * x + c * b);
  const axis = V(0, 1, 0),
    q = new T.Quaternion();
  function B(x, b, y, w, h, t, col = ice, mat = "base", geo = box, yaw = 0) {
    const p = xyz(x, b, y),
      scale = V(w, h, t);
    const it = part(null, p.toArray(), scale.toArray(), col, mat, geo);
    it.m.compose(p, q.setFromAxisAngle(axis, -a - yaw), scale);
    return it;
  }
  function beam(v, w, size, col = ice, mat = "base", geo = box) {
    const p = xyz(...v),
      e = xyz(...w),
      dir = e.clone().sub(p);
    const middle = p.lerp(e, 0.5),
      scale = V(size, dir.length() + 0.012, size);
    part(null, middle.toArray(), scale.toArray(), col, mat, geo).m.compose(
      middle,
      q.setFromUnitVectors(axis, dir.normalize()),
      scale,
    );
  }
  function sign(x, b, y, w, h, text, bg = navy, fg = "#fff", yaw = pi / 2) {
    if (!mats[text]) label(text, bg, fg);
    B(x, b, y, w, h, 0.13, ice, text, box, yaw);
  }
  function truss(x, z1, z2, y, h, n, mat = "base", size = 0.18, col = ice) {
    for (const h1 of [0, h]) B(x, (z1 + z2) / 2, y + h1, size, size, z2 - z1, col, mat);
    for (let j = 0; j < n; j++)
      beam(
        [x, z1 + (j * (z2 - z1)) / n, y + (j % 2) * h],
        [x, z1 + ((j + 1) * (z2 - z1)) / n, y + (1 - (j % 2)) * h],
        size,
        col,
        mat,
      );
  }
  return { ...kit, B, beam, sign, truss };
}

// Continuous strips avoid visible cracks between curved viaduct and quays.
function shore(kit, r, inner, outer, y, col) {
  const vertices = [],
    ix = [];
  for (let d = 0; d <= r.length; d += 4) {
    for (const edge of [inner, outer]) vertices.push(...kit.path(d, edge / 4.6, y).pos.toArray());
    const j = d / 2;
    if (d) ix.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const material = (kit.mats["strip" + col] ??= new T.MeshStandardMaterial({
    color: col,
    roughness: 0.69,
    side: T.DoubleSide,
  }));
  const mesh = new T.Mesh(g, material);
  mesh.receiveShadow = true;
  kit.scene.add(mesh);
}

function railWorks(r, k) {
  const { B, beam, sign, ball, box, signals, lid, glow } = k,
    L = r.length;
  const covered = (d) => r.id === 7 && Math.abs(d - L / 2) < 159;
  shore(k, r, -11, 11, -0.63, "#6c8291");
  shore(k, r, -19, -11, -0.8, "#9aaab8");
  shore(k, r, 11, 25, -0.79, r.id === 8 ? "#628378" : "#95a7b5");
  for (let d = 0; d < L; d += 8) {
    const station = stops.some((u) => Math.abs(d - u * L + 18) < 129);
    const wall = station ? 15.6 : 6.9;
    for (const s of both) {
      const h = s < 0 ? 18.8 : 24.7;
      B(d, h * s, -4, 11, 6.47, 0.92, grey);
      B(d, h * s, -0.42, 11, 0.59, 0.98, ice);
      if (!station && !covered(d) && Math.abs(wrap(d + 100, L) - 100) > 87) {
        B(d, wall * s, -0.08, 9.2, 1, 0.32, grey);
        B(d, wall * s, 0.47, 9.2, 0.09, 0.49, ice);
        B(d, wall * s, 0.68, 0.1, 1.3, 0.14, navy);
        B(d, wall * s, 1.25, 9.25, 0.083, 0.12, navy);
        B(d, wall * s, 0.08, 6.72, 0.067, 0.36, r.accent, "lit");
      }
    }
    if (d % 24 === 0 && d > 15 && d < L - 15) {
      for (const s of both) B(d, wall * s, 3.46, 0.198, 8.11, 0.22, grey);
      for (const y of [6.86, 7.51]) B(d, 0, y, 0.163, 0.14, wall * 2 + 0.4, navy);
      for (const lane of tracksAt(d, L)) {
        B(d, lane * 4.6, 6.45, 0.076, 2, 0.076, navy);
        B(d, lane * 4.6, 6.68, 0.24, 0.4, 0.2, ice, "base", k.pole);
      }
    }
    if (d && d % 136 === 0 && d < L - 24 && !station) {
      for (const s of both) {
        B(d, s * 5.4, 1.55, 0.18, 4, 0.18, grey);
        B(d, s * 5.4, 4, 0.35, 1.8, 0.76, navy);
        signals.push({
          d,
          lights: [0, 1, 2].map((i) =>
            B(d - 0.22, s * 5.4, 4.55 - i * 0.55, 0.18, 0.36, 0.36, ice, "signal", ball),
          ),
        });
      }
    }
  }
  for (const [i, u] of stops.entries()) {
    const center = u * L - 19,
      title = r.stations[i];
    for (const s of both) {
      for (let j = -48; j <= 48; j += 6) {
        const d = center + j;
        const len = 6 * (1 - k.path(d).curvature * 12 * s) + 0.15;
        B(d, s * 12.44, 0.31, len, 1.62, 7.12, "#a0b2bf");
        B(d, s * 9.52, 1.14, len, 0.06, 0.37, amber);
        B(d, s * 9.03, 1.155, len, 0.08, 0.11, ice);
        B(d, s * 12.46, 6.32, len, 0.36, 7.93, ice, lid);
        B(d, s * 8.51, 6.32, len, 0.34, 0.12, r.accent, lid);
        B(d, s * 10.63, 6.11, len - 0.27, 0.09, 0.16, warm, glow);
        B(d, s * 14.52, 3.53, 0.23, 5.31, 0.24, navy);
        beam([d, s * 14.52, 4.62], [d, s * 10.4, 6.23], 0.12, navy);
        B(d, s * 15.18, 2.18, len, 2.1, 0.2, blue, "glass");
        if (j % 24 === 0) {
          sign(d, s * 12.4, 4.58, 5.7, 1.1, title, "#f0f7fe", "#122a42", s < 0 ? 0 : pi);
          B(d, s * 12.4, 3.96, 5.83, 0.15, 0.17, r.accent);
          B(d, s * 13.25, 1.76, 3.75, 0.21, 0.73, blue);
        }
      }
    }
    sign(center - 38, 0, 9.38, 13, 2.14, "0" + (i + 1) + "   " + title, navy, r.accent);
    B(center - 38, 0, 10.6, 0.22, 0.33, 30, grey, lid);
    for (const s of both) B(center - 38, s * 13.5, 5.5, 0.25, 10.4, 0.27, grey);
  }
  // Finish portal, sponsor rail, illuminated gantry and the station crowd.
  B(-34, -17, -0.27, 155, 0.88, 16.7, grey);
  B(-34, -7.61, 0.08, 147, 1.28, 0.47, navy);
  for (let j = -6; j <= 2; j++)
    sign(
      j * 16,
      -7.31,
      0.74,
      15.68,
      1.52,
      j % 2 ? "KEIDEN    12.31" : r.slug + "    CUP",
      j % 2 ? navy : "#1d4661",
      r.accent,
      0,
    );
  for (const s of both) {
    B(0, s * 7.35, 5.1, 0.82, 11.4, 0.87, navy);
    B(0, s * 7.35, 4, 0.91, 8, 0.96, r.accent, "lit");
    B(0, s * 7.35, 11.14, 1.18, 0.39, 1.42, ice, "lit");
    sign(s * 0.64, 0, 9.6, 15.62, 2.34, "FINISH  /  " + r.slug, navy, r.accent, (-s * pi) / 2);
    for (let j = -13; j <= 13; j++)
      for (let a = 0; a < 2; a++)
        B(s * 0.6, j * 0.54, 7.46 + a * 0.54, 0.14, 0.54, 0.54, (j + a) % 2 ? navy : ice);
  }
  for (let j = -10; j <= 10; j++)
    for (let a = 0; a < 2; a++)
      B(0.54 * a, j * 0.54, -0.055, 0.54, 0.042, 0.54, (j + a) % 2 ? navy : ice);
}

function tower(k, x, z, w, h, b, detail = false) {
  const { B, random, steel, ball } = k;
  const style = ["#8fb6d2", "#aec5d9", "#7b9ab6", "#c2ccda"][Math.floor(random() * 4)];
  B(x, z, h * 0.5, w, h, b, style, "city");
  B(x, z, h + 0.63, w + 1, 1.47, b + 1, ice, steel);
  B(x, z, h + 2.35, w * 0.69, 3.4, b * 0.62, grey);
  B(x, z, h + 4.3, w * 0.6, 0.69, b * 0.52, navy);
  for (const s of both) {
    for (const j of both) B(x + j * w * 0.486, z + s * b * 0.486, h * 0.5, 1.36, h, 1.34, ice, steel);
    if (detail) {
      for (let j = -3; j <= 3; j++) B(x + j * w * 0.133, z + s * b * 0.504, h * 0.5, 0.41, h, 0.56, ice);
      for (let f = 4; f < h - 1; f += 4.25) {
        B(x, z + s * b * 0.502, f, w + 0.8, 0.51, 0.95, ice);
        B(x + s * w * 0.502, z, f, 0.91, 0.52, b + 0.81, ice);
      }
      B(x + s * w * 0.44, z - b * 0.504, h * 0.51, 0.44, h * 0.96, 0.45, "#ffda89", "lit");
    }
  }
  B(x, z, h + 9, 0.35, 10, 0.34, ice);
  B(x, z, h + 14, 0.98, 1, 0.98, red, "lit", ball);
}

function tree(k, d, z, h) {
  const { B, pole, ball } = k;
  B(d, z, h * 0.25, 0.29, h * 0.86, 0.3, "#6b5245", "base", pole);
  for (const s of both) {
    const y = h * (s < 0 ? 0.61 : 0.8);
    B(d + s * 0.66, z, y, h * 0.55, h * 0.63, h * 0.52, s < 0 ? "#275049" : "#36625a", "base", ball);
    B(d + s * 0.66, z, y + 0.16 * h, h * 0.49, h * 0.34, h * 0.47, "#b6c8c9", "base", ball);
  }
}

function districts(r, k) {
  const { B, random } = k,
    L = r.length;
  // Distant city blocks sit on islands across the tidal basin.
  for (let j = 0; j < 58; j++) {
    const d = (j * L) / 58,
      off = -258 - random() * 122;
    B(d, -308, -6, 151, 6.8, 239, "#65768c");
    tower(k, d, off, 22 + random() * 34, 16 + random() * (r.id === 6 ? 119 : 74), 38);
    if (j % 3 === 0) tower(k, d, -421, 42, 33 + random() * 118, 42);
  }
  for (let d = 8; d < L; d += 16) {
    const u = d / L;
    if (Math.abs(u - 0.5) < 0.107 || u > 0.89 || u < 0.085) continue;
    tree(k, d, 19, 5 + random() * 3);
    if (d % 32 === 8) {
      B(d, 14.5, 2.13, 0.15, 5.91, 0.15, navy);
      B(d, 14.5, 5.1, 0.65, 0.38, 0.91, warm, "lit");
    }
    if ((u > 0.16 && u < 0.33) || (u > 0.68 && u < 0.807)) {
      if (d % 48 === 8) {
        B(d, -92, -4, 102, 6, 83, grey);
        tower(k, d, -94, 31, 31 + random() * 62, 34, true);
      }
    }
  }
}

// Paired polygonal arches with independent hangers and an open span over the water.
function arch(k, center, span, rise, color) {
  const { B, beam } = k;
  for (const s of both) {
    const arc = (j) => [
      center + span * (j / 28 - 0.5),
      s * 13,
      1 + ((4 * rise * j) / 28) * (1 - j / 28),
    ];
    for (let j = 0; j < 28; j++) {
      const a = arc(j);
      beam(a, arc(j + 1), 1.08, color);
      if (j % 2 === 0) beam([a[0], a[1], 0], a, 0.19, ice);
      if (j % 4 === 0 && a[2] > 9) beam(a, [a[0], -a[1], a[2]], 0.62, color);
      B(a[0], a[1], a[2] + 0.68, 0.35, 0.35, 0.35, warm, "lit", k.ball);
    }
    B(center, s * 13, 0.24, span, 0.6, 1.1, color);
    B(center, s * 13, -0.56, span, 0.32, 0.46, warm, "lit");
  }
}

function ferris(kit, r) {
  const k = site(kit, r.length / 2, -69);
  const { B, beam, pole, ball } = k;
  B(0, 0, -4, 205, 7, 91, grey);
  B(0, 0, 2, 69, 6, 22, ice);
  B(0, 0, 4, 74, 3, 23, "#275484", "glass");
  k.sign(0, 12, 4, 23, 3.92, "AOMI  SKY  WHEEL", navy, r.accent, 0);
  const arc = (i, s, radius = 46) => [
    Math.cos((i * pi) / 24) * radius,
    s * 3.36,
    53 + Math.sin((i * pi) / 24) * radius,
  ];
  for (const s of both) {
    for (const j of both) beam([j * 26, 10 * s, 4], [0, 4.8 * s, 53], 2.46, ice, "base", pole);
    for (let j = 0; j < 48; j++) {
      const color = new T.Color().setHSL((j / 48 + 0.45) % 1, 0.88, 0.64);
      const [x, , y] = arc(j, s);
      beam(arc(j, s), arc(j + 1, s), 0.74, ice);
      beam(arc(j, s, 42), arc(j + 1, s, 42), 0.48, ice);
      beam(arc(j, s), arc(j + 1, s, 42), 0.39, ice);
      beam(arc(j, s), arc(j, -s), 0.47, ice);
      if (j % 2 === 0) beam([0, -s * 2.3, 53], arc(j, s, 42), 0.21, ice, "base", pole);
      beam(arc(j, s, 46.5), arc(j + 1, s, 46.5), 0.26, color, "lit");
      if (s > 0 && j % 2 === 0) {
        B(x, 0, y - 1.8, 4.35, 3.72, 4.57, color);
        B(x, 0, y - 1.31, 4.46, 1.85, 4.66, navy, "glass");
        B(x, 0, y - 0.18, 4.81, 0.34, 4.82, ice);
        B(x, 0, y - 3.83, 3.42, 0.39, 3.56, color, "lit");
      }
    }
  }
  B(0, 0, 53, 10, 10, 13, red, "metal", k.wheel);
  B(0, 7, 53, 8, 8, 3, ice, "lit", ball);
  for (const s of both) for (let f = 0; f < 5; f++) tree(k, 72 * s + 3 * f, 26, 6 + (f % 3));
}

function tokyoBeach(r, k) {
  const { B, sign, beam } = k;
  B(0, -81, -4.3, 385, 7, 139, grey);
  televisionCenter(k, 0);
  sign(0, -32, 17, 35, 4.88, "お台場テレビ局", navy, ice, 0);
  for (const side of both) {
    for (let j = 0; j < 7; j++) {
      const d = side * (77 + j * 14);
      B(d, -41, 8.75, 14.2, 19.6, 30, "#708aa1", "city");
      B(d, -26.1, 7.2, 14.22, 1.36, 0.99, ice);
      B(d, -26, 14, 14.2, 0.37, 1.31, r.accent, "lit");
      B(d, -26.3, 9.2, 0.41, 19.37, 0.68, navy);
    }
  }
  // Timber boardwalk and a set-back sandy foreshore.
  B(0, 53, -4.82, 352, 8, 62, "#cbbfa0");
  for (let x = -159; x < 162; x += 6) {
    B(x, 32, -0.59, 5.91, 0.39, 14, "#90705a");
    B(x, 39, 0.04, 0.17, 1.37, 0.17, navy);
    B(x, 39, 0.68, 6.1, 0.09, 0.1, ice);
    if (x % 18 === 3) {
      B(x, 45, 2, 0.26, 6, 0.26, grey);
      B(x, 45, 5, 0.68, 0.76, 0.72, ice, "lit", k.ball);
    }
  }
  for (let j = 0; j < 5; j++) {
    const x = -152 + j * 72,
      z = 102 + (j % 2) * 33;
    B(x, z, -5.65, 18, 1.61, 5, ice);
    B(x, z, -4.26, 11, 1.56, 4, blue, "glass");
    B(x, z, 1, 0.24, 14, 0.23, ice);
    for (let i = 0; i < 10; i++)
      beam([x + 1, z, -3.6 + i * 1.13], [x + 9 - i * 0.79, z, -3.6 + i * 1.13], 1.22, i < 2 ? red : ice);
  }
  ferris(k, r);
  arch(k, r.length * 0.246, 105, 22, "#bce3ed");
  const wharf = site(k, r.length * 0.756, -42);
  wharf.B(0, 0, -5, 181, 8, 54, grey);
  for (let i = -6; i <= 6; i++) {
    wharf.B(i * 12, 0, 5.2, 11.9, 12.3, 38, "#d6dce1");
    wharf.B(i * 12, 19.4, 6.6, 9.9, 6.9, 0.25, blue, "glass");
    wharf.B(i * 12, 19.5, 10.4, 12, 0.69, 0.51, r.accent, "lit");
  }
}

function liner(k) {
  // Clip the bow and stern to the ship's cross-sections.
  const { B, beam, pole, sign } = k;
  const sections = [
    [-96, 1],
    [-83, 8],
    [-54, 15],
    [59, 15],
    [82, 11],
    [96, 0.3],
  ];
  const vertices = [],
    indices = [];
  for (const [i, [x, b]] of sections.entries()) {
    vertices.push(x, 6, -b, x, 6, b, x, -7, b * 0.72, x, -7, -b * 0.72);
    if (!i) continue;
    for (let j = 0; j < 4; j++) {
      const a = 4 * i + j,
        c = i * 4 + ((j + 1) % 4);
      indices.push(a - 4, c - 4, c, a - 4, c, a);
    }
  }
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  k.mats.hull = new T.MeshStandardMaterial({ metalness: 0.5, roughness: 0.31, side: T.DoubleSide });
  B(0, 0, 0, 1, 1, 1, navy, "hull", hull);
  for (let i = 0; i < 6; i++) {
    const w = 151 - i * 10.5,
      y = 7 + 3.45 * i;
    B(-4, 0, y, w, 3.47, 25.2, ice);
    B(-4, 0, y + 1.41, w + 2, 0.6, 26.64, ice);
    for (const side of both) {
      B(-4, side * 12.8, y, w - 4, 1.99, 0.18, navy, "glass");
      for (let j = -w / 2 + 3; j < w / 2 - 3; j += 3.9) B(j - 4, 13 * side, y, 0.34, 2, 0.2, ice);
      B(-4, 13 * side, y + 1.3, w - 0.5, 0.12, 0.2, warm, "lit");
    }
  }
  for (let j = -5; j <= 5; j++) {
    B(j * 12, 13.46, 9.91, 8.65, 2.94, 3.68, "#ff6023", "base", k.ball);
    B(j * 12, 13.46, 11.16, 7.18, 0.46, 3.22, ice);
  }
  B(18, 0, 28, 14, 10, 12, red, "base", pole);
  B(18, 0, 33, 14.1, 2.54, 12.2, navy, "base", pole);
  B(-30, 0, 31, 0.41, 13, 0.41, ice);
  beam([-39, 0, 26], [-30, 0, 37], 0.25, ice);
  for (const j of both) B(-14, 6 * j, 27, 5.86, 5.86, 5.86, ice, "base", k.ball);
  sign(0, 15.26, 2.87, 35, 4.68, "HARUMI   CRUISES", navy, warm, 0);
}
function harumi(r, k) {
  const { B, beam, sign } = k,
    L = r.length;
  B(0, -37, -4.4, 383, 7.21, 59, grey);
  B(0, -65, -1.32, 382, 1.83, 1.77, ice);
  for (let i = -15; i <= 15; i++) {
    B(i * 12, -64, -0.27, 0.76, 1.43, 0.89, navy);
    B(i * 12, -64, 0.38, 1.32, 0.44, 1.35, amber);
    B(i * 12, -31, -0.69, 11.45, 0.21, 16, ice, "apron");
  }
  liner(site(k, -9, -86));
  // Pier terminal with a triangulated canopy and a glass observation deck.
  for (const side of both) {
    const a = side * 126;
    B(a, -42, 7.81, 58, 17.46, 29, blue, "glass");
    for (let j = 0; j < 7; j++) {
      B(a + j * 8 - 24, -26.84, 7.6, 0.58, 17.44, 0.61, ice);
      beam([a + j * 8 - 28, -28, 16], [a + j * 8 - 24, -42, 26], 0.81, ice);
      beam([a + j * 8 - 24, -42, 26], [a + j * 8 - 20, -56, 16], 0.81, ice);
    }
    B(a, -42, 16, 62, 1, 34, ice);
    sign(a, -26, 11, 33, 5, "晴海埠頭", navy, warm, 0);
  }
  const t = site(k, L / 2, 0);
  t.B(0, 0, -4, 425, 6.62, 233, grey);
  for (const side of both) {
    for (const [x, h, b, off] of [
      [-133, 104, 41, 68],
      [-58, 153, 49, 48],
      [20, 184, 50, 47],
      [97, 121, 44, 58],
      [162, 73, 41, 84],
    ]) {
      tower(t, x, side * off, b, h + (side < 0 ? 0 : 11), b, true);
      t.B(x, side * (off - b / 2 - 2), 8, b, 17, 5, navy, "glass");
    }
    for (let j = -7; j <= 7; j++) {
      const x = j * 22;
      t.B(x, side * 18, 4, 0.26, 10, 0.26, navy);
      t.B(x, side * 18, 9, 0.52, 0.69, 0.66, warm, "lit");
      tree(t, x + 8, side * 19, 6.3);
    }
  }
  for (const [x, h] of [
    [-58, 42],
    [20, 29],
    [20, 97],
  ]) {
    t.B(x, 0, h, 18, 8.41, 59, blue, "glass");
    for (const s of both) {
      t.B(x, 0, h + s * 4.26, 19.37, 0.65, 61, ice);
      t.B(x + 9.6 * s, 0, h - 4.32, 0.41, 0.33, 60, amber, "lit");
    }
    t.truss(x - 9.35, -26, 26, h - 3.8, 7.62, 14, t.steel, 0.47);
    t.truss(x + 9.35, -26, 26, h - 3.8, 7.62, 14, t.steel, 0.47);
  }
  t.sign(9.7, 0, 29, 31, 5.68, "勝どき   TOWERS", navy, warm);
  arch(k, L * 0.24, 156, 31, "#b43f2e");
  arch(k, L * 0.743, 134, 26, "#477d89");
}

export function buildCircuit(route, ctx) {
  const { length: L, id } = route;
  const k = { ...ctx, ...bayKit(ctx, -6.5, ["#f5ffff", "#ffd4bd", "#eefffe", "#c3c8ed"][id - 5]) };
  railWorks(route, k);
  districts(route, k);
  if (id === 5) tokyoBeach(route, k);
  if (id === 6) harumi(route, k);
  if (id === 7) toyosu(route, k);
  if (id === 8) ariake(route, k);
  return {
    draw(t, pos, d, overhead) {
      k.draw(t, pos, id === 7 && Math.abs(wrap(d, L) - L / 2) < 159, overhead);
    },
  };
}

// Repeated market stalls, blue fish tubs, tuna on ice and battery turret trucks.
function marketHall(r, root) {
  const k = site(root, r.length / 2, 0);
  const { B, beam, sign, pole, ball, wheel, lid, glow } = k;
  const colors = ["#118b94", "#1e67ac", "#199069", "#fab337"];
  const fish = new T.SphereGeometry(0.5, 9, 6);
  const fin = new T.ConeGeometry(0.5, 1, 4).rotateZ(-pi / 2);
  B(0, 0, -4.28, 383, 7.27, 187, grey);
  B(0, 0, 21.9, 323, 1.28, 148, "#84989e", lid);
  for (const s of both) {
    B(0, s * 43, 9.52, 320, 20.29, 1.61, blue);
    B(0, s * 58, 6, 318, 13.3, 29, ice);
    B(0, s * 72, 4.82, 318, 11, 1.84, "#6d94ad", "city");
    B(0, s * 29, -0.35, 317, 0.58, 39.91, "#7a9995");
    B(0, s * 9.5, -0.09, 316, 0.08, 0.19, amber);
    B(0, s * 17, -0.03, 316, 0.09, 0.16, ice);
    B(0, s * 41, 14.9, 320, 5.6, 0.69, "#a5daec", glow);
    for (let i = -9; i <= 9; i++) {
      const d = i * 16;
      B(d, s * 23, 0.44, 13.88, 0.89, 10.6, "#a9c8be");
      B(d, s * 23, 6.37, 14.1, 0.51, 11.71, colors[(i + 12) % 4]);
      B(d, s * 22, 4.4, 12.8, 4.42, 0.53, "#a0b4c5");
      B(d, s * 20, 5.93, 11, 0.16, 1.32, ice, glow);
      B(d, s * 26, 8.56, 0.69, 18.1, 0.6, grey);
      B(d, s * 19, 7.47, 13.8, 1.64, 0.3, ice);
      sign(
        d,
        s * 18.71,
        7.38,
        9.42,
        1.48,
        ["仲卸　鮮魚", "豊洲水産", "まぐろ　競り場", "活魚　鮮魚"][(i + 12) % 4],
        "#0c493f",
        "#fff",
        s < 0 ? 0 : pi,
      );
      for (let j = -2; j <= 2; j++) {
        const x = d + j * 2.49;
        B(x, s * 19.03, 1.35, 2.34, 1.21, 2.5, colors[(j + 2) % 4]);
        B(x, s * 19.03, 1.96, 2.22, 0.19, 2.36, "#e4f6f7");
        for (let h = 0; h < 2; h++) {
          const b = s * (18.46 + h);
          B(x, b, 2.29, 1.65, 0.62, 0.58, "#7695a9", "metal", fish);
          B(x - 0.86, b, 2.29, 0.41, 0.51, 0.13, blue, "base", fin);
          B(x + 0.58, b, 2.42, 0.071, 0.1, 0.52, navy, "base", ball);
        }
      }
      if ((i + 10) % 3 === 0) {
        B(d - 5, s * 13.1, 0.56, 4.96, 0.68, 1.86, "#f69c26");
        B(d - 3, s * 13.1, 1.46, 1.89, 2.4, 1.89, "#e8841e", "base", pole);
        B(d - 3, s * 13.1, 2.68, 1.29, 0.33, 1.29, navy, "base", pole);
        for (const a of both)
          for (const b of both)
            B(d - 5 + a * 1.86, s * 13.1 + b * 0.79, 0.33, 0.76, 0.76, 0.33, navy, "base", wheel);
        for (let h = 0; h < 3; h++)
          B(d - 5.8, s * 13.1, 1.14 + 0.44 * h, 2.24, 0.38, 1.66, h === 1 ? ice : blue);
      }
    }
    for (let j = -8; j <= 8; j++) {
      B(j * 18, 42 * s, 10, 0.82, 22, 1.76, ice);
      for (let n = 0; n < 3; n++) B(j * 18, 36 * s, 2.2 + n * 3.3, 17.94, 0.43, 9.1, amber);
    }
  }
  for (let i = -10; i <= 10; i++) {
    const d = i * 16;
    k.truss(d, -42, 42, 16.9, 3.81, 36, lid, 0.2, ice);
    for (let j = -4; j <= 4; j++) {
      B(d, j * 9, 16.41, 11, 0.22, 1.58, "#aee9ec", glow);
      B(d, j * 9, 20.59, 16.06, 0.48, 0.48, navy, lid);
    }
    for (const s of both) {
      B(d, s * 15.71, 9.76, 0.65, 20.22, 0.59, ice);
      B(d, s * 15.71, 3.48, 0.69, 0.99, 0.63, amber);
      beam([d, s * 15.71, 11.19], [d, s * 7.21, 17.8], 0.43, grey, lid);
    }
    if (i % 5 === 0 && Math.abs(i) < 9) {
      sign(d - 0.47, 0, 11.52, 16, 2.84, "水産卸売場　↑", "#07584b", ice);
      B(d, 0, 14.65, 0.36, 0.27, 33, grey, lid);
      for (const s of both) B(d, s * 7.43, 13.88, 0.17, 2.6, 0.17, grey, lid);
    }
  }
  for (const s of both) {
    const x = 161 * s;
    B(x, 0, 17.06, 2.1, 10.41, 147, "#b8d4d1", lid);
    B(x, 0, 11, 2.14, 1.8, 148, "#167c70", lid);
    sign(x + 1.21 * s, 0, 17.3, 41, 6.94, "豊洲市場　TOYOSU", "#07584b", "#fafafa", (-s * pi) / 2);
    for (let j = 0; j < 4; j++)
      for (const b of both) {
        B(x, b * (24 + j * 14), 4.72, 1.9, 10.72, 13.3, "#718686");
        for (let a = 0; a < 9; a++) B(x + s, b * (24 + j * 14), a + 0.53, 0.24, 0.18, 12.1, ice);
        B(x, b * (17 + j * 14), 4.61, 2.24, 11.1, 1.42, ice);
      }
  }
}

function toyosu(r, k) {
  const { B, beam, sign, box, steel } = k;
  B(0, -73, -4.1, 428, 6.89, 129, grey);
  // Promenade shops with a glazed central atrium and twin dockyard cranes.
  const shops = ["BAY BOOKS", "CINEMA", "FOOD HALL", "STUDIO", "CAFE"];
  const stripe = ["#27cfc0", "#ff6550", "#fbb43c", "#68a6ff", "#dd6dbe"];
  for (const side of both) {
    for (let i = 0; i < 9; i++) {
      const x = side * (28 + 16 * i);
      const z = -63 - (i - 4) ** 2 * 0.62;
      B(x, z, 15, 16.23, 31.8, 53, "#d1c7b6");
      B(x, z, 31, 16.7, 1.6, 54.3, ice);
      for (let f = 0; f < 3; f++) {
        const y = f * 8.7 + 4;
        B(x, z + 26.68, y, 15.2, 7.27, 0.6, "#477490", "glass");
        for (let m = -3; m <= 3; m++) B(x + 2.33 * m, z + 27.11, y, 0.149, 7.31, 0.22, ice);
        B(x, z + 28.8, y + 3.97, 16.48, 0.79, 6.95, ice);
        B(x, z + 32.27, y + 3.97, 16.22, 0.29, 0.21, stripe[(i + f) % 5], "lit");
        if (f === 0 || f === 2)
          sign(x, z + 27.67, y + 0.8, 13.66, 2.33, shops[(i + f) % 5], navy, ice, 0);
      }
      B(x, z + 32, 26.36, 1.21, 9.48, 1.3, stripe[i % 5]);
      B(x + 5, z + 32, 26.36, 1.21, 9.48, 1.3, stripe[(i + 1) % 5]);
    }
    const x = side * 99,
      z = -102;
    for (const s of both) beam([x + 12 * s, z, 0], [x + 2 * s, z, 56], 2.64, "#e05233", steel);
    B(x, z, 57, 6, 8, 6, red);
    beam([x - 25 * side, z, 48], [x + 23 * side, z, 73], 2.42, red);
    beam([x - 26 * side, z, 48], [x + 15 * side, z, 70], 0.68, ice);
    beam([x + 23 * side, z, 73], [x + 23 * side, z, 35], 0.25, navy);
  }
  B(0, -57, 17, 41, 36, 41, "#437b99", "glass");
  for (let x = -20; x <= 20; x += 4) B(x, -35.85, 17, 0.37, 36, 0.62, ice);
  for (let y = 2; y <= 35; y += 4.07) B(0, -35.53, y, 41, 0.39, 0.59, ice);
  for (let j = -7; j <= 7; j++) beam([j * 3, -35, 34], [j * 3, -27, 23], 0.31, ice);
  sign(0, -34, 22, 39, 6, "TOYOSU   MALL", navy, r.accent, 0);
  sign(0, -33.5, 13.7, 24, 4, "豊洲駅前", navy, ice, 0);
  for (let j = -8; j <= 8; j++) {
    B(j * 16, -28, 5, 0.21, 11, 0.21, grey);
    B(j * 16, -28, 10.51, 1.01, 1.12, 1.01, warm, "lit", k.ball);
  }
  // A public green and the canal behind the rail embankment.
  B(0, 59, -4.39, 447, 6.8, 87, "#578978");
  for (let j = 0; j < 23; j++) tree(k, j * 18 - 194, 74 + 10 * Math.cos(j), 5.5 + (j % 4));
  arch(k, r.length * 0.243, 138, 26, ice);
  marketHall(r, k);
}

function ariake(r, k) {
  const { B, beam, pole, sign, steel } = k;
  const h = r.length / 2;
  B(0, -95, -4.4, 455, 6.97, 185, "#477d60");
  B(0, 75, -4.46, 442, 6.92, 108, "#4e866b");
  // Curving lawns, plaza paths, helipad, emergency operations pavilion.
  for (const s of both) {
    B(94 * s, -93, -0.82, 7, 0.14, 152, "#c9c7b8");
    B(0, -93 + 42 * s, -0.83, 384, 0.14, 7, "#b3b5b3");
    for (let j = -10; j <= 10; j++) {
      tree(k, j * 18, -101 + 47 * s + 3 * Math.cos(j), 4.7 + ((j + 10) % 5));
      tree(k, j * 18, 93 + s * 8, 7.1 + ((j + 10) % 4));
      B(j * 18, -93 + s * 42, 1.54, 0.17, 4.86, 0.17, grey);
      B(j * 18, -93 + s * 42, 4, 0.74, 0.67, 0.74, warm, "lit", k.ball);
    }
  }
  const disc = new T.CylinderGeometry(0.5, 0.5, 1, 64);
  B(0, -86, -0.75, 57, 0.2, 57, "#345c57", "base", disc);
  B(0, -86, -0.59, 49, 0.094, 49, ice, "base", disc);
  B(0, -86, -0.5, 46, 0.1, 46, "#345c57", "base", disc);
  for (const s of both) B(s * 7, -86, -0.38, 3.76, 0.12, 26, amber);
  B(0, -86, -0.38, 16, 0.11, 3.71, amber);
  for (let j = 0; j < 20; j++)
    B(
      Math.cos((j * pi) / 10) * 29,
      -86 + Math.sin((j * pi) / 10) * 29,
      -0.34,
      0.81,
      0.56,
      0.81,
      r.accent,
      "lit",
      k.ball,
    );
  B(0, -156, 11.65, 151, 25, 43, "#668996", "city");
  for (let j = -6; j <= 6; j++) {
    B(12 * j, -132, 12, 0.62, 26, 1.13, ice);
    beam([j * 12 - 6, -131, 4], [j * 12 + 6, -131, 21], 0.59, ice);
  }
  B(0, -152, 25.13, 166, 2.31, 56, ice, steel);
  B(0, -123, 23.91, 163, 0.31, 1.32, r.accent, "lit");
  sign(0, -129, 17.5, 69, 8, "防災公園   ARIAKE", navy, ice, 0);
  sign(0, -128, 6.4, 45, 4.46, "防災体験学習施設", navy, r.accent, 0);
  for (const s of both) {
    B(s * 88, -120, 21, 0.81, 45, 0.87, ice, steel);
    B(s * 88, -120, 44, 0.94, 1.28, 0.94, red, "lit", k.ball);
    for (let i = 0; i < 4; i++) B(s * 88, -120, 27 + i * 3, 4.3, 0.43, 4.3, grey, "base", pole);
    B(s * 50, -29, 4.7, 0.29, 11, 0.3, ice);
    B(s * 50 + 3, -29, 7.16, 6, 3, 0.15, r.accent);
  }
  // The curve goes around the outside of the exhibition centre. Unlike the G1
  // alignment the two tracks never enter the entrance lobby.
  B(h, 157, -5.11, 482, 8.07, 301, "#7b94a0");
  conferenceCenter(site(k, h, 152, pi / 2), 0);
  sign(h, 34, 5.78, 52, 7.08, "東京ビッグサイト", navy, ice, pi);
  for (let i = -9; i <= 9; i++) {
    const x = h + 21 * i;
    B(x, 22.5, 2.02, 0.24, 6.1, 0.25, navy);
    B(x, 22.5, 5.31, 0.95, 0.84, 1, r.accent, "lit", k.ball);
    if (Math.abs(i) > 1) tree(k, x, 32, 6.1);
  }
  for (let i = -4; i <= 4; i++) {
    B(h + 38 * i, 270, 11, 37, 26, 66, grey);
    B(h + 38 * i, 270, 25, 36, 0.89, 68, ice);
  }
  arch(k, r.length * 0.205, 116, 19, "#b5cbd4");
}
