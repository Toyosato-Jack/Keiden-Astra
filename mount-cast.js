import * as T from "three";
import { kit } from "./air-models.js";
import { smooth } from "./takao.js";
import { finale } from "./ending.js";

const black = 0x160f20,
  silver = 0xe4dbcb,
  red = 0xbf1a0b,
  gold = 0xffbc37,
  both = [-1, 1];
export function tengu(index = 0) {
  const { oval, beam, box, ring, finish } = kit(),
    cloth = [0x592656, 0x351c28, 0x512529, 0x182143][index];
  beam([0, -0.62, 0], [0, 0.28, 0], 0.4, cloth, 0.255);
  beam([0, -0.38, 0], [0, -0.25, 0], 0.373, 0xa22b12, 0.36);
  oval([0, 0.53, 0], [0.405, 0.463, 0.366], black);
  oval([0, 0.56, 0.159], [0.355, 0.38, 0.296], red);
  beam([0, 0.865, 0.091], [0, 1.134, 0.014], 0.246, black, 0.114);
  beam([0, 1.066, 0.035], [0, 1.106, 0.026], 0.143, gold);
  oval([0, 0.411, 0.408], [0.155, 0.063, 0.066], black);
  beam([0, 0.583, 0.371], [0, 0.566, 0.96], 0.083, red, 0.041);
  oval([0, 0.568, 0.956], [0.047, 0.049, 0.052], 0xef3416);
  for (const s of both) {
    oval(
      [s * 0.149, 0.644, 0.416],
      [0.112, 0.041, 0.043],
      gold,
      [0, 0, s * 0.26],
      true,
    );
    oval([s * 0.149, 0.641, 0.459], [0.023, 0.043, 0.012], black);
    oval([s * 0.182, 0.737, 0.379], [0.196, 0.047, 0.065], black, [
      0,
      0,
      s * 0.29,
    ]);
    beam(
      [s * 0.109, 0.453, 0.467],
      [s * 0.102, 0.351, 0.483],
      0.032,
      silver,
      0.006,
    );
    for (let j = 0; j < 5; j++) {
      beam(
        [s * (0.05 + j * 0.06), 0.392, 0.34],
        [s * (0.06 + j * 0.082), 0.003 + 0.057 * j, 0.32],
        0.083,
        0x262130,
        0.003,
      );
      oval(
        [s * (0.05 + j * 0.05), 0.24 - 0.086 * j, 0.253],
        [0.061, 0.067, 0.073],
        gold,
      );
    }
    beam([0.2 * s, 0.103, 0], [0.51 * s, -0.177, 0.382], 0.185, cloth, 0.227);
    oval([0.52 * s, -0.16, 0.414], [0.14, 0.146, 0.12], red);
    for (let j = 0; j < 4; j++)
      beam(
        [(0.437 + j * 0.052) * s, -0.131, 0.45],
        [s * (0.413 + j * 0.074), -0.028, 0.65],
        0.034,
        red,
        0.012,
      );
    beam(
      [s * 0.143, -0.51, 0.008],
      [s * 0.21, -0.93, -0.22],
      0.113,
      silver,
      0.082,
    );
    box([s * 0.221, -0.97, -0.17], [0.195, 0.095, 0.32], black);
  }
  const body = finish();
  const wings = both.map((s) => {
    const w = kit();
    for (let j = 0; j < 13; j++) {
      const k = j / 12,
        x = s * (1.43 - 0.78 * k);
      w.beam(
        [0, 0.02, -0.08],
        [x, 0.51 - 0.95 * k, -0.29],
        0.108,
        0x161829,
        0.005,
      );
      w.oval(
        [x * 0.64, 0.32 - 0.66 * k, -0.2],
        [0.5 - 0.24 * k, 0.076, 0.061],
        j % 2 ? 0x353749 : 0x1b2237,
        [0, 0, (0.39 - 0.93 * k) * s],
      );
    }
    const m = w.finish();
    m.position.set(s * 0.227, 0.095, -0.03);
    body.add(m);
    return m;
  });
  body.userData.beat = (t) =>
    wings.forEach(
      (wing, i) =>
        (wing.rotation.z = both[i] * (0.28 + Math.sin(t * 11 + index) * 0.51)),
    );
  return body;
}
export function macaque() {
  const { oval, beam, finish } = kit(),
    fur = 0x945133,
    skin = 0xf88867;
  oval([0, -0.28, 0], [0.42, 0.62, 0.34], fur);
  oval([0, -0.28, 0.204], [0.311, 0.44, 0.182], 0xd7a570);
  oval([0, 0.47, 0.043], [0.54, 0.55, 0.44], fur);
  oval([0, 0.33, 0.41], [0.31, 0.27, 0.17], skin);
  oval([0, 0.256, 0.559], [0.174, 0.17, 0.045], black);
  oval([0, 0.173, 0.592], [0.125, 0.044, 0.021], 0xff445d);
  for (const s of both) {
    oval([s * 0.48, 0.448, 0.134], [0.163, 0.238, 0.131], skin);
    oval([s * 0.16, 0.567, 0.366], [0.221, 0.198, 0.129], skin);
    oval([s * 0.159, 0.593, 0.486], [0.074, 0.094, 0.045], black);
    oval([s * 0.143, 0.624, 0.521], [0.016, 0.019, 0.02], silver);
    oval([s * 0.052, 0.43, 0.571], [0.049, 0.035, 0.021], black);
    beam([s * 0.29, -0.018, 0.03], [s * 0.72, 0.44, 0.45], 0.134, fur, 0.087);
    oval([s * 0.74, 0.44, 0.469], [0.116, 0.142, 0.106], skin);
    for (let j = 0; j < 4; j++)
      beam(
        [s * (0.641 + 0.055 * j), 0.479, 0.5],
        [s * (0.627 + 0.069 * j), 0.664, 0.5],
        0.032,
        skin,
        0.022,
      );
    oval([s * 0.285, -0.67, 0.135], [0.213, 0.24, 0.26], fur);
  }
  return finish();
}
// The shop appears at the landing site during the reverse shot. Its doors open
// on the same clock as the four impact frames, including reduced-motion play.
export function hauntedShop(floor) {
  const room = kit(),
    plank = 0x542a20;
  room.box([0, -0.19, -6], [17, 0.332, 17], 0x362937);
  room.box([0, 2, -11.75], [15, 5.3, 0.4], 0x160818);
  room.box([0, 4.49, -9], [14, 0.57, 7], black);
  for (const s of both) {
    room.box([s * 4, 1.8, -9], [5.36, 4, 0.32], plank);
    room.box([s * 5.9, 2, -4], [0.36, 4.6, 14], 0x200b16);
    for (let i = 0; i < 4; i++) {
      room.box([s * 3.7, 0.55 + i * 0.65, -8.49], [4.6, 0.098, 1.13], 0xa87839);
      for (let j = 0; j < 10; j++) {
        const x = s * (1.64 + j * 0.46),
          y = 0.787 + i * 0.65;
        room.oval(
          [x, y, -8.38],
          [0.178, 0.226, 0.156],
          [0xd26d39, 0xc3914b, 0x434440, 0xc62224][(j + 3 * i) % 4],
        );
        room.box([x, y, -8.235], [0.21, 0.129, 0.026], 0xffdaaa);
      }
    }
    room.oval(
      [s * 1.59, 3.1, -7.76],
      [0.32, 0.521, 0.32],
      0xc61c06,
      undefined,
      true,
    );
    for (const k of both)
      room.box([s * 1.59, 3.1 + k * 0.45, -7.76], [0.38, 0.129, 0.35], black);
  }
  const set = room.finish();
  const sign = document.createElement("canvas");
  sign.width = 960;
  sign.height = 144;
  const g = sign.getContext("2d");
  g.fillStyle = "#300719";
  g.fillRect(0, 0, 960, 144);
  g.fillStyle = "#ffbc64";
  g.font = "900 95px serif";
  g.textAlign = "center";
  g.fillText("呪われた駄菓子屋", 480, 109);
  const map = new T.CanvasTexture(sign);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.PlaneGeometry(6.45, 0.965),
    new T.MeshBasicMaterial({ map }),
  );
  board.position.set(0, 3.58, -7.04);
  set.add(board);
  const ghost = kit(),
    skin = 0xbfa386;
  ghost.beam([0, 0.052, 0], [0, 1.29, 0.11], 0.376, 0x582841, 0.236);
  ghost.beam([0, 0.752, 0.055], [0, 0.977, 0.081], 0.322, 0x9c4837, 0.302);
  ghost.oval([0, 1.56, 0.21], [0.346, 0.339, 0.341], 0x8d939b);
  ghost.oval([0, 1.864, 0.066], [0.196, 0.16, 0.175], silver);
  ghost.oval([0, 1.492, 0.37], [0.281, 0.319, 0.234], skin);
  ghost.oval([0, 1.355, 0.562], [0.118, 0.058, 0.031], black);
  ghost.oval([0, 1.475, 0.571], [0.059, 0.082, 0.087], skin);
  const hands = [];
  for (const s of both) {
    ghost.oval([s * 0.125, 1.552, 0.557], [0.095, 0.068, 0.032], black);
    ghost.oval(
      [s * 0.125, 1.55, 0.582],
      [0.064, 0.032, 0.026],
      0xff0303,
      [0, 0, s * 0.3],
      true,
    );
    for (let j = 0; j < 4; j++)
      ghost.oval(
        [s * 0.201, 1.452 - j * 0.027, 0.524],
        [0.058, 0.006, 0.007],
        0x63402e,
        [0, 0, -s * 0.26],
      );
    ghost.oval([s * 0.151, 1.638, 0.525], [0.131, 0.034, 0.028], silver, [
      0,
      0,
      s * 0.25,
    ]);
    ghost.beam(
      [s * 0.36, 1.343, 0],
      [s * 0.308, 0.729, 0.01],
      0.132,
      0x49314b,
      0.195,
    );
    ghost.beam([s * 0.206, 1.274, 0.23], [0, 0.982, 0.37], 0.052, silver);
    const hand = kit();
    hand.beam([0, 0, 0], [0, -0.03, 0.53], 0.105, 0x643255, 0.189);
    hand.oval([0, 0, 0.615], [0.122, 0.147, 0.122], skin);
    for (let j = 0; j < 5; j++)
      hand.beam(
        [-0.086 + j * 0.041, 0.05, 0.66],
        [-0.127 + j * 0.061, 0.17, 0.848],
        0.034,
        skin,
        0.016,
      );
    hands.push(hand.finish());
  }
  const granny = ghost.finish();
  set.add(granny);
  granny.add(...hands);
  const light = new T.PointLight(0xff4422, 16, 9);
  set.add(light);
  set.visible = false;
  floor.add(set);
  return (t, hit) => {
    set.visible = t >= 6.2;
    const u = smooth((t - finale.rush) / (finale.contact - finale.rush));
    const x = 0.128 * Math.sin(14 * t) * (1 - u);
    granny.position.set(x, 0.034 * Math.sin(t * 19), -10.83 + u * 8.06);
    granny.rotation.z = 0.12 * Math.cos(t * 13) * (1 - u);
    granny.rotation.x = 0.13 + 0.095 * hit.recoil;
    hands.forEach((m, i) => {
      const push = both[i] === hit.side ? hit.reach : 0;
      m.position.set(
        both[i] * (0.342 - 0.22 * push),
        1.217 + 0.19 * push,
        0.15 + 0.296 * push,
      );
      m.rotation.x =
        -0.05 - 0.32 * push + 0.23 * Math.sin(16 * t + i * 3) * (1 - u);
    });
    light.position.set(0.5, 1.25, granny.position.z + 1.38);
  };
}
export function eruption(group, path) {
  const at = path(3900, 0, 0.2).pos;
  const root = new T.Group();
  root.position.copy(at);
  group.add(root);
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: new T.Color(4, 0.61, 0.05) }),
    380,
  );
  const smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({
      color: 0x3b3131,
      roughness: 1,
      flatShading: true,
    }),
    85,
  );
  const vent = new T.Mesh(
    new T.CylinderGeometry(31, 246, 138, 39, 16, true),
    new T.MeshStandardMaterial({ color: 0x633427, flatShading: true }),
  );
  const pos = vent.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setY(
      i,
      pos.getY(i) +
        9 * Math.sin(pos.getX(i) * 0.22) * Math.cos(pos.getZ(i) * 0.391),
    );
  vent.geometry.computeVertexNormals();
  vent.position.y = -26;
  const glow = new T.PointLight(0xff3506, 24500, 350);
  glow.position.y = 78;
  root.add(rocks, smoke, vent, glow);
  rocks.frustumCulled = smoke.frustumCulled = false;
  const o = new T.Object3D();
  return (t, eye, target, reduced) => {
    const k = Math.min(1, t / 3.5),
      r = 191 + 53 * t;
    root.visible = t > 0;
    eye.copy(at).add(new T.Vector3(-r * 0.77, 111 + t * 31, r * 0.66));
    target.copy(at);
    target.y += 21 + k * 66;
    if (!reduced) eye.y += Math.cos(t * 55) * 3;
    vent.scale.y = smooth(t / 0.82);
    for (let i = 0; i < rocks.count; i++) {
      const a = i * 2.4,
        u = Math.max(0, t - (i % 17) * 0.098) % 3.91,
        b = u * (13 + (i % 122));
      o.position.set(
        Math.sin(a) * b,
        20 + u * (65 + (i % 144)) - u * u * 52,
        Math.cos(a) * b,
      );
      o.scale.set(1 + (i % 5), 2 + (i % 9), 1 + (i % 5));
      o.rotation.set(u * 3, a, u * 2);
      o.updateMatrix();
      rocks.setMatrixAt(i, o.matrix);
    }
    for (let i = 0; i < smoke.count; i++) {
      const u = Math.max(0, t - (i % 13) * 0.14),
        b = (1 + (i % 23)) * Math.min(3, u);
      o.position.set(
        Math.sin(i) * b,
        25 + u * (33 + (i % 28)),
        Math.cos(i) * b,
      );
      o.scale.setScalar(Math.max(0.01, Math.min(72, u * 26)));
      o.rotation.set(u * 0.22, i, 0);
      o.updateMatrix();
      smoke.setMatrixAt(i, o.matrix);
    }
    smoke.instanceMatrix.needsUpdate = rocks.instanceMatrix.needsUpdate = true;
  };
}
