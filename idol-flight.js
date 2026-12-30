import * as T from "three";
import { finale, sceneTime, smooth } from "./ending.js";

// These metre-scale GLBs open with the loafers beside the driver.
// Do not run their dressing clips during the cutscene.
export const idolPoses = [
  "Supine-Shoes.glb",
  "Side-Shoes.glb",
  "Prone-Shoes.glb",
];
const Y = new T.Vector3(0, 1, 0);
const firstImpact = sceneTime(finale.contacts[0]) - finale.blast;
const arcs = [
  [firstImpact + 0.06, 0.42, 0.21, 0.1],
  [firstImpact + 0.15, 0.49, 0.24, 0.12],
];

// All motion uses the same slowed clock as the blast, including skipped frames.
function shoeFlight(node, index, shadow) {
  const pivot = new T.Group();
  const box = new T.Box3();
  node.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox);
  });
  // Rotate around the centre of the shoe instead of the GLB ankle pivot.
  const centre = box.getCenter(new T.Vector3());
  const half = box.getSize(new T.Vector3()).multiplyScalar(0.5);
  const restQ = node.quaternion.clone();
  const rest = centre.clone().applyQuaternion(restQ).add(node.position);
  const side = Math.sign(rest.z);
  pivot.name = node.name + "_Flight";
  node.position.copy(centre).negate();
  node.quaternion.identity();
  pivot.add(node);

  const shade = shadow.clone();
  shade.material = shadow.material.clone();
  shade.scale.set(0.176, 0.16, 1);
  shadow.parent.add(shade);
  const toe = new T.Vector3(),
    axis = new T.Vector3(),
    inv = new T.Quaternion();
  const legs = arcs[index],
    end = legs.reduce((a, b) => a + b);
  function update(time, reduced) {
    let age = time,
      bounce = 0;
    while (bounce < legs.length && age >= legs[bounce]) {
      age -= legs[bounce++];
    }
    const duration = legs[bounce] || 0;
    const u = duration ? age / duration : 1;
    const lift = 0.5 * 9.81 * duration * duration * u * (1 - u);
    const wave = Math.sin(Math.PI * u);
    const spin = reduced ? 0 : index ? -1 : 1;
    const progress = Math.min(1, time / legs[0]);
    const skid = 1 - smooth((time - legs[0]) / (end - legs[0]));
    pivot.position.copy(rest);
    pivot.position.x += (index ? 0.126 : -0.095) * skid;
    pivot.position.z +=
      side * (0.104 * skid + 0.16 * Math.sin(Math.PI * progress));
    pivot.quaternion.copy(restQ);
    if (!bounce) {
      pivot.rotateX(spin * Math.PI * 2 * (index + 1) * u);
      pivot.rotateZ(spin * 0.94 * wave);
      pivot.rotateY(spin * 0.72 * wave);
    } else if (duration) {
      pivot.rotateZ((spin * wave * 0.38) / bounce);
      pivot.rotateX((-spin * wave * 0.23) / bounce);
    }
    // Keep the rotating sole above the tread on each contact.
    axis.copy(Y).applyQuaternion(inv.copy(pivot.quaternion).invert());
    const support =
      Math.abs(axis.x) * half.x +
      Math.abs(axis.y) * half.y +
      Math.abs(axis.z) * half.z;
    pivot.position.y = Math.max(support, rest.y + lift);
    return lift;
  }
  return { pivot, shade, toe, update };
}

export function launchIdol(poses, down, scene, shadow, random = Math.random) {
  // Pick only once, at the blast. Leave the three cached originals untouched.
  const choice = Math.floor(random() * poses.length);
  const body = poses[choice].clone(true);
  body.name = idolPoses[choice];
  down.add(body);
  const pair = new T.Group();
  pair.name = "IdolShoes";
  const shoes = ["Left", "Right"].map((side, i) => {
    const shoe = shoeFlight(body.getObjectByName("Loafer_" + side), i, shadow);
    pair.add(shoe.pivot);
    return shoe;
  });
  scene.add(pair);
  const offset = new T.Vector3();
  function update(t, origin, focus, incoming, flight, yaw, reduced) {
    const time = Math.max(0, sceneTime(t) - finale.blast);
    // Follow the long journey to the stand, then let the pair skid to rest.
    pair.position.copy(origin).lerp(focus, flight.approach);
    const slide = 1 - smooth((time - firstImpact) / 1.05);
    pair.position.addScaledVector(incoming, flight.approach * 0.45 * slide);
    pair.rotation.y = yaw;
    offset.subVectors(pair.position, focus);
    for (const shoe of shoes) {
      const lift = shoe.update(time, reduced);
      const { pivot, toe, shade } = shoe;
      shade.visible = flight.approach > 0.88 && lift < 0.68;
      if (!shade.visible) continue;
      shade.position.copy(pivot.position).applyAxisAngle(Y, yaw).add(offset);
      shade.position.y = -0.001;
      toe.set(0, 0, 1).applyQuaternion(pivot.quaternion).applyAxisAngle(Y, yaw);
      shade.rotation.set(-Math.PI / 2, Math.atan2(-toe.z, toe.x), 0, "YXZ");
      shade.material.opacity =
        smooth((flight.approach - 0.88) / 0.12) / (1 + 11 * lift);
    }
  }
  // The stage owns the shadow materials. The model cache owns the geometry.
  return {
    update,
    portraitYaw: body.name === "Side-Shoes.glb" ? 1.63 : 1.42,
    dispose: () => pair.removeFromParent(),
  };
}
