import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const V = (...p) => new T.Vector3(...p),
  clamp = (x) => Math.min(1, Math.max(0, x));
let models;
export function loadDrivers() {
  const loader = new GLTFLoader();
  return (models ??= Promise.all(
    ["train_driver.glb", "train_driver_downed.glb"].map((f) =>
      loader.loadAsync(f).then((g) => g.scene),
    ),
  ).catch((e) => {
    models = null;
    throw e;
  }));
}
// Camera-space picking against oriented car bodies. Always select the nearest visible hit.
export function pickTrain(camera, dyn) {
  const ray = new T.Ray(camera.position.clone(), camera.getWorldDirection(V()));
  const hull = new T.Box3(V(-7.97, 0.44, -1.5), V(7.97, 3.83, 1.5));
  let nearest = 225,
    hit = null;
  for (const { car, x } of dyn) {
    if (car.hide || x.out || x.end || car.offCamera) continue;
    let local = ray.clone().applyMatrix4(car.matrix.clone().invert());
    let point = local.intersectBox(hull, V());
    if (!point) continue;
    point.applyMatrix4(car.matrix);
    const distance = camera.position.distanceTo(point);
    if (distance < nearest) {
      nearest = distance;
      hit = { point, n: x.n };
    }
  }
  return hit;
}
// Sample a small turbulent density field once for all the smoke and flames.
function plumeTexture() {
  const size = 128,
    data = new Uint8Array(size * size * 4);
  const noise = Array.from({ length: 128 * 128 }, () => Math.random());
  const at = (x, y) => noise[(x & 127) + 128 * (y & 127)];
  const smooth = (a) => a * a * (3 - 2 * a);
  const lerp = (a, b, t) => a + (b - a) * t;
  function sample(x, y) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const u = smooth(x - ix),
      v = smooth(y - iy);
    return lerp(
      lerp(at(ix, iy), at(ix + 1, iy), u),
      lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u),
      v,
    );
  }
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const r = Math.hypot(i - 64, j - 64) / 63;
      let n = 0;
      for (let scale = 1; scale <= 32; scale *= 2)
        n += (sample((i * scale) / 22, (j * scale) / 22) - 0.5) / scale;
      const f = 4 * (i + j * size);
      data[f] =
        data[f + 1] =
        data[f + 2] =
          Math.round(255 * clamp(1.05 - 0.6 * r + n * 0.85));
      data[f + 3] = Math.round(
        255 * clamp((1 - r) * 4) * smooth(clamp((0.76 - r + n * 0.6) * 1.6)),
      );
    }
  const tex = new T.DataTexture(data, size, size);
  tex.needsUpdate = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}
function burst(scene, cam, texture, point) {
  const group = new T.Group();
  group.position.copy(point);
  scene.add(group);
  const geo = new T.PlaneGeometry(2, 2),
    bits = new T.BoxGeometry(0.14, 0.22, 0.54),
    spark = new T.BoxGeometry(0.044, 0.044, 0.75);
  const meshes = [],
    colors = [0xffe7a8, 0xff7910, 0xf43607, 0x494346, 0x25252a, 0xff9629];
  const glow = new T.PointLight(0xff7424, 600, 30);
  group.add(glow);
  const velocities = [];
  let start;
  for (let k = 0; k < 6; k++) {
    const count = [8, 14, 16, 20, 32, 68][k];
    const mat = new T.MeshBasicMaterial({
      color: colors[k],
      map: k < 4 ? texture : null,
      transparent: k !== 4,
      depthWrite: k === 4,
      blending: k < 3 || k === 5 ? T.AdditiveBlending : T.NormalBlending,
    });
    const m = new T.InstancedMesh(
      k === 5 ? spark : k === 4 ? bits : geo,
      mat,
      count,
    );
    m.frustumCulled = false;
    m.renderOrder = k === 3 ? 1 : 2;
    group.add(m);
    meshes.push(m);
    for (let j = 0; j < count; j++) {
      const v = V(
        Math.random() * 2 - 1,
        Math.random() * 1.65 - 0.29,
        Math.random() * 2 - 1,
      );
      if (k === 5) v.normalize().multiplyScalar(1 + Math.random() * 0.75);
      velocities.push(v);
    }
  }
  const obj = new T.Object3D(),
    axis = V(0, 0, 1),
    dir = V();
  return function tick(now) {
    if (start === undefined && now !== Infinity) start = now;
    const t = now === Infinity ? Infinity : Math.max(0.014, now - start);
    if (t >= 2.3) {
      scene.remove(group);
      geo.dispose();
      bits.dispose();
      spark.dispose();
      for (let m of meshes) {
        m.material.dispose();
        m.dispose();
      }
      return false;
    }
    glow.intensity = 1200 * Math.exp(-6 * t);
    let id = 0;
    meshes.forEach((m, k) => {
      const smoke = k === 3,
        debris = k === 4,
        ember = k === 5;
      m.material.opacity = smoke
        ? 0.82 * clamp((2.2 - t) / 1.1) * clamp(t * 6)
        : ember
          ? clamp(1.5 - t * 2.1)
          : clamp(1.42 - t * (3.1 - k * 0.7));
      m.visible = m.material.opacity > 0 || debris;
      for (let j = 0; j < m.count; j++) {
        const v = velocities[id++];
        obj.position
          .copy(v)
          .multiplyScalar(
            ember
              ? 15 * t
              : debris
                ? 11 * t
                : smoke
                  ? 1 + 2 * t
                  : 0.62 + 3.3 * t,
          );
        obj.position.y +=
          debris || ember ? -10 * t * t : smoke ? 3 * t : 1.7 * t;
        if (debris)
          obj.rotation.set(v.y * 4 + t * 6, v.z * 3 + t * 5, v.x + t * 4);
        else if (ember)
          obj.quaternion.setFromUnitVectors(
            axis,
            dir
              .copy(v)
              .setY(v.y - 1.33 * t)
              .normalize(),
          );
        else {
          obj.quaternion.copy(cam.quaternion);
          obj.rotateZ(j * 1.79 + v.x * t * 1.3);
        }
        const r = ember
          ? clamp(1.1 - t)
          : debris
            ? clamp(2.1 - t)
            : smoke
              ? (1.3 + t) * (0.68 + j * 0.052)
              : (0.98 + 1.67 * Math.sin(Math.min(1, t * 4) * 1.5)) *
                (0.64 + j * 0.056);
        obj.scale.setScalar(r);
        obj.updateMatrix();
        m.setMatrixAt(j, obj.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
    return true;
  };
}
export function makeStage({ scene, cam, dyn, path, batches, mission }) {
  const texture = plumeTexture();
  const actor = dyn.find((o) => o.j === 0 && o.x.n === mission.idol);
  const [seat, down] = mission.models.map((x) => x.clone(true));
  // glTF faces +Z, rolling stock +X. Both use metres.
  const rig = new T.Group();
  seat.rotation.y = Math.PI / 2;
  seat.position.set(4.1, 1.35, 0);
  seat.scale.setScalar(1.17);
  rig.add(seat);
  scene.add(rig, down);
  down.visible = false;
  const fill = new T.PointLight(0xffeed9, 0, 6);
  scene.add(fill);
  const cabin = new T.Group();
  rig.add(cabin);
  const fittings = new T.MeshStandardMaterial({
    color: 0x273242,
    metalness: 0.33,
    roughness: 0.52,
  });
  const block = new T.BoxGeometry();
  for (let [x, y, z, w, h, d] of [
    [3.04, 2.42, 0, 0.17, 2.75, 2.8],
    [4.3, 1.31, 0, 2.7, 0.08, 2.8],
    [4.3, 3.69, 0, 2.7, 0.12, 2.8],
    [4.24, 2.5, 1.33, 2.4, 2.4, 0.08],
    [3.56, 2.6, -1.28, 0.14, 2.2, 0.12],
  ]) {
    let o = new T.Mesh(block, fittings);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    cabin.add(o);
  }
  const crowd = Object.values(batches).filter((b) => b.mat === "people");
  const eye = path(2, -3.08, 4.74).pos,
    focus = eye.clone().add(V(-0.33, -0.62, 1.56));
  let blasts = [],
    thrown = false;
  function rush(u) {
    for (const b of crowd) {
      const array = b.mesh.instanceMatrix.array;
      b.mesh.frustumCulled = false;
      for (const it of b.items) {
        const e = it.m.elements,
          o = it.i * 16 + 12;
        const { id, foot } = it.person;
        const row = Math.floor(id / 170),
          col = (id % 170) - 132;
        const slot = row >= 6 ? row - 6 : row + 10;
        const phase = col * 73.1 + row * 127.37;
        const f = clamp((u - 0.08 * Math.abs(Math.sin(phase))) * 1.25);
        const s = f * f * (3 - 2 * f);
        const dx = col * 0.65 + (slot % 2) * 0.31 + Math.sin(phase) * 0.05;
        const dz = -0.83 - slot * 0.72;
        const dy = -1.56 + slot * 0.28 + 0.085 * Math.sin(phase + u * 22);
        array[o] = e[12] + (eye.x + dx - foot.x) * s;
        array[o + 1] = e[13] + (eye.y + dy - foot.y) * s;
        array[o + 2] = e[14] + (eye.z + dz - foot.z) * s;
        if (e[5] > 0.68 && e[5] < 0.76) {
          const angle = s * (1.7 + 0.22 * Math.cos(phase + u * 12));
          array[o - 7] = Math.cos(angle) * 0.7;
          array[o - 6] = -Math.sin(angle) * 0.7;
          array[o - 3] = Math.sin(angle) * e[10];
          array[o - 2] = Math.cos(angle) * e[10];
          array[o + 1] += 0.43 * s;
          array[o + 2] += 0.32 * s;
        }
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function camera(now, pos, target) {
    const cut = mission.cut,
      elapsed = cut ? (now - cut.start) / 1000 : 0;
    rig.position.copy(actor.car.position);
    rig.quaternion.copy(actor.car.quaternion);
    rig.visible = !actor.car.hide && actor.car.dist < 75;
    cabin.visible = false;
    if (!cut || cut.type !== "idol" || elapsed < 0.25) return;
    cut.directing = true;
    const t = elapsed;
    const local = (x, y, z) => V(x, y, z).applyMatrix4(actor.car.matrix);
    let origin = local(4.1, 2.46, 0);
    rig.visible = t < 2.18;
    cabin.visible = true;
    if (t < 2.18) {
      actor.car.hide = true;
      pos.copy(local(5.58 - 0.22 * t, 2.87, -0.7 + 0.18 * t));
      target.copy(local(4.03, 2.51, 0));
      fill.position.copy(pos);
      fill.intensity = 4;
    } else {
      for (const o of dyn) if (o.x.n === mission.idol) o.car.hide = true;
      if (!thrown) {
        blasts.push(burst(scene, cam, texture, origin));
        thrown = true;
      }
      let u = clamp((t - 2.18) / 1.52);
      down.visible = true;
      down.position.copy(origin).lerp(focus, u);
      down.position.y +=
        Math.sin(u * Math.PI) * Math.min(6, eye.distanceTo(origin) * 0.25);
      const a = clamp((t - 3.98) / 0.93);
      const pivot = a * a * (3 - 2 * a);
      down.rotation.set(
        -0.38 * Math.sin(u * Math.PI),
        (cam.aspect < 0.85 ? -1.36 : -0.31) * u + 0.19 * (1 - u),
        0.37 * (1 - u),
      );
      pos.copy(eye);
      pos.y += 1.46 * u * (1 - pivot);
      target.copy(down.position);
      fill.position.copy(pos);
      fill.intensity = 3;
      if (t > 3.98) {
        const yaw = 0.21 + pivot * (Math.PI - 0.21);
        target
          .copy(pos)
          .add(V(-Math.sin(yaw), -1.3 * (1 - pivot), Math.cos(yaw)));
        if (t > 4.5) rush((t - 4.5) / 2.32);
      }
    }
  }
  return {
    camera,
    pick: () => pickTrain(cam, dyn),
    explode(point) {
      blasts.push(burst(scene, cam, texture, point));
    },
    draw(now) {
      blasts = blasts.filter((f) => f(now / 1000));
    },
    dispose() {
      texture.dispose();
      blasts.forEach((f) => f(Infinity));
      fittings.dispose();
      scene.remove(rig, down);
      block.dispose();
    },
  };
}
