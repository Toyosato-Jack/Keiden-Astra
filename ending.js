// All times are seconds of the cutscene, independent of the race multiplier.
const blast = 2.18,
  slowRate = 0.4,
  contacts = [6.38, 7.94, 8.88, 9.4],
  landing = contacts.at(-1),
  photo = landing + 9,
  turn = landing + 20,
  rush = turn + 1.03,
  contact = rush + 2.6;
const strikes = [contact, contact + 0.78, contact + 1.5, contact + 2.41];
const fade = strikes.at(-1) + 0.4;
export const finale = {
  blast,
  contacts,
  landing,
  photo,
  turn,
  rush,
  contact,
  strikes,
  fade,
  black: fade + 1.25,
  end: fade + 1.83,
};
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function smooth(x) {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
}
// Integrate the time scale so that particles never jump at either transition.
export function sceneTime(t) {
  return t - (1 - slowRate) * Math.max(0, Math.min(t, landing) - blast);
}

// A ballistic arc ends at the first touch. Remaining travel on the platform
// is in metres, independent of how far away the selected train was.
const travel = [0.62, 0.24, 0.072, 0];
export function flightAt(t) {
  const leg = contacts.findIndex((end) => end > t);
  if (leg === -1)
    return { approach: 1, remaining: 0, lift: 0, roll: 0, pitch: 0 };
  const from = leg === 0 ? blast : contacts[leg - 1];
  const seconds = (contacts[leg] - from) * slowRate;
  const u = clamp01(((t - from) * slowRate) / seconds);
  const lift = 0.5 * 9.81 * seconds * seconds * u * (1 - u);
  const swing = 4 * u * (1 - u);
  const tilt = leg === 0 ? -0.46 : [0, 0.32, -0.16, 0.06][leg];
  return {
    approach: leg === 0 ? u : 1,
    remaining:
      leg === 0 ? travel[0] * u : travel[leg - 1] * (1 - u) + travel[leg] * u,
    lift,
    roll: tilt * swing,
    pitch: leg === 0 ? 0.37 * (1 - u) : -tilt * 0.39 * swing,
  };
}
export function poolAt(t) {
  return Math.sqrt(clamp01((t - landing) / 17));
}
export function impactAt(t) {
  let count = 0,
    reach = 0,
    side = 1,
    recoil = 0;
  for (let i = 0; i < strikes.length; i++) {
    const age = t - strikes[i];
    if (age >= 0) count++;
    if (age < -0.34 || age >= 0.42) continue;
    side = i % 2 === 0 ? -1 : 1;
    reach = smooth(1 - Math.abs(age) / (age > 0 ? 0.29 : 0.25));
    if (age >= 0) recoil = (1 - smooth(age / 0.4)) * Math.cos(age * 17);
  }
  return { count, side, reach, recoil };
}
export const memories = [
  "ごめん、俺も行くから、あっちでずっと一緒にいよう。",
  "今日勝ったら、プロポーズ、する予定だった。",
  "まだ、スタート地点に立ったばかりなのに",
  "俺は、、、なんで闇に手をだしてしまったんだ",
  "おまえは、ひとのこころがない、ごみが！",
  "悪い社会に手を染めた、お前が許さない！",
  "嘘だろ……今のレース、お前が参加だったなんて聞いてないぞ……！",
  "指輪、まだポケットに入ったままなのに……",
  "金なんか、最初からいらなかったんだよ……お前がいれば、それでよかったのに。",
  "お前がレースに参加するって知ってたら、こんな依頼、絶対に受けなかった！",
  "番号を見間違えた……たったそれだけで、俺は一番大事な人を……。",
  "あの賭博師の口車なんかに乗った、俺が全部悪いんだよ……。",
  "返事してくれよ……頼むから、もう一度だけ笑ってくれよ……！",
  "こんな汚い金、何の役にも立たないじゃない……！",
  "もう逃げない。俺も、すぐそっちで謝りに行くからな。",
  "二人で生活できるはずだった電車を、自分の手で止めるなんて……。",
  "賭けの駒にされて、最後はあんたまで奪われるなんて……ふざけるな！",
  "ごめんね、守るって約束したのに、一番裏切ったのは私だった。",
  "真っ暗だな……でも、これでやっとお前の隣に行けるか。",
  "来世があるなら、次はただの同乗として、お前の運転する電車に乗りたいな……。",
];
export const collectionKey = "keiden.ending";
export function readCollection(storage) {
  let data;
  try {
    data = JSON.parse(storage.getItem(collectionKey));
  } catch {}
  const valid = Array.isArray(data?.seen)
    ? data.seen.filter(
        (n) => Number.isInteger(n) && n >= 1 && n <= memories.length,
      )
    : [];
  const seen = [...new Set(valid)];
  const hits = Number.isSafeInteger(data?.hits)
    ? Math.max(data.hits, seen.length)
    : seen.length;
  const record = { seen, hits };
  // A one-race override can reach the terminus before the archive is complete.
  if (data?.terminus === true && seen.length < memories.length)
    record.terminus = true;
  if (seen.length === memories.length - 1 && [1, 2].includes(data?.turns))
    record.turns = data.turns;
  return record;
}
export function reachedTerminus(record) {
  return record.terminus === true || record.seen.length === memories.length;
}
export function clearMessages(storage) {
  const record = readCollection(storage);
  if (!reachedTerminus(record)) return false;
  storage.setItem(
    collectionKey,
    JSON.stringify({ hits: record.hits, seen: [] }),
  );
  return true;
}
function drawLine(seen, random) {
  const pool = memories.map((_, i) => i).filter((i) => !seen.includes(i + 1));
  const index = Math.floor(random() * (pool.length || memories.length));
  return pool[index] ?? index;
}
// A reload during the scene counts the attack but leaves the unheard line in the draw.
export function countAttack(cut, storage, random = Math.random) {
  const record = readCollection(storage);
  record.hits++;
  cut.silent = record.seen.length === memories.length - 1 && !cut.last;
  cut.line = cut.silent ? null : drawLine(record.seen, random);
  cut.remaining = memories.length - record.seen.length;
  cut.collection = record;
  if (storage) storage.setItem(collectionKey, JSON.stringify(record));
}
export function revealLine(cut, storage) {
  if (cut.silent) return;
  const saved = readCollection(storage);
  const { seen, hits } = cut.collection;
  const record = {
    hits: Math.max(saved.hits, hits),
    seen: [...new Set([...saved.seen, ...seen, cut.line + 1])],
  };
  cut.remaining = memories.length - record.seen.length;
  if (cut.remaining && (cut.last || saved.terminus || cut.collection.terminus))
    record.terminus = true;
  if (storage) storage.setItem(collectionKey, JSON.stringify(record));
}
export function remainingLabel(count) {
  return count > 0 && count <= 9
    ? `<span class="unread" data-echo="残り${count}個">残り${count}個</span>`
    : "";
}
export function newCut(type, now) {
  const cut = {
    type,
    startedAt: now,
    previous: now,
    t: 0,
    impacts: 0,
    pulse: 0,
  };
  return cut;
}
// Prevent a suspended tab or a stalled GPU from jumping over the capture or any hit.
export function advance(cut, now, extraBeats = []) {
  if (cut.previous === null) cut.previous = now;
  const dt = Math.max(0, (now - cut.previous) / 1000);
  cut.previous = now;
  const before = cut.t;
  let t = before + dt;
  for (const checkpoint of [
    blast,
    ...contacts,
    photo,
    turn,
    rush,
    ...strikes,
    fade,
    finale.black,
  ]) {
    if (before < checkpoint && t + 1e-9 >= checkpoint) {
      t = checkpoint;
      break;
    }
  }
  // Keep the earliest extra impact even when a frame spans multiple contacts.
  for (const at of extraBeats) {
    if (before < at && t + 1e-9 >= at) {
      t = at;
      break;
    }
  }
  cut.t = t;
  return t;
}
export function resetRecords(storage) {
  // GitHub Pages shares an origin with the user's other games.
  storage.removeItem("keiden3");
  storage.removeItem("keiden.title");
}
// Safari may suspend a tab while the ending is playing. Resume both clocks together.
async function playCard(
  animations,
  audio,
  buffer,
  duration,
  lead = 0,
  cry = null,
) {
  const fade = animations[0];
  let stopSound, stopCry;
  function sync() {
    stopSound?.();
    stopSound = null;
    stopCry?.();
    stopCry = null;
    for (const animation of animations) {
      if (animation.playState === "finished") continue;
      if (document.hidden) animation.pause();
      else if (animation.playState === "paused") animation.play();
    }
    const elapsed = Number(fade.currentTime) || 0;
    const offset = Math.max(0, elapsed - lead);
    if (!document.hidden && elapsed < duration) {
      const pos = elapsed / 1000 - 0.22;
      if (cry && pos < cry.duration)
        stopCry = audio?.playClip(
          cry,
          Math.max(0, pos),
          cry.duration - Math.max(0, pos),
          Math.max(0, -pos),
        );
      stopSound = audio?.playClip(
        buffer,
        offset / 1000,
        (duration - Math.max(lead, elapsed)) / 1000,
        Math.max(0, lead - elapsed) / 1000,
      );
    }
  }
  document.addEventListener("visibilitychange", sync);
  sync();
  try {
    await fade.finished;
  } finally {
    document.removeEventListener("visibilitychange", sync);
    stopSound?.();
    stopCry?.();
  }
}

// Only decode the chosen reply. The caption and the voice use the same draw.
export async function playEpilogue(host, audio, cut) {
  if (cut.silent) return playEndCard(host, audio, cut.tracks?.score);
  const shout = await cut.tracks?.shout;
  const shoutTime = Math.max(3200, Math.ceil((shout?.duration ?? 0) * 1000));
  host.innerHTML =
    '<div class="vengeanceText"><div><b>うらむぞおりゃ！</b></div></div>';
  const card = host
    .querySelector(".vengeanceText > div")
    .animate([{ opacity: 1 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], {
      duration: shoutTime,
      fill: "both",
    });
  await playCard([card], audio, shout, shoutTime);

  const voice = await cut.tracks?.line;
  const lead = 2100;
  const time = lead + Math.ceil((voice?.duration ?? 5.3) * 1000) + 940;
  host.innerHTML =
    '<section class="confession"><div><p>実はあの運転手は、俺の婚約者だった・・・</p><p></p></div></section>';

  const confession = host.querySelector(".confession > div");
  const subtitle = confession.lastElementChild;
  subtitle.textContent = memories[cut.line];
  // Count a message when the subtitle actually appears, even if the tab was hidden.
  const caption = subtitle.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay: lead,
    duration: 600,
    fill: "both",
  });
  const revealed = cut.reveal && caption.finished.then(() => cut.reveal());
  await playCard(
    [
      confession.animate(
        [
          { opacity: 0 },
          { opacity: 1, offset: 1750 / time },
          { opacity: 1, offset: 1 - 910 / time },
          { opacity: 0 },
        ],
        { duration: time, fill: "both", easing: "linear" },
      ),
      caption,
    ],
    audio,
    voice,
    time,
    lead,
  );

  if (cut.reveal) await revealed;
  if (cut.remaining === 0) return;
  return playEndCard(host, audio, cut.tracks?.score);
}
export async function playEndCard(
  host,
  audio,
  score,
  { grade = "完", lastLine = "全データを消しました・・・", scream = null } = {},
) {
  const duration = 10_000;
  const [buffer, cry] = await Promise.all([score, scream]);
  host.innerHTML =
    '<section class="epilogue"><div><b>' +
    grade +
    "</b><p></p></div></section>";
  const ink = host.querySelector(".epilogue > div");
  const line = ink.querySelector("p");
  line.setAttribute("aria-label", lastLine);
  const fade = ink.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.22 },
      { opacity: 1, offset: 0.92 },
      { opacity: 0 },
    ],
    { duration, fill: "both" },
  );
  const animations = [fade];
  Array.from(lastLine).forEach((ch, i) => {
    const letter = document.createElement("span");
    letter.textContent = ch;
    letter.setAttribute("aria-hidden", "true");
    line.append(letter);
    // The final three beats match the water drops in the score.
    const delay = i < 10 ? 1420 + i * 480 : 6580 + (i - 10) * 840;
    animations.push(
      letter.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay,
        duration: 320,
        easing: "ease-out",
        fill: "both",
      }),
    );
  });
  await playCard(animations, audio, buffer, duration, 0, cry);
}

export const verdict = "お前は人の心がないゴミ";
const font = '"Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif';
const serif = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
const round = (r) => String(r).padStart(2, "0");
function canvas(w, h) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}
function text(g, value, x, y, style, color, align = "center", width) {
  g.font = style;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "middle";
  if (width) g.fillText(value, x, y, width);
  else g.fillText(value, x, y);
}
function bar(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function fadeInto(g, y, h, from, to) {
  const gradient = g.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  bar(g, 0, y, g.canvas.width, h, gradient);
}
function glow(g, x, y, r, c) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, c);
  f.addColorStop(1, c.slice(0, 7) + "00");
  bar(g, x - r, y - r, 2 * r, 2 * r, f);
}
// Paint drips from the actual letter outlines so they stay attached with different system fonts.
function lettering(g, w, y) {
  const size = Math.round(w * 0.079);
  const layer = canvas(w, Math.ceil(size * 2.05)),
    ctx = layer.getContext("2d", { willReadFrequently: true });
  const pen = "900 " + size + "px " + serif;
  const hue = ctx.createLinearGradient(0, 0, 0, size * 1.4);
  hue.addColorStop(0, "#ff3433");
  hue.addColorStop(0.6, "#f40b19");
  hue.addColorStop(1, "#92000b");
  const step = w * 0.083;
  for (let i = 0; i < verdict.length; i++) {
    ctx.save();
    ctx.translate(
      w / 2 + (i - (verdict.length - 1) / 2) * step,
      size * (0.61 + 0.03 * Math.sin(i * 2)),
    );
    ctx.rotate(0.04 * Math.sin(i * 7));
    text(ctx, verdict[i], 0, 0, pen, hue);
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, w, layer.height).data;
  for (let i = 0; i < 49; i++) {
    const x = Math.floor(w * (0.06 + (0.88 * ((i * 31) % 49)) / 49));
    let edge = Math.floor(1.22 * size);
    while (edge > size * 0.52 && pixels[(edge * w + x) * 4 + 3] < 128) edge--;
    if (edge <= size * 0.52) continue;
    const d = size * (0.075 + 0.63 * Math.pow(Math.sin(i * 9.62), 6));
    const radius = size * (0.009 + 0.009 * (i % 3));
    ctx.fillStyle = i % 2 ? "#cf0310" : "#aa020e";
    ctx.beginPath();
    ctx.moveTo(x - radius, edge - 3);
    ctx.quadraticCurveTo(x, edge + d * 0.55, x, edge + d);
    ctx.arc(x, edge + d, radius * 0.82, 0, Math.PI * 2);
    ctx.lineTo(x + radius, edge - 3);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(x, edge + d + size * 0.13, radius * 0.63, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  g.save();
  g.translate(0, y);
  g.rotate(-0.024);
  g.shadowBlur = size * 0.055;
  g.shadowColor = "#000";
  g.drawImage(layer, 0, 0);
  g.restore();
}
// Read WebGL in the same frame as the draw, before the browser clears its back buffer.
export function photograph(source, race) {
  const aspect = source.width / source.height;
  const w = aspect > 1 ? 1600 : 1080,
    h = Math.round(w / Math.min(2, Math.max(0.5, aspect)));
  const el = canvas(w, h),
    g = el.getContext("2d");
  bar(g, 0, 0, w, h, "#050609");
  const k = Math.min(w / source.width, h / source.height);
  const sw = source.width * k,
    sh = source.height * k;
  g.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh);
  fadeInto(g, 0, h * 0.26, "#020307f5", "#06060a00");
  fadeInto(g, h * 0.61, h * 0.39, "#06040500", "#050305ff");
  for (let y = 0; y < h; y += 5) bar(g, 0, y, w, 1, "#02000218");
  const a = Math.min(w, h);
  bar(g, w * 0.055, h * 0.062, a * 0.012, a * 0.049, "#ef1424");
  text(
    g,
    "KEIDEN   /   " + round(race) + " R",
    w * 0.055 + a * 0.03,
    h * 0.062 + a * 0.024,
    "italic 900 " + a * 0.04 + "px Arial,sans-serif",
    "#fff",
    "left",
  );
  text(
    g,
    "GAME OVER",
    w * 0.944,
    h * 0.062 + a * 0.024,
    "900 " + a * 0.038 + "px Arial,sans-serif",
    "#ffe9e9",
    "right",
  );
  lettering(g, w, h - Math.max(w * 0.165, h * 0.12));
  return el;
}
// An original departure board and railway perspective for the two ordinary failures.
export function resultPoster(reason, race, amount) {
  const police = reason === "police";
  const el = canvas(1080, 1350),
    g = el.getContext("2d");
  const color = police ? "#ff314e" : "#ffac46",
    other = police ? "#258bff" : "#f64b26";
  const white = "#f7f4ea";
  bar(g, 0, 0, 1080, 1350, "#060a10");
  glow(g, 150, 628, 740, other + "d9");
  glow(g, 900, 657, 537, color + "d2");
  const line = (x, y, a, b, stroke, width = 3) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  };
  for (let i = 0; i < 32; i++) {
    const x = i * 36 - 30,
      h = 40 + Math.floor(163 * Math.abs(Math.sin(i * 21.8)));
    bar(g, x, 708 - h, 42, h, "#090e19");
    for (let j = 0; j < h - 14; j += 20)
      if ((i + j) % 3) bar(g, x + 8, 720 - h + j, 13, 5, "#fdedd066");
  }
  bar(g, 0, 697, 1080, 653, "#070911");
  for (let depth = 1; depth <= 6; depth++) {
    const f = 1 / depth;
    for (let dir of [-1, 1]) {
      const x = 540 + dir * 455 * f,
        y = 688 + 157 * f;
      line(x, y, x, 688 - 300 * f, "#050b15", 17 * f);
      line(x, 688 - 240 * f, 540, 688 - 265 * f, "#050b15", 9 * f);
      line(x - 26 * dir * f, 688 - 190 * f, x, 688 - 200 * f, white, 5 * f);
    }
  }
  for (let i = 1; i < 17; i++) {
    const k = (i * i) / 256;
    line(
      540 - 820 * k,
      695 + 568 * k,
      540 + 820 * k,
      695 + 568 * k,
      "#25242be0",
      3 + 28 * k,
    );
  }
  for (let d of [-1, 1]) {
    for (let i of [396, 485])
      line(540, 681, 540 + d * i, 1340, d === 1 ? color : other, 6);
  }
  fadeInto(g, 765, 532, "#08091000", "#06080dfd");
  // Train front, destination board, front windows, and lateral light spill.
  bar(g, 310, 412, 460, 339, "#070c14");
  g.beginPath();
  g.roundRect(318, 415, 444, 316, 40);
  g.strokeStyle = "#e7e5e5";
  g.lineWidth = 6;
  g.stroke();
  bar(g, 303, 711, 474, 55, "#05080c");
  for (let i = 0; i < 2; i++) {
    const x = 347 + i * 205,
      c = i ? color : other;
    bar(g, x, 504, 182, 97, "#192638");
    bar(g, x, 505, 180, 5, "#83b9c5");
    for (let j = 0; j < 3; j++)
      line(x + 40 + j * 15, 585, x + 73 + j * 15, 518, "#33404d", 6);
    bar(g, x - 16, 618, 216, 13, c);
    glow(g, 398 + 284 * i, 673, 212, c + "e1");
    bar(g, 360 + 284 * i, 663, 76, 16, "#fffcee");
  }
  text(
    g,
    police ? "警　戒　中" : "回　　　送",
    540,
    462,
    "900 34px " + font,
    color,
  );
  for (let i = 0; i < 1350; i += 5) bar(g, 0, i, 1080, 1, "#04060948");
  text(g, "KEIDEN", 62, 83, "italic 900 56px Arial,sans-serif", white, "left");
  text(
    g,
    "暗殺モード　／　第 " + race + " R",
    1018,
    83,
    "700 33px " + font,
    white,
    "right",
  );
  bar(g, 62, 136, 956, 3, color);
  text(
    g,
    "GAME OVER",
    540,
    264,
    "italic 900 164px Arial,sans-serif",
    white,
    "center",
    948,
  );
  g.save();
  g.translate(540, 878);
  g.rotate(-0.04);
  bar(g, -600, -60, 1200, 120, color);
  for (const d of [-1, 1])
    for (let i = 0; i < 6; i++)
      line((380 + i * 31) * d, -60, (340 + i * 31) * d, 60, "#100f1966", 14);
  text(
    g,
    police ? "身元発覚" : "賠償不能",
    0,
    5,
    "900 83px " + font,
    "#090910",
  );
  g.restore();
  text(
    g,
    police ? "バレバレメーター  100%" : "所持金  ¥0",
    540,
    1062,
    "900 63px " + font,
    white,
  );
  text(
    g,
    police
      ? "警察に射殺された"
      : "賠償金 ¥" + amount.toLocaleString("ja-JP") + "　依頼者に射殺された",
    540,
    1150,
    "700 36px " + font,
    "#cbcbd4",
  );
  bar(g, 62, 1220, 956, 2, "#505262");
  text(g, "競 電", 62, 1280, "900 45px " + font, white, "left");
  text(
    g,
    police ? "ALERT   /   100" : "BALANCE   /   0",
    1017,
    1280,
    "900 34px monospace",
    color,
    "right",
  );
  return el;
}
export function makeShareImage(card, reason, race) {
  const name = "KEIDEN-" + reason + "-" + race + "R.png";
  const photo = { name, src: card.toDataURL("image/png"), file: null };
  if (typeof File === "function" && typeof navigator.share === "function") {
    try {
      const bytes = atob(photo.src.split(",")[1]);
      const data = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
      const file = new File([data], name, { type: "image/png" });
      if (!navigator.canShare || navigator.canShare({ files: [file] }))
        photo.file = file;
    } catch {
      /* The downloadable PNG is still available. */
    }
  }
  return photo;
}
