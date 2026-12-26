import * as T from "three";

// A smooth implicit anatomical surface. Intersecting muscles are blended
// before triangulation, so the body is one continuous skin, not stacked balls.
export function thoroughbredSkin(step = 0.082) {
  const ellipsoids = [
    [-0.1, 1.43, 0, 0.84, 0.4, 0.31, 0], // rib cage
    [-0.68, 1.49, 0, 0.43, 0.4, 0.31, 0.16], // rump
    [-0.49, 1.22, 0, 0.43, 0.21, 0.27, -0.12],
    [0.5, 1.48, 0, 0.39, 0.43, 0.29, -0.17], // chest
    [0.33, 1.68, 0, 0.46, 0.22, 0.24, -0.13], // withers
    [0.66, 1.74, 0, 0.28, 0.5, 0.21, -0.58],
    [0.87, 1.99, 0, 0.22, 0.42, 0.175, -0.57],
    [1.08, 2.19, 0, 0.2, 0.29, 0.15, -0.72],
    [1.26, 2.21, 0, 0.25, 0.22, 0.155, -0.35], // skull
    [1.38, 2.1, 0, 0.33, 0.137, 0.131, -0.61],
    [1.57, 1.96, 0, 0.17, 0.12, 0.145, -0.4], // muzzle
    [1.22, 2.04, 0, 0.12, 0.2, 0.142, -0.5], // jaw
    [-0.68, 1.25, 0.214, 0.25, 0.3, 0.15, 0.12],
    [-0.68, 1.25, -0.214, 0.25, 0.3, 0.15, 0.12],
    [0.53, 1.28, 0.196, 0.21, 0.31, 0.13, -0.18],
    [0.53, 1.28, -0.196, 0.21, 0.31, 0.13, -0.18],
  ].map(([x, y, z, a, b, c, r]) => ({
    x,
    y,
    z,
    a,
    b,
    c,
    co: Math.cos(r),
    si: Math.sin(r),
  }));
  function field(x, y, z) {
    let d = 10;
    for (const e of ellipsoids) {
      const dx = x - e.x,
        dy = y - e.y,
        dz = z - e.z,
        u = dx * e.co + dy * e.si,
        v = -dx * e.si + dy * e.co,
        k0 = Math.hypot(u / e.a, v / e.b, dz / e.c),
        k1 = Math.hypot(u / (e.a * e.a), v / (e.b * e.b), dz / (e.c * e.c)),
        q = k1 < 1e-8 ? -Math.min(e.a, e.b, e.c) : (k0 * (k0 - 1)) / k1;
      const h = Math.max(0.072 - Math.abs(q - d), 0) / 0.072;
      d = Math.min(d, q) - h * h * 0.018;
    }
    return d;
  }
  const min = [-1.22, 0.91, -0.48],
    max = [1.8, 2.56, 0.48],
    n = max.map((v, i) => Math.ceil((v - min[i]) / step) + 1),
    [nx, ny, nz] = n,
    data = new Float32Array(nx * ny * nz),
    idx = (x, y, z) => x + nx * (y + ny * z);
  const pos = (x, y, z) => [
    min[0] + x * step,
    min[1] + y * step,
    min[2] + z * step,
  ];
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) data[idx(x, y, z)] = field(...pos(x, y, z));
  const corners = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    tetra = [
      [0, 5, 1, 6],
      [0, 1, 2, 6],
      [0, 2, 3, 6],
      [0, 3, 7, 6],
      [0, 7, 4, 6],
      [0, 4, 5, 6],
    ];
  const vertices = [],
    normals = [],
    color = [];
  const normal = (p) => {
    const [x, y, z] = p,
      e = 0.002;
    return new T.Vector3(
      field(x + e, y, z) - field(x - e, y, z),
      field(x, y + e, z) - field(x, y - e, z),
      field(x, y, z + e) - field(x, y, z - e),
    ).normalize();
  };
  const vertex = (p, n) => {
    vertices.push(...p);
    normals.push(n.x, n.y, n.z);
    const [x, y, z] = p;
    const detail =
      0.97 +
      0.025 * Math.sin(x * 31 + y * 23 + Math.sin(z * 43)) -
      0.12 * Math.max(0, 1.49 - y);
    color.push(detail, detail, detail);
  };
  const tri = (a, b, c) => {
    const na = normal(a),
      nb = normal(b),
      nc = normal(c);
    const cross = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(
      new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
    );
    if (cross.dot(na) < 0) {
      vertex(a, na);
      vertex(c, nc);
      vertex(b, nb);
    } else {
      vertex(a, na);
      vertex(b, nb);
      vertex(c, nc);
    }
  };
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        const values = corners.map(
          ([a, b, c]) => data[idx(x + a, y + b, z + c)],
        );
        if (values.every((v) => v >= 0) || values.every((v) => v < 0)) continue;
        const p = corners.map(([a, b, c]) => pos(x + a, y + b, z + c));
        const cut = (i, j) => {
          const t = values[i] / (values[i] - values[j]);
          return p[i].map((v, k) => v + (p[j][k] - v) * t);
        };
        for (const t of tetra) {
          const inside = t.filter((i) => values[i] < 0),
            out = t.filter((i) => values[i] >= 0);
          if (inside.length === 1) {
            const i = inside[0];
            tri(...out.map((j) => cut(i, j)));
          } else if (inside.length === 3) {
            const i = out[0];
            tri(...inside.map((j) => cut(i, j)));
          } else if (inside.length === 2) {
            const [i, j] = inside,
              [a, b] = out;
            const A = cut(i, a),
              B = cut(i, b),
              C = cut(j, a),
              D = cut(j, b);
            tri(A, B, C);
            tri(B, D, C);
          }
        }
      }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  return geo;
}

// Cloth curves over the back and down both flanks; no flat disc decal.
export function saddleCloth() {
  const v = [],
    idx = [],
    nx = 8,
    nz = 16;
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const x = -0.46 + (0.78 * i) / nx,
        a = -1.25 + (2.5 * j) / nz;
      v.push(x, 1.43 + 0.435 * Math.cos(a), 0.336 * Math.sin(a));
    }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = i * (nz + 1) + j,
        b = a + nz + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
