import * as T from "three";
import { laneAt } from "./engine.js";
import { thoroughbredSkin, saddleCloth } from "./horse-skin.js";

// One-time special event; manual override belongs to the browser session only.
export const horseStart = Date.parse("2026-12-27T00:00:00+09:00");
export const horseEnd = Date.parse("2026-12-28T00:00:00+09:00");
const key = "keiden-horse-event";
let forced = false;
try {
  forced = sessionStorage.getItem(key) === "1";
} catch {}
export const horseOverride = () => forced;
export function setHorseOverride(value) {
  forced = !!value;
  try {
    sessionStorage.setItem(key, forced ? "1" : "0");
  } catch {}
}
export const horseActive = (now = Date.now(), override = forced) =>
  override || (now >= horseStart && now < horseEnd);
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
const wrap = (a, l) => ((a % l) + l) % l;
const delta = (a, b, l) => wrap(a - b + l / 2, l) - l / 2;
const vec = (...v) => new T.Vector3(...v);

// All horse lanes run at the same speed, including the wider/tighter bends.
export const horseSpeedKmh = 300;
export const horseSpeed = horseSpeedKmh / 3.6;
export function horseProgress(start, time, lane, L, H) {
  const centerHalf = L / 2,
    centerCurve = centerHalf - H,
    radius = centerCurve / Math.PI,
    factor = 1 - (lane * 4.6) / radius,
    half = H + centerCurve * factor,
    whole = half * 2;
  const base = start + H / 2,
    laps = Math.floor(base / L),
    around = wrap(base, L),
    side = Math.floor(around / centerHalf),
    part = around % centerHalf;
  const traveled =
    laps * whole +
    side * half +
    (part <= H ? part : H + (part - H) * factor) +
    time * horseSpeed;
  const newLap = Math.floor(traveled / whole),
    within = wrap(traveled, whole),
    newSide = Math.floor(within / half),
    newPart = within % half;
  return (
    newLap * L +
    newSide * centerHalf +
    (newPart <= H ? newPart : H + (newPart - H) / factor) -
    H / 2
  );
}

// The clearance arch covers the entire three-car formation, not just the nose.
export function leapHeight(d, lane, cars, L) {
  let height = 0;
  for (const x of cars) {
    if (x.out) continue;
    const rel = delta(d, x.d, L);
    if (Math.abs(lane - laneAt(x, x.d + rel)) > 0.42) continue;
    const rise = smooth((rel + 78) / 29),
      fall = smooth((25 - rel) / 24);
    height = Math.max(height, 5.6 * Math.min(rise, fall));
  }
  return height;
}

const coats = [
  "#7c391c",
  "#45251c",
  "#a14f24",
  "#312521",
  "#a16a3e",
  "#c2b7a4",
  "#722f26",
  "#583d2a",
];
const silks = [
  "#c42d41",
  "#175fa0",
  "#d9bb38",
  "#1b7d5c",
  "#7052ad",
  "#dce7ec",
];
// Horses are original, articulated meshes: rounded anatomy, tapered limbs,
// separate ears/eyes/muzzles/hooves, mane/tail locks and racing saddlecloth.
// The same geometry and material are instanced across every animal.
export function horseScene(
  scene,
  { grand, L, H, path, buildings, mission, mobile },
) {
  const count = grand ? 105 : 5,
    animals = [];
  const sphere = new T.SphereGeometry(1, 18, 13),
    taper = new T.CylinderGeometry(0.72, 1, 1, 12, 1),
    hoofGeo = new T.CylinderGeometry(0.8, 1, 1, 10, 1),
    chunkGeo = new T.BoxGeometry(1, 1, 1),
    highSkin = thoroughbredSkin(0.068),
    lowSkin = thoroughbredSkin(0.148),
    cloth = saddleCloth();
  const types = [
    [sphere, { roughness: 0.53, metalness: 0.02 }], // smooth coat
    [sphere, { roughness: 0.79 }], // mane, tail, muzzle
    [taper, { roughness: 0.6 }], // leg segments
    [hoofGeo, { roughness: 0.34, metalness: 0.05 }], // hooves
    [sphere, { roughness: 0.21 }], // eyes
    [sphere, { roughness: 0.8 }], // markings
    [highSkin, { roughness: 0.51, vertexColors: true }],
    [lowSkin, { roughness: 0.57, vertexColors: true }],
    [cloth, { roughness: 0.83, side: T.DoubleSide }],
  ];
  const batches = types.map(([geo, opts], i) => {
    const m = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ color: 0xffffff, ...opts }),
      count * 56,
    );
    m.name = "Racehorses / " + i;
    m.frustumCulled = false;
    m.castShadow = i === 0 || i === 2 || i === 6 || i === 7;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.count = 0;
    scene.add(m);
    return m;
  });
  const debris = new T.InstancedMesh(
    chunkGeo,
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.91 }),
    1600,
  );
  debris.name = "Horse demolition rubble";
  debris.frustumCulled = false;
  debris.count = 0;
  debris.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(debris);
  const root = new T.Object3D(),
    obj = new T.Object3D(),
    matrix = new T.Matrix4(),
    a = vec(),
    b = vec(),
    up = vec(0, 1, 0),
    dir = vec(),
    ray = new T.Ray(),
    hitPoint = vec();
  const coatColor = coats.map((x) => new T.Color(x)),
    hairColor = coatColor.map((x) => x.clone().multiplyScalar(0.25)),
    dark = new T.Color("#181414"),
    muzzle = new T.Color("#423536"),
    eye = new T.Color("#09080a"),
    white = new T.Color("#e6ddd0"),
    silkColor = silks.map((x) => new T.Color(x));
  const put = (i, x, y, z, sx, sy, sz, col, rz = 0, rx = 0) => {
    const batch = batches[i],
      n = batch.count++;
    obj.position.set(x, y, z);
    obj.scale.set(sx, sy, sz);
    obj.rotation.set(rx, 0, rz);
    obj.updateMatrix();
    matrix.multiplyMatrices(root.matrix, obj.matrix);
    batch.setMatrixAt(n, matrix);
    batch.setColorAt(n, col);
  };
  const segment = (i, A, B, r, z, col) => {
    a.set(...A);
    b.set(...B);
    dir.subVectors(a, b);
    obj.position.copy(a).lerp(b, 0.5);
    obj.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    obj.scale.set(r, dir.length(), z);
    obj.updateMatrix();
    matrix.multiplyMatrices(root.matrix, obj.matrix);
    const batch = batches[i],
      n = batch.count++;
    batch.setMatrixAt(n, matrix);
    batch.setColorAt(n, col);
  };
  for (let i = 0; i < count; i++) {
    const track = i < 5,
      j = i - 5,
      side = track ? (i % 2 ? 1 : -1) : j % 2 ? 1 : -1;
    // A large, coherent trackside herd (72) flanks the starting line and
    // keeps running around the circuit. The other 28 fan out through the
    // buildings on both sides. All 100 can smash scenery on contact.
    const herd = !track && j < 72;
    const slot = Math.floor(j / 2);
    const d = track
      ? [26, -12, 65, -52, 130][i]
      : herd
        ? -39 + Math.floor(slot / 6) * 7.4 + (slot % 6) * 0.7
        : -58 + Math.floor((j - 72) / 8) * (L / 4) + ((j - 72) % 8) * 5.3;
    const lane = track
      ? side * 0.5
      : herd
        ? side * (2.75 + (slot % 6) * 0.87 + 0.12 * Math.sin(j * 37))
        : side *
          (12.9 +
            (Math.floor((j - 72) / 2) % 4) * 2.05 +
            0.2 * Math.sin(j * 37));
    animals.push({
      track,
      side,
      d,
      lane,
      speed: horseSpeed,
      phase: i * 2.399,
      scale: 0.92 + (i % 7) * 0.035,
      color: i % coats.length,
      pos: vec(),
      yaw: 0,
      lastLap: NaN,
      charge: false,
      visible: false,
    });
  }
  // Spatial bins contain only destructible trackside buildings, not platforms,
  // tracks, grandstands, trains or any persistent records.
  const grid = new Map(),
    destroyed = new Map(),
    size = 32,
    cell = (x, z) => Math.floor(x / size) + "," + Math.floor(z / size);
  for (const h of buildings) {
    const p = h.pos,
      r = Math.hypot(h.width, h.depth) * 0.55 + 2;
    for (
      let x = Math.floor((p.x - r) / size);
      x <= Math.floor((p.x + r) / size);
      x++
    )
      for (
        let z = Math.floor((p.z - r) / size);
        z <= Math.floor((p.z + r) / size);
        z++
      ) {
        const k = x + "," + z;
        (grid.get(k) || grid.set(k, []).get(k)).push(h);
      }
  }
  let enabledWas = false,
    attackCount = 0,
    lastStrike = -Infinity;
  const focusCamera = new T.PerspectiveCamera();
  let focusHorse = null;
  const hide = new T.Matrix4().makeScale(0, 0, 0);
  function breakBuilding(h, t) {
    if (destroyed.has(h)) return;
    destroyed.set(h, t);
    for (const it of h.parts) {
      it.b.mesh.setMatrixAt(it.i, hide);
      it.b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function restore() {
    for (const h of destroyed.keys())
      for (const it of h.parts) {
        it.b.mesh.setMatrixAt(it.i, it.m);
        it.b.mesh.instanceMatrix.needsUpdate = true;
      }
    destroyed.clear();
    for (const m of batches) m.count = 0;
    debris.count = 0;
    for (const h of animals) {
      h.visible = false;
      h.lastLap = NaN;
      h.prevD = undefined;
      h.charge = false;
    }
    attackCount = 0;
    lastStrike = -Infinity;
    focusHorse = null;
  }
  function drawHorse(h, t, jump, charge, near) {
    const k = h.color,
      c = coatColor[k],
      darkHair = hairColor[k],
      tick = t * 15.2 + h.phase;
    const p = h.pos;
    root.position.copy(p);
    root.rotation.set(0, h.yaw, 0);
    root.scale.setScalar(h.scale);
    root.updateMatrix();
    const bob = 0.055 * Math.sin(tick * 2);
    // Whole continuous muscular surface, with a lower-detail copy for distant herds.
    put(near ? 6 : 7, 0, bob, 0, 1, 1, 1, c);
    put(8, 0, bob, 0, 1, 1, 1, silkColor[k % silks.length]);
    const head = 2.21 + bob;
    put(1, 1.61, 1.96 + bob, 0, 0.123, 0.108, 0.135, muzzle, -0.45);
    for (const s of [-1, 1]) {
      put(
        0,
        1.16,
        head + 0.26,
        s * 0.105,
        0.055,
        0.16,
        0.042,
        c,
        -0.19,
        s * 0.17,
      );
      put(
        1,
        1.18,
        head + 0.26,
        s * 0.115,
        0.025,
        0.1,
        0.022,
        dark,
        -0.18,
        s * 0.17,
      );
      put(4, 1.32, head + 0.035, s * 0.152, 0.031, 0.024, 0.022, eye);
      if (near)
        put(4, 1.327, head + 0.046, s * 0.17, 0.009, 0.008, 0.006, white);
      put(4, 1.65, head - 0.22, s * 0.109, 0.021, 0.015, 0.016, dark);
      // Fine bridle strap across the cheek.
      put(5, 1.42, head - 0.1, s * 0.145, 0.14, 0.013, 0.012, dark, -0.52);
    }
    if (k % 3 === 0)
      put(5, 1.48, head + 0.03, 0, 0.115, 0.035, 0.045, white, -0.61);
    for (let i = 0; i < 8; i++) {
      const x = 0.99 - i * 0.105,
        y = 2.37 + bob - i * 0.115;
      put(1, x - 0.07, y, 0, 0.2, 0.08, 0.082, darkHair, 0.7);
      if (near)
        for (let j = 0; j < 3; j++)
          put(
            1,
            x - 0.15 - j * 0.04,
            y - 0.035 - j * 0.018,
            0.055 * Math.sin(j * 2.1 + i),
            0.22,
            0.028,
            0.032,
            darkHair,
            0.48 + 0.14 * Math.sin(tick + i + j),
          );
    }
    // Mane strands and streaming tail have independently animated locks.
    for (let i = 0; i < 7; i++) {
      const z = 0.065 * Math.sin(tick * 0.64 + i * 0.8);
      put(
        1,
        -1.02 - i * 0.13,
        1.62 - i * 0.055 + bob,
        z,
        0.235,
        0.069,
        0.083,
        darkHair,
        0.32 + 0.11 * Math.sin(tick * 0.5 + i),
      );
    }
    for (let leg = 0; leg < 4; leg++) {
      const front = leg < 2,
        s = leg % 2 ? 1 : -1,
        phase = tick + [0, 0.7, 2.85, 3.55][leg],
        hx = front ? 0.54 : -0.67,
        hz = s * 0.215,
        hy = 1.37 + bob,
        swing = Math.sin(phase),
        fold = Math.max(0, Math.cos(phase)),
        kx = hx + (front ? 0.28 : -0.29) + swing * 0.38,
        ky = hy - 0.48 + fold * 0.13,
        fx = hx + swing * 0.72 + (front ? 0.1 : -0.05),
        fy = 0.13 + fold * 0.36;
      const tuck = clamp(jump / 3) * 0.78;
      const knee = [kx - (front ? 0.12 : -0.15) * tuck, ky + tuck * 0.18, hz],
        ankle = [fx + (front ? -0.26 : 0.27) * tuck, fy + tuck * 0.71, hz];
      put(
        0,
        hx,
        hy - 0.11,
        hz,
        front ? 0.16 : 0.2,
        0.29,
        0.13,
        c,
        front ? -0.16 : 0.25,
      );
      segment(2, [hx, hy, hz], knee, 0.101, 0.093, c);
      put(0, knee[0], knee[1], hz, 0.086, 0.09, 0.076, c);
      const fetlock = [
        ankle[0] * 0.77 + knee[0] * 0.23,
        ankle[1] * 0.77 + knee[1] * 0.23,
        hz,
      ];
      segment(2, knee, fetlock, 0.064, 0.062, darkHair);
      segment(
        2,
        fetlock,
        ankle,
        0.056,
        0.053,
        k % 3 === 0 && leg % 3 !== 1 ? white : darkHair,
      );
      put(
        0,
        fetlock[0],
        fetlock[1],
        hz,
        0.064,
        0.067,
        0.058,
        k % 3 === 0 ? white : darkHair,
      );
      put(
        3,
        ankle[0] + 0.043,
        ankle[1] - 0.035,
        hz,
        0.092,
        0.13,
        0.093,
        dark,
        swing * 0.16,
      );
    }
  }
  function draw(enabled, t, now, camera, cars, running) {
    if (!enabled) {
      if (enabledWas) restore();
      enabledWas = false;
      return;
    }
    enabledWas = true;
    for (const m of batches) m.count = 0;
    const cam = camera.position;
    for (const h of animals) {
      const d = horseProgress(h.d, t, h.lane, L, H),
        lane = h.lane + 0.08 * Math.sin(t * 1.8 + h.phase);
      const pt = path(d, lane),
        jump = h.track ? leapHeight(d, lane, cars, L) : 0;
      h.pos.copy(pt.pos);
      h.pos.y += jump - 0.04;
      h.yaw = -pt.theta;
      h.charge = false;
      h.focus = 0;
      // Racehorses near the stand leap toward the player, strike once, and
      // return to their running route. The attack is not a permanent obstacle.
      if (
        mission?.last &&
        mission.started &&
        !mission.cut &&
        running &&
        (h.track || (h.side < 0 && Math.abs(h.lane) < 3.4))
      ) {
        const lap = Math.floor((d + 2) / L),
          q = delta(d, 0, L);
        const crossed =
          h.prevD !== undefined && Math.floor((h.prevD + 2) / L) < lap;
        if ((crossed || (q >= -2 && q <= 12)) && h.lastLap !== lap) {
          h.lastLap = lap;
          if (now - lastStrike >= 500) {
            lastStrike = now;
            attackCount++;
            mission.onHorseHit?.(now);
          }
        }
        if (q >= -33 && q <= 36) {
          const blend = q < 0 ? smooth((q + 33) / 33) : 1 - smooth(q / 36);
          // Stop just in front of the player's eye to keep the impact readable
          // rather than sending the camera inside the horse's mesh.
          const seat = path(2 + ((h.phase % 1) - 0.5) * 0.8, -2.3, 3.05).pos;
          h.pos.lerp(seat, blend);
          h.pos.y += Math.sin(Math.PI * blend) * 1.5;
          const player = path(2, -3.08, 4.74).pos;
          h.yaw = Math.atan2(-(player.z - h.pos.z), player.x - h.pos.x);
          if (q > 2) h.yaw = -pt.theta;
          h.charge = blend > 0.4;
          h.focus = blend;
        }
      }
      if (grand && running && !h.track && !h.charge) {
        // Sweep the route between frames; a 300 km/h horse must not tunnel
        // through buildings at 4x speed or on a slow phone.
        const from = h.prevD === undefined ? d : Math.min(d, h.prevD);
        const steps = Math.max(1, Math.ceil((d - from) / 4));
        for (let i = 1; i <= steps; i++) {
          const point = path(from + ((d - from) * i) / steps, lane).pos;
          for (const building of grid.get(cell(point.x, point.z)) || []) {
            if (destroyed.has(building)) continue;
            const hx = point.x - building.pos.x,
              hz = point.z - building.pos.z,
              xd =
                hx * Math.cos(building.theta) + hz * Math.sin(building.theta),
              zd =
                -hx * Math.sin(building.theta) + hz * Math.cos(building.theta);
            if (
              Math.abs(xd) < building.width / 2 + 1.3 &&
              Math.abs(zd) < building.depth / 2 + 1.3
            )
              breakBuilding(building, t);
          }
        }
      }
      h.prevD = d;
      h.visible = h.pos.distanceToSquared(cam) < (mobile ? 215 : 300) ** 2;
      if (h.visible)
        drawHorse(
          h,
          t,
          jump,
          h.charge,
          h.pos.distanceToSquared(cam) < (mobile ? 28 : 40) ** 2,
        );
    }
    for (const m of batches) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    debris.count = 0;
    for (const [h, start] of destroyed) {
      if (h.pos.distanceToSquared(cam) > 260 ** 2) continue;
      const dt = Math.max(0, t - start),
        col = h.parts[0].col;
      for (let k = 0; k < 14 && debris.count < 1600; k++) {
        const phase = h.d * 13 + k * 4.22,
          u = Math.min(dt, 4.6),
          radius = (1.4 + (k % 5) * 1.3) * u;
        obj.position
          .copy(h.pos)
          .add(vec(Math.cos(phase) * radius, 0, Math.sin(phase) * radius));
        const chunkW = Math.max(0.9, h.width * (0.13 + (k % 3) * 0.035)),
          chunkH = Math.max(0.7, Math.min(h.height * 0.18, 12)),
          chunkD = Math.max(0.8, h.depth * (0.14 + (k % 4) * 0.032));
        obj.position.y = Math.max(
          chunkH * 0.42,
          h.height * (0.09 + (k % 7) * 0.135) + u * 4 - 8 * u * u,
        );
        obj.rotation.set(phase + u * 2, phase * 0.5 + u, phase * 0.3 - u * 1.4);
        obj.scale.set(chunkW, chunkH, chunkD);
        obj.updateMatrix();
        const n = debris.count++;
        debris.setMatrixAt(n, obj.matrix);
        debris.setColorAt(n, col);
      }
    }
    debris.instanceMatrix.needsUpdate = true;
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
  }
  function focus(camera) {
    if (
      !enabledWas ||
      !mission?.last ||
      !mission.started ||
      mission.hidden ||
      mission.cut
    ) {
      focusHorse = null;
      return;
    }
    if (!focusHorse?.charge) {
      focusHorse =
        animals
          .filter((h) => h.charge && h.visible)
          .sort((a, b) => b.focus - a.focus)[0] ?? null;
    }
    if (!focusHorse) return;
    focusCamera.position.copy(camera.position);
    focusCamera.lookAt(focusHorse.pos.clone().add(vec(0, 1.5, 0)));
    camera.quaternion.slerp(
      focusCamera.quaternion,
      smooth((focusHorse.focus - 0.42) / 0.48),
    );
    camera.updateMatrixWorld();
  }
  function pick(camera, prior) {
    if (!enabledWas) return prior;
    ray.set(camera.position, camera.getWorldDirection(dir));
    let distance = prior ? camera.position.distanceTo(prior.point) : 225,
      result = prior;
    for (const h of animals) {
      if (!h.visible) continue;
      // Invulnerable horse occludes targets behind it; no training mechanics change.
      hitPoint.copy(h.pos).add(vec(0, 1.35 * h.scale, 0));
      const at = ray.intersectSphere(new T.Sphere(hitPoint, 1.04 * h.scale), a);
      if (at && camera.position.distanceTo(at) < distance) {
        distance = camera.position.distanceTo(at);
        result = { horse: true, point: at.clone() };
      }
    }
    return result;
  }
  return {
    draw,
    pick,
    focus,
    animals,
    batches,
    debris,
    destroyed,
    get attacks() {
      return attackCount;
    },
    dispose() {
      restore();
      for (const m of [...batches, debris]) {
        scene.remove(m);
        m.material.dispose();
        m.dispose();
      }
      for (const g of [
        sphere,
        taper,
        hoofGeo,
        chunkGeo,
        highSkin,
        lowSkin,
        cloth,
      ])
        g.dispose();
    },
  };
}
