import * as T from "three";
import {
  FINISH,
  heading,
  rinkaiTurn,
  rinkaiTracks,
  platforms,
  stationNames,
  enclosed,
  yard,
} from "./rinkai.js";

const V = (...v) => new T.Vector3(...v);
const pi = Math.PI,
  sides = [-1, 1];
const ice = "#dde9f4",
  ink = "#162533",
  zinc = "#788fa5",
  slate = "#395066",
  teal = "#2edaff",
  gold = "#ffbf45",
  milk = "#fff9db",
  red = "#ec3441";
const ramp = (a, b, t) => a + (b - a) * t;

// An arc-length table avoids speed changes and snapping at the ends of curves.
export function bayPath() {
  const x = new Float64Array(5402),
    z = new Float64Array(5402);
  for (let i = 1; i < x.length; i++) {
    const a = heading(i - 500.5);
    x[i] = x[i - 1] + Math.cos(a);
    z[i] = z[i - 1] + Math.sin(a);
  }
  return (d, l, y) => {
    const i = Math.min(5400, Math.max(0, Math.floor(d + 500)));
    const t = d + 500 - i,
      theta = heading(d),
      turn = rinkaiTurn(d);
    const curvature = turn ? heading(d + 0.5) - heading(d - 0.5) : 0;
    return {
      pos: V(
        ramp(x[i], x[i + 1], t) - Math.sin(theta) * l * 4.6,
        y,
        ramp(z[i], z[i + 1], t) + Math.cos(theta) * l * 4.6,
      ),
      theta,
      turn,
      curvature,
      bank: curvature * 12,
    };
  };
}

// Wide cuts frame the landmarks. Keep manual chase and broadcast rigs under
// the roofs, and let the dedicated overhead rig look through the cutaway.
export function bayCamera(path, x, mode, pos, target, aspect) {
  const d = x.d,
    l = x.lane,
    portrait = aspect < 0.86,
    k = portrait ? 1.56 : 1;
  const shot = (a, b, h, c, e, f) => ({
    pos: path(a, b / 4.6, h).pos,
    target: path(c, e / 4.6, f).pos,
  });
  if (mode === 6) return shot(FINISH + 4, -26, 6.2, FINISH - 10, 0, 2.3);
  if (mode === 4)
    return shot(d - 35, l * 4.6, portrait ? 63 : 46, d - 13, 0, 0);
  if (mode === 5) return { pos, target };
  if (mode === 2) return shot(d - 66, l * 4.6, 6.31, d - 19, l * 4.6, 2);
  if (mode === 3)
    return shot(
      d + 32 - (d % 42),
      l * 4.6 + (l < 0 ? 4.8 : -4.8),
      4.7,
      d - 6,
      l * 4.6,
      2,
    );
  if (mode === 1) return { pos, target };
  if (d < 56)
    return shot(d + 22 * k, 15 * k, 8.6, d - 5, portrait ? -2 : -6, 2.7);
  if (d < 335) return shot(d + 15, 6.2, 3.8, d - 7, l * 4.6, 2.1);
  if (d < 710)
    return portrait
      ? shot(d - 107, -25, 26, d + 18, -1, 13)
      : shot(d - 107, -47, 31, d + 43, 0, 15);
  if (d < 935) return shot(d - 63, 4, 6.3, d + 50, 0, 10);
  if (d < 1280) return shot(d + 37, -82 * k, 28, d - 30, 0, 8);
  if (d < 1540) return shot(d + 24, 3.9, 3.7, d - 7, 0, 2.7);
  if (d < 1740) return shot(d + 55, 32, 20, d - 51, 0, 14);
  if (d < 1990) return shot(d - 109 * k, 47, 22, d + 34, -29, 28);
  if (d < 2185) return shot(d + 91 * k, 37 * k, 21, d - 21, -22, 29);
  if (d < 2410) return shot(d + 13, 6.4, 4.4, d - 7, l * 4.6, 2.1);
  if (d < 2655) return shot(d - 89, portrait ? 4 : 12, 12, d + 22, 0, 7);
  if (d < 2880) return shot(d - 65, l * 3.2, 6.22, d + 15, 0, 3.6);
  if (d < 3000) return shot(d + 16, -5.7, 3.4, d - 6, l * 4.6, 2.2);
  if (d < 3220)
    return shot(d - 112 * k, portrait ? -9 : -29, 25, d + 68, 0, 24);
  if (d < 3460) return shot(d - 66, l * 2.7, 6.15, d + 20, 0, 4.2);
  if (d < 3640) return shot(d + 16, -6.3, 3.4, d - 6, l * 4.6, 2.2);
  if (d < 3940) return shot(d - 61, l * 3, 6.3, d + 30, 0, 4);
  if (d < 4150) return shot(d + 36, -5, 6, d - 17, 0, 3);
  if (d < 4480)
    return shot(d - 79, portrait ? l * 2 : 0, 10.42, d + 25, l * 3.6, 4.7);
  if (d < 4550) return shot(d + 24, l * 4.6 + 4, 5, d - 13, l * 4.6, 2);
  return portrait
    ? shot(FINISH + 35, -16, 8, FINISH - 7, l * 3.8, 3.7)
    : shot(FINISH + 29, -21, 9.3, FINISH - 12, l * 2.4, 3.3);
}

// The water is in world space. Two wind bands perturb the reflected sky and
// a narrow sun glint, with a distance fade into the winter haze.
function sea(scene, mats, path, waterLevel, tint) {
  mats.bayWater = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, tint: { value: new T.Color(tint) } },
    vertexShader:
      "varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
    fragmentShader: [
      "uniform float clock; uniform vec3 tint; varying vec3 p;",
      "float waves(vec2 a){return sin(a.x*1.75+a.y+clock*1.5)+.57*sin(4.3*a.y-.67*a.x-clock*1.9)+.4*sin(7.2*a.y+2.*a.x+clock);}",
      "void main(){ vec2 uv=p.xz*.68;uv+=vec2(sin(.74*uv.y+sin(.37*uv.x)),cos(.62*uv.x+sin(uv.y)))*1.7;vec3 v=normalize(cameraPosition-p);",
      "vec3 n=normalize(vec3(.052*waves(uv),1.,.083*waves(uv.yx*.85)));",
      "vec3 r=reflect(-v,n);float f=pow(1.-clamp(dot(v,n),0.,1.),3.);",
      "vec3 c=mix(vec3(.018,.123,.20),vec3(.36,.58,.76),f);",
      "c+=vec3(1.,.91,.7)*1.7*pow(max(dot(r,normalize(vec3(.9,.22,.5))),0.),100.);",
      "float z=length(cameraPosition-p);gl_FragColor=vec4(mix(c,vec3(.34,.51,.7),smoothstep(320.,910.,z))*tint,1.);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const sea = new T.Mesh(new T.PlaneGeometry(3700, 3300), mats.bayWater);
  sea.rotation.x = -pi / 2;
  sea.position.copy(path(1100, 0, waterLevel).pos);
  scene.add(sea);
}

export function bayKit(
  { scene, path, put, part, mats, box, tex, label },
  waterLevel = -25,
  tint = "#ffffff",
) {
  // All civil dimensions below are metres in (chainage, transverse offset, height).
  const B = (d, z, y, w, h, b, col = ice, m = "base", geo = box, a = 0) =>
    put(d, z / 4.6, y, [w, h, b], col, m, geo, a);
  const point = (d, z, y) => path(d, z / 4.6, y).pos;
  const up = V(0, 1, 0),
    q = new T.Quaternion();
  function beam(a, b, size, col = ice, mat = "base", geo = box) {
    const u = point(...a),
      v = point(...b),
      dir = v.clone().sub(u),
      mid = u.lerp(v, 0.5);
    const scale = V(size, dir.length() + 0.01, size);
    const it = part(null, mid.toArray(), scale.toArray(), col, mat, geo);
    it.m.compose(mid, q.setFromUnitVectors(up, dir.normalize()), scale);
  }
  const tags = new Map();
  function sign(
    d,
    z,
    y,
    w,
    h,
    str,
    bg = "#0b283e",
    fg = "#fff",
    angle = pi / 2,
  ) {
    if (!tags.has(str)) tags.set(str, label(str, bg, fg));
    B(d, z, y, w, h, 0.12, ice, tags.get(str), box, angle);
  }
  function truss(d, z1, z2, y, h, count, mat = "base", size = 0.18, col = ice) {
    for (const j of [0, h])
      beam([d, z1, y + j], [d, z2, y + j], size * 1.4, col, mat);
    for (let i = 0; i < count; i++)
      beam(
        [d, ramp(z1, z2, i / count), y + (i % 2) * h],
        [d, ramp(z1, z2, (i + 1) / count), y + (1 - (i % 2)) * h],
        size,
        col,
        mat,
      );
  }
  const lid = "bayRoof",
    glow = "bayLamps",
    steel = "baySteel";
  mats[steel] = new T.MeshStandardMaterial({
    metalness: 0.38,
    roughness: 0.43,
  });
  mats[lid] = mats[steel].clone();
  mats[glow] = mats.lit.clone();
  mats.bayGlazing = new T.MeshStandardMaterial({
    color: 0x82c6ee,
    metalness: 0.44,
    roughness: 0.18,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  sea(scene, mats, path, waterLevel, tint);
  let seed = 73;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const snowGeo = new T.BufferGeometry();
  const flakes = new Float32Array(960 * 3);
  for (let i = 0; i < flakes.length; i++) flakes[i] = random() * 64 - 32;
  snowGeo.setAttribute("position", new T.BufferAttribute(flakes, 3));
  mats.baySnow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: [
      "uniform float clock;varying float fade;",
      "void main(){vec3 p=position;",
      "p.y=mod(p.y-clock*(1.5+fract(p.x)),52.)-26.;",
      "p.x+=sin(clock*.94+p.z)*.62; p.z+=sin(clock*.87+p.x)*.4;",
      "vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;",
      "gl_PointSize=clamp(49./-v.z,1.72,6.);fade=.85*(1.-smoothstep(14.,36.,-v.z));}",
    ].join("\n"),
    fragmentShader:
      "varying float fade;void main(){gl_FragColor=vec4(1.9,2.,2.2,fade*(1.-smoothstep(.23,.5,length(gl_PointCoord-.5))));}",
  });
  const snow = new T.Points(snowGeo, mats.baySnow);
  snow.frustumCulled = false;
  scene.add(snow);

  const paving = tex(256, 256, (g) => {
    g.fillStyle = "#566978";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 2; i++) {
        g.fillStyle = ["#a0b2bf", "#9aaabc", "#91a2ae"][(i + j) % 3];
        g.fillRect(i * 128 + 1, j * 32 + 1, 126, 31);
      }
  });
  paving.repeat.set(1, 1);
  mats.apron = new T.MeshStandardMaterial({
    map: paving,
    roughness: 0.48,
    metalness: 0.22,
  });
  return {
    B,
    sign,
    beam,
    truss,
    lid,
    glow,
    steel,
    random,
    draw(time, pos, inside, overhead) {
      mats[lid].visible =
        mats[glow].visible =
        mats.bayGlazing.visible =
          !overhead;
      snow.visible = !inside;
      snow.position.copy(pos);
      mats.baySnow.uniforms.clock.value = time;
      mats.bayWater.uniforms.clock.value = time;
    },
  };
}

export function televisionCenter({ B, sign, pole, steel }, tv) {
  // Odaiba television complex. Two separated blue-glass volumes, a suspended
  // silver observation globe and a rectangular service lattice around it.
  B(tv, -66, 9, 150, 21, 67, "#879bb4", "city");
  for (const s of sides) {
    B(tv + s * 54, -68, 50, 27, 98, 38, "#92bbd6", "city");
    B(tv + s * 54, -68, 100, 27, 1.46, 38, ice);
    B(tv + s * 54, -47, 49, 7.1, 101, 7.1, ice, steel);
    for (let i = 0; i < 8; i++)
      B(tv + s * 54, -70, 22 + i * 10, 28, 1.9, 39, ice, steel);
    for (let j = 0; j < 5; j++)
      B(tv + s * 54 - 11 + j * 5.5, -48.4, 52, 0.41, 92, 0.8, ice);
  }
  B(tv, -81, 45, 87, 48, 12, "#86b4d7", "city");
  for (const z of [-72, -49]) {
    for (let j = -4; j <= 4; j++) {
      if (z === -49 && Math.abs(j) <= 1) continue;
      B(tv + j * 15, z, 59, 2, 85, 1.9, ice, steel);
      B(tv + j * 15, z, 97, 2.1, 1.1, 2.1, milk, "lit");
    }
    for (const y of [26, 38, 50, 80, 94]) {
      B(tv, z, y, 144, 1.64, 1.85, ice, steel);
      for (let j = -4; j <= 4; j++)
        B(tv + j * 15, z + 4, y, 1.6, 1.68, 10, ice);
    }
  }
  for (const [y, start, end] of [
    [42, -64, 41],
    [61, 15, 61],
    [78, -63, 61],
  ]) {
    B(tv + (start + end) / 2, -61, y, end - start, 6.32, 9, "#517aa0", "glass");
    B(tv + (start + end) / 2, -61, y - 3.3, end - start, 0.57, 9.4, ice);
  }
  const orb = new T.SphereGeometry(0.5, 56, 36);
  const ring = new T.TorusGeometry(0.5, 0.005, 6, 72).rotateX(pi / 2);
  B(tv, -38, 63, 32, 32, 32, "#e2e9ee", "metal", orb);
  for (let i = -6; i <= 6; i++) {
    const y = i * 2.35,
      r = 2 * Math.sqrt(16 ** 2 - y ** 2);
    B(tv, -38, 63 + y, r, 28, r, slate, "base", ring);
  }
  B(tv, -38, 63, 32.31, 3.8, 32.31, "#234766", "glass", pole);
  for (const y of [-2, 2])
    B(tv, -38, 63 + y, 32.1, 0.22, 32.1, teal, "lit", pole);
  for (let i = -5; i <= 5; i++)
    B(tv + i * 12, -40, 16, 1.26, 34, 1.26, ice, steel);
  sign(tv, -36, 25, 43, 6.8, "ODAIBA   /   TV", ink, milk, 0);
  for (let j = 0; j < 3; j++) {
    B(tv - 52 + j * 13, -71, 110, 1, 30, 1, ice);
    for (let k = 0; k < 3; k++)
      B(tv - 52 + j * 13, -71, 104 + 8 * k, 1.14, 4, 1.14, red);
  }
}

export function conferenceCenter(
  { B, beam, truss, sign, lid, glow, steel, ball },
  base,
) {
  // Conference Tower: four inverted square frusta, offset cladding panels,
  // slit windows, illuminated soffits, cantilever piers and a central galleria.
  const pyramid = new T.CylinderGeometry(
    Math.SQRT1_2,
    0.3,
    1,
    4,
    1,
    false,
    pi / 4,
  );
  for (const a of sides)
    for (const s of sides) {
      const d = base + 46 * a,
        z = 46 * s;
      B(d, z, 16, 22, 36, 23, ice, steel);
      for (const dx of sides)
        for (const dz of sides) {
          B(d + dx * 12, z + dz * 12, 15, 4.6, 36, 4.6, ice, steel);
          beam(
            [d + dx * 12, z + dz * 12, 16],
            [d + dx * 19, z + dz * 19, 34],
            2.33,
            zinc,
            steel,
          );
        }
      B(d, z, 55, 86, 42, 86, "#bac9d5", lid, pyramid);
      B(d, z, 34, 37, 0.69, 37, slate, lid);
      for (let j = 0; j < 17; j++) {
        const size = 37 + (49 * j) / 16,
          h = 34 + (j * 42) / 16;
        const window = j === 5 || j === 12;
        B(
          d,
          z,
          h,
          size + 0.65,
          window ? 1.65 : 0.22,
          size + 0.65,
          window ? ink : zinc,
          lid,
        );
      }
      for (let j = -4; j <= 4; j++)
        for (const side of sides) {
          const t = j / 4;
          beam(
            [d + side * 18.65, z + t * 18.51, 34],
            [d + side * 43.16, z + t * 43.1, 76],
            0.23,
            ice,
            lid,
          );
          beam(
            [d + t * 18.51, z + side * 18.65, 34],
            [d + t * 43.1, z + side * 43.16, 76],
            0.23,
            ice,
            lid,
          );
        }
      B(d, z, 76.4, 88, 1.02, 88, ice, lid);
      B(d, z, 78, 75, 2, 74, slate, lid);
      B(d, z, 33.2, 33, 0.72, 33, milk, glow);
      for (const j of sides)
        B(d + 43 * j, z, 77, 0.64, 0.62, 0.64, red, glow, ball);
    }
  B(base, 0, 41, 114, 19, 87, "#54809b", lid);
  for (const s of sides) {
    B(base, 49 * s, 8, 218, 18, 52, "#678ea5", "glass");
    for (let i = -10; i <= 10; i++)
      B(base + 10 * i, 22 * s, 9, 0.69, 19, 0.74, ice, steel);
    B(base, 18 * s, 18.7, 221, 0.7, 12, ice, lid);
  }
  for (let n = -11; n <= 11; n++) {
    const d = base + n * 10;
    truss(d, -24, 24, 16, 2, 24, lid, 0.22);
    B(d, 0, 18.33, 9.5, 0.18, 44, "#92aec2", "bayGlazing");
    B(d, 0, 15.82, 0.21, 0.12, 40, milk, glow);
  }
  for (const s of sides) {
    for (let j = 0; j < 12; j++) {
      B(base - 111, s * (26 + 4 * j), 8, 0.63, 18, 0.41, ice, steel);
      B(base - 112, s * (26 + 4 * j), 10, 1, 0.84, 4, zinc);
    }
    B(base - 112, 48 * s, 16, 2, 0.82, 49, ice, steel);
    B(base - 112, 48 * s, 3.9, 2, 0.82, 49, ice, steel);
  }
  sign(base - 112, 0, 15.8, 32, 4.42, "TOKYO BIG SIGHT", "#172b41", "#ffffff");
  sign(
    base - 113,
    0,
    11.9,
    17,
    2.65,
    "東京ビッグサイト　入口",
    "#00696f",
    "#ffffff",
  );
}

export function buildBay(ctx) {
  const kit = { ...ctx, ...bayKit(ctx) };
  const {
    B,
    sign,
    beam,
    truss,
    lid,
    glow,
    steel,
    random,
    pole,
    ball,
    wheel,
    signals,
  } = kit;
  // Embankment, viaduct and portal catenary. Never place supports in a switch.
  function signal(d, l) {
    const z = l * 4.6;
    B(d, z, 7.84, 0.68, 2.08, 0.83, ink);
    const lights = [0, 1, 2].map((i) => {
      B(
        d - 0.3,
        z,
        8.44 - i * 0.6,
        0.46,
        0.48,
        0.48,
        ink,
        "base",
        wheel,
        pi / 2,
      );
      return B(
        d - 0.56,
        z,
        8.44 - i * 0.6,
        0.16,
        0.34,
        0.34,
        ice,
        "signal",
        ball,
      );
    });
    signals.push({ d, lane: l, lights });
  }
  for (let d = -330; d <= FINISH + 126; d += 10) {
    const span = d >= 540 && d < 1660;
    if (!span) {
      const viaduct = d > 270 && d < 1780;
      B(d, 0, -2.41, 10.8, 3.6, d >= 3980 ? 148 : viaduct ? 22 : 73, "#667d90");
      for (const side of sides) {
        if (!viaduct)
          B(
            d,
            side * (d >= 3980 ? 48 : 20),
            -0.615,
            10.56,
            0.12,
            d >= 3980 ? 52 : 31,
            "#95acbd",
            "apron",
          );
        if ((d >= 1750 && d < 2640) || (d >= 2950 && d < 3250)) {
          B(d, side * 22, -0.51, 10.87, 0.23, 13.8, "#304457");
          B(d, side * 22, -0.36, 5, 0.08, 0.18, ice);
          for (const k of [-1, 1])
            B(d, side * (22 + k * 6), -0.35, 10.9, 0.062, 0.13, milk);
          if (d % 20 === 0) {
            B(d, side * 15, 2.28, 0.18, 5.66, 0.18, ink);
            B(d, side * 15.59, 5.18, 0.36, 0.19, 1.48, milk, "lit");
            B(d, side * 13, 1.38, 0.34, 3.61, 0.34, slate, "base", pole);
            for (let n = 0; n < 3; n++) {
              B(
                d + n * 0.5,
                side * 13,
                3.9 + n * 0.76,
                4.15 - n * 0.96,
                2.7,
                3.65 - n * 0.82,
                "#2a5362",
                "base",
                ball,
              );
              B(
                d + n * 0.5,
                side * 13,
                4.51 + n * 0.76,
                3.6 - n * 0.89,
                1.82,
                3.16 - n * 0.75,
                ice,
                "base",
                ball,
              );
            }
          }
        }
      }
      if (d < 270 || d > 1780) B(d, 0, -14.1, 15, 24, 350, "#99a7ad");
      if (d % 40 === 0 && d < 1800 && d > 250) B(d, 0, -15, 7, 23, 12, zinc);
    }
    const edge = d > 3990 ? 24 : span ? 6.15 : 10.28;
    const station = platforms.some((m) => Math.abs(m - d + 18) < 64);
    if (d !== 0 && d % 30 === 0 && !enclosed(d) && !station) {
      for (const z of sides) B(d, z * edge, 3.38, 0.21, 8.6, 0.21, slate);
      B(d, 0, 7.28, 0.18, 0.2, 2 * edge + 0.2, slate);
      for (const l of rinkaiTracks(d)) {
        B(d, l * 4.6, 6.35, 0.075, 1.85, 0.075, slate);
        B(d, l * 4.6, 6.8, 0.21, 0.42, 0.2, ice, "base", pole);
      }
    }
    if (d % 30 === 0 && (enclosed(d) || station) && (d < 4010 || d > 4180)) {
      // In the halls light trusses suspend the wire without columns in the fan.
      const h = d >= 4180 ? 25 : d >= 3510 ? 12 : station ? 12.5 : 15;
      B(d, 0, 9.38, 0.15, 0.22, edge * 2, slate, lid);
      for (const s of sides)
        B(d, edge * s, (9.38 + h) / 2, 0.105, h - 9.38, 0.105, slate, lid);
      for (const l of rinkaiTracks(d)) {
        B(d, l * 4.6, 7.43, 0.065, 3.98, 0.065, slate, lid);
        B(d, l * 4.6, 8.42, 0.17, 0.6, 0.17, zinc, lid, pole);
      }
    }
    if (
      (d !== 0 && d % 140 === 0 && d < 3970 && !station) ||
      d === yard ||
      d === 520 ||
      d === 1990 ||
      d === 2760 ||
      d === 3320
    ) {
      B(d, 0, 9, 0.28, 0.31, 2 * edge, slate);
      for (const z of sides) B(d, z * edge, 4.38, 0.24, 9.35, 0.25, slate);
      for (const l of rinkaiTracks(d)) signal(d, l);
    }
    if (!span && !station && d < 3500 && !enclosed(d)) {
      for (const z of sides) {
        B(d, 9.7 * z, 0.04, 10.55, 1.3, 0.31, zinc);
        B(d, 9.7 * z, 0.78, 10.55, 0.13, 0.42, ice);
        B(d, 9.7 * z, 0.22, 8, 0.076, 0.4, teal, "lit");
      }
    }
  }

  // Waterfront skyline, with staggered façade bays, penthouses and roof beacons.
  function tower(d, z, w, h, b, base = -2) {
    const col = ["#a1c0d5", "#d2dce1", "#acc6e4", "#8da3b8"][
      Math.floor(random() * 4)
    ];
    B(d, z, h / 2 + base, w, h, b, col, "city");
    B(d, z, base + h, w + 0.65, 1.6, b + 0.65, ice);
    B(d, z, base + h + 2, w * 0.57, 4, b * 0.5, zinc);
    if (h > 62) {
      B(d, z, base + h + 6, 0.4, 8, 0.4, ice);
      B(d, z, base + h + 10, 0.61, 0.65, 0.61, red, "lit", ball);
    }
    for (const j of sides)
      B(d, z + j * b * 0.49, h / 2 + base, 1.28, h, b * 0.06, ice);
  }
  for (const z of sides) {
    for (let j = 0; j < 3; j++) {
      for (let d = -340; d < 510; d += 46 + random() * 21) {
        if (d > 300 && j === 0) continue;
        tower(
          d,
          z * (45 + j * 54 + random() * 14),
          23 + random() * 18,
          18 + random() * 91,
          20 + random() * 16,
          d > 265 ? -25 : -2,
        );
      }
      for (let d = 1700; d < 3480; d += 74 + random() * 32) {
        if (((d > 1860 && d < 2200 && z < 0) || d > 2540) && j < 2) continue;
        tower(
          d,
          z * (65 + j * 62 + random() * 18),
          33 + random() * 31,
          16 + random() * 52,
          38,
        );
      }
    }
    for (let d = 450; d < 1700; d += 80 + random() * 54) {
      B(d, z * 401, -24.46, 178, 3.2, 246, slate);
      tower(
        d,
        z * (340 + random() * 130),
        38 + random() * 38,
        49 + random() * 108,
        63,
        -26,
      );
    }
    for (let d = -250; d < 250; d += 42) {
      B(d, z * 29, -0.55, 44, 0.2, 37, zinc);
      B(d, z * 25, 2, 0.16, 5.5, 0.16, ink);
      B(d, z * 25, 4.8, 0.65, 0.7, 0.65, milk, "lit", ball);
      B(d, z * 32, 7.4, 30, 15.6, 11, "#647a8a", "city");
      B(d, z * 26.4, 4.4, 30, 1.14, 0.24, ice);
    }
  }
  // Shimbashi SL plaza. Boiler bands, pilot, driver cab, spoked wheels and coupling rods.
  B(-5, -16, -0.38, 47, 0.57, 19, "#bac4c9");
  const sl = -16;
  B(-6, sl, 0.07, 17, 0.42, 4.8, slate);
  for (const z of sides) B(-6, sl + z * 0.77, 0.4, 16, 0.17, 0.18, ink);
  B(-6, sl, 1.58, 13.6, 0.48, 2.4, ink, steel);
  B(-4.4, sl, 2.77, 1.96, 1.96, 8.8, "#20272c", steel, wheel, pi / 2);
  for (let j = 0; j < 7; j++)
    B(
      -8.3 + j * 1.36,
      sl,
      2.77,
      2.046,
      2.046,
      0.125,
      "#121921",
      "metal",
      wheel,
      pi / 2,
    );
  B(-10.55, sl, 2.94, 3.68, 2.7, 3.11, ink, steel);
  B(-10.55, sl, 4.41, 4.21, 0.24, 3.4, "#111b21");
  for (const z of sides) {
    for (const j of [0, 1])
      B(
        -11.36 + j * 1.48,
        sl + z * 1.56,
        3.43,
        1.06,
        1.03,
        0.05,
        "#589ab3",
        "glass",
      );
    B(-4.8, sl + z * 1.36, 1.92, 9.1, 0.18, 0.82, ink);
    B(-1.15, sl + z * 1.13, 2.87, 3.04, 1.84, 0.14, ink, steel);
    for (const d of [-11.5, -9.55, -7.25, -5, -2.75, -0.63]) {
      const r = d > -8 && d < -2 ? 0.94 : 0.62;
      B(d, sl + z, 1.23, r * 2, r * 2, 0.36, slate, "metal", wheel);
      B(
        d,
        sl + z * 1.2,
        1.23,
        r * 1.86,
        r * 1.86,
        0.08,
        "#121518",
        "base",
        wheel,
      );
      for (let a = 0; a < pi; a += pi / 7)
        beam(
          [d - Math.cos(a) * r, sl + z * 1.26, 1.23 - Math.sin(a) * r],
          [d + Math.cos(a) * r, sl + z * 1.26, 1.23 + Math.sin(a) * r],
          0.066,
          zinc,
        );
      B(d, sl + z * 1.31, 1.23, 0.39, 0.39, 0.27, red, "metal", wheel);
    }
    B(-5, sl + z * 1.46, 1.04, 5.5, 0.14, 0.12, ice, "metal");
    beam([-5, sl + z * 1.47, 1], [-1, sl + z * 1.47, 1.42], 0.15, zinc);
  }
  B(-1.36, sl, 4.14, 0.81, 1.45, 0.81, ink, steel, pole);
  B(-1.36, sl, 4.9, 1, 0.22, 1, ink, steel, pole);
  B(-5.55, sl, 3.62, 1.29, 1.39, 1.29, ink, steel, ball);
  B(-7, sl, 3.82, 0.22, 0.82, 0.22, gold, "metal", pole);
  B(0.09, sl, 3.54, 0.37, 0.37, 0.38, milk, "lit", ball);
  sign(0.16, sl, 2.81, 1.3, 0.38, "C11  292", ink, "#ffe192", -pi / 2);
  sign(-6, sl - 4.8, 6.6, 19, 3.4, "新橋  SL広場前", "#0f2738", milk, 0);
  for (const z of sides) {
    B(z * 8 - 6, sl - 4.8, 3.3, 0.32, 7, 0.32, ice);
    B(0, z * 6, 4.64, 0.62, 10.1, 0.64, ink);
    B(0, z * 6, 3, 0.68, 6.2, 0.69, red, "lit");
  }
  sign(0.68, 0, 9.29, 13, 2.02, "SHIMBASHI   12.31", ink, teal, -pi / 2);

  // Rainbow Bridge. Three suspended spans, box-girder road wings and repeating
  // diagonal bracing under a single pair of running rails.
  const hue = (d) =>
    new T.Color().setHSL(0.68 - (0.64 * (d - 540)) / 1120, 0.88, 0.59);
  for (let d = 535; d < 1655; d += 10) {
    B(d + 5, 0, -1.55, 10.02, 1.94, 24.4, slate);
    for (const s of sides) {
      B(d + 5, s * 9.14, -0.41, 10.05, 0.47, 5.97, "#354557");
      B(d + 5, s * 9.1, -0.16, 5.1, 0.05, 0.09, ice);
      B(d + 5, s * 5.41, 0.12, 10.1, 1.42, 0.48, ice);
      B(d + 5, s * 11.91, 0.32, 10.1, 1.31, 0.29, ice);
      B(d + 5, s * 12.24, -1.68, 10.05, 0.46, 0.49, hue(d), "lit");
      B(d + 5, s * 11.4, -6.21, 10.1, 0.49, 0.64, ice);
      beam([d, s * 11.4, -2.35], [d + 5, s * 11.4, -6.2], 0.33, ice);
      beam([d + 5, s * 11.4, -6.2], [d + 10, s * 11.4, -2.35], 0.33, ice);
      if ((d + 5) % 40 === 0) {
        B(d, s * 11.6, 3.58, 0.144, 6.8, 0.144, slate);
        B(d, s * 11.06, 7, 0.32, 0.19, 1.61, milk, "lit");
        B(d, s * 5.41, 1, 0.55, 0.26, 0.64, hue(d), "lit");
      }
    }
  }
  for (const d of [810, 1390]) {
    B(d, 0, -20, 34, 14, 51, zinc);
    B(d, 0, -13.56, 36, 2.4, 53, ice);
    for (const s of sides) {
      B(d, s * 15, 36, 7.15, 98, 5.27, ice, steel);
      B(d, s * 15, 85, 7.89, 4, 6.28, ice, steel);
      B(d, s * 15, 87.6, 0.83, 0.85, 0.83, red, "lit", ball);
      for (const j of sides) {
        B(d + 3.62 * j, s * 15, 39, 0.29, 91, 0.8, slate);
        B(d + 3.64 * j, s * 16.32, 39, 0.28, 91, 0.45, hue(d), "lit");
      }
    }
    for (const y of [24, 71]) {
      B(d, 0, y, 6, 5.3, 28, ice, steel);
      for (const s of sides)
        beam([d, 0, y], [d, s * 15, y - 6], 2.22, ice, steel);
      B(d, 0, y - 2.69, 3, 0.18, 24, hue(d), "lit");
    }
  }
  function cableHeight(d) {
    if (d < 810) return 2 + 83 * ((d - 540) / 270) ** 1.75;
    if (d > 1390) return 2 + 83 * ((1660 - d) / 270) ** 1.75;
    return 15 + 70 * ((d - 1100) / 290) ** 2;
  }
  for (let d = 540; d < 1660; d += 8) {
    for (const s of sides) {
      const h = cableHeight(d),
        z = s * 13.6;
      beam([d, z, h], [d + 8, z, cableHeight(d + 8)], 1.02, ice, steel, pole);
      beam([d, z, h], [d, s * 12.12, -1], 0.135, ice, "base", pole);
      B(d, z, h + 0.6, 0.43, 0.43, 0.43, hue(d), "lit", ball);
    }
  }
  // Harbour ferries, waterline and terminal cranes.
  for (const [d, z] of [
    [655, 84],
    [948, -118],
    [1280, 93],
    [1460, -104],
  ]) {
    B(d, z, -23, 51, 5, 10, slate);
    B(d, z, -24, 53, 1.3, 10.01, red);
    B(d, z, -19.2, 39, 3.2, 9, ice);
    B(d - 3, z, -16.64, 27, 2.28, 7.52, ice);
    B(d - 8, z, -14.6, 3, 5.6, 4, ink);
    for (let j = 0; j < 14; j++)
      for (const s of sides)
        B(
          d - 17 + j * 2.6,
          z + 4.52 * s,
          -19,
          1.9,
          1.29,
          0.06,
          "#183040",
          "glass",
        );
    for (const x of sides) {
      const a = d + 46 * x,
        b = z * 2;
      B(a, b, -24, 102, 5, 47, zinc);
      B(a, b, 0, 1.4, 51, 2, red);
      B(a, b, 16, 64, 1.69, 1.6, red);
      beam([a - 28, b, 16], [a, b, 25], 0.32, ice);
      beam([a + 28, b, 16], [a, b, 25], 0.32, ice);
    }
  }

  televisionCenter(kit, 2040);

  // Side platforms sit at track centres ±6.90 m, clear of the loading gauge.
  function platform(d, name, number, accent) {
    const a = d - 18;
    for (const s of sides) {
      B(a, s * 11.68, 0.33, 116, 1.69, 5.78, "#abb7be");
      B(a, s * 9.42, 1.19, 115, 0.05, 0.41, gold);
      B(a, s * 8.94, 1.2, 115, 0.07, 0.1, ice);
      B(a, s * 11.82, 6.5, 118, 0.38, 6.69, ice, lid);
      B(a, s * 8.48, 6.39, 118, 0.32, 0.14, accent);
      B(a, s * 10, 6.22, 115, 0.11, 0.23, milk, glow);
      for (let n = -5; n <= 5; n++) {
        const m = a + n * 10;
        B(m, s * 13, 3.7, 0.24, 5.2, 0.25, slate);
        beam([m, s * 13, 4.4], [m, s * 9, 6.4], 0.13, slate);
        B(m, s * 14, 2.1, 9.8, 1.58, 0.19, "#5e889d", "glass");
        B(m, s * 14, 2.98, 10.04, 0.12, 0.23, ice);
        for (let j = -2; j <= 2; j++)
          B(m + j * 1.91, s * 9.41, 1.23, 0.092, 0.07, 0.46, ink);
        if (n % 2 === 0) {
          sign(
            m,
            s * 12.51,
            3.96,
            6,
            1.18,
            name,
            "#eaf4fb",
            "#162932",
            s < 0 ? 0 : pi,
          );
          B(m, s * 12.49, 3.33, 6, 0.2, 0.16, accent);
          B(m, s * 12, 1.76, 4.3, 0.17, 0.8, accent);
          B(m, s * 12.36, 2.02, 4.3, 0.61, 0.12, accent);
        }
      }
    }
    truss(a - 53, -15, 15, 8.4, 2.1, 20, lid);
    sign(a - 53.5, 0, 9.45, 17, 2.76, "0" + number + "   " + name, ink, accent);
  }
  platform(platforms[0], stationNames[0], 1, teal);
  platform(platforms[1], stationNames[1], 2, gold);
  platform(platforms[2], stationNames[2], 3, "#8effca");

  // TFT atrium. Recessed shops, glass galleries and glazed transverse bridges.
  const tft = 2795;
  for (let i = -7; i <= 7; i++)
    for (const z of sides) {
      const a = 45 + i * 3.16;
      B(2649, z * a, 20, 0.74, 43, 0.29, ice, steel);
      B(2648, z * a, 4, 0.6, 8, 0.5, slate);
    }
  for (let j = 0; j < 7; j++)
    for (const z of sides) B(2648, z * 45, j * 6.7, 0.96, 0.57, 46, ice, steel);
  for (const s of sides) {
    B(tft, s * 45, 20, 290, 44, 47, "#adbfd1", "city");
    B(tft, s * 45, 42, 290, 1, 49, ice);
    for (let f = 0; f < 5; f++) {
      const h = 1 + f * 6.5;
      B(tft, s * 19, h, 290, 0.68, 5.91, ice);
      B(tft, s * 16.02, h + 1.2, 290, 1.86, 0.1, "#3c6f88", "glass");
      B(tft, s * 16.02, h + 2.18, 290, 0.09, 0.16, f === 0 ? gold : ice, "lit");
      B(tft, s * 21.3, h + 4.5, 290, 0.68, 0.51, slate);
    }
    for (let d = 2650; d <= 2940; d += 10) {
      B(d, s * 16.5, 15, 0.78, 31, 0.74, ice, steel);
      B(d, s * 21, 16, 0.54, 32, 0.6, zinc);
      B(d, s * 20, 3.65, 6.64, 4.71, 0.4, "#467997", "glass");
      B(d, s * 19.72, 5.69, 6.73, 0.78, 0.12, d % 30 ? teal : gold, "lit");
    }
  }
  for (let d = 2650; d <= 2940; d += 10) {
    truss(d, -18, 18, 24, 3, 18, lid, 0.19);
    B(d, 0, 27.13, 9.6, 0.21, 34, "#86c4db", "bayGlazing");
    B(d, 0, 24.05, 0.25, 0.17, 32, milk, glow);
    if (d % 50 === 0) {
      B(d, 0, 14.1, 6, 1.26, 34, ice, lid);
      B(d, 0, 16.1, 5.6, 3, 34, "#1d5777", lid);
      for (let j = -8; j <= 8; j++) B(d, j * 2, 16.1, 6.04, 3, 0.12, ice, lid);
      B(d, 0, 13.42, 3, 0.16, 32, gold, glow);
    }
  }
  sign(2649, 0, 15, 23, 4.86, "TFT   /   TOKYO", ink, gold);
  for (let f = 0; f < 5; f++)
    B(2649, 0, 21 + f * 1.4, 0.63, 0.25, 38, ice, lid);

  conferenceCenter(kit, 3370);

  // East Galleria. A rising, widening barrel vault over the four-track signal
  // station opens out into the exhibition hall as the ten routes fan out.
  const tempPos = V(),
    tempScale = V(),
    tempQuat = new T.Quaternion(),
    tempRot = new T.Quaternion(),
    axisX = V(1, 0, 0);
  const width = (d) => 15 + Math.min(1, Math.max(0, (d - 3980) / 190)) * 18;
  for (let d = 3510; d <= 4170; d += 10) {
    const w = width(d);
    for (const s of sides) {
      const z = s * w;
      B(d, z, 6.55, 0.47, 14.72, 0.43, ice, steel);
      B(d, z, 1.67, 10.78, 4.7, 0.18, slate);
      B(d, z, 8.1, 10.78, 9, 0.16, "#78b2c3", "bayGlazing");
      B(d, z, 11.21, 10.69, 0.33, 0.73, ice);
      B(d, z * 0.964, 3.46, 10.75, 0.13, 0.19, teal, "lit");
      B(d, z * 0.963, 11.45, 9.32, 0.18, 0.4, milk, glow);
      beam([d - 5, z, 3.58], [d + 5, z, 12.42], 0.15, ice);
      beam([d - 5, z, 12.42], [d + 5, z, 3.58], 0.15, ice);
    }
    // Sweep the curve in route space, so the barrel follows the bend.
    const arc = (x, j) => [
      x,
      -width(x) * Math.cos((pi * j) / 14),
      12.7 + 8.3 * Math.sin((pi * j) / 14),
    ];
    for (let j = 0; j < 14; j++) {
      beam(arc(d, j), arc(d, j + 1), 0.37, ice, lid);
      beam(arc(d, j), arc(d + 10, j), 0.16, zinc, lid);
      const a = arc(d, j),
        b = arc(d, j + 1);
      const span = Math.hypot(a[1] - b[1], a[2] - b[2]);
      const it = B(
        d + 5,
        (a[1] + b[1]) * 0.5,
        (a[2] + b[2]) * 0.5,
        10.65,
        0.08,
        span + 0.29,
        "#87badb",
        "bayGlazing",
      );
      it.m.decompose(tempPos, tempQuat, tempScale);
      tempQuat.multiply(
        tempRot.setFromAxisAngle(axisX, -Math.atan2(b[2] - a[2], b[1] - a[1])),
      );
      it.m.compose(tempPos, tempQuat, tempScale);
    }
    if (d % 30 === 0) {
      truss(d, -w, w, 11.85, 1.63, 16, lid, 0.16);
      B(d, 0, 11.63, 0.29, 0.11, 1.69 * w, milk, glow);
    }
  }
  sign(3511, 0, 12.69, 21, 3.6, "東展示棟　EAST  →", ink, teal);
  sign(yard - 85, 0, 11.48, 16, 2.6, "東館信号場   4 TRACKS", ink, gold);
  sign(4030, 0, 12.2, 23, 4, "東 4・5・6   ↑", red, milk);

  // Three connected halls. Brace the entire ceiling plane, with alternating
  // saw-tooth roof lights and three independently coloured finish zones.
  const L = FINISH;
  const halls = ["#1967bc", "#ce2334", "#117864"];
  B(4450, 0, 33, 553, 1.6, 155, "#536d80", lid);
  B(4725, 0, 15, 2, 36, 154, zinc);
  for (const s of sides) {
    B(4450, s * 72, 15, 554, 34, 1.6, "#8098ac");
    for (let j = 0; j < 7; j++)
      B(4450, s * 70.8, 4 + j * 4, 553, 1, 0.68, slate);
    for (let j = 0; j < 23; j++) {
      const d = 4180 + j * 24;
      B(d, s * 67, 14, 1.9, 32, 1.9, ice, steel);
      B(d, s * 54, 24, 0.91, 16, 1.21, ice, lid);
      beam([d, s * 67, 12], [d, s * 45, 30], 1.04, ice, lid);
      B(d, s * 67, 18, 2.2, 2.8, 2.2, gold);
      B(d, s * 70, 23, 20, 3.1, 0.7, "#b7dbed", glow);
    }
  }
  for (let j = 0; j < 28; j++) {
    const d = 4180 + j * 20;
    truss(d, -70, 70, 25.1, 5, 32, lid, 0.45);
    for (let z = -5; z <= 5; z++) {
      B(d, z * 12, 25.25, 20.23, 0.51, 0.46, ice, lid);
      B(d, z * 12, 24.37, 13, 0.22, 1.1, z % 2 ? ice : milk, glow);
      beam([d, z * 12, 25.4], [d + 10, z * 12, 31.2], 0.32, zinc, lid);
      beam([d + 10, z * 12, 31.2], [d + 20, z * 12, 25.4], 0.32, zinc, lid);
    }
  }
  for (const s of sides) {
    for (let i = 0; i < 20; i++) {
      const d = 4206 + i * 26;
      B(d, s * 31, 0.3, 25, 1.6, 0.61, slate);
      B(d, s * 41, 5.2, 1.3, 12, 1.55, ice, steel);
      B(d, s * 40, 8.66, 24, 0.61, 1.55, halls[i % 3]);
      B(d, s * 43, 10.54, 26.1, 0.61, 3.36, slate);
      B(d, s * 40.4, 3.5, 1.4, 8, 1.48, slate);
      if (i < 12)
        sign(
          d,
          s * 42,
          5.28,
          16.57,
          3.9,
          i % 2 ? "東展示棟   EAST" : "KEIDEN  /  12.31",
          ink,
          ice,
          s < 0 ? 0 : pi,
        );
      B(d, s * 38, 10.6, 19, 0.53, 0.82, teal, "lit");
      B(d, s * 53, 4.9, 24, 11, 20, "#376180", "city");
    }
    B(L - 35, s * 28, 0.04, 171, 1.26, 5.82, slate);
    B(L - 35, s * 25, 1.32, 170, 0.6, 0.2, "#265171");
    for (let j = 0; j < 11; j++)
      sign(
        L - 109 + 15 * j,
        s * 24.86,
        1.47,
        13.94,
        1.48,
        j % 2 ? "KEIDEN  12.31" : "臨海副都心",
        j % 2 ? red : ink,
        milk,
        s < 0 ? 0 : pi,
      );
  }
  for (let j = 0; j < 3; j++) {
    const z = (j - 1) * 22;
    for (const d of [4184, 4350, L + 64]) {
      B(d, z, 19, 0.7, 8.2, 21, ink, lid);
      sign(d - 1, z, 19, 20, 7.4, "東 " + (4 + j) + "  EAST", halls[j], milk);
      for (const s of sides) B(d, z + 9 * s, 23.7, 0.2, 5, 0.16, ice, lid);
    }
  }
  for (const s of sides) {
    B(L, s * 24, 7.4, 0.95, 16.5, 0.91, ink, steel);
    B(L - 0.56, s * 24, 7.4, 0.19, 16.5, 0.46, red, "lit");
    B(L, s * 24, 15.6, 1.76, 0.78, 1.62, ice, "lit");
  }
  truss(L, -24, 24, 10, 3, 32, lid, 0.27, ink);
  for (let i = 0; i < 10; i++) {
    const z = (i - 4.5) * 4.6;
    B(L, z, 8, 0.58, 2.8, 4.54, ink);
    B(L, z, 6.56, 0.51, 0.23, 4.29, teal, "lit");
    B(L, z, 9.53, 0.74, 1, 4.58, slate);
    B(L + 120, z, 1, 1.4, 2.5, 3.44, red);
    B(L + 119.19, z, 1.25, 0.21, 0.57, 3.16, ice);
    for (const s of sides)
      B(L + 118, z + s, 1.31, 1, 0.66, 0.65, ink, "base", wheel, pi / 2);
  }
  for (const side of sides) {
    sign(
      L + side,
      0,
      12.18,
      24,
      4.25,
      "KEIDEN   FINISH",
      ink,
      "#ffda59",
      (-side * pi) / 2,
    );
    for (let j = 0; j < 10; j++)
      sign(
        L + 0.59 * side,
        (j - 4.5) * 4.6,
        8.04,
        4.36,
        2.59,
        ("0" + (j + 1)).slice(-2),
        halls[j < 3 ? 0 : j < 7 ? 1 : 2],
        milk,
        (-side * pi) / 2,
      );
  }
  for (let i = 0; i < 80; i++)
    for (let r = 0; r < 2; r++) {
      const z = -23.7 + i * 0.6;
      const c = (i + r) % 2 ? ink : ice;
      B(L + 0.6 * r, z, -0.028, 0.59, 0.03, 0.59, c);
      for (const side of sides)
        B(L + 0.55 * side, z, 9.76 + r * 0.6, 0.14, 0.59, 0.59, c);
    }
  return {
    draw(time, pos, d, overhead) {
      kit.draw(time, pos, enclosed(d), overhead);
    },
  };
}
