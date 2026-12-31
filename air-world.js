import {tengu,macaque,eruption} from "./mount-cast.js";
import {SUMMIT} from "./takao.js";
import * as T from "three";
import { helicopter, character, rocket } from "./air-models.js";
import { FINISH } from "./rinkai.js";
import { airLane, lateralReach } from "./air-race.js";
const V = (...p) => new T.Vector3(...p),
  tau = 2 * Math.PI,
  clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));

// Airborne books are scenery. The only source of helicopter damage is advanceFlight().
function bookRain(group, path) {
  const N = 460,
    col = [0xffdc86, 0xfffcee, 0xf26597, 0x47e3ee, 0xc09dff];
  const book = new T.InstancedMesh(
    new T.BoxGeometry(0.41, 0.055, 0.56),
    new T.MeshStandardMaterial(),
    N,
  );
  const leaf = new T.InstancedMesh(
    new T.BoxGeometry(0.39, 0.035, 0.54),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    N,
  );
  const o = new T.Object3D();
  const starts = Array.from({ length: N }, (_, i) => {
    book.setColorAt(i, new T.Color(col[i % 5]));
    const sign = i % 5 === 0 ? 1 : -1;
    return { sign, r: i % 13, d: FINISH - 100 + ((i * 113) % 119), phase: (i * 1.83) % 1 };
  });
  for (const m of [book, leaf]) {
    m.frustumCulled = false;
    group.add(m);
  }
  return (t, near) => {
    book.visible = leaf.visible = near;
    if (!near) return;
    starts.forEach(({ d, sign, r, phase }, i) => {
      const u = (t * (0.44 + (i % 5) * 0.041) + phase) % 1;
      const l = sign * (6 + r * 0.2 - u * (4 + Math.sin(i)));
      o.position.copy(
        path(d + u * ((i % 15) - 7), l, 2 + 0.47 * r * (1 - u) + (26 + (i % 31)) * u * (1 - u)).pos,
      );
      o.rotation.set(u * 14 + i, u * 17, u * 7.81 + i);
      o.updateMatrix();
      book.setMatrixAt(i, o.matrix);
      o.translateX(0.039);
      o.translateY(0.035);
      o.updateMatrix();
      leaf.setMatrixAt(i, o.matrix);
    });
    for (const m of [book, leaf]) m.instanceMatrix.needsUpdate = true;
  };
}

// One instanced set of animated fireballs follows the radial wave from the hall.
function fireWave(group, path,takao=false) {
  const center = takao?path(SUMMIT,0,12).pos:path(3370, 0, 46).pos,
    count = 120;
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 v;varying float delay;
  uniform float time;
  void main(){
   vec3 p=position;
   delay=length(instanceMatrix[3].xz)*.00044;
   v=p+delay*41.;
   float t=time*3.;
   p*=1.+.045*sin(p.y*11.+t)*cos(p.x*9.-t)+.032*sin(p.z*19.-t);
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
  }`,
    fragmentShader: `uniform float time;varying vec3 v;varying float delay;
  float h(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
  float noise(vec3 p){vec3 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
   vec3 x=vec3(1.,0.,0.),y=x.zxy,z=x.yzx;
   return mix(mix(mix(h(a),h(a+x),b.x),mix(h(a+y),h(a+x+y),b.x),b.y),
    mix(mix(h(a+z),h(a+x+z),b.x),mix(h(a+y+z),h(a+x+y+z),b.x),b.y),b.z);}
  void main(){
   vec3 p=v*3.-vec3(0.,time*1.4,0.);
   float n=noise(p)*.55+noise(p*2.)*.26+noise(p*4.)*.13+noise(p*8.)*.06;
   float f=smoothstep(.15,.85,n+.25-.16*min(3.,time-delay));
   vec3 c=mix(vec3(.038,.026,.037),vec3(.22,.078,.023),smoothstep(.07,.22,f));
   c=mix(c,vec3(2.9,.32,.02),smoothstep(.21,.49,f));
   gl_FragColor=vec4(mix(c,vec3(5.3,3.1,.65),smoothstep(.48,.87,f)),1.);
  }`,
  });
  const fire = new T.InstancedMesh(new T.IcosahedronGeometry(1, 3), mat, count);
  fire.position.copy(center);
  fire.frustumCulled = false;
  const wave = new T.Mesh(
    new T.RingGeometry(0.955, 1, 144),
    new T.MeshBasicMaterial({
      color: new T.Color(3, 1.8, 0.37),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  wave.rotation.x = -Math.PI / 2;
  wave.position.copy(center);
  const core = new T.PointLight(0xffad55, 0, 450);
  core.position.copy(center);
  core.position.y += 69;
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: new T.Color(6, 2.7, 0.37) }),
    240,
  );
  sparks.position.copy(center);
  sparks.frustumCulled = false;
  group.add(core, fire, wave, sparks);
  const o = new T.Object3D();
  const positions = Array.from({ length: count }, (_, i) => {
    const a = i * 2.4,
      r = i === 0 ? 0 : i * 5.01;
    return {
      x: r * Math.sin(a),
      z: r * Math.cos(a),
      radius: i === 0 ? 103 : 29 + ((i * 11) % 52),
      delay: r / 167,
      rise: 12 + ((i * 37) % 46),
    };
  });
  return (time) => {
    wave.visible = sparks.visible = fire.visible = time >= 0;
    if (time < 0) return;
    mat.uniforms.time.value = time;
    core.intensity = 43000 * (1 - smooth(time / 2));
    wave.scale.setScalar(4 + time * 209);
    wave.material.opacity = 0.88 * (1 - smooth(time / 4));
    o.rotation.set(0, 0, 0);
    let n = 0;
    for (const p of positions) {
      const age = time - p.delay;
      if (age < 0) break;
      o.position.set(p.x, -19 + age * p.rise, p.z);
      o.rotation.y = age * 0.4;
      const w = (0.03 + Math.min(1, age * 2.3) ** 0.63) * p.radius * (1 + 0.13 * age);
      o.scale.set(w, w * 1.27, w);
      o.updateMatrix();
      fire.setMatrixAt(n++, o.matrix);
    }
    fire.count = n;
    fire.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 240; i++) {
      const t = Math.max(0, time - (i % 8) * 0.123),
        r = t * (65 + ((i * 7) % 113));
      const a = i * 2.4;
      o.position.set(r * Math.sin(a), t * (88 + ((i * 41) % 148)) - t * t * 55, r * Math.cos(a));
      o.scale.set(0.61, 0.61, 8 + (i % 13));
      o.lookAt(V(0, -t * t * 3, 0));
      o.updateMatrix();
      sparks.setMatrixAt(i, o.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };
}

export function airScene(scene, cam, path, mission, stage) {
  const f = mission.flight;
  const root = new T.Group(),
    rig = new T.Group(),
    disaster = new T.Group();
  scene.add(root);
  root.add(rig, disaster);
  const heli = helicopter(),
    guard = f.takao?macaque():character(-1),
    rivals = [0, 1, 2, 3].map(f.takao?tengu:character);
  rig.add(heli.model, guard, ...rivals);
  const books = f.takao?null:bookRain(root, path);
  const rocketModel = rocket();
  disaster.add(rocketModel);
  const volcano=f.takao?eruption(disaster,path):null;
  const fire = fireWave(disaster, path,f.takao);
  const destination = path(3370, 0, 70).pos;
  const light = new T.DirectionalLight(0xe2faff, 1.85);
  light.position.set(-3, 4, 2);
  rig.add(light, light.target);
  const fill = new T.HemisphereLight(0xe4efff, 0x9a7973, 0.84);
  rig.add(fill);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let destroyed = false;
  function collapse(now, cut, x, pos, target) {
    const t = (now - cut.startedAt) / 1000;
    const dt = t - 3.95;
    cut.fov = cam.aspect < 0.85 ? 64 : 54;
    rocketModel.visible = !f.takao&&t >= 1.54 && dt < 0;
    if(f.takao && t>=1.54){
      volcano(t-1.54,pos,target,reduce);
      fire(dt);
      return;
    }
    const laneAt=(s)=>f.takao?x.lane:airLane(x,s);
    if (t < 1.54) {
      const center = cut.point || path(x.s, laneAt(x.s), 2.2).pos;
      if (!destroyed) {
        destroyed = true;
        stage.explode(center);
        for (const h of [-15, 15]) stage.explode(path(x.s + h, laneAt(x.s+h), 2).pos);
      }
      pos.copy(path(x.s - (25 + 12 * t) * x.dir, laneAt(x.s) + 2.4, 15 + 9 * t).pos);
      target.copy(center);
    } else if (dt < 0) {
      const u = clamp((t - 1.54) / 2.41);
      rocketModel.position.copy(destination).add(V(64, 296, 38).multiplyScalar(1 - u * u));
      rocketModel.quaternion.setFromUnitVectors(V(0, 1, 0), V(64, 296, 38).normalize());
      rocketModel.rotateY(t * 4);
      rocketModel.scale.setScalar(1.48);
      target.copy(rocketModel.position).lerp(destination, 0.046 + 0.14 * u);
      pos.copy(rocketModel.position).add(V(-33 - u * 108, 22 + u * 66, 33 + u * 100));
    } else {
      const r = Math.min(755, 252 + dt * 123),
        a = 0.94 + dt * 0.142;
      pos.copy(destination).add(V(-r * Math.cos(a), r * 0.63, r * Math.sin(a)));
      target.copy(destination);
      target.y += dt * 16 - 22;
      if (!reduce) pos.y += 7 * Math.sin(t * 54) * Math.exp(-dt * 1.51);
    }
    fire(dt);
  }
  return {
    camera(now, x, pos, target, inspection) {
      const cut = mission.cut;
      disaster.visible = cut?.type === "collapse";
      rig.visible = !cut && !inspection;
      books?.(f.clock, !cut && f.s > 4030);
      if (disaster.visible) {
        collapse(now, cut, x, pos, target);
        return;
      }
      // Hold the shot until the driver's close-up takes over.
      if (!rig.visible && !(cut?.type === "idol" && !cut.directing)) return;
      // Move the helicopter and its sight together, including across all ten
      // finish tracks. Only manual look input changes the sight angle.
      const lane = f.side * lateralReach + (f.bank - f.side) * 2.16;
      const distance = mission.aim ? 22 : 34;
      target.copy(path(f.s, lane, 2.22).pos);
      pos.copy(path(f.s - distance, lane + 1.76, mission.aim ? 20 : 26).pos);
      if(f.takao){
        // Fix the landing point beneath the player's aircraft, not the reticle.
        const ground=path(f.s-distance,lane+1.76).pos;
        f.ground=ground;
        pos.y=Math.max(pos.y,target.y+12);
      }
      if (!reduce) pos.y += Math.sin(f.clock * 2.83) * 0.39 + f.flash * Math.sin(now * 0.08) * 2.3;
    },
    draw(t) {
      if (!rig.visible) return;
      rig.position.copy(cam.position);
      rig.quaternion.copy(cam.quaternion);
      const v = Math.tan((cam.fov * Math.PI) / 360),
        w = v * cam.aspect;
      heli.model.visible = !mission.aim;
      if (heli.model.visible) {
        heli.spin(t);
        const d = 11;
        heli.model.position.set(0, -d * v * (cam.aspect < 0.82 ? 0.29 : 0.49), d * -1);
        heli.model.scale.setScalar(Math.min(0.88, 1.89 * w));
        heli.model.rotation.set(0.29, 0.27 + 0.41 * f.bank, -0.22 * f.bank, "YXZ");
      }
      guard.visible = f.protect > 0;
      if (guard.visible) {
        const u = smooth((2.95 - f.protect) * 4) * smooth(f.protect * 4);
        const d = 2.16 / v;
        guard.position.set(w * d * (1.38 - 1.21 * u), -0.53, -d);
        guard.rotation.set(-0.03, -0.37, 0.09 * Math.cos(t * 15));
        guard.scale.setScalar(1.32);
      }
      for (let i = 0; i < rivals.length; i++) {
        const mesh = rivals[i],
          attack = f.wave.find((a) => a.index === i);
        mesh.visible = !!attack;
        if (!attack) continue;
        mesh.userData.beat?.(t);
        const left = attack.at - f.clock,
          side = i % 2 ? 1 : -1;
        const d = (1.02 + Math.max(0, left) * 6.6) / v;
        const x = side * (0.08 + 0.62 * clamp(left / 1.68)) + 0.57 * (attack.side - f.bank);
        mesh.position.set(d * w * x, d * v * (0.23 * Math.sin(left * 3 + i) + 0.08), -d);
        if (left < 0) mesh.position.y -= Math.abs(left) * 10;
        mesh.rotation.set(-0.45 + 0.4 * clamp(1 - left), -x * 0.45, 0.22 * Math.sin(t * 7 + i));
      }
    },
    dispose() {
      const mats = new Set();
      root.traverse((o) => {
        if (o.material) mats.add(o.material);
      });
      for (const m of mats) m.dispose();
    },
  };
}
