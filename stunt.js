import {hauntedShop} from "./mount-cast.js";
import { aisle, hallCut, hallBooks, throwPose } from "./air-finale.js";
import { idolPoses, launchIdol } from "./idol-flight.js";
import { furnace } from "./fire.js";
import { finale, flightAt, impactAt, poolAt, smooth } from "./ending.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const V = (...p) => new T.Vector3(...p),
  clamp = (x) => Math.min(1, Math.max(0, x));
const models = new Map();
export function loadDrivers() {
  const loader = new GLTFLoader();
  // No GLB fetch or decode during the shot. Retry only failed downloads.
  return Promise.all(
    ["train_driver.glb", ...idolPoses].map((name) => {
      if (!models.has(name)) {
        models.set(
          name,
          loader
            .loadAsync(name)
            .then((g) => {
              if (
                idolPoses.includes(name) &&
                (!g.scene.getObjectByName("Loafer_Left") ||
                  !g.scene.getObjectByName("Loafer_Right"))
              ) {
                throw new Error("Missing removable shoes in " + name);
              }
              return g.scene;
            })
            .catch((error) => {
              models.delete(name);
              throw error;
            }),
        );
      }
      return models.get(name);
    }),
  );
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
// A fixed wet footprint on the tread. Advancing the edge through a distance
// field keeps the older contours still as the pool spreads around the torso.
function bloodPool() {
  const material = new T.ShaderMaterial({
    uniforms: { extent: { value: 0 }, prism: { value: -1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float extent, prism;
      void main(){
        vec2 p=(vUv-.5)*2.6;
        float ripple=sin(47.*p.x+17.*p.y)*sin(51.*p.y-9.*p.x);
        vec2 flow=p+.092*sin(p.yx*6.+vec2(.4,1.))+
          .031*sin(p.yx*16.+p*4.)+.011*ripple;
        float d=length(flow);
        d=min(d,.36+length((flow-vec2(.44,-.18))*vec2(1.25,1.62)));
        d=min(d,.49+length((flow-vec2(-.58,.35))*vec2(1.51,1.24)));
        d+=.022*sin(19.*p.x+21.*p.y)*sin(9.*p.x-27.*p.y);
        float depth=extent-d;
        float edge=max(.005,fwidth(d));
        if(depth < -edge) discard;
        vec3 ink=mix(vec3(.33,.0025,.005),vec3(.076,.0007,.002),smoothstep(.0,.55,depth));
        float glint=(1.-smoothstep(.0,.023,abs(depth-.016)))*
          smoothstep(.25,.98,sin(p.x*13.+p.y*10.));
        ink *= .84+.066*ripple+.09*sin(p.x*9.+p.y*5.);
        if(prism>=0.){
        vec3 bands=.5+.5*cos(6.283*(vec3(0.,.666,.333)+d*1.3+p.x*.48+p.y*.23+prism*.075));
        ink=bands*bands*1.37+vec3(.014,.003,.009);
        }
        gl_FragColor=vec4(ink+glint*vec3(.16,.042,.034),.97*smoothstep(-edge,edge,depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pool = new T.Mesh(new T.PlaneGeometry(2.25, 1.94), material);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-0.24, -0.0035, 0.02);
  pool.renderOrder = 1;
  return pool;
}
// A clear tread at the camera aisle, with recessed seams and an elliptical contact shadow.
function landingSurface(point) {
  const floor = new T.Group();
  floor.position.copy(point);
  floor.visible = false;
  const shade = document.createElement("canvas");
  shade.width = 256;
  shade.height = 128;
  const ctx = shade.getContext("2d");
  ctx.scale(1, 0.5);
  const gradient = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  gradient.addColorStop(0, "#000000e6");
  gradient.addColorStop(0.55, "#00000080");
  gradient.addColorStop(1, "#0000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const pool = bloodPool();
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.38, 1.26),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.02, -0.002, 0.08);
  shadow.renderOrder = 2;
  floor.add(shadow, pool);
  const mat = new T.MeshStandardMaterial({ color: 0x454852, roughness: 0.89 });
  const surface = new T.Mesh(new T.BoxGeometry(3.2, 0.58, 3.2), mat);
  surface.position.y = -0.297;
  surface.receiveShadow = true;
  floor.add(surface);
  const lines = new T.MeshStandardMaterial({ color: 0x1f252f });
  const strip = new T.BoxGeometry(3.2, 0.004, 0.011);
  for (let i = -4; i <= 4; i++) {
    const seam = new T.Mesh(strip, lines);
    seam.position.set(0, -0.006, i * 0.32);
    floor.add(seam);
  }
  return { floor, shadow, pool };
}

export function makeStage({ scene, cam, dyn, path, batches, mission }) {
  const texture = plumeTexture();
  const inferno = mission.last ? furnace(scene, dyn, mission, cam) : null;
  const actor = dyn.find((o) => o.j === 0 && o.x.n === mission.idol);
  const [seated, ...poses] = mission.models;
  const seat = seated.clone(true);
  const down = new T.Group();
  let looseShoes;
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
  const takao=!!mission.flight?.takao;
  const hall = mission.flight && !takao ? path(aisle, -28.35 / 4.6, 4.14) : null;
  const eye = hall?.pos ?? path(2, -3.08, 4.74).pos;
  const focus = eye.clone().add(V(-0.13, -1.62, 1.32));
  const { floor, shadow, pool } = landingSurface(focus);
  scene.add(floor);
  let haunt;
  let books;
  const axisY = V(0,1,0);
  const hallOffset = (x,y,z) => V(x,y,z).applyAxisAngle(axisY, -(hall?.theta ?? 0));
  const people = new Set();
  for (const b of crowd) for (const part of b.items) people.add(part.person);
  for (const p of people) {
    const row = Math.floor(p.id / 170),
      col = (p.id % 170) - 132;
    const slot = row >= 6 ? row - 6 : row + 10;
    const phase = col * 73.1 + row * 127.37;
    const dx = col * 0.64 + (slot % 2) * 0.28 + Math.sin(phase) * 0.05;
    p.destination = hallOffset(
      dx,
      -1.56 + slot * 0.28,
      -1.08 - slot * 0.7 - Math.abs(dx) * 0.12,
    );
    p.phase = phase;
    p.crosses = hall ? row >= 14 : p.foot.z > eye.z;
    p.delay = 0.11 * Math.abs(Math.sin(phase));
    p.offset = V();
    p.near = row >= 6 && row <= 10 && Math.abs(col) < 8;
    p.front = row === 6 && col === 0;
  }
  // Use the existing instanced crowd; the riot allocates no new people meshes.
  const rioters = mission.last&&!mission.flight ? [...people].filter((p) => p.id % 3 !== 0) : [];
  const attackers = rioters
    .filter((p) => p.near && Math.abs((p.id % 170) - 132) <= 4)
    .filter((_, i) => i % 4 === 0)
    .slice(0, 8);
  const attackerSet = new Set(attackers);
  const riotSet = new Set(rioters);
  const movingParts = crowd.map((b) => [
    b,
    b.items.filter((it) => riotSet.has(it.person)),
  ]);
  const pivotMatrix = new T.Matrix4(),
    riotMatrix = new T.Matrix4();
  const tumble = new T.Object3D(),
    hitRay = new T.Ray(),
    targetPoint = V();
  let riotStart = null,
    previousRiot = -Infinity;
  for (const [i, p] of attackers.entries()) p.attackDelay = i * 1.1 + 1.35;
  function riot(now) {
    if (!mission.riot || mission.cut) return;
    if (riotStart === null) riotStart = now;
    if (now - previousRiot < 50) return;
    previousRiot = now;
    const t = (now - riotStart) / 1000;
    for (const p of rioters) {
      const phase = p.phase + t * (5 + (p.id % 7));
      const attack = attackerSet.has(p);
      p.offset.set(
        Math.sin(phase) * 0.38,
        Math.abs(Math.sin(phase * 1.7)) * 0.68,
        Math.cos(phase * 0.83) * 0.39,
      );
      p.angle = 0.36 * Math.sin(phase);
      if (p.flungAt !== undefined) {
        const u = (now - p.flungAt) / 1000;
        p.offset.copy(p.flingOrigin).addScaledVector(p.flingDir, u * 16);
        p.offset.y += 9 * u - 5 * u * u;
        p.angle = u * 7;
        p.gone = u > 2.8;
      } else if (attack) {
        const u = t - p.attackDelay;
        const cycle = u >= 0 ? u % 7.6 : -1;
        // Telegraph the charge, then withdraw; disabling the weapon is
        // enforced by the HUD and the actual click handler.
        const approach =
          cycle < 0
            ? 0
            : cycle < 3
              ? smooth(cycle / 3)
              : cycle < 3.8
                ? 1
                : 1 - smooth((cycle - 3.8) / 2.5);
        const lane = ((p.id % 5) - 2) * 0.35;
        targetPoint.copy(eye).add(V(lane, -1.45, -0.77));
        p.offset.add(targetPoint.sub(p.foot).multiplyScalar(approach));
        p.angle *= 0.55;
        if (cycle >= 3 && cycle < 3.8 && p.lastStrike !== Math.floor(u / 7.6)) {
          p.lastStrike = Math.floor(u / 7.6);
          mission.onCrowdHit?.(now);
        }
      }
    }
    for (const [b, items] of movingParts) {
      if (!items.length) continue;
      for (const it of items) {
        const p = it.person;
        // Rotate each complete person about their feet, not individual facial parts.
        tumble.position.copy(p.foot).add(p.offset);
        tumble.rotation.set(p.angle * 0.53, p.angle * 0.3, p.angle);
        tumble.scale.setScalar(p.gone ? 0 : 1);
        tumble.updateMatrix();
        pivotMatrix.makeTranslation(-p.foot.x, -p.foot.y, -p.foot.z);
        riotMatrix.multiplyMatrices(tumble.matrix, pivotMatrix).multiply(it.m);
        b.mesh.setMatrixAt(it.i, riotMatrix);
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function pickRiot() {
    const train = pickTrain(cam, dyn);
    if (!mission.riot || mission.cut) return train;
    hitRay.set(cam.position, cam.getWorldDirection(direction));
    let nearest = train ? cam.position.distanceTo(train.point) : 225,
      hit = train;
    for (const p of rioters) {
      if (p.flungAt !== undefined) continue;
      targetPoint
        .copy(p.foot)
        .add(p.offset)
        .add(V(0, 0.95, 0));
      const distance = hitRay
        .closestPointToPoint(targetPoint, hand)
        .distanceTo(targetPoint);
      const along = cam.position.distanceTo(hand);
      if (distance < 0.56 && along < nearest && along > 0.15) {
        nearest = along;
        hit = { person: p, point: hand.clone() };
      }
    }
    return hit;
  }
  function fling(p, now) {
    if (p.flungAt !== undefined) return;
    p.flungAt = now;
    p.flingOrigin = p.offset.clone();
    p.flingDir = p.foot
      .clone()
      .add(p.offset)
      .sub(cam.position)
      .setY(0)
      .normalize();
  }
  const bone = new T.Object3D(),
    vertical = V(0, 1, 0),
    direction = V(),
    shoulder = V(),
    hand = V();
  let blasts = [],
    thrown = false;
  function rush(t, hit) {
    const u = clamp((t - finale.rush) / (finale.contact - finale.rush));
    for (const p of people) {
      const f = smooth((u - p.delay) * 1.21);
      p.run = f;
      p.step = Math.sin(p.phase + u * 28);
      p.offset.copy(eye).add(p.destination).sub(p.foot).multiplyScalar(f);
      if (p.crosses) p.offset.y -= 2.9 * Math.sin(Math.PI * f);
      p.offset.y +=
        f *
        (0.065 * Math.abs(p.step) * (1 - u) +
          0.018 * Math.sin(p.phase + 5 * t));
      if (p.front) p.offset.z += hit.reach * 0.11;
    }
    for (const b of crowd) {
      const array = b.mesh.instanceMatrix.array;
      b.mesh.frustumCulled = false;
      for (const it of b.items) {
        const e = it.m.elements,
          o = it.i * 16 + 12;
        const p = it.person,
          s = p.run;
        array[o] = e[12] + p.offset.x;
        array[o + 1] = e[13] + p.offset.y;
        array[o + 2] = e[14] + p.offset.z;
        if (it.leg) {
          const a = p.step * it.leg * 0.5 * (1 - u) * s;
          array[o - 7] = 0.89 * Math.cos(a);
          array[o - 6] = -0.89 * Math.sin(a);
          array[o + 2] += 0.44 * Math.sin(a);
        }
        const side = it.arm || it.hand;
        if (!side) continue;
        if (p.near) {
          const reach = p.front && side === hit.side ? hit.reach : 0;
          shoulder.copy(p.foot).add(p.offset);
          const windup = hall ? throwPose(p,side,t) : 0;
          shoulder.add(shoulders[side]);
          hand.set(
            side * (0.025 - 0.064 * s),
            -0.69 + s * (0.81 + 0.068 * Math.sin(p.phase + t * 9)),
            s * (0.43 + 0.08 * Math.cos(p.phase + t * 6)),
          );
          if (windup) hand.lerp(releases[side],windup);
          if (hall) hand.applyAxisAngle(vertical,-hall.theta);
          hand.add(shoulder);
          hand.lerp(eyeTarget(side), reach);
          if (it.hand) {
            array[o] = hand.x + it.detail[0];
            array[o + 1] = hand.y + it.detail[1];
            array[o + 2] = hand.z + it.detail[2];
          } else {
            direction.subVectors(hand, shoulder);
            bone.position.copy(shoulder).lerp(hand, 0.5);
            bone.scale.set(0.14, direction.length(), 0.14);
            bone.quaternion.setFromUnitVectors(vertical, direction.normalize());
            bone.updateMatrix();
            b.mesh.setMatrixAt(it.i, bone.matrix);
          }
        } else {
          const angle = s * (1.78 + 0.27 * Math.cos(p.phase + t * 10));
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
  const releases = {[-1]: V(-.124,.475,.39),[1]:V(.124,.475,.39)};
  const shoulders = {[-1]:hallOffset(-0.266,1.365,0),[1]:hallOffset(0.266,1.365,0)};
  const leftHit = eye.clone().add(hallOffset(-0.028, -0.016, -0.254));
  const rightHit = eye.clone().add(hallOffset(0.028, -0.016, -0.254));
  function eyeTarget(side) {
    return side === -1 ? leftHit : rightHit;
  }
  function camera(now, pos, target) {
    const cut = mission.cut,
      t = cut?.t ?? 0;
    inferno?.draw(cut?.type === "idol" ? cut.startedAt + 1000 * t : now);
    rig.position.copy(actor.car.position);
    rig.quaternion.copy(actor.car.quaternion);
    rig.visible = !actor.car.hide && actor.car.dist < 75;
    cabin.visible = false;
    riot(now);
    if (cut?.type !== "idol" || t < 0.25) return;
    cut.directing = true;
    const local = (x, y, z) => V(x, y, z).applyMatrix4(actor.car.matrix);
    const origin = local(4.1, 2.46, 0);
    rig.visible = t < finale.blast;
    cabin.visible = true;
    if (t < finale.blast) {
      actor.car.hide = true;
      pos.copy(local(5.58 - 0.22 * t, 2.87, -0.7 + 0.18 * t));
      target.copy(local(4.03, 2.51, 0));
      fill.position.copy(pos);
      fill.intensity = 4;
      return;
    }
    for (const o of dyn) if (o.x.n === mission.idol) o.car.hide = true;
    if (!thrown) {
      if (riotStart !== null)
        for (const [b, items] of movingParts) {
          for (const it of items) b.mesh.setMatrixAt(it.i, it.m);
          b.mesh.instanceMatrix.needsUpdate = true;
        }
      if(takao){
        focus.copy(mission.flight.ground||path(mission.flight.s).pos);
        focus.y+=.14;
        eye.copy(focus).add(V(.13,1.62,-1.32));
        floor.position.copy(focus);
        haunt=hauntedShop(floor);
      }
      looseShoes = launchIdol(poses, down, scene, shadow);
      blasts.push(burst(scene, cam, texture, origin));
      thrown = true;
    }
    const flight = flightAt(t);
    const u = flight.approach;
    const hold = clamp((t - finale.landing) / (finale.turn - finale.landing));
    const pivot = smooth((t - finale.turn) / (finale.rush - finale.turn));
    const wide = clamp((cam.aspect - 1.2) / 0.62);
    cut.fov = 56 - 14 * wide * u * (1 - pivot);
    const portrait = cam.aspect < 0.91;
    down.visible = true;
    floor.visible = true;
    if(takao && t>finale.blast+.26){
      // Isolate the apparition from passing traffic, including scenery on steep slopes.
      for (const o of dyn) o.car.hide=true;
      if(u>.96) {
        cabin.visible=false;

      }
    }
    if (hall && t < hallCut) {
      // Follow the initial flight above the original train, even over the bay.
      // Stay close enough to see the actor instead of crossing kilometres of scenery.
      floor.visible = false;
      const side = actor.x.dir;
      const to = origin.clone().add(V(3*side,0,14*side));
      const incoming = direction.subVectors(origin,to).normalize();
      down.position.copy(origin).lerp(to,u).addScaledVector(incoming,flight.remaining);
      down.position.y += flight.lift;
      down.rotation.set(flight.roll,.19-.45*u,flight.pitch,"YXZ");
      looseShoes.update(t,origin,to,incoming,flight,down.rotation.y,cut.reduced);
      target.copy(down.position);
      pos.copy(target).add(V(.8,1.65,side*(portrait?5.8:4.2)));
      fill.position.copy(pos);
      fill.intensity=2;
      return;
    }
    // Cut to the same point on the arc above a solid tread in the East Hall.
    // Every approach now shares the four contact frames and the final resting pose.
    if (hall) origin.copy(focus).add(V(2.5,0,14));
    const incoming = direction.subVectors(origin, focus).setY(0).normalize();
    down.position
      .copy(origin)
      .lerp(focus, u)
      .addScaledVector(incoming, flight.remaining);
    down.position.y += flight.lift;
    if(takao)down.position.y+=6.4*Math.sin(u*Math.PI);
    // Keep the detached pair inside the narrow end of the perspective view.
    const angle = portrait ? looseShoes.portraitYaw : -0.26;
    if (cam.aspect < 0.5) {
      const fit = T.MathUtils.radToDeg(
        2 * Math.atan((Math.tan(T.MathUtils.degToRad(28)) * 0.5) / cam.aspect),
      );
      cut.fov += (fit - 56) * u * (1 - pivot);
    }
    const yaw = angle * u + 0.19 * (1 - u);
    down.rotation.set(flight.roll, yaw, flight.pitch, "YXZ");
    looseShoes.update(t, origin, focus, incoming, flight, yaw, cut.reduced);
    shadow.position.subVectors(down.position, focus).setY(-0.002);
    shadow.rotation.set(-Math.PI / 2, yaw, 0, "YXZ");
    shadow.material.opacity = smooth((u - 0.87) / 0.13) / (1 + flight.lift * 3);
    pool.visible = t > finale.landing;
    if (pool.visible) {
      pool.rotation.set(-Math.PI / 2, angle, 0, "YXZ");
      pool.position.set(-0.24, -0.0035, 0.02).applyAxisAngle(vertical, angle);
      pool.material.uniforms.extent.value = poolAt(t);
      if (mission.last) pool.material.uniforms.prism.value = t;
    }
    const drift = cut.reduced ? 0 : smooth(hold);
    const rise = portrait ? 0.68 : 0.21,
      dolly = portrait ? 0.28 : 0.18;
    pos.copy(eye);
    pos.y += (rise - dolly * drift) * u * (1 - pivot);
    pos.x +=
      0.12 * Math.sin(hold * Math.PI) * (1 - pivot) * (cut.reduced ? 0 : 1);
    // Settle the camera over the aisle before impact, so the bounces move
    // through the frame instead of pitching the whole stand up and down.
    const settle = smooth((u - 0.91) / 0.09);
    target
      .copy(down.position)
      .addScaledVector(incoming, -0.48 * flight.remaining * settle);
    target.y -= 0.8 * flight.lift * settle;
    target.y += 0.12 * u;
    target.z += (0.06 - 0.12 * wide) * u;
    if(takao&&u<1){
      const follow=1-smooth((u-.78)/.22);
      const side=V(-incoming.z,0,incoming.x).normalize();
      const view=down.position.clone().addScaledVector(side,portrait?5.6:3.9).addScaledVector(incoming,-1.31);
      view.y+=1.38;
      pos.lerp(view,follow);
      target.lerp(down.position,follow);
    }
    const hit = impactAt(t);
    if (t >= finale.turn) {
      const yaw = 0.094 + pivot * (Math.PI + (hall?.theta ?? 0) - 0.094);
      const slope = (1.5 + rise - dolly * drift) / (1.38 - 0.12 * wide);
      target
        .copy(pos)
        .add(V(-Math.sin(yaw), -slope * (1 - pivot), Math.cos(yaw)));
    }
    haunt?.(t,hit);
    if (t >= finale.rush) {
      if (hall) books ??= hallBooks(scene,people,eye,hall.theta);
      if(!takao)rush(t, hit);
      books?.draw(t, cut.reduced);
      if (!cut.reduced) {
        pos.z += 0.139 * hit.recoil;
        pos.x -= 0.066 * hit.side * hit.recoil;
        target.y += hit.recoil * 0.12;
        target.x += 0.065 * hit.side * hit.recoil;
      }
    }
    fill.position.copy(pos);
    fill.intensity = t >= finale.rush ? 0.78 : 1.25;
  }

  return {
    camera,
    pick: pickRiot,
    fling,
    launch: (id, now) => inferno?.launch(id, now),
    catastrophe(wave) {
      const point = path(
        -((wave * 13) % 106) + 5,
        Math.cos(wave * 1.55) * 1.9,
        2 + (wave % 4),
      ).pos;
      blasts.push(burst(scene, cam, texture, point));
    },
    explode(point) {
      blasts.push(burst(scene, cam, texture, point));
    },
    draw(now) {
      blasts = blasts.filter((f) => f(now / 1000));
    },
    dispose() {
      books?.dispose();
      looseShoes?.dispose();
      inferno?.dispose();
      texture.dispose();
      blasts.forEach((f) => f(Infinity));
      const materials = new Set();
      floor.traverse((o) => {
        if (o.material) materials.add(o.material);
      });
      for (const m of materials) {
        m.map?.dispose();
        m.dispose();
      }
      fittings.dispose();
      scene.remove(rig, down);
      block.dispose();
    },
  };
}
