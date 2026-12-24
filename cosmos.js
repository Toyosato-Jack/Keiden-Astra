import * as T from "three";
import { rand } from "./engine.js";
import { smooth, clamp01 } from "./ending.js";

// Stylized but geographically recognizable longitude/latitude land mask.
// Surface relief, ocean depth, turbulent clouds and lighting are added in 3D.
function landMap() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  const shapes = [
    [
      [-168, 67],
      [-150, 70],
      [-137, 59],
      [-130, 55],
      [-124, 49],
      [-124, 39],
      [-117, 31],
      [-107, 24],
      [-100, 19],
      [-90, 19],
      [-86, 26],
      [-81, 25],
      [-80, 32],
      [-74, 42],
      [-65, 45],
      [-59, 53],
      [-69, 61],
      [-83, 66],
      [-99, 74],
      [-130, 70],
    ],
    [
      [-82, 12],
      [-74, 12],
      [-64, 7],
      [-52, 5],
      [-35, -6],
      [-39, -17],
      [-49, -26],
      [-53, -37],
      [-68, -55],
      [-75, -48],
      [-73, -27],
      [-81, -6],
    ],
    [
      [-53, 60],
      [-43, 65],
      [-26, 75],
      [-21, 81],
      [-47, 84],
      [-64, 77],
      [-67, 68],
    ],
    [
      [-11, 35],
      [-9, 45],
      [2, 50],
      [10, 58],
      [24, 69],
      [44, 70],
      [75, 76],
      [102, 77],
      [125, 72],
      [152, 72],
      [179, 65],
      [172, 54],
      [158, 58],
      [145, 48],
      [140, 39],
      [126, 32],
      [120, 22],
      [111, 11],
      [103, 3],
      [100, 13],
      [91, 23],
      [81, 9],
      [73, 16],
      [66, 26],
      [56, 26],
      [46, 31],
      [37, 41],
      [30, 44],
      [26, 37],
      [15, 38],
      [5, 44],
      [-3, 36],
    ],
    [
      [-17, 33],
      [-6, 36],
      [13, 34],
      [31, 31],
      [35, 23],
      [45, 12],
      [51, 10],
      [40, -11],
      [33, -25],
      [19, -35],
      [11, -33],
      [7, -18],
      [0, 3],
      [-9, 5],
      [-16, 15],
    ],
    [
      [37, 30],
      [49, 29],
      [58, 22],
      [49, 14],
      [43, 12],
      [37, 20],
    ],
    [
      [47, -13],
      [51, -15],
      [49, -26],
      [44, -25],
    ],
    [
      [112, -20],
      [116, -12],
      [133, -11],
      [141, -17],
      [153, -26],
      [147, -39],
      [131, -34],
      [116, -35],
    ],
    [
      [130, 33],
      [138, 35],
      [143, 45],
      [145, 43],
      [141, 34],
      [134, 30],
    ],
    [
      [95, 5],
      [105, 6],
      [110, -4],
      [105, -6],
      [100, -1],
    ],
    [
      [109, 1],
      [118, 7],
      [119, -4],
      [113, -7],
    ],
    [
      [120, 0],
      [127, 5],
      [128, -5],
    ],
    [
      [130, -3],
      [149, -4],
      [151, -10],
      [137, -9],
    ],
    [
      [166, -34],
      [179, -38],
      [175, -47],
      [165, -44],
    ],
    [
      [-180, -70],
      [-150, -72],
      [-90, -67],
      [-30, -72],
      [45, -69],
      [85, -66],
      [140, -69],
      [180, -72],
      [180, -90],
      [-180, -90],
    ],
  ];
  for (const polygon of shapes) {
    g.beginPath();
    polygon.forEach(([x, y], i) =>
      g[i ? "lineTo" : "moveTo"](
        ((x + 180) / 360) * c.width,
        ((90 - y) / 180) * c.height,
      ),
    );
    g.closePath();
    g.fill();
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = T.RepeatWrapping;
  return map;
}
const noiseGLSL = `
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise3(vec3 p){vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*noise3(p)+.25*noise3(p*2.03)+.13*noise3(p*4.1)+.07*noise3(p*8.2)+.035*noise3(p*16.4);}
`;
export function cosmos3D(host, reduced) {
  const canvas = document.createElement("canvas");
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch {
    return null;
  }
  canvas.className = "cosmos3D";
  host.append(canvas);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.1, 150);
  camera.position.set(0, 0, 8);
  const seed = rand(80331),
    map = landMap();
  const globe = new T.Group(),
    galaxy = new T.Group();
  scene.add(galaxy, globe);
  const surface = new T.ShaderMaterial({
    uniforms: { land: { value: map }, time: { value: 0 } },
    vertexShader: `varying vec3 p,n,v; varying vec2 tex;void main(){p=position;n=normalize(normalMatrix*normal);vec4 e=modelViewMatrix*vec4(position,1.);v=-e.xyz;tex=uv;gl_Position=projectionMatrix*e;}`,
    fragmentShader:
      `varying vec3 p,n,v;varying vec2 tex;uniform sampler2D land;uniform float time;${noiseGLSL}
    void main(){
      vec3 d=normalize(p); float relief=fbm(d*23.);
      vec2 jitter=vec2(noise3(d*80.)-.5,noise3(d*95.+4.)-.5)*.014;
      float coast=texture2D(land,tex+jitter).r;
      float ice=smoothstep(.83,.96,abs(d.y)+relief*.06);
      vec3 water=mix(vec3(.008,.055,.19),vec3(.018,.27,.38),pow(relief,3.));
      vec3 ground=mix(vec3(.055,.22,.09),vec3(.63,.47,.25),smoothstep(.34,.68,relief+.15*abs(d.y)));
      vec3 col=mix(water,ground,smoothstep(.25,.75,coast)); col=mix(col,vec3(.88,.94,1.),ice);
      float cloud=smoothstep(.48,.7,fbm(d*9.+vec3(time*.025,0.,0.))+ .06*noise3(d*60.));
      col=mix(col,vec3(.92,.98,1.),cloud*.90);
      vec3 norm=normalize(n), eye=normalize(v), sun=normalize(vec3(-.8,.6,.95));
      float day=max(0.,dot(norm,sun));float rim=pow(1.-max(0.,dot(norm,eye)),3.);
      float glint=pow(max(0.,dot(reflect(-sun,norm),eye)),36.)*(1.-coast)*(1.-cloud);
      float cities=step(.85,noise3(d*210.))*coast*(1.-smoothstep(.03,.25,day));
      col=col*(.055+day*1.28)+vec3(.15,.50,1.)*rim*.55+vec3(.9,.95,1.)*glint*.6+vec3(1.,.58,.15)*cities*.8;
      gl_FragColor=vec4(col,1.); #include <colorspace_fragment>
    }`.replace("; #include", ";\n#include"),
  });
  const earth = new T.Mesh(new T.SphereGeometry(1.48, 128, 80), surface);
  globe.add(earth);
  const atmosphere = new T.Mesh(
    new T.SphereGeometry(1.53, 64, 40),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 n,v; void main(){n=normalMatrix*normal;vec4 e=modelViewMatrix*vec4(position,1.);v=-e.xyz;gl_Position=projectionMatrix*e;}`,
      fragmentShader: `varying vec3 n,v;void main(){float a=pow(1.-abs(dot(normalize(n),normalize(v))),2.5);gl_FragColor=vec4(.10,.39,1.,a*.9);}`,
    }),
  );
  globe.add(atmosphere);
  // Each wedge is a volumetric, textured piece of the original sphere.
  const coreMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec3 p,n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p,n;${noiseGLSL}
    void main(){float v=fbm(p*74.);float fissure=pow(max(0.,1.-abs(noise3(p*36.)-.5)*14.),3.);vec3 stone=mix(vec3(.042,.025,.02),vec3(.36,.11,.035),v);vec3 lava=vec3(1.,.27,.035)*(fissure*.95+smoothstep(.55,.78,v)*.8);gl_FragColor=vec4(stone*(.4+.6*abs(n.z))+lava,1.);}
    `,
  });
  const fragments = [];
  for (let r = 0; r < 9; r++) {
    const cols = r === 0 || r === 8 ? 7 : 15;
    const theta = (r * Math.PI) / 9,
      tspan = Math.PI / 9;
    for (let j = 0; j < cols; j++) {
      const phi = (j * Math.PI * 2) / cols,
        span = (Math.PI * 2) / cols;
      const geo = new T.SphereGeometry(1.48, 7, 7, phi, span, theta, tspan);
      const tex = geo.attributes.uv;
      for (let k = 0; k < tex.count; k++)
        tex.setXY(k, (j + tex.getX(k)) / cols, 1 - (r + 1 - tex.getY(k)) / 9);
      const center = new T.Vector3(
        -Math.cos(phi + span * 0.5) * Math.sin(theta + tspan * 0.5),
        Math.cos(theta + tspan * 0.5),
        Math.sin(phi + span * 0.5) * Math.sin(theta + tspan * 0.5),
      );
      const chunk = new T.Group();
      const skin = new T.Mesh(geo, surface);
      const rock = new T.Mesh(geo, coreMat);
      rock.scale.setScalar(0.87);
      chunk.add(skin, rock);
      // Four closed side walls give the broken crust real thickness.
      const verts = [];
      const position = geo.attributes.position;
      const side = (a, b) => {
        const A = new T.Vector3().fromBufferAttribute(position, a),
          B = new T.Vector3().fromBufferAttribute(position, b);
        for (const v of [
          A,
          B,
          B.clone().multiplyScalar(0.87),
          A,
          B.clone().multiplyScalar(0.87),
          A.clone().multiplyScalar(0.87),
        ])
          verts.push(...v.toArray());
      };
      for (let k = 0; k < 7; k++) {
        side(k, k + 1);
        side(56 + k, 57 + k);
        side(k * 8, (k + 1) * 8);
        side(k * 8 + 7, (k + 1) * 8 + 7);
      }
      const wall = new T.BufferGeometry();
      wall.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      wall.computeVertexNormals();
      const wallMat = coreMat;
      wallMat.side = T.DoubleSide;
      chunk.add(new T.Mesh(wall, wallMat));
      globe.add(chunk);
      chunk.visible = false;
      fragments.push({
        chunk,
        center,
        vel: 0.8 + seed() * 2.6,
        spin: new T.Vector3(seed() - 0.5, seed() - 0.5, seed() - 0.5),
      });
    }
  }
  const count = 32000,
    pos = [],
    colors = [],
    sizes = [],
    velocities = [];
  const col = new T.Color();
  for (let i = 0; i < count; i++) {
    const field = i < 1800,
      radius = field ? 10 + seed() * 35 : Math.pow(seed(), 1.65) * 8.5;
    const angle = field
      ? seed() * Math.PI * 2
      : ((i % 4) * Math.PI) / 2 +
        radius * 0.83 +
        (seed() - 0.5) * (0.45 + radius * 0.04);
    const y = field
      ? (seed() - 0.5) * 36
      : (seed() - 0.5) * (0.12 + 1.25 * Math.exp(-radius * 0.38)) +
        (seed() - 0.5) * 0.14;
    const x = Math.cos(angle) * radius,
      z = Math.sin(angle) * radius;
    pos.push(x, y, z);
    col.setHSL(
      radius < 2 ? 0.11 : 0.57 + seed() * 0.2,
      0.3 + seed() * 0.6,
      0.5 + seed() * 0.45,
    );
    colors.push(col.r, col.g, col.b);
    sizes.push(0.7 + Math.pow(seed(), 5) * 4);
    const d = new T.Vector3(x, y, z)
      .normalize()
      .multiplyScalar(field ? 0 : 1 + seed() * 4);
    velocities.push(...d.toArray());
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  stars.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  stars.setAttribute("size", new T.Float32BufferAttribute(sizes, 1));
  stars.setAttribute("velocity", new T.Float32BufferAttribute(velocities, 3));
  const starMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      scatter: { value: 0 },
      alpha: { value: 1 },
      ratio: { value: 1 },
    },
    vertexShader: `attribute float size;attribute vec3 velocity;uniform float scatter,ratio;varying vec3 tint;void main(){tint=color;vec4 p=modelViewMatrix*vec4(position+velocity*scatter,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*ratio*32./max(2.,-p.z),1.1,13.);}`,
    fragmentShader: `uniform float alpha;varying vec3 tint;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,exp(-d*d*5.)*smoothstep(1.,.5,d)*alpha);}`,
  });
  galaxy.add(new T.Points(stars, starMat));
  const nebulaMat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { alpha: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec2 d;void main(){d=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 d;uniform float alpha,time;${noiseGLSL}
      void main(){float r=length(d);float theta=atan(d.y,d.x);float spiral=.5+.5*cos(4.*(theta-r*7.1));float arm=pow(spiral,4.)*exp(-r*2.1);float cloud=fbm(vec3(d*26.,time*.04));float dust=smoothstep(.23,.72,cloud);float core=exp(-r*15.);
      float halo=exp(-r*4.)*.1;vec3 col=mix(vec3(.14,.23,.68),vec3(.75,.15,.42),dust)+vec3(.8,.55,.22)*core*2.;
      float light=(arm*(.15+.95*dust)+halo+core*.8)*(1.-smoothstep(.85,1.,r));
      gl_FragColor=vec4(col,light*alpha);}`,
  });
  const nebula = new T.Mesh(new T.PlaneGeometry(18, 18), nebulaMat);
  nebula.rotation.x = -Math.PI / 2;
  galaxy.add(nebula);
  // Small molten shards expand between the larger pieces of crust.
  const debrisPos = [],
    debrisVel = [],
    debrisSize = [],
    debrisColor = [];
  for (let i = 0; i < 1800; i++) {
    const v = new T.Vector3(
      seed() - 0.5,
      seed() - 0.5,
      seed() - 0.5,
    ).normalize();
    const p = v.clone().multiplyScalar(1.48);
    debrisPos.push(...p.toArray());
    debrisVel.push(...v.multiplyScalar(1.3 + seed() * 5).toArray());
    debrisSize.push(0.8 + seed() * 2.2);
    debrisColor.push(1, 0.09 + seed() * 0.7, 0.025);
  }
  const debrisGeo = new T.BufferGeometry();
  for (const [name, arr, dim] of [
    ["position", debrisPos, 3],
    ["velocity", debrisVel, 3],
    ["size", debrisSize, 1],
    ["color", debrisColor, 3],
  ])
    debrisGeo.setAttribute(name, new T.Float32BufferAttribute(arr, dim));
  const debrisMat = starMat.clone(),
    debris = new T.Points(debrisGeo, debrisMat);
  globe.add(debris);

  const light = new T.DirectionalLight(0xffa781, 2);
  light.position.set(-3, 4, 5);
  scene.add(light, new T.AmbientLight(0xff6a22, 0.55));
  let lastW = 0,
    lastH = 0;
  return {
    canvas,
    paint(t, w, h) {
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        starMat.uniforms.ratio.value = Math.min(1.4, w / 500);
      }
      const pull = smooth((t - 2.4) / 3.6),
        explosion = Math.max(0, t - 2);
      camera.position.set(0, 1.1 * pull, 8 + pull * 20);
      camera.lookAt(0, 0, 0);
      // Begin with an edge-on galaxy behind Earth, then rotate to a sweeping spiral.
      galaxy.rotation.set(0.54 + pull * 0.85, 0, -0.28 + t * 0.025);
      globe.rotation.set(0.23, -0.8 + t * 0.19, 0.16);
      globe.scale.setScalar(1);
      surface.uniforms.time.value = t;
      earth.visible = t < 2;
      atmosphere.visible = t < 2.15;
      for (const { chunk, center, vel, spin } of fragments) {
        chunk.visible = t >= 2 && t < 6.2;
        chunk.position
          .copy(center)
          .multiplyScalar(explosion * vel + explosion * explosion * 0.28);
        chunk.rotation.set(
          spin.x * explosion,
          spin.y * explosion,
          spin.z * explosion,
        );
        chunk.scale.setScalar(1 - smooth((t - 4.4) / 1.8) * 0.85);
      }
      const b = Math.max(0, t - 6.35);
      starMat.uniforms.scatter.value = b * b * 1.8;
      starMat.uniforms.alpha.value =
        (0.35 + 0.65 * pull) * (1 - smooth((t - 8) / 2.8));
      nebulaMat.uniforms.alpha.value = pull * (1 - smooth(b / 2.6));
      nebulaMat.uniforms.time.value = t;
      debris.visible = t >= 2 && t < 6.2;
      debrisMat.uniforms.scatter.value = explosion;
      debrisMat.uniforms.alpha.value = 1 - smooth((t - 3.4) / 2.8);
      debrisMat.uniforms.ratio.value = starMat.uniforms.ratio.value;
      renderer.render(scene, camera);
      // The existing canvas holds the flash/rays overlay above the real geometry.
      canvas.style.opacity = String(1 - smooth((t - 8.1) / 2.9));
    },
    dispose() {
      const geometries = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
      });
      geometries.forEach((g) => g.dispose());
      surface.dispose();
      atmosphere.material.dispose();
      coreMat.dispose();
      starMat.dispose();
      nebulaMat.dispose();
      debrisMat.dispose();
      map.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
