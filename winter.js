// One-off Christmas event. Use absolute JST instants, not the device timezone.
// The end timestamp is exclusive and checked during every rendered race frame.
export const winterStart = Date.parse("2026-12-25T00:00:00+09:00");
export const winterEnd = Date.parse("2026-12-26T00:00:00+09:00");
export const christmasActive = (now = Date.now()) =>
  now >= winterStart && now < winterEnd;

import * as T from "three";
const tau = Math.PI * 2;
export const christmasColor = (client, n) =>
  client === n ? "#14151b" : "#dc122c";
// The hat crown has a curved, soft drooping tip rather than a rigid cone.
// All parts have shared geometry; existing instancing keeps the crowd inexpensive.
export function santaGeometry() {
  const rings = [
    [0, 0.48, 0],
    [0.1, 0.49, 0],
    [0.3, 0.43, 0.015],
    [0.48, 0.3, 0.06],
    [0.64, 0.19, 0.19],
    [0.73, 0.12, 0.36],
    [0.71, 0.075, 0.52],
    [0.61, 0.025, 0.66],
  ];
  const vertices = [],
    indices = [],
    sides = 16;
  for (const [y, r, x] of rings)
    for (let i = 0; i <= sides; i++) {
      const a = (i * tau) / sides;
      const fold = 1 + 0.04 * Math.sin(3 * a + y * 7);
      vertices.push(x + r * Math.cos(a) * fold, y, r * Math.sin(a) * fold);
    }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < sides; i++) {
      const a = j * (sides + 1) + i,
        b = a + sides + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const body = new T.BufferGeometry();
  body.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  body.setIndex(indices);
  body.computeVertexNormals();
  const brim = new T.CylinderGeometry(0.52, 0.52, 0.14, 20, 1).translate(
    0,
    0.055,
    0,
  );
  const pom = new T.SphereGeometry(0.135, 12, 8).translate(0.66, 0.6, 0);
  for (const g of [body, brim, pom]) g.userData.christmas = true;
  return { body, brim, pom };
}

function snowSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d"),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.32, "#ffffffed");
  g.addColorStop(0.68, "#ffffff69");
  g.addColorStop(1, "#ffffff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}
// Camera-local snowfall and train-local snow clouds. Neither changes physics,
// vehicle meshes, race data, or the normal weather outside the event.
export function snowScene(scene, { heavy, mobile }) {
  const sprite = snowSprite(),
    count = heavy ? (mobile ? 7200 : 10000) : mobile ? 1500 : 2700;
  const points = new Float32Array(count * 3),
    seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 4; j++) seeds[i * 4 + j] = Math.random();
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage),
  );
  const mat = new T.PointsMaterial({
    map: sprite,
    color: 0xf7fbff,
    size: heavy ? 0.34 : 0.19,
    transparent: true,
    opacity: heavy ? 0.8 : 0.86,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const flakes = new T.Points(geo, mat);
  flakes.name = "Christmas snowfall";
  flakes.frustumCulled = false;
  scene.add(flakes);
  flakes.visible = false;
  const perTrain = heavy ? (mobile ? 40 : 58) : 0,
    max = 10 * perTrain,
    plumePoints = new Float32Array(max * 3),
    sizes = new Float32Array(max),
    alphas = new Float32Array(max);
  const plumeGeo = new T.BufferGeometry();
  for (const [name, array, n] of [
    ["position", plumePoints, 3],
    ["puffSize", sizes, 1],
    ["puffAlpha", alphas, 1],
  ])
    plumeGeo.setAttribute(
      name,
      new T.BufferAttribute(array, n).setUsage(T.DynamicDrawUsage),
    );
  const plumeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { screen: { value: 600 } },
    vertexShader: `attribute float puffSize,puffAlpha;uniform float screen;varying float opacity;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(puffSize*screen/max(.3,-p.z),1.,110.);opacity=puffAlpha;}`,
    fragmentShader: `varying float opacity;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*4.)*(1.-smoothstep(.72,1.,d));gl_FragColor=vec4(.91,.96,1.,opacity*a);}`,
  });
  const clouds = new T.Points(plumeGeo, plumeMat);
  clouds.name = "Christmas snow spray";
  clouds.frustumCulled = false;
  clouds.visible = false;
  scene.add(clouds);
  const p = new T.Vector3(),
    tmp = new T.Vector3();
  function draw(enabled, t, pos, tunnel, dyn, camera, screen) {
    flakes.visible = enabled && !tunnel;
    clouds.visible = enabled && heavy && !tunnel;
    if (!flakes.visible) return;
    const wind = heavy ? 4.5 : 1.2;
    const area = heavy ? 34 : 52,
      wrap = (x, n) => ((x % n) + n) % n;
    for (let i = 0; i < count; i++) {
      const k = i * 3,
        s = i * 4,
        v = seeds[s + 3];
      points[k] =
        wrap(
          seeds[s] * area +
            t * wind * (0.55 + v * 0.65) +
            Math.sin(t * 1.7 + i) * 0.8,
          area,
        ) -
        area / 2;
      points[k + 1] =
        area / 2 -
        wrap(seeds[s + 1] * area + t * (1.9 + v * (heavy ? 4 : 1.5)), area);
      points[k + 2] =
        wrap(seeds[s + 2] * area + t * (heavy ? 2 : 0.4), area) - area / 2;
    }
    flakes.position.copy(pos);
    geo.attributes.position.needsUpdate = true;
    if (!clouds.visible) return;
    plumeMat.uniforms.screen.value = screen;
    let n = 0;
    for (const { car, x, j } of dyn) {
      if (j !== 0 || car.hide || x.vv < 2 || car.position.distanceTo(pos) > 135)
        continue;
      const speed = Math.min(65, x.vv);
      for (let i = 0; i < perTrain; i++) {
        const age = (t * (0.8 + speed * 0.006) + i * 0.381 + x.n * 0.16) % 1.35;
        const side = i % 2 ? 1 : -1;
        const phase = i * 11.73 + x.n;
        // Ejected snow curls up and trails the leading carriage, widening as it ages.
        tmp.set(
          7.2 - age * (11 + speed * 0.44),
          0.15 + age * (1.4 + speed * 0.065) + Math.abs(Math.sin(phase)),
          side * (1.3 + age * (2.9 + speed * 0.015)) +
            Math.sin(phase + t) * 0.58,
        );
        p.copy(tmp).applyMatrix4(car.matrix);
        plumePoints[n * 3] = p.x;
        plumePoints[n * 3 + 1] = p.y;
        plumePoints[n * 3 + 2] = p.z;
        sizes[n] = 1.45 + age * 3.6 + speed * 0.055;
        alphas[n] = (0.22 + Math.min(0.23, speed * 0.004)) * (1 - age / 1.4);
        n++;
      }
    }
    plumeGeo.setDrawRange(0, n);
    for (const a of Object.values(plumeGeo.attributes)) a.needsUpdate = true;
  }
  return {
    draw,
    flakes,
    clouds,
    dispose() {
      sprite.dispose();
      mat.dispose();
      plumeMat.dispose();
      geo.dispose();
      plumeGeo.dispose();
      scene.remove(flakes, clouds);
    },
  };
}
