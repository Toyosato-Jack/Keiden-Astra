import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { makeStage } from "./stunt.js";
import { idolPoses } from "./idol-flight.js";
import { finale, newCut } from "./ending.js";

// Run the real cutscene transforms without a WebGL context.
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      scale() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
    }),
  }),
};
const v = (...args) => new T.Vector3(...args);
const loader = new GLTFLoader();
const poses = await Promise.all(
  idolPoses.map(async (name) => {
    const b = readFileSync(name);
    return (
      await loader.parseAsync(
        b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
        "",
      )
    ).scene;
  }),
);
const focus = v(-0.13, -1.62, 1.32);
const sides = ["Left", "Right"];
function bounds(o, cam) {
  const p = v(),
    box = new T.Box3();
  o.traverseVisible((m) => {
    if (!m.isMesh) return;
    const a = m.geometry.attributes.position;
    for (let j = 0; j < a.count; j++) {
      p.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld);
      if (cam) p.project(cam);
      box.expandByPoint(p);
    }
  });
  return box;
}
function run(index, aspect, last) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(56, aspect, 0.16, 1050);
  const car = new T.Group();
  car.position.set(-26, -4.74, 34);
  car.updateMatrix();
  const mission = {
    last,
    idol: 1,
    client: 2,
    models: [new T.Group(), ...poses],
    cut: newCut("idol", 0),
  };
  const stage = makeStage({
    scene,
    cam,
    dyn: [{ j: 0, x: { n: 1 }, car }],
    path: () => ({ pos: v() }),
    batches: {},
    mission,
  });
  function frame(t) {
    mission.cut.t = t;
    const target = v();
    stage.camera(1000 * t, cam.position, target);
    cam.fov = mission.cut.fov ?? 56;
    cam.updateProjectionMatrix();
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
  }
  frame(finale.blast - 0.01);
  assert(!scene.getObjectByName("IdolShoes"));
  const original = Math.random;
  try {
    Math.random = () => (index + 0.5) / 3;
    frame(finale.blast);
  } finally {
    Math.random = original;
  }
  const pair = scene.getObjectByName("IdolShoes");
  const body = scene.getObjectByName(idolPoses[index]);
  assert(body);
  assert(pair);
  const pool = scene.children
    .flatMap((n) => n.children)
    .find((n) => n.material?.uniforms?.prism);
  assert(pool);

  assert.equal(pair.children.length, 2);
  assert.equal(body.getObjectByName("Loafer_Left"), undefined);
  const shoes = sides.map((s) => pair.getObjectByName("Loafer_" + s));
  for (const side of sides) {
    assert(body.getObjectByName(side + "_sock"));
    assert(poses[index].getObjectByName("Loafer_" + side));
  }
  frame(finale.contacts[0]);
  const airborne = shoes.map((o) => bounds(o).min.y - focus.y);
  assert(airborne[0] > 0.02 && airborne[1] > airborne[0]);
  let lastPos;
  for (const t of [finale.landing, finale.photo, finale.turn - 0.01]) {
    frame(t);
    assert.equal(scene.getObjectByName(idolPoses[index]), body);
    assert.equal(
      pool.material.uniforms.prism.value,
      last && t > finale.landing ? t : -1,
    );
    assert.equal(scene.getObjectByName("IdolShoes"), pair);
    const coords = shoes.map((o) => o.getWorldPosition(v()));
    if (lastPos)
      for (let i = 0; i < 2; i++)
        assert(coords[i].distanceTo(lastPos[i]) < 1e-6);
    lastPos = coords;
    assert(coords[0].distanceTo(coords[1]) > 0.38);
    for (let i = 0; i < 2; i++) {
      const box = bounds(shoes[i]);
      const floor = box.min.y - focus.y;
      assert(floor >= -0.001 && floor < 0.003);
      assert(box.getCenter(v()).distanceTo(focus) < 1.1);
      const expected = poses[index]
        .getObjectByName("Loafer_" + sides[i])
        .position.clone()
        .applyMatrix4(body.matrixWorld);
      assert(coords[i].distanceTo(expected) < 0.002);
    }
    const b = bounds(body, cam).union(bounds(pair, cam));
    const edge = Math.max(-b.min.x, b.max.x, -b.min.y, b.max.y);
    if (edge > 0.975)
      console.log(
        idolPoses[index],
        aspect,
        t,
        "edge",
        edge,
        b.min.toArray().slice(0, 2),
        b.max.toArray().slice(0, 2),
      );
    assert(edge < 1);
  }
  stage.dispose();
  assert(!scene.getObjectByName("IdolShoes"));
  assert(!scene.getObjectByName(idolPoses[index]));
}
for (const aspect of [
  0.38,
  390 / 844,
  9 / 16,
  0.85,
  1,
  1.5,
  16 / 9,
  844 / 390,
]) {
  for (const last of [false, true])
    for (let i = 0; i < 3; i++) run(i, aspect, last);
}
console.log(
  "PASS: 48 cases: both modes, three poses, separate shoes, framing, red/prism effects and cleanup",
);
