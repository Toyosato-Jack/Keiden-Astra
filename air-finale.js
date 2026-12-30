import * as T from "three";
import { finale, smooth } from "./ending.js";
import { FINISH } from "./rinkai.js";

// Match cut from the blast to the East Hall aisle near the apex of the arc.
export const hallCut = finale.blast + (finale.contacts[0] - finale.blast) * 0.44;
export const aisle = FINISH + 2.28;
const V = (...p) => new T.Vector3(...p);
const up = V(0, 1, 0);
const k = Math.PI * 2;
const paper = [0xff6295, 0xffcd38, 0x75f1ef, 0xcf95ff, 0x9ee256, 0xff8962];
const ink = 0x192038;
const impacts = [1.01, 1.42, 1.78, 2.19, 2.99, 3.75, 4.42, 4.74, 5.22];
export const bookTimes = impacts.map((sec) => finale.rush + sec);
const hits = [...bookTimes, ...finale.strikes].sort((a, b) => a - b);

// Keep these details on the same moving instance as each fan's face and clothes.
export function fanDetails(i, face, box, ball) {
  const accent = paper[(i * 7) % paper.length];
  const cap = i % 3 !== 0;
  if (cap) {
    face(0, 1.713, -0.012, [0.372, 0.231, 0.379], accent, ball);
    face(0, 1.677, 0.163, [0.285, 0.019, 0.176], accent, box);
    face(0, 1.732, 0.176, [0.055, 0.054, 0.009], 0xfff9df, box);
  } else {
    face(0, 1.667, 0, [0.349, 0.042, 0.351], accent, box);
  }
  if (i % 4 !== 1) {
    const frame = i % 5 ? 0x171325 : 0x9d1c34;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        face(side * 0.072, 1.603 + end * 0.041, 0.184, [0.138, 0.012, 0.014], frame, box);
        face(side * 0.072 + end * 0.064, 1.603, 0.184, [0.011, 0.086, 0.014], frame, box);
      }
      face(side * 0.14, 1.623, 0.09, [0.011, 0.012, 0.195], frame, box);
    }
    face(0, 1.608, 0.184, [0.025, 0.015, 0.019], frame, box);
  }
  face(0, 1.344, 0, [0.221, 0.19, 0.197], 0xe4a579, ball);
  face(0, 1.1, -0.215, [0.458, 0.58, 0.245], ink, box);
  for (const side of [-1, 1]) {
    face(side * 0.161, 1.196, 0.11, [0.054, 0.424, 0.065], ink, box);
    face(side * 0.058, 1.255, 0.157, [0.017, 0.286, 0.021], accent, box);
  }
  face(0, 1.039, 0.177, [0.17, 0.158, 0.026], 0xfffcec, box);
  face(0, 1.085, 0.193, [0.17, 0.048, 0.009], accent, box);
  for (const y of [1.032, 1.004]) face(0, y, 0.193, [0.097, 0.012, 0.008], ink, box);
}

// One print plate, tinted paper stocks. The 3D page block stays ivory as it spins.
function printPlate() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 352;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#0a1124";
  g.fillRect(0, 0, 9, 352);
  g.fillRect(18, 15, 228, 29);
  g.fillStyle = "#fff";
  g.font = "bold 16px sans-serif";
  g.fillText("EAST  04     /     12.31", 30, 36);
  g.fillStyle = "#131930";
  g.font = "900 95px sans-serif";
  g.fillText("競電", 24, 131, 208);
  g.save();
  g.beginPath();
  g.rect(18, 145, 228, 154);
  g.clip();
  g.translate(130, 213);
  g.rotate(-0.24);
  for (let j = -9; j < 13; j++) {
    g.fillRect(-175, j * 11, 330, 3 + (j % 3));
  }
  g.fillRect(-98, -42, 285, 128);
  g.fillStyle = "#fff";
  g.fillRect(-91, -34, 113, 112);
  for (let n = 0; n < 3; n++) g.fillRect(38 + 31 * n, -27, 22, 69);
  g.fillStyle = "#11162a";
  g.fillRect(-83, -25, 97, 57);
  g.fillRect(-91, 41, 113, 10);
  for (let s of [-1, 1]) g.fillRect(-42 + 36 * s, 56, 14, 9);
  g.restore();
  g.font = "900 25px sans-serif";
  g.fillText("KEIDEN  EX", 21, 335);
  for (let n = 0; n < 14; n++) g.fillRect(177 + 5 * n, 306, 1 + (n % 4), 34);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const order = [-1, 2, -2, 1, -3, 1, -2, 3, -1];
const cast = bookTimes.map((at, i) => {
  const col = order[i],
    side = Math.sign(col);
  const row = 6 + (i % 3);
  return { at, id: row * 170 + 132 + col, side, span: 0.74 + 0.067 * (i % 4), direct: true };
});
export function throwPose(person, side, t) {
  const shot = person.throw;
  if (!shot || side !== shot.side) return 0;
  const u = t - (shot.at - shot.span);
  return smooth((u + 0.28) / 0.28) * (1 - smooth(u / 0.25));
}

export function hallBooks(scene, people, eye, theta) {
  const fans = new Map([...people].map((p) => [p.id, p]));
  const shots = [...cast];
  // Background arcs cross the aisle, missing the player to the sides or overhead.
  for (let i = 0; i < 86; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const col = side * (1 + ((i * 11) % 7));
    shots.push({
      id: (6 + (i % 5)) * 170 + 132 + col,
      side,
      span: 0.72 + ((i * 37) % 49) * 0.01,
      at: finale.rush + 0.93 + i * 0.052,
      direct: false,
    });
  }
  const root = new T.Group();
  root.position.copy(eye);
  root.rotation.y = -theta;
  scene.add(root);
  const page = new T.InstancedMesh(
    new T.BoxGeometry(0.246, 0.342, 0.019),
    new T.MeshStandardMaterial({ color: 0xfff9e9 }),
    shots.length,
  );
  const plate = printPlate();
  const cover = new T.InstancedMesh(
    new T.PlaneGeometry(0.252, 0.352),
    new T.MeshBasicMaterial({ map: plate, side: T.DoubleSide, toneMapped: false }),
    shots.length * 2,
  );
  root.add(page, cover);
  page.frustumCulled = cover.frustumCulled = false;
  const o = new T.Object3D();
  const colors = paper.map((c) => new T.Color(c));
  const arcs = shots.map((shot, i) => {
    const { at, id, side, span, direct } = shot;
    const p = fans.get(id);
    if (direct) p.throw = shot;
    const start = at - span;
    const u = (start - finale.rush) / (finale.contact - finale.rush);
    const f = smooth((u - p.delay) * 1.21);
    const from = p.foot.clone().sub(eye).lerp(p.destination, f).applyAxisAngle(up, theta);
    from.x += side * (direct ? 0.39 : 0.28);
    from.y += direct ? 1.84 : 1.53;
    from.z += direct ? 0.39 : 0.42;
    const to = direct
      ? V(side * 0.045, 0.026 * Math.sin(i * 7), -0.225)
      : V(
          (i % 3 === 0 ? side : -side) * (0.53 + 0.22 * (i % 9)),
          i % 4 === 0 ? 1.1 : 0.73 * Math.sin(i * 2.3),
          0.35,
        );
    return {
      start,
      span,
      from,
      to,
      direct,
      side,
      arc: direct ? 0.27 + 0.07 * (i % 3) : 0.31 + ((i * 7) % 19) * 0.094,
    };
  });
  return {
    draw(t, reduced) {
      let count = 0;
      arcs.forEach(({ start, span, from, to, direct, side, arc }, i) => {
        const u = (t - start) / span;
        if (u < 0 || u >= 1 - 1e-8 || (reduced && !direct && i % 4)) return;
        o.position.lerpVectors(from, to, u);
        o.position.y += 4 * u * (1 - u) * arc;
        const spin = (1 - u) * (reduced ? 0.5 : k);
        o.rotation.set(
          0.06 + spin * (direct ? 1 : 2.5),
          spin * side * 0.55,
          side * (0.21 + spin * (1 + (i % 3) * 0.5)),
        );
        o.updateMatrix();
        page.setMatrixAt(count, o.matrix);
        for (let a = 0; a < 2; a++) {
          o.translateZ(a ? -0.021 : 0.0105);
          o.updateMatrix();
          cover.setMatrixAt(count * 2 + a, o.matrix);
          cover.setColorAt(count * 2 + a, colors[i % colors.length]);
        }
        count++;
      });
      page.count = count;
      cover.count = count * 2;
      page.instanceMatrix.needsUpdate = cover.instanceMatrix.needsUpdate = true;
      if (cover.instanceColor) cover.instanceColor.needsUpdate = true;
    },
    dispose() {
      page.material.dispose();
      cover.material.dispose();
      plate.dispose();
    },
  };
}

// Blood on the lens follows the same clock as the books, including tab suspension.
export function sprayLens(host) {
  const c = document.createElement("canvas");
  c.className = "inkLens";
  c.setAttribute("aria-hidden", "true");
  host.append(c);
  const g = c.getContext("2d");
  const stains = hits.map((at, i) => {
    const sign = order[bookTimes.indexOf(at)] || (finale.strikes.indexOf(at) % 2 ? 1 : -1);
    const x = 0.5 + Math.sign(sign) * (0.087 + 0.034 * (i % 4));
    const y = 0.5 + Math.sin(i * 23) * 0.157;
    const rays = Array.from({ length: 38 }, (_, j) => {
      const a = j * 2.399 + i * 0.76;
      const r = 0.043 + (0.38 * ((i * 17 + j * 43) % 71)) / 71;
      return {
        a,
        dx: r * Math.cos(a),
        dy: r * Math.sin(a),
        r: 0.003 + (0.017 * ((j * 29) % 41)) / 41,
      };
    });
    return { at, x, y, rays };
  });
  return (t, reduced) => {
    const scale = Math.min(1.5, 1280 / Math.max(innerWidth, innerHeight));
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale),
      d = Math.min(w, h);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    g.clearRect(0, 0, w, h);
    stains.forEach(({ at, x, y, rays }, i) => {
      const age = t - at;
      if (age < 0 || age > 2.5) return;
      const burst = reduced ? 1 : 1 - (1 - Math.min(1, age * 3.9 + 0.38)) ** 3;
      const opacity = (1 - smooth((age - 0.32) / 2.18)) * (reduced ? 0.53 : 0.93);
      const cx = w * x,
        cy = h * y;
      g.save();
      g.translate(cx, cy);
      const fill = g.createLinearGradient(-d * 0.14, -d * 0.06, d * 0.16, d * 0.05);
      for (let n = 0; n <= 6; n++)
        fill.addColorStop(n / 6, "hsl(" + ((i * 73 + n * 60) % 360) + ",94%,55%)");
      g.fillStyle = fill;
      g.globalAlpha = opacity * (1 - smooth(age / 0.54));
      g.beginPath();
      for (let n = 0; n < 108; n++) {
        const a = (n * k) / 108,
          r =
            d *
            burst *
            (0.042 +
              0.019 * Math.cos(5 * a) +
              0.006 * Math.sin(11 * a) +
              0.077 * Math.max(0, Math.cos(13 * a + i)) ** 8);
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.globalAlpha = opacity;
      rays.forEach(({ a, dx, dy, r }, j) => {
        const drip = reduced ? 0 : Math.min(age, 1.5) ** 2 * r * 2;
        const px = dx * d * burst,
          py = (dy * burst + drip) * d;
        const size = r * d * burst;
        g.fillStyle = "hsl(" + ((j * 39 + i * 73) % 360) + ",96%,53%)";
        g.beginPath();
        g.ellipse(px, py, size * (1 + 3 * (1 - burst)), size * 0.69, a + drip, 0, k);
        g.fill();
        if (j % 3 === 0) {
          g.fillStyle = "#fff9";
          g.beginPath();
          g.arc(px - size * 0.25, py - size * 0.22, size * 0.22, 0, k);
          g.fill();
        }
      });
      g.restore();
    });
  };
}
