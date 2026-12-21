import * as T from "three";
const v = (...a) => new T.Vector3(...a);
// Each car has its own local plume field. Smoke and flame share a single draw.
export function furnace(scene, dyn, mission, cam) {
  const cars = dyn.filter(
    (o) => ![mission.client, mission.idol].includes(o.x.n),
  );
  const flights = new Map();
  const geo = new T.PlaneGeometry(1, 1);
  const fx = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 pos;varying float seed;
    void main(){
      pos=uv;
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      seed=fract(sin(float(gl_InstanceID)*4.11)*432.34);
      eye.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `varying vec2 pos; varying float seed; uniform float time;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.13,37.78)))*4375.59);}
   float noise(vec2 x){
      vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    vec2 p=pos;
    vec2 q=vec2(p.x*4.+seed*73.,p.y*4.-time*3.6);
    float n=noise(q)*.59+noise(2.31*q)*.28+noise(5.05*q)*.13;
    float y=p.y;
    float x=abs(p.x-.5+.17*(n-.5)+sin(time*2.7+seed*33.+y*9.)*.09*y);
    float edge=(1.-smoothstep(.22,.52,x))*smoothstep(.0,.13,y)*(1.-smoothstep(.69,1.,y));
    float a=1.-smoothstep(.04,.38,y-.47+n*.62+x*.83-.27);
    vec3 flame=mix(vec3(1.9,.07,.006),vec3(2.7,.78,.015),a);
    flame=mix(flame,vec3(3.4,1.77,.34),smoothstep(.81,1.,a));
    float smoke=smoothstep(.26,.67,1.-n)*.67;
    gl_FragColor=vec4(mix(vec3(.035,.024,.029)*(.3+n),flame,smoothstep(.0,.6,a)),edge*max(a,smoke));
   }`,
  });
  const mesh = new T.InstancedMesh(geo, fx, cars.length * 6);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  const temp = new T.Object3D();
  function launch(id, now) {
    for (const o of cars)
      if (o.x.n === id) {
        const j = o.j;
        // A ballistic path crosses the field of view at different depths for each car.
        const end = cam.position
          .clone()
          .add(v((j - 1) * 3.2, 0, -(3 + j)).applyQuaternion(cam.quaternion));
        const initial = o.car.position.clone();
        const duration = 0.99 + j * 0.26;
        const velocity = end.sub(initial).divideScalar(duration);
        velocity.y += 13.5 * duration;
        flights.set(o, {
          start: now + j * 90,
          initial,
          velocity,
          rotation: o.car.rotation.clone(),
        });
      }
  }
  function draw(now) {
    let k = 0;
    const t = now / 1000;
    fx.uniforms.time.value = t % 1000;
    for (const o of cars) {
      const { car, x, j } = o;
      const f = flights.get(o);
      if (f) {
        const u = Math.max(0, (now - f.start) / 1000);
        if (u > 2.7) {
          flights.delete(o);
          continue;
        }
        car.position.copy(f.initial).addScaledVector(f.velocity, u);
        car.position.y -= 13.5 * u * u;
        car.rotation.copy(f.rotation);
        car.rotation.z += u * (j === 1 ? -3.9 : 4.2);
        car.rotation.x += u * (4.8 - j * 0.7);
        car.rotation.y += u * (2.3 + j);
        car.updateMatrix();
        car.dist = car.position.distanceTo(cam.position);
        car.hide = false;
      }
      if (car.hide || car.dist > 280) continue;
      for (let i = 0; i < 6; i++) {
        if (!mission.started && j === 0 && i > 3) continue;
        const r = t * 6.5 + i * 2.7 + x.n * 1.5 + j;
        const height = 8.7 + Math.sin(r) * 1.1 + Math.sin(2.4 * r) * 0.78;
        temp.position
          .set(-6.65 + i * 2.66, 4.4, Math.cos(i * 3.07 + 0.35) * 1.44)
          .applyMatrix4(car.matrix);
        temp.scale.set(5.5, height, 1);
        temp.updateMatrix();
        mesh.setMatrixAt(k++, temp.matrix);
      }
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    draw,
    launch,
    dispose() {
      scene.remove(mesh);
      mesh.dispose();
      geo.dispose();
      fx.dispose();
    },
  };
}
