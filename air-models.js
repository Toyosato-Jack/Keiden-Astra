import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const V = (...p) => new T.Vector3(...p),
  P = Math.PI;
const dark = 0x111924,
  metal = 0x475263,
  bright = 0xffc33c,
  ice = 0xd8e7f0,
  glass = 0x124760,
  skin = 0xf6b492;
// Bake rigid parts into one draw per material class, leaving articulated joints separate.
export function kit() {
  const groups = [[], []],
    root = new T.Group();
  function add(g, p, s, color, r = [0, 0, 0], lit = false) {
    const geom = g.index ? g.toNonIndexed() : g;
    if (g !== geom) g.dispose();
    geom.scale(...s);
    if (r.isQuaternion) geom.applyQuaternion(r);
    else geom.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...r)));
    geom.translate(...p);
    const c = new T.Color(color);
    if (lit) c.multiplyScalar(3.2);
    const cols = new Float32Array(geom.attributes.position.count * 3);
    for (let i = 0; i < cols.length; i += 3) c.toArray(cols, i);
    geom.setAttribute("color", new T.BufferAttribute(cols, 3));
    groups[+lit].push(geom);
  }
  function beam(a, b, r, c, r2 = r, lit = false) {
    const A = V(...a),
      B = V(...b),
      d = B.clone().sub(A);
    add(
      new T.CylinderGeometry(r2, r, 1, 12),
      A.lerp(B, 0.5).toArray(),
      [1, d.length(), 1],
      c,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
      lit,
    );
  }
  const oval = (...a) => add(new T.SphereGeometry(1, 22, 14), ...a);
  const box = (...a) => add(new T.BoxGeometry(), ...a);
  const ring = (x, y, z, r, w, col, rot, lit) =>
    add(new T.TorusGeometry(r, w, 7, 28), [x, y, z], [1, 1, 1], col, rot, lit);
  function finish() {
    groups.forEach((items, i) => {
      if (!items.length) return;
      const g = mergeGeometries(items);
      items.forEach((x) => x.dispose());
      root.add(
        new T.Mesh(
          g,
          i
            ? new T.MeshBasicMaterial({ vertexColors: true })
            : new T.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.5,
                metalness: 0.17,
                envMapIntensity: 0.68,
              }),
        ),
      );
    });
    return root;
  }
  return { oval, beam, box, ring, finish };
}
export function helicopter() {
  const { oval, box, beam, ring, finish } = kit();
  const hull = 0x192e43,
    orange = 0xff5621;
  oval([0, 0, 0], [0.82, 0.84, 1.78], hull);
  oval([0, -0.29, -0.03], [0.825, 0.53, 1.64], orange);
  oval([0, 0.13, -0.68], [0.817, 0.72, 1.23], glass);
  beam([0, 0.77, -0.46], [0, 0.19, -1.94], 0.037, metal);
  oval([0, -0.73, -1.06], [0.24, 0.23, 0.27], dark);
  oval([0, -0.76, -1.29], [0.13, 0.125, 0.06], 0x92f8ff, undefined, true);
  for (let i of [-1, 1]) {
    box([i * 0.783, 0.2, -0.1], [0.069, 0.76, 1.08], hull, [0, 0, i * 0.065]);
    box([i * 0.827, 0.28, -0.11], [0.043, 0.47, 0.84], glass);
    box([i * 0.852, -0.13, 0.1], [0.04, 0.04, 0.16], ice);
    beam([i * 0.77, 0.55, 0.52], [i * 0.79, -0.23, 0.46], 0.03, metal);
    for (let z of [0.71, -0.8]) beam([i * 0.57, -0.51, z], [i * 0.91, -1.02, z], 0.057, metal);
    beam([i * 0.91, -1.02, 1.18], [i * 0.91, -1.02, -1.38], 0.062, dark);
    beam([i * 0.91, -1.02, -1.38], [i * 0.91, -0.92, -1.62], 0.062, metal);
    beam([i * 0.58, -0.06, 0.52], [i * 1.33, -0.12, 0.68], 0.075, metal);
    beam([i * 1.26, -0.1, 0.99], [i * 1.26, -0.1, -0.79], 0.18, hull);
    for (let k = 0; k < 6; k++)
      beam(
        [i * 1.26 + Math.cos((k * P) / 3) * 0.105, -0.1 + Math.sin((k * P) / 3) * 0.105, 0.96],
        [i * 1.26 + Math.cos((k * P) / 3) * 0.105, -0.1 + Math.sin((k * P) / 3) * 0.105, 1.02],
        0.042,
        dark,
      );
    oval([i * 0.36, 0.59, 0.5], [0.34, 0.31, 1.02], hull);
    beam([i * 0.36, 0.68, 0.89], [i * 0.36, 0.75, 1.6], 0.21, metal, 0.165);
    ring(i * 0.36, 0.75, 1.61, 0.16, 0.024, ice);
    oval([i * 0.36, 0.75, 1.61], [0.144, 0.144, 0.01], dark);
    for (let j = 0; j < 6; j++)
      box([i * 0.663, 0.65, 0.06 + j * 0.092], [0.022, 0.2, 0.046], dark, [0.2, 0, 0]);
    oval(
      [i * 1.425, -0.08, 0.85],
      [0.045, 0.055, 0.08],
      i > 0 ? 0x00ffaf : 0xff1818,
      undefined,
      true,
    );
  }
  beam([0, 0.18, 1], [0, 0.56, 4.73], 0.39, hull, 0.094);
  box([0, 0.85, 4.48], [0.12, 1.02, 0.43], orange, [0.39, 0, 0]);
  box([0, 0.56, 3.92], [1.9, 0.075, 0.39], hull);
  box([0, 1.32, 4.68], [0.145, 0.075, 0.32], ice);
  box([0, 0.57, 3.94], [1.85, 0.087, 0.094], bright);
  oval([0, 1.4, 4.69], [0.045, 0.07, 0.055], 0xff1527, undefined, true);
  for (let k = 0; k < 3; k++)
    beam(
      [0, 0.42 + k * 0.024, 3.35 + k * 0.2],
      [0, 0.44 + k * 0.024, 3.46 + k * 0.2],
      0.192 - k * 0.017,
      bright,
    );
  beam([0, 0.7, 0], [0, 1.19, 0], 0.125, metal);
  const model = finish();
  function fan(radius, count) {
    const k = kit();
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * P) / count;
      for (const [from, to, c] of [
        [0.04, 0.87, dark],
        [0.87, 0.96, bright],
        [0.96, 1, ice],
      ]) {
        let m = (radius * (from + to)) / 2;
        k.box(
          [Math.sin(a) * m, 0, Math.cos(a) * m],
          [radius * 0.045, radius * 0.009, radius * (to - from)],
          c,
          [0, a, 0],
        );
      }
    }
    k.oval([0, 0, 0], [radius * 0.067, radius * 0.032, radius * 0.067], metal);
    const r = k.finish();
    model.add(r);
    return r;
  }
  const main = fan(3.74, 4),
    tail = fan(0.58, 5);
  main.position.y = 1.18;
  tail.position.set(0.155, 0.96, 4.56);
  tail.rotation.order = "ZXY";
  tail.rotation.z = P / 2;
  return {
    model,
    spin(t) {
      main.rotation.y = t * 27;
      tail.rotation.y = t * 48;
    },
  };
}

export function character(index) {
  const officer = index < 0;
  const { oval, box, ring, beam, finish } = kit();
  const coat = officer ? 0x0f4839 : [0x933354, 0x403159, 0xb54c32, 0x195779][index];
  const hair = officer ? 0x1c1d26 : [0x7a4136, 0x403336, 0x615049, 0x252032][index];
  const trim = officer ? 0x203432 : 0xffcf83;
  // Waist at the origin, face towards the player's camera (+Z).
  beam([0, -0.16, 0], [0, 0.4, 0], 0.237, coat, 0.276);
  oval([0, 0.38, 0], [0.329, 0.16, 0.2], coat);
  box([0, 0.285, 0.224], [0.19, 0.49, 0.073], officer ? 0xcad7db : 0xffede1);
  for (const s of [-1, 1]) {
    box([s * 0.126, 0.299, 0.258], [0.065, 0.405, 0.077], trim, [0, 0, -s * 0.34]);
    beam([s * 0.12, -0.11, 0.01], [s * 0.14, -0.53, -0.17], 0.112, dark, 0.092);
    beam([s * 0.14, -0.53, -0.17], [s * 0.18, -0.76, -0.49], 0.095, dark, 0.069);
    oval([s * 0.18, -0.81, -0.46], [0.097, 0.086, 0.149], metal);
    const elbow = [s * 0.44, 0.18, 0.21],
      hand = s === 1 ? [s * 0.39, 0.59, 0.49] : [s * 0.53, 0.235, 0.47];
    beam([s * 0.235, 0.39, 0], elbow, 0.121, coat, 0.089);
    beam(elbow, hand, 0.094, coat, 0.079);
    oval(hand, [0.097, 0.127, 0.095], skin);
    for (let i = 0; i < 4; i++) {
      let x = hand[0] + i * 0.04 - 0.06;
      beam([x, hand[1] + 0.03, 0.53], [x, hand[1] + (officer ? 0.205 : 0.096), 0.54], 0.021, skin);
    }
    box([s * 0.178, -0.027, 0.206], [0.136, 0.121, 0.06], trim, [0, s * 0.44, 0]);
    if (!officer) box([s * 0.171, 0.06, -0.171], [0.18, 0.43, 0.2], metal);
  }
  if (officer) {
    box([0, 0.301, 0.285], [0.055, 0.328, 0.033], 0x493137, [0, 0, -0.13]);
    box([-0.196, 0.324, 0.236], [0.08, 0.093, 0.024], bright);
    beam([-0.37, 0.26, 0.48], [-0.37, 0.56, 0.46], 0.046, dark);
  } else {
    oval([0, -0.217, 0], [0.268, 0.19, 0.254], coat);
    box([-0.54, 0.216, 0.55], [0.29, 0.382, 0.05], 0xf56288, [0, 0.21, 0.33]);
    box([-0.54, 0.238, 0.552], [0.28, 0.344, 0.056], ice, [0, 0.21, 0.33]);
    for (let j = 0; j < 3; j++)
      box(
        [-0.55 + j * 0.024, 0.295 - j * 0.064, 0.586],
        [0.187, 0.022, 0.02],
        0x963052,
        [0, 0.21, 0.33],
      );
  }
  beam([0, 0.435, 0], [0, 0.642, 0], 0.109, skin);
  oval([0, 0.747, 0], [0.237, 0.279, 0.22], skin);
  oval([0, 0.83, -0.061], [0.255, 0.254, 0.237], hair);
  for (let s of [-1, 1]) {
    oval([s * 0.22, 0.725, 0.005], [0.047, 0.074, 0.042], skin);
    if (!officer)
      for (let j = 0; j < 8; j++) {
        let a = j * 0.35;
        oval(
          [s * (0.217 + 0.06 * Math.sin(a)), 0.757 + 0.256 * Math.cos(a), -0.039],
          [0.097, 0.126, 0.105],
          hair,
        );
      }
    for (let j = 0; j < 6; j++)
      oval(
        [s * (0.029 + j * 0.038), 0.971 - 0.007 * j * j, 0.099 - j * 0.017],
        [0.058, 0.136, 0.087],
        hair,
        [0.29, s * 0.2, s * -0.64],
      );
    oval([s * 0.087, 0.756, 0.215], [0.062, 0.031, 0.018], ice);
    oval(
      [s * 0.085, 0.757, 0.231],
      [0.027, 0.029, 0.011],
      officer ? dark : 0xff0507,
      undefined,
      !officer,
    );
    if (!officer) ring(s * 0.09, 0.757, 0.236, 0.077, 0.008, dark);
    box([s * 0.097, 0.825, 0.225], [0.135, 0.022, 0.019], hair, [0, 0, s * 0.26]);
    beam([s * 0.069, 0.679, 0.195], [s * 0.105, 0.626, 0.171], 0.005, 0xb6654f);
  }
  oval([0, 0.71, 0.225], [0.028, 0.049, 0.036], skin);
  oval([0, 0.605, 0.197], [0.061, 0.057, 0.02], 0x4b1419);
  oval([0, 0.63, 0.211], [0.051, 0.014, 0.012], ice);
  return finish();
}
export function rocket() {
  const { beam, box, finish } = kit();
  beam([0, -6, 0], [0, 7.8, 0], 1.55, ice);
  beam([0, -10, 0], [0, -6, 0], 0.08, 0xe93815, 1.55);
  beam([0, 6, 0], [0, 9, 0], 1.76, dark);
  beam([0, 8, 0], [0, 24, 0], 1.31, 0xff8725, 0.08, true);
  for (let k = 0; k < 4; k++) {
    const a = (k * P) / 2;
    box([Math.sin(a) * 1.96, 6.1, Math.cos(a) * 1.96], [0.28, 4.2, 1.95], metal, [0, a, 0]);
  }
  return finish();
}
