import * as T from "three";
import { outlines } from "./glyphs.js";
import { rand } from "./engine.js";
import { smooth, clamp01 } from "./ending.js";
import { cosmos3D } from "./cosmos.js";

const tau = Math.PI * 2;
const fade = (t, a, b, d) => smooth((t - a) / d) * smooth((b - t) / d);
const scaleMotion = (t, reduced) =>
  reduced ? 1 : 1 + 0.024 * Math.sin(t * 39) * Math.exp(-t * 3);

// The title is built from closed contours, with separate bevels and extruded sides.
function title3D(host, reduced) {
  const canvas = document.createElement("canvas");
  host.append(canvas);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setClearColor(0, 0);
  const camera = new T.PerspectiveCamera(35, 1, 0.01, 25),
    scene = new T.Scene();
  camera.position.z = 4;
  const material = new T.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 v, n, p;
    void main(){
      p=position;
      vec4 eye=modelViewMatrix*vec4(position,1.);
      n=normalMatrix*normal;
      v=-eye.xyz;
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `varying vec3 v,n,p;
    uniform float t;
    void main(){
      vec3 norm=normalize(n);
      vec3 ray=reflect(-normalize(v),norm);
      float h=p.x*.46+p.y*.84+t*.116+ray.x*.14;
      vec3 coat=.5+.5*cos(6.283185*(h+vec3(0.,.666,.333)));
      coat=pow(coat,vec3(1.54));
      float light=pow(max(0.,dot(normalize(vec3(.36,.66,.84)),ray)),12.);
      float streak=pow(max(0.,cos((p.x-p.y*.5)*9.-t*3.4)),9.);
      float band=smoothstep(.25,.26,p.y+.13+.04*p.x);
      vec3 face=coat*(.96+streak*.63+band*.21)+.027+vec3(streak*.25);
      vec3 gold=mix(vec3(.21,.078,.01),vec3(1.,.65,.20),.5+.5*sin(ray.y*7.+2.*ray.x));
      vec3 col=mix(gold,face,smoothstep(.89,.993,norm.z));
      col+=vec3(light*.98)+pow(abs(ray.y),5.)*.54;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  });
  const letters = outlines.map((commands) => {
    const p = new T.ShapePath();
    for (const [mode, ...args] of commands)
      p[["moveTo", "lineTo", "bezierCurveTo"][mode]](
        ...args.map((x) => x * 0.001),
      );
    const geo = new T.ExtrudeGeometry(p.toShapes(true), {
      depth: 0.124,
      curveSegments: 10,
      bevelSegments: 4,
      bevelSize: 0.007,
      bevelThickness: 0.013,
    });
    geo.center();
    const mesh = new T.Mesh(geo, material);
    scene.add(mesh);
    return mesh;
  });
  let prior = "";
  return {
    canvas,
    paint(t, w, h) {
      const ratio = w / h,
        size = Math.min(1.49, ratio * 1.12);
      if (prior !== w + "/" + h) {
        prior = w + "/" + h;
        renderer.setSize(w, h, false);
        camera.aspect = ratio;
        camera.updateProjectionMatrix();
        canvas.style.filter =
          "drop-shadow(0 3px 0 #431344) drop-shadow(0 5px 10px #120021e0) drop-shadow(0 0 14px #fff4d9bb)";
      }
      material.uniforms.t.value = t;
      canvas.style.opacity = fade(t, 20, 40, 1.05);
      letters.forEach((m, i) => {
        const u = t - 20 - 4 * i;
        m.visible = u >= 0;
        if (!m.visible) return;
        const ease = 1 - smooth(u / 1.12);
        const shown = smooth((t - 24) / 1.25);
        const pair = 1 - (ratio < 0.88 ? 0.02 : 0.15) * smooth((t - 29) / 2);
        const big = (1 + 0.26 * (1 - shown)) * pair;
        m.scale.setScalar(
          size * big * scaleMotion(Math.max(0, u - 1), reduced),
        );
        m.position.x = (i ? 1 : -1) * size * 0.531 * shown * pair;
        m.position.y =
          -(ratio < 0.88 ? 0.31 : 0.44) * smooth((t - 28) / 2) +
          0.031 * Math.sin(u * 2.2);
        m.position.z = reduced ? 0 : 2.5 * ease;
        m.rotation.y =
          (reduced ? 0 : ease * 5.2 * (i ? 1 : -1)) + 0.17 * Math.sin(u * 1.61);
        m.rotation.x = 0.12 * Math.cos(t + 1);
        m.rotation.z = (i ? -0.045 : 0.045) + (reduced ? 0 : -0.55 * ease);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      letters.forEach((m) => m.geometry.dispose());
      material.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
function glow(ctx, x, y, r, inner, edge) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.2, edge);
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
const color = (i) => "hsl(" + i * 359 + ",99%,68%)";
function planet() {
  const img = document.createElement("canvas");
  img.width = img.height = 640;
  const ctx = img.getContext("2d"),
    data = ctx.createImageData(640, 640);
  const random = rand(785),
    field = Float32Array.from({ length: 256 * 256 }, random);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    const f = (a, b) => field[(a & 255) + ((b & 255) << 8)];
    return (
      (1 - v) * ((1 - u) * f(i, j) + u * f(i + 1, j)) +
      v * ((1 - u) * f(i, j + 1) + u * f(i + 1, j + 1))
    );
  }
  function cloud(x, y) {
    return (
      noise(x, y) * 0.51 +
      noise(2.6 * x, 2.6 * y) * 0.25 +
      noise(x * 6.7, y * 6.7) * 0.14 +
      noise(x * 18, y * 18) * 0.07 +
      noise(x * 55, y * 55) * 0.03
    );
  }
  for (let y = 0; y < 640; y++)
    for (let x = 0; x < 640; x++) {
      let u = (x - 320) / 320,
        v = (y - 320) / 320,
        q = u * u + v * v;
      if (q > 1) continue;
      const z = Math.sqrt(1 - q),
        lon = Math.atan2(u, z) * 3 + 8,
        lat = Math.asin(v) * 3;
      const a = cloud(lon, lat),
        b = cloud(lon * 2 + Math.sin(lat * 2) + 7, lat * 4 + a);
      const light = 0.063 + Math.max(0, 0.65 * z - 0.46 * u - 0.61 * v);
      const rim = (1 - z) ** 3,
        land = a > 0.55;
      const white = smooth((b - 0.51) * 5) + smooth(Math.abs(lat) - 3.1);
      const rgb = land
        ? [92 + a * 60, 119 + a * 35, 67]
        : [5, 45 + a * 49, 101 + a * 100];
      const off = (640 * y + x) * 4;
      for (let k = 0; k < 3; k++)
        data.data[off + k] =
          (rgb[k] + white * (242 - rgb[k])) * light + rim * [94, 179, 255][k];
      data.data[off + 3] = 255;
    }
  ctx.putImageData(data, 0, 0);
  return img;
}

// A single timeline freezes with the document, including the timed reply.
export function spectacle(
  host,
  audio,
  { collapse = false, newYear=false, pictures, line, voice, stillOnly = false },
) {
  host.innerHTML = '<section id="cinematic"><canvas></canvas></section>';
  const root = host.firstChild,
    canvas = root.firstChild,
    g = canvas.getContext("2d", { alpha: false });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const random = rand(49126),
    seconds = collapse ? 11 : 40;
  const stars = Array.from({ length: collapse ? 4600 : 610 }, (_, i) => {
    const angle = random() * tau;
    return {
      x: Math.cos(angle),
      y: Math.sin(angle),
      a: angle,
      h: random(),
      d: random(),
      k: random(),
      s: random(),
      arm: i % 4,
    };
  });
  // Keep the old 2D cinematic as a graceful WebGL fallback.
  const cosmos = collapse ? cosmos3D(root, reduced) : null;
  if (cosmos) canvas.style.opacity = "0";
  const globe = collapse && !cosmos ? planet() : null;
  let words,
    title,
    fallback = false;
  if (!collapse) {
    words = document.createElement("div");
    words.className = "lastWords";
    words.textContent = line;
    root.append(words);
  }
  function rays(u, force, reverse = false, count = 430) {
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < count; i++) {
      const p = stars[i],
        k = (p.d + u * (0.25 + p.h * 0.67)) % 1;
      const r = (reverse ? 1 - k : k) ** 2 * 1.48;
      const end = r + 0.001 + (reverse ? 0.026 : p.s * 0.19) * k * k;
      g.globalAlpha = force * (0.17 + p.h * 0.74);
      g.lineWidth = 0.0006 + 0.003 * p.s;
      g.strokeStyle = reverse ? "#cde6ff" : color(p.h);
      g.beginPath();
      g.moveTo(p.x * r, p.y * r);
      g.lineTo(p.x * end, p.y * end);
      g.stroke();
    }
    g.restore();
  }
  function bang(elapsed, huge = false) {
    if (elapsed < 0 || elapsed > 3.4) return;
    const u = elapsed * 1.65;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = Math.exp(-u * 2) * (reduced ? 0.2 : 1);
    glow(g, 0, 0, huge ? 3.8 : 2.6, "white", "#ffebbb");
    g.globalAlpha = Math.exp(-u * 0.99);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = ["#ffeccd", "#76bbfc", "#ef7735"][i];
      g.lineWidth = 0.002 + (0.021 - 0.007 * i) * Math.exp(-u * 1.4);
      g.beginPath();
      g.arc(
        0,
        0,
        Math.max(0.001, Math.pow(u, 0.6) * (0.69 - i * 0.079)),
        0,
        tau,
      );
      g.stroke();
    }
    for (let i = 0; i < 470; i++) {
      const p = stars[i],
        k = (p.s * 0.96 + 0.03) * u ** 0.74,
        tail = k * (0.79 + p.h * 0.21);
      g.strokeStyle = i % 3 ? color(p.h) : "#fff";
      g.lineWidth = 0.001 + p.k * 0.004;
      g.beginPath();
      g.moveTo(p.x * tail, p.y * tail);
      g.lineTo(p.x * k, p.y * k);
      g.stroke();
    }
    g.restore();
  }
  function gate(t) {
    g.save();
    g.globalCompositeOperation = "lighter";
    g.rotate(0.21 * t);
    for (let j = 0; j < 5; j++) {
      g.rotate((j % 2 ? -1 : 1) * t * 0.63);
      const radius = 0.215 + j * 0.092 + 0.04 * Math.sin(t * 4 + j);
      for (let i = 0; i < 36; i++) {
        g.rotate(tau / 36);
        g.fillStyle = j % 2 ? color(i / 36 + t / 4) : "#ffd474";
        g.globalAlpha =
          (j % 2 ? 0.57 : 0.82) * (0.82 + 0.16 * Math.sin(i - j + t * 3));
        g.fillRect(radius, -0.003, i % 3 ? 0.013 : 0.053, 0.007);
        if (i % 3 === 0) {
          g.lineWidth = 0.003;
          g.strokeStyle = g.fillStyle;
          g.beginPath();
          g.arc(0, 0, radius + 0.026, 0, 0.434);
          g.stroke();
        }
      }
    }
    g.restore();
  }
  function jewels(t) {
    // Opposing rings of faceted reels accelerate into a shower of polished balls.
    g.save();
    for (let z = 0; z < 3; z++) {
      const span = (t * 0.58 + z / 3) % 1;
      const radius = 0.048 + span * span * 0.94;
      const size = 0.012 + radius * 0.136;
      g.save();
      g.globalAlpha = fade(span, 0, 1, 0.19);
      g.rotate(t * (z % 2 ? -1.27 : 1.31) + z * 1.05);
      for (let i = 0; i < 14; i++) {
        g.rotate(tau / 14);
        g.save();
        g.translate(radius, 0);
        g.rotate(-t * 2);
        g.scale(size, size);
        const shade = g.createRadialGradient(-0.34, -0.39, 0.04, 0, 0, 1);
        shade.addColorStop(0, "#fff");
        shade.addColorStop(0.24, "#fff8cc");
        shade.addColorStop(0.38, color(i / 14 + t * 0.21));
        shade.addColorStop(0.66, "#631456");
        shade.addColorStop(0.9, "#ff9d04");
        shade.addColorStop(1, "#ffffc4");
        g.fillStyle = shade;
        g.beginPath();
        if (z === 1) g.arc(0, 0, 1, 0, tau);
        else
          for (let m = 0; m < 12; m++) {
            const s = m % 2 ? 0.44 : 1;
            g.lineTo(
              s * Math.cos((m * tau) / 12),
              s * Math.sin((m * tau) / 12),
            );
          }
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    }
    g.restore();
  }
  function space(t) {
    g.fillStyle = "#010311";
    g.fillRect(-2, -2, 4, 4);
    const close = 1 - smooth((t - 2) / 2.1),
      b = Math.max(0, t - 6.35);
    const scatter = b ** 0.8;
    g.save();
    g.rotate(-0.34 + t * 0.023);
    glow(g, 0, 0, 1.2, "#9461ad", "#462361");
    g.globalCompositeOperation = "lighter";
    for (const p of stars) {
      const r = 0.6 * p.k ** 1.38,
        a = p.arm * 1.571 + r * 8 + p.d * 0.76 + t * 0.16;
      const x = r * Math.cos(a) + 0.091 * p.x * p.s + p.x * scatter * p.h,
        y = r * Math.sin(a) * 0.46 + 0.071 * p.y * p.s + p.y * scatter * p.h;
      g.fillStyle = p.k < 0.28 ? "#ffc579" : p.h < 0.48 ? "#7967ff" : "#ffd1ed";
      const size = 0.001 + p.s ** 5 * 0.004;
      g.globalAlpha = (0.48 + 0.46 * p.h) * (1 - smooth(b / 3));
      g.fillRect(x, y, size, size);
    }
    g.restore();
    glow(g, 0, 0, 0.25 + b * 0.2, "#fffecf", "#fd9940");
    if (t < 3.4) {
      const r = (0.335 - 0.055 * t) * close;
      g.save();
      g.rotate(-0.37 + t * 0.11);
      glow(g, 0, 0, r * 1.46, "#4fbeff", "#279fff");
      g.globalAlpha = 1 - smooth((t - 2) / 0.65);
      g.drawImage(globe, -r, -r, 2 * r, 2 * r);
      g.restore();
    }
    if (t >= 2) bang(t - 2);
    if (b > 0) {
      rays(b, 1 - smooth(b / 2.9));
      bang(b, true);
      g.fillStyle = "rgba(0,0,0," + smooth((t - 7.7) / 2.6) + ")";
      g.fillRect(-2, -2, 4, 4);
    }
  }
  function opening(t, w, h) {
    const index = Math.floor(t / 0.75) % 3;
    const img = pictures[index];
    if (img.naturalWidth) {
      const scale = Math.max(w / img.width, h / img.height) * 1.045;
      g.globalAlpha = 0.21 + 0.055 * Math.sin(t * 4.6);
      const dx = reduced ? 0 : Math.sin(t * 45) * 0.011,
        dy = reduced ? 0 : Math.cos(t * 38) * 0.008;
      g.drawImage(
        img,
        dx - (img.width * scale) / 2,
        dy - (img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      g.globalAlpha = 1;
    }
    // Short ink sprays at the edges cut against the inward stream of lights.
    for (let j = 0; j < 4; j++) {
      const u = (t * 1.08 + j * 0.25) % 1;
      g.save();
      g.globalAlpha = 0.69 * (1 - u);
      g.translate((j % 2 ? 1 : -1) * w * 0.47, (j < 2 ? 1 : -1) * h * 0.33);
      g.rotate((j % 2 ? Math.PI : 0) + 0.48 * Math.sin(j * 35 + t * 0.65));
      g.fillStyle = "#a00622";
      for (let i = 0; i < 52; i++) {
        const p = stars[j * 55 + i];
        g.beginPath();
        g.ellipse(
          p.s * u * 0.8,
          p.y * u * 0.21 + u * u * 0.07,
          0.021 * p.h + 0.001,
          0.006 * p.h + 0.0004,
          p.y * 0.4,
          0,
          tau,
        );
        g.fill();
      }
      g.restore();
    }
    const u = t / 10;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 330; i++) {
      const p = stars[i],
        r = (0.42 + p.k * 0.68) * (1 - u) ** 1.3;
      const a = p.a + u * u * 5 * (1 + p.h * 0.31);
      g.fillStyle = i % 3 ? "#ffdf90" : "#b7d8ff";
      g.globalAlpha = 0.37 + 0.62 * p.d;
      g.beginPath();
      g.arc(
        Math.cos(a) * r,
        Math.sin(a) * r,
        (0.001 + 0.004 * p.s) * (1 + u),
        0,
        tau,
      );
      g.fill();
    }
    glow(g, 0, 0, 0.018 + u ** 3 * 1.2, "#fff", "#ffe9a7");
    glow(g, 0, 0, 0.014 + u ** 4 * 0.88, "#fff", "#fffadc");
    g.restore();
    words.style.opacity = fade(t, 0.35, 9.62, 0.6);
  }
  function triumph(t, w, h) {
    words.style.opacity = 0;
    const end = smooth((t - 29) / 1.5),
      img = pictures[3];
    g.fillStyle = "#100421";
    g.fillRect(-w, -h, w * 2, h * 2);
    glow(g, 0, 0, 1.29, "#fffaae", "#971be5");
    if (end && img.naturalWidth) {
      g.save();
      g.globalAlpha = end;

      g.fillStyle = "#fff";
      g.fillRect(-w, -h, 2 * w, 2 * h);
      // Keep the new halo in frame and the face above the two glyphs on phones.
      const height = newYear ? Math.min(h*(w/h>1.48?.963:.715),w*1.07):Math.min(h * 1.38, w * 1.26);
      const width = (height * img.naturalWidth) / img.naturalHeight;
      g.drawImage(
        img,
        -width/2+(newYear&&w/h>1.48?w*.246:0),
        Math.max(0,h-height)*(newYear?(w/h>1.48?.5:.23):.42) - h/2,
        width,
        height,
      );
      g.restore();
    }
    g.save();
    g.globalAlpha = 1 - end * 0.95;
    if (t < 31) gate(t);
    g.restore();
    if (!reduced) rays(t * 0.58, 1 - 0.88 * end);
    if (t < 20) {
      if (!reduced) jewels(t);
      glow(g, 0, 0, 0.54, "white", "#ffcc51");
      rays(t * 0.83, 0.59, true, 200);
      if (!reduced)
        for (let i = 0; i < 5; i++) {
          const u = t - 10 - i * 1.54 - 0.4;
          if (u >= 0 && u < 1.7) {
            g.save();
            g.translate(0.43 * Math.cos(i * 3.7), 0.37 * Math.sin(i * 2.3));
            g.scale(0.38, 0.38);
            bang(u);
            g.restore();
          }
        }
    }
    for (const beat of [10, 16, 20, 24, 29]) bang(t - beat, beat === 29);
    if (t >= 20) {
      if(newYear){
        // Paint the lettering into the frame itself so the share poster keeps both lines.
        g.save();
        g.textAlign="center"; g.textBaseline="middle";g.lineJoin="round";
        for(const [word,at,size,y] of [["Happy New Year",20,.169,.17],["2027",24,.32,.39]]){
          if(t<at) continue;
          const u=smooth((t-at)/.52);
          g.save();
          const wide=w/h>1.48;
          const late=wide?(at===20?-.049:.157):(at===20?h*.273:h*.406);
          g.translate(wide?-w*.197*end:0,(y-.287)*(1-end)+late*end);
          const k=(reduced?1:1+1.62*(1-u))*Math.min(1,w/1.48)*(1-end+end*(wide?Math.min(.84,w*.37):Math.min(.95,h*.68)));
          g.scale(k,k);g.globalAlpha=u;
          g.font="900 "+(size*800)+"px Georgia,serif";g.scale(1/800,1/800);
          g.lineWidth=20;
          for(let j=15;j>=0;j-=3){
            g.strokeStyle=j>3?"#3d0929":j?"#ffe8a6":"#711327";g.strokeText(word,0,j,1100);
          }
          const ink=g.createLinearGradient(-370,-47,340,69);
          for(let i=0;i<=8;i++)ink.addColorStop(i/8,color(i/8+t/9));
          g.fillStyle=ink;g.fillText(word,0,0,1100);
          g.restore();
        }
        g.restore();
      }
      if (!newYear && !title && !fallback) {
        try {
          title = title3D(root, reduced);
        } catch {
          fallback = true;
        }
      }
      title?.paint(t, canvas.width, canvas.height);
      if (fallback) {
        const text = t < 24 ? "終" : "終 点";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = "900 " + Math.min(0.54, w * 0.42) + "px serif";
        const ink = g.createLinearGradient(-0.15, -0.18, 0.22, 0.31);
        for (let i = 0; i <= 6; i++)
          ink.addColorStop(i / 6, color(i / 6 + t / 6));
        g.lineWidth = 0.023;
        g.strokeStyle = "#35123d";
        g.strokeText(text, 0, 0.13);
        g.fillStyle = ink;
        g.fillText(text, 0, 0.13);
      }
    }
    if (end) {
      const halo = g.createRadialGradient(
        0,
        -0.1,
        0.24,
        0,
        -0.1,
        Math.max(w, h) * 0.62,
      );
      halo.addColorStop(0, "#fffae900");
      halo.addColorStop(0.7, "#ffd66e33");
      halo.addColorStop(1, "#fc941cbb");
      g.fillStyle = halo;
      g.fillRect(-w, -h, w * 2, h * 2);
      for (let i = 0; i < 120; i++) {
        const p = stars[i];
        const x = p.x * w * 0.6,
          y = (((p.s + t * 0.12) % 1) - 0.5) * h;
        g.fillStyle = i % 2 ? "#ffbc37" : "#fff";
        g.fillRect(x, y, 0.004, 0.016);
        g.fillRect(x - 0.006, y + 0.006, 0.016, 0.004);
      }
    }
  }
  function paint(t) {
    const r = Math.min(
      1.55,
      Math.sqrt(1250000 / (root.clientWidth * root.clientHeight)),
    );
    const cw = Math.max(1, Math.round(root.clientWidth * r)),
      ch = Math.max(1, Math.round(root.clientHeight * r));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const unit = Math.min(cw, ch);
    g.setTransform(unit, 0, 0, unit, cw / 2, ch / 2);
    const w = cw / unit,
      h = ch / unit;
    g.fillStyle = "#000";
    g.fillRect(-w, -h, w * 2, h * 2);
    root.style.opacity = clamp01((seconds - t) / 1.12);
    if (collapse && cosmos) {
      cosmos.paint(t, cw, ch);
      // A single low-opacity flash on each destructive beat, not rapid strobing.
      const pulse = Math.max(
        0,
        1 - Math.abs(t - 2.15) / 0.22,
        1 - Math.abs(t - 6.5) / 0.28,
      );
      canvas.style.opacity = String(pulse * (reduced ? 0.12 : 0.7));
      canvas.style.zIndex = "1";
      if (pulse) {
        g.fillStyle = "#fff4cc";
        g.fillRect(-w, -h, w * 2, h * 2);
      }
    } else if (collapse) space(t);
    else if (t < 10) opening(t, w, h);
    else triumph(t, w, h);
  }
  function takePoster() {
    // Re-render at the same instant for a consistent share, even after a dropped
    // frame. Read the WebGL layer in this task, before its buffer is discarded.
    paint(collapse ? 2.23 : 34);
    const poster = document.createElement("canvas");
    poster.width = canvas.width;
    poster.height = canvas.height;
    const ctx = poster.getContext("2d", { alpha: false });
    ctx.drawImage(collapse && cosmos ? cosmos.canvas : canvas, 0, 0);
    if (title) {
      const px = Math.min(canvas.width, canvas.height) / 540;
      ctx.shadowColor = "#1e0428d9";
      ctx.shadowOffsetY = 7 * px;
      ctx.shadowBlur = 13 * px;
      ctx.drawImage(title.canvas, 0, 0);
      ctx.shadowColor = "#431344";
      ctx.shadowOffsetY = 3 * px;
      ctx.shadowBlur = 0;
      ctx.drawImage(title.canvas, 0, 0);
    }
    return poster;
  }
  return new Promise((resolve) => {
    let elapsed = 0,
      since,
      id,
      stop,
      beat = -1;
    function tick() {
      if (since === undefined) return;
      const t = elapsed + (performance.now() - since) / 1000;
      if (stillOnly || t >= seconds) {
        document.removeEventListener("visibilitychange", sync);
        stop?.();
        const poster = takePoster();
        title?.dispose();
        cosmos?.dispose();
        root.remove();
        resolve(poster);
        return;
      }
      if (Math.floor(t) !== beat) {
        beat = Math.floor(t);
        audio?.spectacle(beat, collapse);
      }
      paint(t);
      id = requestAnimationFrame(tick);
    }
    function sync() {
      if (document.hidden) {
        if (since !== undefined) elapsed += (performance.now() - since) / 1000;
        since = undefined;
        cancelAnimationFrame(id);
        stop?.();
        stop = null;
      } else if (since === undefined) {
        since = performance.now();
        if (voice && elapsed < 9.7)
          stop = audio?.playClip(
            voice,
            Math.max(0, elapsed - 0.82),
            Math.min(voice.duration, 9.7 - elapsed),
            Math.max(0, 0.82 - elapsed),
          );
        tick();
      }
    }
    document.addEventListener("visibilitychange", sync);
    sync();
  });
}
