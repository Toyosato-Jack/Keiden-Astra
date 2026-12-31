import {TAKAO,mountStops,split,leap,SUMMIT} from "./takao.js";
import {mountPath,dawnShader,holidayLine,buildTakao,mountainLight} from "./takao-world.js";
import { aisle, fanDetails, hallCut } from "./air-finale.js";
import {airScene} from "./air-world.js";
import { circuitFor } from "./bay-courses.js";
import { circuitPath, buildCircuit, circuitCamera } from "./bay-circuits-world.js";
import { RINKAI, railRuns } from "./rinkai.js";
import { bayPath, buildBay, bayCamera } from "./rinkai-world.js";
import { horseActive, horseScene } from "./horses.js";
import { makeStage } from "./stunt.js";
import {
  christmasActive,
  christmasColor,
  santaGeometry,
  snowScene,
} from "./winter.js";
import { sceneTime } from "./ending.js";
import * as T from "three";
import { fleet } from "./fleet.js";
import { lightProbe } from "./studio.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  laneAt,
  tracksAt,
  offsetAt,
  turnout,
  A,
  length,
  straight,
  stops,
  stations,
  tunnels,
  inside,
  frame,
  frames,
  colors,
} from "./engine.js";
const V = (...a) => new T.Vector3(...a),
  pi = Math.PI;
export function world(canvas, P, S, mission = null, raceOptions = null) {
  const c = P.c,
    mountain=c===TAKAO,
    bay = c === RINKAI,
    circuit = circuitFor(c),
    series = mountain || bay || !!circuit,
    route = mountain?mountPath():bay ? bayPath() : circuit ? circuitPath(circuit) : null,
    w = mountain?0:series ? 1 : P.w,
    L = length(c),
    distance = L * (P.laps || 2),
    H = straight(c),
    R = (L / 2 - H) / pi,
    wet = w >= 2,
    night = mountain || c === 0,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(56, 1, 0.16, 1050);
  // The gallery remains unchanged. The special scene can expire mid-race.
  const holiday = !series && !!raceOptions && christmasActive();
  const heavySnow = holiday && !!raceOptions.grand;
  const hats = holiday ? santaGeometry() : null;
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = night ? 0.86 : series ? 0.88 : 1.01;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const env = lightProbe(gl, night, w);
  scene.environment = env.texture;
  scene.environmentIntensity = night ? 0.33 : 0.67;
  let sky = night ? ["#0b2662", "#8c87ae"] : ["#4e9aeb", "#e0f5ff"];
  if (w)
    sky = [
      ["", "​"],
      ["#798ba0", "#e2e4e4"],
      ["#506983", "#b7c8d9"],
      ["#263648", "#90a2b6"],
    ][w];
  if (circuit) sky = circuit.sky;
  if (bay) sky = ["#123e72", "#97b5d5"];
  scene.fog = new T.FogExp2(sky[1], series ? 0.00154 : [0.0016, 0.0026, 0.0036, 0.005][w]);
  let dome = new T.Mesh(
    new T.SphereGeometry(870, 36, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        dawn:{value:0},
        topC: { value: new T.Color(sky[0]) },
        low: { value: new T.Color(sky[1]) },
      },
      vertexShader:
        "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: mountain ? dawnShader:series ? `varying vec3 p;uniform vec3 topC,low;
      void main(){
        vec3 ray=normalize(p);
        float sun=clamp(dot(ray,normalize(vec3(.9,.18,.51))),0.,1.);
        float haze=sin(ray.x*17.+ray.y*34.)*.06+cos(15.*ray.z-30.*ray.y)*.05;
        vec3 sky=mix(low,topC,smoothstep(.015,.56,ray.y+haze*.38));
        sky+=vec3(1.,.79,.53)*(.33*pow(sun,65.)+1.1*pow(sun,2100.));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }` : `varying vec3 p;uniform vec3 topC,low;void main(){vec3 dir=normalize(p);gl_FragColor=vec4(mix(low,topC,smoothstep(0.,.48,dir.y))+pow(max(0.,dot(dir,normalize(vec3(.9,.23,.5)))),120.)*2.,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  const hemi=new T.HemisphereLight(0xdcebff, 0x988274, night ? 0.49 : 1.02);
  scene.add(dome,hemi);
  let sun = new T.DirectionalLight(
    night ? 0xffb584 : 0xffefd2,
    w ? 1.1 : night ? 2.2 : 3.1,
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(
    ...(matchMedia("(pointer:coarse)").matches ? [1024, 1024] : [2048, 2048]),
  );
  Object.assign(sun.shadow.camera, {
    left: -65,
    right: 65,
    top: 65,
    bottom: -65,
    near: 1,
    far: 250,
  });
  sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);
  let scale = matchMedia("(pointer:coarse)").matches ? 0.85 : 1,
    period = 0,
    stamp = 0,
    nf = 0;
  let fx = new EffectComposer(
    gl,
    new T.WebGLRenderTarget(innerWidth, innerHeight, {
      type: T.HalfFloatType,
      samples: matchMedia("(pointer:coarse)").matches
        ? 0
        : Math.min(2, gl.capabilities.maxSamples),
    }),
  );
  fx.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new T.Vector2(512, 256), 0.28, 0.42, 1.06);
  fx.addPass(bloom);
  fx.addPass(new OutputPass());
  function resize() {
    let width = innerWidth,
      height = innerHeight;
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    let k =
      Math.min(devicePixelRatio, 1.45, Math.sqrt(1500000 / (width * height))) *
      scale;
    gl.setSize(width * k, height * k, false);
    fx.setSize(width * k, height * k);
    bloom.setSize(Math.ceil(width * k * 0.55), Math.ceil(height * k * 0.55));
  }
  resize();
  window.addEventListener("resize", resize);
  function path(d, l = 0, y = 0) {
    if (route) return route(d,l,y);
    d = (((d + H / 2) % L) + L) % L;
    let side = d >= L / 2 ? -1 : 1;
    d %= L / 2;
    let a = Math.max(0, d - H) / R,
      theta = a + (side < 0 ? pi : 0),
      rad = R - l * 4.6;
    let pos = V(
      side * (d < H ? d - H / 2 : H / 2 + Math.sin(a) * rad),
      y,
      -side * rad * Math.cos(a),
    );
    return { pos, theta, turn: d >= H };
  }
  let box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 10, 7),
    wheel = new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(pi / 2),
    pole = new T.CylinderGeometry(0.5, 0.5, 1, 8);
  function tex(width, height, draw) {
    let b = document.createElement("canvas");
    b.width = width;
    b.height = height;
    draw(b.getContext("2d"));
    let t = new T.CanvasTexture(b);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  let land = tex(series ? 1 : 1024, series ? 1 : 1024, (g) => {
    if (series) return;
    g.fillStyle = ["#212934", "#66795a", "#384f33", "#94a653"][c];
    g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        g.fillStyle = (
          c === 0
            ? ["#34373d", "#2c3843", "#282e38"]
            : c === 1
              ? ["#697552", "#546b49", "#858471"]
              : c === 2
                ? ["#304f33", "#4c5a34", "#456441"]
                : ["#b2a44f", "#acb965", "#849b52", "#5b823d"]
        )[(Math.random() * (c === 3 ? 4 : 3)) | 0];
        g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
      }
    for (let i = 0; i < 150000; i++) {
      g.fillStyle = Math.random() < 0.5 ? "#ffffff12" : "#00000028";
      g.fillRect(Math.random() * 1024, Math.random() * 1024, 1, 2);
    }
  });
  land.repeat.set(4, 4);
  let metal = tex(128, 128, (g) => {
    for (let i = 0; i < 128; i++) {
      let a = 210 + Math.random() * 45;
      g.fillStyle = "rgb(" + a + "," + a + "," + a + ")";
      g.fillRect(0, i, 128, 1);
    }
  });
  let city = tex(768, 1536, (g) => {
    let sky = g.createLinearGradient(0, 0, 0, 1536);
    sky.addColorStop(0, "#375377");
    sky.addColorStop(0.61, "#17253a");
    sky.addColorStop(1, "#0d1321");
    g.fillStyle = sky;
    g.fillRect(0, 0, 768, 1536);
    for (let j = 0; j < 32; j++) {
      let y = j * 48,
        bright = Math.random() < 0.24;
      g.fillStyle = "#07111c";
      g.fillRect(0, y, 768, 9);
      g.fillStyle = "#64758b";
      g.fillRect(0, y + 9, 768, 2);
      for (let i = 0; i < 16; i++) {
        let x = i * 48;
        if (Math.random() < (bright ? 0.61 : 0.117)) {
          g.fillStyle = ["#ffd58a", "#abd4fa", "#ffe2b6", "#e2efff"][
            (Math.random() * 4) | 0
          ];
          g.fillRect(x + 3, y + 12, 44, 34);
          g.fillStyle = "#06132777";
          g.fillRect(x + 3, y + 22, 44, 24);
          g.fillStyle = "#091833b3";
          g.fillRect(x + 7, y + 32, 9 + Math.random() * 14, 14);
          for (let k = 0; k < 6; k++) g.fillRect(x + 2, y + 13 + k * 4, 45, 1);
        } else {
          g.fillStyle = "rgba(0,6,18," + Math.random() * 0.37 + ")";
          g.fillRect(x, y + 10, 45, 37);
        }
        g.fillStyle = "#080f19";
        g.fillRect(x, y, 3, 48);
        g.fillStyle = "#59687d";
        g.fillRect(x + 3, y, 1, 48);
      }
    }
  });
  let rock = tex(512, 512, (g) => {
    g.fillStyle = "#2c2e33";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i++) {
      let x = Math.random() * 512,
        y = Math.random() * 512,
        a = 39 + Math.random() * 79,
        h = 2 + Math.random() * 6;
      g.save();
      g.translate(x, y);
      g.rotate(Math.random() * 6.28);
      g.fillStyle = "rgb(" + a + "," + a * 0.93 + "," + a * 0.9 + ")";
      g.beginPath();
      g.moveTo(0, -2);
      g.lineTo(h, 1);
      g.lineTo(h * 0.89, h * 0.61);
      g.lineTo(h * 0.34, h * 0.83);
      g.lineTo(-2, 2);
      g.fill();
      g.fillStyle = "#ffffff2a";
      g.fillRect(0, 0, h * 0.76, 1);
      g.restore();
    }
  });
  const std = (m = 0, r = 0.75, o = {}) =>
    new T.MeshStandardMaterial({ metalness: m, roughness: r, ...o });
  let mats = {
    land: std(0.07, wet ? 0.24 : 0.98, { map: land }),
    base: std(),
    metal: std(0.58, 0.27, { map: metal }),
    glass: std(0.75, 0.09, { envMapIntensity: 1.45 }),
    rail: std(0.85, wet || series ? 0.12 : 0.32),
    stone: std(0.12, wet ? 0.31 : 0.94, {
      map: rock,
      bumpMap: rock,
      bumpScale: 0.009,
    }),
    lit: new T.MeshBasicMaterial({ color: new T.Color(5, 5, 5) }),
    city: std(0.4, 0.32, {
      map: city,
      emissiveMap: city,
      emissive: night ? 0xb3bce8 : 0x222222,
    }),
    people: std(),
    signal: new T.MeshBasicMaterial({ color: new T.Color(4, 4, 4) }),
  };
  // Micro relief on the ballast and a clustered foliage surface for roadside trees.
  const foliage = tex(256, 256, (g) => {
    g.fillStyle = "#7d857e";
    g.fillRect(0, 0, 256, 256);
    for (let n = 0; n < 7200; n++) {
      let h = Math.floor(122 + Math.random() * 133);
      g.fillStyle = "rgb(" + h + "," + h + "," + h + ")";
      g.beginPath();
      g.ellipse(
        Math.random() * 256,
        Math.random() * 256,
        2 + Math.random() * 5,
        2 + Math.random() * 2,
        Math.random() * Math.PI,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
  });
  mats.foliage = std(0.02, 0.92, {
    map: foliage,
    bumpMap: foliage,
    bumpScale: 0.027,
  });
  const crown = new T.IcosahedronGeometry(0.5, 2);
  const xyz = crown.attributes.position;
  for (let i = 0; i < xyz.count; i++) {
    let x = xyz.getX(i),
      y = xyz.getY(i),
      z = xyz.getZ(i);
    let f =
      0.94 +
      0.12 * Math.sin(14 * x + 19 * y) * Math.cos(z * 22) +
      0.07 * Math.cos(x * 16 - z * 13 + y * 9);
    xyz.setXYZ(i, x * f, y * f, z * f);
  }
  crown.computeVertexNormals();
  mats.tunnelRoof = mats.base.clone();
  let shade = tex(128, 64, (g) => {
    g.scale(2, 1);
    let h = g.createRadialGradient(32, 32, 12, 32, 32, 32);
    h.addColorStop(0, "rgba(0,0,0,.94)");
    h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h;
    g.fillRect(0, 0, 64, 64);
  });
  mats.ao = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  });
  let flat = new T.PlaneGeometry().rotateX(-pi / 2);
  let clock = { value: 0 },
    cheer = { value: 0 };
  mats.people.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.uniforms.cheer = cheer;
    s.vertexShader =
      "uniform float clock,cheer;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        // Move in metres after instancing. Eyelids, hair and head have different
        // scales, so displacing the raw vertices made the smile slide around.
        T.ShaderChunk.project_vertex.replace(
          "mvPosition = instanceMatrix * mvPosition;",
          `mvPosition = instanceMatrix * mvPosition;
          float phase = instanceMatrix[3].x * .35;
          mvPosition.x += .028 * sin(clock * 3. + phase);
          mvPosition.y += cheer * max(0., sin(clock * 6. + phase * .06)) * .36;
          if (instanceMatrix[1].y < .76 && instanceMatrix[1].y > .68) {
            mvPosition.y += cheer * .49;
            mvPosition.x += cheer * .016 * cos(phase);
          }`,
        ),
      );
  };
  let batches = {},
    obj = new T.Object3D(),
    dyn = [],
    signals = [],
    sparks = [];
  const horseBuildings = [];
  let horseBuilding = null;
  function part(parent, p, size, col, mat = "base", geo = box, rot = 0) {
    let id =
        mat +
        "_" +
        geo.id +
        (parent
          ? "d"
          : mat === "signal"
            ? "s"
            : "s" + Math.floor(p[0] / 105) + "_" + Math.floor(p[2] / 105)),
      b = (batches[id] ??= { mat, geo, items: [] });
    obj.position.set(...p);
    obj.scale.set(...size);
    obj.rotation.set(0, 0, rot);
    obj.updateMatrix();
    let item = {
      parent,
      m: obj.matrix.clone(),
      col: new T.Color(col),
      i: b.items.length,
      b,
    };
    b.items.push(item);
    if (horseBuilding) horseBuilding.parts.push(item);
    return item;
  }
  let person = null;
  const hatParts = hats
    ? [
        [hats.body, "#dc122c"],
        [hats.brim, "#fff8ef"],
        [hats.pom, "#fff8ef"],
      ]
    : [];

  function put(d, l, y, s, col, m, g, angle = 0) {
    let { pos, theta } = path(d, l, y),
      it = part(null, pos.toArray(), s, col, m, g);
    obj.rotation.set(0, -theta - angle, 0);
    obj.updateMatrix();
    it.m.copy(obj.matrix);
    if (mission && m === "people") it.person = person;
    return it;
  }
  function label(text, bg, fg) {
    let map = tex(512, 96, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 96);
      g.fillStyle = fg;
      g.font = "bold 55px sans-serif";
      g.textAlign = "center";
      g.fillText(text, 256, 69, 490);
    });
    mats[text] = new T.MeshBasicMaterial({
      map,
      side: T.DoubleSide,
      color: new T.Color(1.6, 1.6, 1.6),
    });
    return text;
  }
  const dark = "#222a35",
    gray = "#8491a1",
    white = "#f2f7ff";
  if (!series) put(0, R / 4.6, -0.83, [1900, 0.6, 1600], white, "land");
  // Survey both rails and the contact wire along the same turnout as the train.
  function trackRun(start, end, side, marker = null, skipSingle=false) {
    const lane = typeof side === "function" ? side : (d) =>
      side * (0.5 + (marker === null ? 0 : offsetAt(d - marker)));
    for (let a = start; a < end; a += 2) {
      let b = Math.min(end, a + 2),
        d = (a + b) * 0.5,
        l = lane(d),
        l1 = lane(a),
        l2 = lane(b);
      if(mountain && (d>leap[0]&&d<leap[1] || skipSingle&&l===0)) continue;
      const run = (shift, y, h, w, color, material) => {
        let p = path(a, l1 + shift, y).pos,
          q = path(b, l2 + shift, y).pos;
        let dx = q.x - p.x,dy=q.y-p.y,
          dz = q.z - p.z;
        const it = part(
          null,
          p.lerp(q, 0.5).toArray(),
          [Math.hypot(dx, dy, dz) + 0.014, h, w],
          color,
          material,
        );
        obj.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy,Math.hypot(dx,dz)),"YXZ");
        obj.updateMatrix();
        it.m.copy(obj.matrix);
      };
      const loop = marker !== null;
      run(0, loop ? -0.397 : -0.39, 0.39, 4.62, white, "stone");
      for (let z of [-1, 1]) {
        run(z * 0.168, loop ? -0.021 : -0.024, 0.094, 0.086, "#c0cad0", "rail");
        run(z * 0.168, -0.106, 0.067, 0.17, "#463e3c", "base");
      }
      for (let j = a + 0.5; j < b; j++)
        if (!loop || Math.abs(lane(j)) > 0.66)
          put(
            j,
            lane(j),
            loop ? -0.184 : -0.18,
            [0.301, 0.16, 2.59],
            "#5c5b58",
            "base",
            box,
            Math.atan2((l2 - l1) * 4.6, b - a),
          );
      run(0, 5.45, 0.034, 0.032, dark, "base");
    }
  }
  let waterfront;
  const kit = {scene, path, put, part, mats, pole, ball, box, wheel, tex, label, signals};
  if(P.spring)holidayLine(kit,L,mountain);
  if(mountain){
    for(const side of [-1,1]){
      trackRun(0,L,d=>side*split(d),null,side>0);
      for(const d of mountStops)trackRun(d+turnout.start,d+turnout.end,side,d);
    }
    buildTakao(kit);
  } else if (bay) {
    for (const { from, to, lane, branch } of railRuns)
      trackRun(from, to, lane, branch ? true : null);
    waterfront = buildBay(kit);
  } else if (circuit) {
    for (const side of [-1, 1]) {
      trackRun(0, L, side);
      for (const u of stops)
        trackRun(u * L + turnout.start, u * L + turnout.end, side, u * L);
    }
    waterfront = buildCircuit(circuit, kit);
  } else {
    for (const side of [-1, 1]) {
      trackRun(0, L, side);
      for (const u of stops)
        trackRun(u * L + turnout.start, u * L + turnout.end, side, u * L);
    }
    for (let d = 0; d < L; d += 4) {
      let seg = (l) => 4 * (path(d, l).turn ? 1 - (l * 4.6) / R : 1) + 0.18;
      const station = stops.some((u) => Math.abs(d - u * L + 19) < 130);
      const edge = station ? 3.76 : 1.48;
      if (d % 24 === 0) {
        for (let z of [-1, 1]) {
          put(d, edge * z, 1.03, [0.49, 2.46, 0.47], gray);
          put(d, edge * z, 3.7, [0.23, 8.2, 0.23], gray);
          put(d, (edge - 0.08) * z, 5.8, [0.44, 0.17, 0.36], "#a5d4ff", "lit");
        }
        for (let y of [6.8, 7.45])
          put(d, 0, y, [0.18, 0.15, edge * 9.2 + 0.3], gray);
        for (let l of tracksAt(d, L)) put(d, l, 6.46, [0.06, 2, 0.065], dark);
      }
      if (d % 100 === 0)
        for (let l of [-edge + 0.15, edge - 0.15]) {
          put(d, l, 1.65, [0.14, 4, 0.14], gray);
          put(d, l, 3.7, [0.29, 1.46, 0.55], dark);
          signals.push({
            d,
            lights: A(3, (i) =>
              put(
                d - 0.17,
                l,
                4.15 - i * 0.45,
                [0.16, 0.3, 0.3],
                white,
                "signal",
                ball,
              ),
            ),
          });
        }
      if (inside(c, d / L)) {
        for (let z of [-1, 1]) {
          put(d, 3.06 * z, 4, [seg(3.06 * z), 10, 3], dark);
          if (d % 12 === 0) put(d, 2.69 * z, 4, [3, 0.17, 0.2], "#ffb967", "lit");
        }
        put(d, 0, 10, [5.5, 3, 29], "#283141", "tunnelRoof");
        if (d % 16 === 0)
          for (let l of [-1, 1])
            put(d, l, 8.4, [3, 0.12, 0.32], "#ffe6bb", "lit");
      }
    }
    for (let [a, b] of tunnels[c])
      for (let u of [a, b]) {
        put(u * L, 0, 12, [5, 7, 34], gray, "tunnelRoof");
        for (let z of [-1, 1]) put(u * L, z * 3.25, 5, [5, 12, 5], gray);
      }
    for (let i = 0; i < 4; i++) {
      let d = L * stops[i] - 19,
        board = label("快速   " + stations[c][i] + "   ▶", "#060911", "#ffac27"),
        sign = label(stations[c][i], "#fbfcff", "#10336a");
      for (let z of [-1, 1]) {
        for (let j = -42; j <= 42; j += 6) {
          let len = path(d + j).turn ? 6 * (1 - (z * 12.7) / R) + 0.2 : 6.15;
          put(d + j, z * 2.76, 0.32, [len, 1.6, 8], "#9ca4ab");
          put(d + j, z * 1.957, 1.16, [len, 0.05, 0.46], "#ffd530");
          if (Math.abs(j) < 40) put(d + j, z * 2.76, 6, [len, 0.42, 8], gray);
        }

        for (let j = -36; j <= 36; j += 9) {
          put(d + j, z * 2.76, 3, [0.32, 6, 0.32], gray);
          put(d + j, z * 2.29, 5.72, [6, 0.09, 0.16], "#fff1c4", "lit");
        }
        put(d - 14, z * 2.25, 4.78, [7, 1.22, 0.15], white, board);
        put(d, z * 2.32, 3.9, [8, 1.5, 0.18], white, sign);
        put(d + 30, z * 2.76, 5, [5, 10, 6], gray);
      }
      put(d + 30, 0, 9.7, [5, 3, 26], white);
      put(d + 30, 0, 10, [5.12, 1, 26], "#243856", "glass");
    }
    put(L * 0.04, 0, -0.08, [7, 0.16, 14], "#60656a");
    for (let z of [-1, 1]) {
      put(L * 0.04, 1.39 * z, 1.3, [0.18, 3.6, 0.2], "#ffc11b");
      put(L * 0.04, 1.39 * z, 1, [7, 0.14, 0.12], "#ff5325");
    }
    for (let z of [-1, 1]) put(0, z * 1.67, 4, [0.43, 9, 0.55], gray);
    for (let i = -3; i <= 3; i++)
      put(0, i * 0.5, 8.4, [0.5, 1, 2.3], i % 2 ? white : dark);
    put(
      0,
      0,
      10,
      [0.6, 2.3, 14],
      white,
      label("KEIDEN   FINISH", "#101822", "#ffcb33"),
    );
  }
  const kimono=P.spring?new T.CylinderGeometry(.40,.55,1,10):null;
  const hakama=P.spring?new T.CylinderGeometry(.34,.58,1,7):null;
  let torso = new T.CylinderGeometry(0.51, 0.38, 1, 7),
    limb = new T.CylinderGeometry(0.43, 0.53, 1, 6);
  for (let j = 0; j < 14; j++)
    put(bay ? L-35 : -35, (bay ? -5.94 : -2.16) - j * 0.23, j * 0.53, [139, 1.3, 1.16], gray);
  const grinShape = new T.Shape();
  grinShape.moveTo(-0.5, 0.29);
  grinShape.quadraticCurveTo(0, 0.0, 0.5, 0.29);
  grinShape.quadraticCurveTo(0, -0.85, -0.5, 0.29);
  const grin = mission?.last ? new T.ShapeGeometry(grinShape, 8) : null;
  // The two arched lids share one instanced silhouette across the whole crowd.
  let closedEye;
  if (mission?.last) {
    const lid = new T.Shape();
    lid.moveTo(-0.5, -0.18);
    lid.bezierCurveTo(-0.36, 0.66, 0.36, 0.66, 0.5, -0.18);
    lid.quadraticCurveTo(0.5, -0.34, 0.36, -0.26);
    lid.bezierCurveTo(0.17, 0.16, -0.17, 0.16, -0.36, -0.26);
    lid.quadraticCurveTo(-0.5, -0.34, -0.5, -0.18);
    closedEye = new T.ShapeGeometry(lid, 7);
  }
  if (mission?.flight && !mountain) {
    // The centre aisle is kept clear for the landing and the camera pan.
    put(aisle,-39.2/4.6,8.5,[9,1.46,.16],white,
      label("東京ビッグサイト  /  東 4", "#0a284e","#f6fcff"));
    put(aisle,-39.18/4.6,7.64,[9,.15,.17],0x2fdcf2,"lit");
  }
  for (let i = 0; i < 2600; i++) {
    let row = (i / 170) | 0,
      l = row < 14 ? -2.16 - row * 0.23 : 2.48 + (row - 14) * 0.33,
      d =
        row < 14
          ? -102 + (i % 170) * 0.79
          : (mountain?mountStops[i%4]:L * stops[i % 4]) - 19 + ((i % 43) - 21) * 1.6,
      y = row < 14 ? row * 0.53 + 0.7 : 1.2;
    if (bay) {
      if (row < 14) {
        d += L;
        l -= 3.78;
      } else {
        d = L - 108 + (i % 170) * .79;
        l = 6 + (row - 14) * .33;
      }
    }
    if (!mountain && mission?.flight && row < 6 && Math.abs(d-aisle)<3.45) continue;
    if (
      row >= (mission ? 1 : 3) &&
      row <= 5 &&
      Math.abs(d - 2) < (mission ? 1.9 : 1.5)
    )
      continue; // Camera aisle
    let shirt = [
      "#ff4960",
      "#eae8dc",
      "#0855a9",
      "#ffc635",
      "#1f2537",
      "#6db891",
    ][(Math.random() * 6) | 0];
    let skin = ["#d39572", "#e8aa81", "#ae714c", "#ecc6aa"][i % 4],
      pants = i % 3 ? "#1a2331" : "#545c6b";
    y -= Math.random() * 0.19;
    if (mission) person = { id: i, foot: path(d, l, y).pos };
    if (mission && row < 6 && Math.abs(d - 2) < 5)
      put(
        d,
        l - 0.017,
        y + 1.6,
        [0.342, 0.349, 0.24],
        0x26202d,
        "people",
        ball,
      );
    const closeup =
      mission && row >= 6 && row <= 10 && Math.abs((i % 170) - 132) < 8;
    if (mission?.last) {
      const side = l < 0 ? 1 : -1;
      const face = (dx, dy, dz, scale, col, geometry) =>
        put(
          d + dx,
          l + (dz * side) / 4.6,
          y + dy,
          scale,
          col,
          "people",
          geometry,
          side < 0 ? pi : 0,
        );
      for (const sign of [-1, 1])
        face(
          sign * 0.064,
          1.604,
          0.175,
          [0.096, 0.068, 1],
          0x150715,
          closedEye,
        );
      face(0, 1.532, 0.179, [0.25, 0.15, 1], 0x3c0718, grin);
      face(0, 1.54, 0.183, [0.218, 0.088, 1], 0xfff9cf, grin);
      if (mission.flight && closeup) fanDetails(i, face, box, ball);
    } else if (closeup) {
      for (let z of [-1, 1])
        put(
          d + z * 0.063,
          l + 0.033,
          y + 1.575,
          [0.055, 0.052, 0.041],
          0x110e14,
          "people",
          ball,
        );
      for (const side of [-1, 1]) {
        put(
          d + side * 0.062,
          l + 0.036,
          y + 1.581,
          [0.012, 0.012, 0.012],
          "#b5c0cf",
          "people",
          ball,
        );
        put(
          d + side * 0.076,
          l + 0.03,
          y + 1.619,
          [0.077, 0.017, 0.035],
          0x130e18,
          "people",
          ball,
        );
        put(
          d + side * 0.151,
          l,
          y + 1.548,
          [0.053, 0.085, 0.047],
          skin,
          "people",
          ball,
        );
      }
      put(d, l + 0.037, y + 1.536, [0.033, 0.038, 0.042], skin, "people", ball);
      put(d, l, y + 1.351, [0.23, 0.18, 0.22], skin, "people", ball);
      put(
        d,
        l + 0.033,
        y + 1.493,
        [0.062, 0.071, 0.041],
        0x290712,
        "people",
        ball,
      );
    }
    const longSleeve=P.spring&&!!((i*13+row)%2);
    if(P.spring){
      const ash=[0x171930,0x393151,0x244755,0x362845];
      const silk=[0xd21537,0x9b2055,0x7d2cb0,0x0e8c82,0x2e5dbb,0xe36836,0xad2550];
      shirt=longSleeve?silk[(i+row)%7]:ash[(i+row*3)%4];
      pants=longSleeve?shirt:[0x616778,0x414358,0x2b3540][i%3];
      const obi=i%3===1?0xffcf58:0xffe7a6;
      put(d,l,y+.921,[.555,.186,.381],longSleeve?obi:0xb9b2a0,"people");
      put(d,l,y+1.387,[.28,.085,.313],white,"people",ball);
      put(d,l,y+.128,[.398,.195,.32],white,"people",limb);
      if(longSleeve){
        put(d,l,y+.516,[.522,.766,.361],shirt,"people",kimono);
        put(d,l,y+.168,[.562,.044,.403],obi,"people",limb);
        put(d+.134,l,y+1.784,[.15,.134,.139],obi,"people",ball);
        for(let k=0;k<3;k++)put(d-.145+.096*k,l+.036,y+.33+.084*k,[.11,.10,.05],k%2?obi:white,"people",ball);
      }
    }
    put(d, l, y + 1.11, [0.515, 0.655, 0.341], shirt, "people", torso);
    put(d, l, y + 1.585, [0.31, 0.374, 0.343], skin, "people", ball);
    put(
      d,
      l + (mission?.last ? (l < 0 ? -0.004 : 0.004) : 0.013),
      y + (mission?.last ? 1.71 : 1.689),
      [0.34, 0.25, 0.357],
      i % 7 ? "#282433" : shirt,
      "people",
      ball,
    );
    for (const [geo, col] of hatParts)
      put(d, l, y + 1.76, [0.42, 0.42, 0.42], col, "people", geo);
    for (let z of [-1, 1]) {
      const leg = put(
        d + z * 0.104,
        l,
        y + 0.44,
        P.spring?(longSleeve?[.136,.61,.19]:[.266,.767,.34]):[0.196, 0.89, 0.212],
        pants,
        "people",
        P.spring?hakama:limb,
      );
      const arm = put(
        d + z * 0.292,
        l,
        y + 1.019,
        P.spring?[longSleeve?.226:.197,.7,longSleeve?.38:.25]:[0.145, 0.7, 0.164],
        shirt,
        "people",
        P.spring?box:limb,
      );
      if (mission) {
        arm.arm = z;
        leg.leg = z;
      }
      if (closeup) {
        function fist(dx, dy, dz, scale) {
          const piece = put(
            d + z * 0.292 + dx,
            l + dz / 4.6,
            y + 0.68 + dy,
            scale,
            skin,
            "people",
            ball,
          );
          piece.hand = z;
          piece.detail = [dx, dy, dz];
        }
        fist(0, 0, 0, [0.157, 0.151, 0.146]);
        if (row === 6) {
          for (let j = -1.5; j < 2; j++)
            fist(j * 0.034, 0.023, 0.048, [0.043, 0.081, 0.061]);
          fist(-z * 0.058, -0.022, 0.047, [0.057, 0.078, 0.05]);
        }
      }
    }
  }
  if (!series) for (let d = 0; d < L; d += 12) {
    for (let z of [-1, 1]) {
      if (c === 0 || c === 1) {
        put(d, z * 6.8, -0.43, [16, 0.1, 8], "#343e48");
        put(d, z * 6.8, -0.36, [5, 0.04, 0.18], "#d6cdb1");
        if (d % 36 === 0) {
          put(d, z * 5.89, 2.9, [0.15, 6.9, 0.15], dark);
          put(d, z * 5.89, 6.34, [0.45, 0.15, 0.46], "#fff5be", "lit");
        }
      }
      if (c === 1 || (c === 3 && d % 36 === 0)) {
        let l = z * 5.51;
        put(d, l, 1.86, [0.43, 4.3, 0.43], "#43302a", "base", pole);
        for (let j = -1; j <= 1; j++)
          put(
            d + j * 1.81,
            l,
            4.9 - Math.abs(j) * 1.5,
            [4.9, 4.5, 5.2],
            c === 1 ? ["#ea92a7", "#ffd3dc", "#f6c6d0"][j + 1] : "#417544",
            "foliage",
            crown,
          );
        for (let a of [-1, 1]) {
          const branch = put(
            d + a * 0.83,
            l,
            2.6,
            [0.202, 2.79, 0.201],
            "#51413a",
            "base",
            pole,
          );
          obj.rotation.order = "YXZ";
          obj.rotation.z = -a * 0.68;
          obj.updateMatrix();
          branch.m.copy(obj.matrix);
        }
      }
    }
  }
  if (!series) for (let i = 0; i < (c === 0 ? 780 : 1550); i++) {
    let d = Math.random() * L,
      z = i % 2 ? 1 : -1,
      l = z * (12 + Math.random() * (z === 1 ? 12 : 39)),
      h = 12 + Math.random() * 119;
    if (c === 0) {
      if (Math.abs(l) < 12) continue;
      let width = 12 + Math.random() * 22;
      if (raceOptions?.grand) {
        const pt = path(d, l, h / 2 - 1);
        horseBuilding = {
          d,
          pos: pt.pos,
          theta: pt.theta,
          width,
          depth: 19,
          height: h,
          parts: [],
        };
        horseBuildings.push(horseBuilding);
      }
      put(d, l, h / 2 - 1, [width, h, 19], white, "city");
      put(d, l, h - 0.86, [width + 0.17, 0.7, 19.25], dark);
      put(d, l, h + 1, [width * 0.55, 3.3, 12], gray);
      if (i % 4 === 0) {
        put(d, l, h + 6, [0.27, 14, 0.28], gray);
        put(d, l, h + 13, [0.55, 0.56, 0.55], "#ff282d", "lit", ball);
      }
      if (i % 4) {
        horseBuilding = null;
        continue;
      }
      put(
        d,
        l,
        h * 0.74,
        [21, 0.45, 19.3],
        i % 2 ? "#ff2863" : "#16aaff",
        "lit",
      );
      horseBuilding = null;
    } else if ((c === 1 && i % 3) || (c === 3 && i % 13 === 0)) {
      h = i % 7 === 0 ? 26 : 6;
      if (raceOptions?.grand) {
        const pt = path(d, l, h / 2 - 1);
        horseBuilding = {
          d,
          pos: pt.pos,
          theta: pt.theta,
          width: 10,
          depth: 8,
          height: h,
          parts: [],
        };
        horseBuildings.push(horseBuilding);
      }
      put(
        d,
        l,
        h / 2 - 1,
        [10, h, 8],
        h > 10 ? white : "#ede1cb",
        h > 10 ? "city" : "base",
      );
      put(d, l, h - 0.5, [12, 2, 10], i % 2 ? "#774533" : "#35475d");
      for (let j = -1; j <= 1; j++)
        put(d + j * 2.9, l, 3, [1.8, 1.6, 8.1], "#36516b", "glass");
      put(d, l, 1.3, [10.1, 2.6, 1.2], "#403934");
      horseBuilding = null;
    } else {
      if (c === 2 && z < 0)
        put(
          d,
          -30 - Math.random() * 72,
          0,
          [148, 40 + Math.random() * 260, 146],
          "#405d4e",
          "base",
          ball,
        );
      if (c === 3 && i % 4 === 0)
        put(d, l, -0.51, [47, 0.1, 26], i % 8 ? "#c4bd50" : "#90b4be", "glass");
      put(d, l, 2, [0.55, 5, 0.55], "#593c29", "base", pole);
      put(
        d,
        l,
        5,
        [7, 7, 7],
        c === 1 ? "#ffbad4" : i % 3 ? "#206343" : "#548038",
        "foliage",
        crown,
      );
    }
  }
  fleet({ S, part, dyn, tex, mats, box, ball, flat, sparks, wet, night });
  if (hats) {
    // One hat on each of the ten leading cars. The client alone is black in contract mode.
    for (const { car, x, j } of dyn)
      if (j === 0) {
        for (const [geo, col] of hatParts) {
          const item = part(
            car,
            [0.25, 3.85, 0],
            [2.9, 2.9, 2.9],
            geo === hats.body ? christmasColor(mission?.client, x.n) : col,
            "base",
            geo,
          );
          // Face the curved pompom sideways; it is visible from the nose.
          obj.rotation.y = pi / 2;
          obj.updateMatrix();
          item.m.copy(obj.matrix);
        }
      }
  }
  let snowLand = null,
    snowBank = null;
  if (heavySnow) {
    snowLand = tex(384, 384, (g) => {
      g.fillStyle = "#e8f0f8";
      g.fillRect(0, 0, 384, 384);
      for (let i = 0; i < 2700; i++) {
        const a = Math.random() * 0.15;
        g.fillStyle =
          i % 2 ? `rgba(137,175,207,${a})` : `rgba(255,255,255,${a})`;
        g.beginPath();
        g.ellipse(
          Math.random() * 384,
          Math.random() * 384,
          1 + Math.random() * 8,
          1 + Math.random() * 4,
          Math.random() * Math.PI,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
    });
    snowLand.repeat.copy(land.repeat);
    snowBank = new T.SphereGeometry(0.5, 9, 5);
    snowBank.userData.christmas = true;
    for (let d = 0; d < L; d += 4.5)
      for (const side of [-1, 1]) {
        const station = stops.some((u) => Math.abs(d - u * L + 19) < 125);
        const lane = side * (station ? 3.77 : 1.58);
        put(
          d,
          lane,
          -0.13,
          [6.1, 0.88 + (d % 5) * 0.04, 3.3],
          "#eef6ff",
          "base",
          snowBank,
        );
        if (!station)
          put(
            d,
            side * 2.45,
            -0.3,
            [6.8, 1.0, 4.5],
            "#eaf2f9",
            "base",
            snowBank,
          );
      }
  }
  for (let b of Object.values(batches)) {
    let mesh = (b.mesh = new T.InstancedMesh(
      b.geo,
      mats[b.mat],
      b.items.length,
    ));
    scene.add(mesh);
    if (!b.items[0].parent) {
      b.range =
        b.mat === "people"
          ? 175
          : b.geo === box && b.mat === "base"
            ? 350
            : 650;
    }
    mesh.castShadow = b.items[0].parent != null || b.mat === "city" || (series && b.mat === "baySteel");
    mesh.receiveShadow = b.mat !== "lit";
    if (b.items[0].parent) mesh.frustumCulled = false;
    for (let it of b.items) {
      mesh.setMatrixAt(it.i, it.m);
      mesh.setColorAt(it.i, it.col);
    }
  }
  for (let b of Object.values(batches))
    if (b.range) b.mesh.computeBoundingSphere();
  const staticBatches = Object.values(batches).filter((b) => b.range);
  const vehicleBounds = new T.Sphere(V(), 10);
  const nearTrack = new T.Frustum(),
    vpMatrix = new T.Matrix4();
  let particles = new T.BufferGeometry(),
    arr = new Float32Array((wet ? 2400 : 410) * 3);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 70 - 35;
  particles.setAttribute("position", new T.BufferAttribute(arr, 3));
  let rain = new T.Points(
    particles,
    new T.PointsMaterial({
      color: wet ? 0xcbecff : 0xffb4cd,
      size: wet ? 0.055 : 0.17,
      transparent: true,
      opacity: 0.75,
    }),
  );
  scene.add(rain);

  const clipMesh = new T.InstancedMesh(box, mats.reflect, 4800);
  for (let i = 0; i < 4800; i++) clipMesh.setColorAt(i, new T.Color(0x574d48));
  clipMesh.frustumCulled = false;
  scene.add(clipMesh);
  let pillar = new T.MeshBasicMaterial({ color: 0x111622 });
  let dash = new T.Group();
  cam.add(dash);
  scene.add(cam);
  for (let z of [-1, 1]) {
    let bar = new T.Mesh(box, pillar);
    bar.scale.set(0.07, 2, 0.06);
    bar.position.set(0.79 * z, 0, -1.25);
    bar.rotation.z = z * 0.18;
    dash.add(bar);
  }
  const dashMap = tex(1024, 192, () => {}),
    dashCtx = dashMap.image.getContext("2d");
  const gauge = new T.Mesh(
    new T.PlaneGeometry(1.31, 0.246),
    new T.MeshBasicMaterial({ map: dashMap, toneMapped: false }),
  );
  gauge.position.set(0, -0.46, -0.918);
  gauge.rotation.x = -0.19;
  dash.add(gauge);
  let lastSpeed = -1;
  function instrument(speed) {
    if (speed === lastSpeed) return;
    lastSpeed = speed;
    let g = dashCtx;
    g.fillStyle = "#081322";
    g.fillRect(0, 0, 1024, 192);
    g.font = "bold 22px monospace";
    g.fillStyle = "#73adc4";
    g.fillText("ATS   ●   RUN", 55, 49);
    g.fillText("KEIDEN    |    MONITOR", 686, 49);
    g.font = "bold 49px monospace";
    g.fillStyle = "#d9fbff";
    g.fillText(String(speed).padStart(3, "0"), 422, 61);
    g.font = "21px monospace";
    g.fillText("km/h", 524, 59);
    for (let i = 0; i < 72; i++) {
      g.fillStyle =
        speed > i * 5 ? (i >= 56 ? "#ff9942" : "#44e9d2") : "#21354a";
      g.fillRect(55 + i * 12.7, 78, 9, 20);
    }
    dashMap.needsUpdate = true;
  }
  let panel = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0x0d1724 }));
  panel.scale.set(4, 0.36, 0.45);
  panel.position.set(0, -0.61, -1.15);
  dash.add(panel);
  for (let { car, x } of dyn) car.train = x;
  for (let { it, x } of sparks) it.spark = x;
  const mobile = matchMedia("(pointer:coarse)").matches;
  const winter = holiday
    ? snowScene(scene, { heavy: heavySnow, mobile })
    : null;
  const originalFog = {
    color: scene.fog.color.clone(),
    density: scene.fog.density,
  };
  const originalTop = dome.material.uniforms.topC.value.clone(),
    originalLow = dome.material.uniforms.low.value.clone();
  const originalLand = mats.land.map,
    originalStone = mats.stone.map,
    originalBump = mats.stone.bumpMap;
  let winterWas = false;
  function winterSurface(enabled) {
    if (enabled === winterWas) return;
    winterWas = enabled;
    if (heavySnow) {
      mats.land.map = enabled ? snowLand : originalLand;
      mats.stone.map = enabled ? snowLand : originalStone;
      mats.stone.bumpMap = enabled ? snowLand : originalBump;
      mats.land.needsUpdate = mats.stone.needsUpdate = true;
    }
    scene.fog.color.copy(
      enabled
        ? new T.Color(heavySnow ? "#c1d2e1" : "#b2c8d8")
        : originalFog.color,
    );
    scene.fog.density = enabled
      ? heavySnow
        ? 0.018
        : 0.006
      : originalFog.density;
    dome.material.uniforms.topC.value.copy(
      enabled ? new T.Color(night ? "#536b8b" : "#8094a8") : originalTop,
    );
    dome.material.uniforms.low.value.copy(
      enabled ? new T.Color("#d3e0eb") : originalLow,
    );
  }
  const dynamic = Object.values(batches).filter((b) => b.items[0].parent);
  for (let b of dynamic) {
    b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    b.mesh.castShadow =
      !["ao", "led", "warm", "lit"].includes(b.mat) && !mats[b.mat].transparent;
  }
  const keyLight = new T.DirectionalLight(0xa2d4ff, 1.05),
    rim = new T.DirectionalLight(0xffbe84, 0.61);
  scene.add(keyLight, keyLight.target, rim, rim.target);
  let lamps = new T.SpotLight(0xffebc8, 170, 49, 0.24, 0.64, 1.36);
  scene.add(lamps, lamps.target);
  const stage = mission
    ? makeStage({ scene, cam, dyn, path, batches, mission })
    : null;
  const flight=mission?.flight;
  const skyRace=flight?airScene(scene,cam,path,mission,stage):null;
  let horses = null;
  // Lazy allocation allows races already in progress to cross the date boundary.
  // Gallery has no race options and never runs special-event models.
  if (stage) {
    const originalPick = stage.pick;
    stage.pick = () => {
      const target = originalPick();
      return horses ? horses.pick(cam, target) : target;
    };
  }
  let mat = new T.Matrix4();
  let lastClipOrigin;
  function draw(x, mode, inspection = null, look = null) {
    let now = performance.now();
    if (stamp) period += now - stamp;
    stamp = now;
    if (++nf === 45) {
      if (period > 898 && scale > 0.59) {
        scale *= 0.83;
        resize();
      } else if (period < 776 && scale < 0.94) {
        scale = Math.min(1, scale * 1.1);
        resize();
      }
      period = nf = 0;
    }
    const winterOn = holiday && christmasActive();
    winterSurface(winterOn);
    const cut = mission?.cut;
    const collapseAge = flight && cut?.type === "collapse" ? (now-cut.startedAt)/1000 : -1;
    const inHall = flight && !mountain && cut?.type === "idol" && cut.t >= hallCut;
    const airCenter = flight&&mountain?(collapseAge>1.54?SUMMIT:flight.s):inHall ? aisle : flight ? (collapseAge>=1.54 ? 3370 : cut ? x.s : flight.s) : 0;
    const film = cut?.type === "idol" ? sceneTime(cut.t) : 0;
    let t = S.time + film,
      u = (((x.d / L) % 1) + 1) % 1,
      rem = distance - x.d,
      p = flight&&!inspection ? path(airCenter) : mode === 6 ? path(bay ? L : 0) : path(x.d, x.lane),
      tun = mode !== 6 && inside(c, u);
    const clipOrigin =
      flight ? 0 : mode === 6 ? (bay ? L : 0) : Math.floor(x.d - (inspection?.center ?? 0));
    if (clipOrigin !== lastClipOrigin) {
      lastClipOrigin = clipOrigin;
      let clips = 0;
      for (let i = -27; i < 28; i++)
        for (const lane of tracksAt(clipOrigin + i + 0.5, L)) {
          let d = clipOrigin + i + 0.5;
          if(mountain && d>leap[0]&&d<leap[1])continue;
          for (let side of [-1, 1])
            for (let gap of [-0.025, 0.025]) {
              let pt = path(d, lane + side * 0.168 + gap, -0.068);
              obj.position.copy(pt.pos);
              obj.rotation.set(0, -pt.theta, 0);
              obj.scale.set(0.136, 0.115, 0.108);
              obj.updateMatrix();
              clipMesh.setMatrixAt(clips++, obj.matrix);
            }
        }
      clipMesh.count = clips;
      clipMesh.instanceMatrix.needsUpdate = true;
    }
    if(mountain){
      const hero=cut?.type==="idol"&&cut.t>6.2;
      clipMesh.visible=!hero;
      mats.peak.visible=!hero;
    }
    clock.value = flight?t*1.85:t;
    cheer.value = flight && !cut ? 1 : mission?.cut
      ? 0
      : +S.cars.some((a) => !a.out && a.d > distance - 140);
    for (let { x: a, j, car } of dyn) {
      let d = a.d, dir=a.air?a.dir:1;
      for (let n = 0; n <= j; n++) {
        let step = dir*(n === 0 ? 8 : 16.35);
        let lane = laneAt(a, d - step / 2);
        const track = path(d - step / 2, lane);
        let factor = track.turn ? 1 - lane * 4.6 * (track.curvature ?? 1 / R) : 1;
        let lateral = (laneAt(a, d) - laneAt(a, d - step)) * 4.6;
        d -= dir*Math.sqrt(Math.max(0,step * step - lateral * lateral)) / factor * Math.cos(track.pitch||0);
      }
      let pt = path(d, laneAt(a, d)),
        yaw = Math.atan2((laneAt(a, d + 7) - laneAt(a, d - 7)) * 4.6, 14);
      car.position.copy(pt.pos);
      car.rotation.order = "YXZ";
      car.rotation.set(
        (pt.bank ?? (pt.turn ? 0.066 : 0)) * (j === 2 ? -1 : 1),
        -pt.theta - yaw + (j === 2 ? pi : 0) + (dir<0?pi:0),
        (pt.pitch||0)*(j===2?-1:1),
      );
      if((a.air||a.takaoAir)&&a.kick>0){
        const pulse=Math.sin(a.kick*4*pi);
        car.position.y+=pulse*5.4;
        car.rotation.x+=pulse*.22;
        car.rotation.z+=pulse*.12*(j===2?-1:1);
      }
      if(collapseAge>=0 && a.n===mission.client){
        const age=Math.max(0,collapseAge-.087*j);
        car.position.y+=age*(18+j*4-14*age);
        car.position.z+=age*(j-1)*9;
        car.rotation.x+=age*(j===1?-3.6:2.55);
        car.rotation.z+=(1.2-j)*age*1.56;
      }
      car.updateMatrix();
      car.dist = car.position.distanceTo(p.pos);
      car.hide =
        a.out || (collapseAge>=1.54 && a.n===mission.client) ||
        (inspection && !inspection.parade && a !== x) ||
        (a.end && a.d > distance + 130 && a !== x);
    }
    for (let { d, lights, lane } of signals) {
      let dist = Math.min(
          ...S.cars.filter((a) => !a.out).map((a) =>
            bay ? (a.d >= d && Math.abs(laneAt(a,d)-lane) < .5 ? a.d-d : Infinity)
                : (((a.d - d) % L) + L) % L),
        ),
        active = flight && !mountain && (d===520||d===1680) ?
          (S.cars.some(a=>!a.out&&a.s>510&&a.s<1690&&a.dir===(d===520?-1:1))?0:2) :
          dist < 48 ? 0 : dist < 115 ? 1 : 2;
      lights.forEach((it, i) => {
        it.b.mesh.setColorAt(
          it.i,
          new T.Color(
            active === i ? ["#ff1631", "#ffba00", "#08ff96"][i] : 0x141519,
          ),
        );
        it.b.mesh.instanceColor.needsUpdate = true;
      });
    }
    let m =
      mode ||
      (rem < 90
        ? 7
        : t < 6
          ? 1
          : x.pass > t
            ? 3
            : p.turn
              ? 2
              : [1, 3, 4, 2][Math.floor(t / 6) % 4]);
    if (mode === 6) m = 8;
    if (!mode && tun && (m === 4 || m === 3)) m = 1;
    // A cutaway keeps the train visible from overhead throughout the tunnel.
    mats.tunnelRoof.visible = m !== 4;
    let z = x.lane >= 0 ? -1 : 1,
      at = (a, b, h) => path(x.d + a, x.lane + b * z, h).pos;
    let pos = [
      null,
      at(12, 1.15, 3.15),
      at(-64, 1.2, tun ? 5.9 : 11),
      at(46 - (((x.d % 50) + 50) % 50), 2.12, 5.56),
      at(-55, 1.17, cam.aspect < 0.85 ? 56 : 46),
      at(1, 0, 3.2),
      at(32, 1.6, 3.7),
      path(5, -1.34, 4.71).pos,
      path(2, -3.08, 4.74).pos,
    ][m];
    let target =
      m === 5
        ? path(x.d + 25, laneAt(x, x.d + 25), 2.63).pos
        : m === 7
          ? path(0, x.lane, 2).pos
          : at(m === 4 ? -21 : m === 2 ? -20 : -4, 0, 1.9);
    if (m === 8) target = path(-10, 0, 2.4).pos;
    if (inspection?.parade) {
      const { index, phase: f } = inspection;
      const wide = cam.aspect < 0.8;
      const outward = x.side;
      const h = [2.15, 3.6, 4.5, 2.65, 5.15][Math.floor(index / 2)];
      const k = f * f * (3 - 2 * f);
      // Fly past the nose from the outside of each lane. Do not cross the next train.
      const travel = index % 3 === 1 ? 1 - k : k;
      pos = path(
        x.d + (wide ? 12.25 : 9.8) - 4.4 * travel,
        x.lane + outward * (0.56 + 0.55 * travel),
        h + (index % 2 ? 0.96 : -0.83) * k,
      ).pos;
      target = path(
        x.d - 1.35 - (wide ? 1.25 : 2.17) * travel,
        x.lane,
        2.12,
      ).pos;
    } else if (inspection) {
      let { angle, elevation, distance, center } = inspection;
      let rad = distance * Math.cos(elevation);
      target = at(-center, 0, inspection.height ?? 2);
      pos = target
        .clone()
        .add(
          V(
            rad * Math.cos(angle),
            distance * Math.sin(elevation),
            rad * Math.sin(angle),
          ).applyAxisAngle(V(0, 1, 0), -p.theta),
        );
      pos.y = Math.max(0.45, pos.y);
    } else if (m === 1) {
      pos = at(
        cam.aspect < 0.85 ? 13 : 7.7,
        cam.aspect < 0.85 ? 0.46 : 1.07,
        2.32,
      );
      target = at(-3.7, 0, 1.96);
    }
    if(mountain && !mode && !mission && !inspection){
      const started=dome.material.uniforms.dawn.start;
      if(t>=started&&t<started+7.3){
        // Hold the camera on the dawn above the ridge, even if the leader has moved on.
        const k=(t-started)/7.3;
        pos=path(SUMMIT+10+k*43,9+k*6,11+k*7).pos;
        target=pos.clone().add(V(-90,5,-27-12*k));
      }else if(x.d>4470&&x.d<4730){
        pos=path(4600,23,15).pos;
        target=path(x.d-10,x.lane,2).pos;
      }
    }
    if (circuit && !inspection) {
      ({pos,target} = circuitCamera(circuit,path,x,mode,pos,target,cam.aspect));
    }
    if (bay && !inspection) {
      ({ pos, target } = bayCamera(path,x,mode,pos,target,cam.aspect));
    }
    if (cut?.type === "collapse") {
      const dt = (now - cut.startedAt) / 1000;
      pos = path(4 + dt * 7, -3 - dt * 0.95, 6 + dt * dt * 2.65).pos;
      target = path(-12 - dt * 8, 0, 2).pos;
    }
    stage?.camera(now, pos, target);
    skyRace?.camera(now,x,pos,target,inspection);
    let fov = inspection?.parade
      ? cam.aspect < 0.8
        ? 55
        : 44
      : mission
        ? mission.cut
          ? (mission.cut.fov ?? 56)
          : mission.aim
            ? 47 / mission.zoom
            : 62
        : inspection
          ? inspection.center === 24.4 && cam.aspect < 0.69
            ? 54
            : 39
          : series && !mode
            ? 51
            : m === 1
            ? 41
            : 54;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    keyLight.target.position.copy(target);
    rim.target.position.copy(target);
    keyLight.position.copy(pos).add(V(0, 9, 0));
    rim.position.copy(target).add(V(-12, 6, -15));
    keyLight.intensity = tun ? 0.47 : night ? 1.34 : 0.82;
    rim.intensity = tun ? 0.12 : 1.28;
    dash.visible = m === 5;
    if (dash.visible) {
      instrument(Math.round(x.vv * 3.6));
      lamps.position.copy(at(0.7, 0, 1.5));
      lamps.target.position.copy(at(23, 0, 0));
      lamps.intensity = tun ? 230 : night || wet ? 95 : 15;
      gauge.scale.x = Math.min(1, cam.aspect / 1.47);
      gauge.position.y = -0.385;
      for (const bar of dash.children.slice(0, 2))
        bar.position.x =
          Math.sign(bar.position.x) * Math.min(0.81, 0.56 * cam.aspect);
    } else {
      lamps.intensity = 0;
    }
    cam.position.copy(pos);
    cam.lookAt(target);
    if (!mission?.cut?.directing && look && (look.yaw || look.pitch)) {
      cam.rotation.reorder("YXZ");
      cam.rotation.y += look.yaw;
      cam.rotation.x = T.MathUtils.clamp(
        cam.rotation.x + look.pitch,
        -1.54,
        1.54,
      );
      if (dash.visible)
        dash.quaternion
          .copy(cam.quaternion)
          .invert()
          .multiply(
            new T.Quaternion().setFromRotationMatrix(
              new T.Matrix4().lookAt(pos, target, cam.up),
            ),
          );
    } else dash.quaternion.identity();
    cam.updateMatrixWorld();
    skyRace?.draw(t);
    dome.position.copy(pos);
    sun.position.copy(p.pos).add(V(52, 77, 38));
    sun.target.position.copy(p.pos);
    sun.intensity = tun ? 0.04 : circuit ? circuit.sun : bay ? ((flight ? airCenter : x.d)>4170 ? .56 : 1.28) : w ? 1.1 : night ? 1.33 : 2.6;
    scene.environmentIntensity = tun ? 0.135 : night ? 0.83 : 0.97;
    if (winterOn) sun.intensity *= heavySnow ? 0.52 : 0.8;
    if(mountain) mountainLight({scene,dome,sun,gl,hemi},t,S.cars);
    waterfront?.draw(t,pos,flight?airCenter:mode===6?L:x.d,
      mode === 4 || (!!flight&&!inspection&&(!cut||(collapseAge>=0&&collapseAge<1.54))));
    rain.visible = !winterOn && (wet || c === 1) && !tun;
    rain.position.copy(pos);
    if (rain.visible) {
      for (let i = 1; i < arr.length; i += 3)
        arr[i] = 35 - ((i * 1.73 + t * (wet ? 19 : 2)) % 70);
      particles.attributes.position.needsUpdate = true;
    }
    nearTrack.setFromProjectionMatrix(
      vpMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    for (let { car } of dyn) {
      vehicleBounds.center.copy(car.position);
      car.offCamera =
        !nearTrack.intersectsSphere(vehicleBounds) && car.dist > 54;
    }
    for (let b of dynamic) {
      if (b.geo.userData.christmas) {
        b.mesh.visible = winterOn;
        if (!winterOn) continue;
      }
      let count = 0;
      for (let it of b.items) {
        let car = it.parent;
        if (
          car.hide ||
          car.offCamera ||
          car.dist >
            (it.level === 2 ? 36 : it.level === 1 ? (mobile ? 65 : 103) : 350)
        )
          continue;
        if (
          it.spark &&
          Math.random() > (it.spark.vv > 48 || wet ? 0.12 : 0.002)
        )
          continue;
        mat.multiplyMatrices(car.matrix, it.m);
        if (it.rod) {
          let a = car.train.d / 0.683;
          mat.setPosition(
            V(
              0.91 + 0.26 * Math.sin(a),
              0.68 + 0.26 * Math.cos(a),
              it.m.elements[14],
            ).applyMatrix4(car.matrix),
          );
        }
        b.mesh.setMatrixAt(count, mat);
        b.mesh.setColorAt(count, it.col);
        count++;
      }
      b.mesh.count = count;
      b.mesh.instanceMatrix.needsUpdate = true;
      b.mesh.instanceColor.needsUpdate = true;
    }
    for (let b of staticBatches) {
      if ((mountain&&cut?.type==="idol" && cut.t>6.2) || (b.geo.userData.christmas && !winterOn)) {
        b.mesh.visible = false;
        continue;
      }
      if ((!flight || inHall) && cut?.directing && b.mat === "people") {
        b.mesh.visible = true;
        continue;
      }
      let bounds = b.mesh.boundingSphere;
      b.mesh.visible =
        bounds.distanceToPoint(pos) < (flight&&cut?.type==="collapse"?1020:b.range) &&
        (b.mesh.castShadow || nearTrack.intersectsSphere(bounds));
    }
    if (mobile) {
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = !!inspection || nf % 2 === 0 || nf === 1;
    }
    // Keep the same time origin for any blast already alive at the cut.
    stage?.draw(cut?.type === "idol" ? cut.startedAt + film * 1000 : now);
    winter?.draw(
      winterOn,
      now / 1000,
      pos,
      tun,
      dyn,
      cam,
      gl.domElement.height,
    );
    const horseOn = !series && !!raceOptions && horseActive();
    if (horseOn && !horses)
      horses = horseScene(scene, {
        grand: !!raceOptions.grand,
        L,
        H,
        path,
        buildings: horseBuildings,
        mission,
        mobile,
      });
    horses?.draw(horseOn, t, now, cam, S.cars, S.time > 0 && !mission?.cut);
    horses?.focus(cam);
    fx.render();
    return S.cars.map((a) =>
      path(a.d - 6, a.lane).pos.applyMatrix4(cam.matrixWorldInverse),
    );
  }
  return {
    draw,
    stage,
    dispose() {
      skyRace?.dispose();
      stage?.dispose();
      winter?.dispose();
      horses?.dispose();
      snowLand?.dispose();
      removeEventListener("resize", resize);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.dispose?.();
      });
      Object.values(mats).forEach((m) => {
        m.map?.dispose();
        m.roughnessMap?.dispose();
        m.dispose();
      });
      dome.material.dispose();
      rain.material.dispose();
      fx.passes.forEach((p) => p.dispose());
      fx.dispose();

      panel.material.dispose();
      gauge.material.dispose();
      dashMap.dispose();
      pillar.dispose();
      env.dispose();
      gl.dispose();
    },
  };
}
