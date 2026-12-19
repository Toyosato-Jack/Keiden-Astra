import {
  A,
  program,
  market,
  settle,
  odds,
  combos,
  tickets,
  count,
  frame,
  frames,
  cut,
  courses,
  stations,
  weather,
  track,
  types,
  names,
  simulation,
  rankPopularity,
  purchased,
  resultAlerts,
  gridSlot,
  animationState,
  length,
  inside,
} from "./engine.js";
import { world } from "./world.js";
import { sound } from "./sound.js";
const $ = (id) => document.getElementById(id),
  app = $("app"),
  dlg = $("dialog"),
  canvas = $("screen"),
  yen = (n) => "¥" + n.toLocaleString("ja-JP"),
  join = (a, f) => a.map(f).join(""),
  btn = (label, cmd, css = "", off = false) =>
    `<button data-act="${cmd}" class="${css}" ${off ? "disabled" : ""}>${label}</button>`,
  ico = (p) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
let G,
  P,
  M,
  t = 0,
  mode = 0,
  rows = [],
  unit = 1,
  S,
  W,
  audio,
  muted = false,
  selected = 0,
  speed = 1,
  live = false,
  stored = true;
function block() {
  G.i = 0;
  G.top = [];
  G.winners = [];
  G.list = A(5, (i) =>
    program((Math.random() * 4294967296) >>> 0, G.r + i, G.history),
  );
}
function fresh() {
  G = {
    money: 5000 + 100 * ((Math.random() * 451) | 0),
    r: 1,
    carry: 0,
    bets: [],
    history: {},
  };
  block();
  save();
}
function save() {
  try {
    localStorage.setItem("keiden3", JSON.stringify(G));
  } catch {
    stored = false;
  }
}
try {
  G = JSON.parse(localStorage.getItem("keiden3"));
} catch {}
if (!G) fresh();
const brand =
  '<div class="brand"><svg viewBox="0 0 50 34" fill="#ff303b"><path d="M0 2h22L10 32H1L10 10H0zM25 2h12L24 15 36 32H22l-8-13zM39 2h11L33 17l-4-5z"/></svg>KEIDEN</div>';
function tools() {
  return (
    '<div class="tools flex">' +
    btn(
      ico(
        '<path d="M3 9h4l5-5v16l-5-5H3z"/>' +
          (muted
            ? '<path d="m16 9 6 6m0-6-6 6"/>'
            : '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'),
      ) +
        "<span> " +
        (muted ? "OFF" : "ON") +
        "</span>",
      "mute",
    ) +
    btn(
      ico(
        '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3h.01"/>',
      ) + "<span> 遊び方</span>",
      "help",
    ) +
    "</div>"
  );
}
function home() {
  P = G.list[G.i];
  app.innerHTML = `<div class="home"><header>${brand}${tools()}</header><div class="hero"><h1>競電</h1><div class="word">KEIDEN</div><div class="eyebrow">公営鉄道レースシミュレーション</div>${btn("<span>" + (G.result ? "レース結果へ" : G.r === 1 && !G.bets.length && !G.top.length ? "ゲームスタート" : "つづきから") + ico('<path d="m5 5 7 7-7 7m8-14 7 7-7 7" stroke-width="3"/>') + "</span>", "open", "start")}</div><footer><div class="flex"><i class="dot"></i><small>${G.result ? "RESULT" : "NEXT RACE"}</small><span class="race">${G.r}R</span><i class="divider"></i>${courses[P.c]}</div><div class="flex"><small>BALANCE</small>所持金 <span class="race">${yen(G.money)}</span></div></footer></div>`;
}
function modal(h) {
  dlg.innerHTML = h + btn("閉じる", "close", "full");
  dlg.showModal();
}
function toast(s) {
  let b = document.createElement("div");
  b.className = "note";
  b.textContent = s;
  document.body.append(b);
  setTimeout(() => b.remove(), 2100);
}
function head() {
  return `<header><div data-act="home" style="cursor:pointer">${brand}</div><div class="flex"><span class="cash">${yen(G.money)}</span>${tools()}</div></header>${stored ? "" : "保存が無効。ブラウザの設定を確認してくれ。"}<main><div class="banner between"><div><h2>第 ${G.r} R　${courses[P.c]}</h2>${weather[P.w]}　線路 ${track[P.w]}　${length(P.c) * 2} m ／ 2周　10編成</div>${G.result ? "" : btn(G.bets.length || G.top.length ? "発車する ▸" : "観戦する ▸", "go", "primary")}</div>`;
}
function num(n, fr = false) {
  let f = fr ? n : frame(n);
  return `<span class="num" style="--bg:${frames[f - 1]};--fg:${[1, 5, 8].includes(f) ? "#111" : "white"}">${n}</span>`;
}
function paddock() {
  P = G.list[G.i];
  M = market(G);
  rankPopularity(P, M);
  app.innerHTML =
    head() +
    `<div class="grid"><div><section class="panel"><div class="pad between"><strong>出走表</strong><small class="hide">編成をタップで詳細</small>${btn("3D 車両展示", "showCar 0")}</div><div class="scroll"><table><tr><th>印</th><th>車番</th><th class="left">編成名</th><th>単勝</th><th>人気</th><th>調子</th><th>前走</th><th>発車列</th><th>停車駅 ① ／ ②</th></tr>${join(P.trains, (x) => `<tr data-act="info ${x.n}" style="cursor:pointer"><td class="gold">${"◎○▲△"[x.mark - 1] || ""}</td><td>${num(x.n)}</td><td class="left"><b>${names[x.id]}</b></td><td class="${x.pop < 4 ? "gold" : ""}">${odds(G, M, 0, x.n).toFixed(1)}</td><td>${x.pop}</td><td>${x.form}</td><td>${x.prev}着</td><td>${gridSlot(P.seed, x.n).row + 1}列</td><td><small>${x.stop.map((i) => stations[P.c][i]).join(" ／ ")}</small></td></tr>`)}</table></div></section><div class="actions">${btn("全オッズ", "odds")}${btn("TOP5 番組", "program")}${btn("タイトル", "home")}</div></div><section class="panel pad"><h3>電券マークシート</h3><div id="sheet"></div><div id="bought"></div></section></div></main>`;
  sheet();
  $("bought").innerHTML = slips();
}
function slips() {
  return (
    '<h3 style="margin-top:20px">購入済み</h3>' +
    ([...G.bets, ...G.top]
      .map(
        (b, i) =>
          `<div class="slip between">${tickets[b.t]}　${b.keys.length}点 × ${yen(b.unit * 100)}${btn("詳細", "slip " + i)}</div>`,
      )
      .join("") || "<small>購入せずに観戦もできる</small>")
  );
}
function keys() {
  if (t === 8) return rows.length === 5 ? combos(t, rows) : [];
  return combos(t, mode === 1 ? A(count[t], () => rows[0] || []) : rows);
}
function reset() {
  rows = A(count[t], () => []);
  unit = 1;
}
function sheet() {
  let top = t === 8,
    n = top ? 5 : mode === 1 ? 1 : count[t],
    ks = keys(),
    cost = ks.length * unit * 100;
  $("sheet").innerHTML =
    '<div class="tabs">' +
    join(tickets, (s, i) => btn(s, "type " + i, i === t ? "on" : "")) +
    "</div>" +
    (top
      ? `<p class="gold">TOP5　繰越 ${yen(G.carry)}</p>` +
        (G.i
          ? "発売終了。次回は第" + (G.r + 5 - G.i) + "Rから。"
          : "5レースすべての1着を予想")
      : "") +
    (top && G.i
      ? ""
      : `<div class="tabs">${join(top ? ["完全セレクト", "一部セレクト", "ランダム"] : count[t] > 1 ? ["通常", "ボックス", "フォーメーション"] : [], (s, i) => btn(s, "mode " + i, mode === i ? "on" : ""))}</div>
 <small>${["1着", "3着以内", "1・2着の枠順不同", "1・2着 順不同", "3着以内の2編成", "1・2着 順番通り", "上位3編成 順不同", "上位3編成 順番通り", "各レースの車番"][t]}　控除 ${cut[t]}%</small>
 ${A(n, (j) => `<div style="margin-top:8px">${top ? G.r + j + "R　" + courses[G.list[j].c] : mode === 1 ? "複数選択" : t === 2 ? "枠 " + (j + 1) : [5, 7].includes(t) ? j + 1 + "着" : j + 1 + "編成目"}</div><div class="nums">${A(t === 2 ? 8 : 10, (i) => btn(num(i + 1, t === 2), "mark " + j + " " + (i + 1), rows[j]?.includes(i + 1) ? "on" : "")).join("")}</div>`).join("")}
 ${top && mode ? btn(mode === 1 ? "空欄をランダムで埋める" : "再抽選", "random", "full") : ""}
 <div class="between"><select id="unit">${[1, 2, 3, 5, 10, 20, 50, 100].map((u) => "<option " + (u === unit ? "selected" : "") + ' value="' + u + '">' + yen(u * 100) + " / 点</option>").join("")}</select>${btn("クリア", "clear")}</div>
 <div class="between pad"><b>${ks.length} 点　${yen(cost)}</b>${ks.length ? btn(ks.length === 1 ? odds(G, M, t, ks[0]).toFixed(1) + " 倍" : "内訳", "detail") : ""}</div>
 ${btn(cost > G.money ? "資金不足" : "電券を購入", "buy", "full primary", !cost || cost > G.money)}`) +
    btn("発車する ▸", "go", "full");
}
function detail(t, ks) {
  modal(
    "<h3>" +
      tickets[t] +
      "　" +
      ks.length +
      "点</h3><small>購入前の参考オッズ。複勝・ワイドは概算</small>" +
      ks
        .slice(0, 1000)
        .map(
          (k) =>
            '<div class="slip between">' +
            k +
            "<b>" +
            odds(G, M, t, k).toFixed(1) +
            "倍</b></div>",
        )
        .join("") +
      (ks.length > 1000 ? "先頭1,000点を表示" : ""),
  );
}
const look = { yaw: 0, pitch: 0 };
let drag = null;
function centerView() {
  look.yaw = look.pitch = 0;
  drag = null;
  if ($("centerView")) $("centerView").textContent = "ドラッグで見回す";
}
canvas.addEventListener("pointerdown", (e) => {
  if (!live || !e.isPrimary || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    yaw: look.yaw,
    pitch: look.pitch,
  };
});
canvas.addEventListener("pointermove", (e) => {
  if (!live || drag?.id !== e.pointerId) return;
  const scale = Math.PI / Math.min(innerWidth, innerHeight);
  look.yaw = drag.yaw + (e.clientX - drag.x) * scale;
  look.pitch = Math.max(
    -2.8,
    Math.min(2.8, drag.pitch + (e.clientY - drag.y) * scale),
  );
  $("centerView").textContent = "↺ 向きを戻す";
});
canvas.addEventListener("lostpointercapture", () => (drag = null));
function liveSlips(rank) {
  const box = $("liveSlips");
  if (!box) return;
  const stamp = rank
    .slice(0, 3)
    .map((x) => x.n)
    .join("-");
  if (box.dataset.rank === stamp) return;
  box.dataset.rank = stamp;
  const list = purchased(G, rank),
    hits = list.filter((x) => x.hit).length;
  box.innerHTML =
    "<summary>電券 " +
    list.length +
    '点　<span class="' +
    (hits ? "gold" : "") +
    '">圏内 ' +
    hits +
    '点</span></summary><div class="betList">' +
    join(
      list,
      (x) =>
        '<div class="' +
        (x.hit ? "hot" : "") +
        '">' +
        (x.hit ? "◆ " : "") +
        tickets[x.t] +
        " " +
        x.k +
        (x.ongoing ? " (" + (G.i + 1) + "/5)" : "") +
        "</div>",
    ) +
    "</div>";
}
function report() {
  const list = purchased(G),
    alerts = resultAlerts(G.result);
  return (
    (alerts.length
      ? '<div class="surprise"><b>波乱！</b> ' +
        alerts.join("　／　") +
        "</div>"
      : "") +
    '<section class="panel pad receipt"><div class="between"><b>購入電券　' +
    list.length +
    '点</b><strong class="gold">払戻 ' +
    yen(G.result.paid) +
    "</strong></div>" +
    (list.length
      ? '<div class="receiptRows">' +
        join(
          list,
          (x) =>
            '<div class="receiptLine ' +
            (x.hit ? "hot" : "") +
            '"><b>' +
            tickets[x.t] +
            " " +
            x.k +
            "</b><small>購入 " +
            yen(x.unit * 100) +
            "</small><strong>" +
            (x.hit
              ? x.ongoing
                ? "継続 " + (G.i + 1) + "/5"
                : "的中 " + yen(x.amount)
              : "不的中") +
            "</strong></div>",
        ) +
        "</div>"
      : "<small>今回は観戦のみ</small>") +
    "</section>"
  );
}

function results() {
  let { order, pays, paid } = G.result;
  app.innerHTML =
    head() +
    report() +
    `<div class="grid"><section class="panel pad"><h2 class="gold">優勝　${num(order[0].n)} ${names[order[0].id]}</h2><table>${join(order, (x, i) => `<tr><td>${i + 1}着</td><td>${num(x.n)}</td><td class="left">${names[x.id]}</td><td>${x.end.toFixed(2)}秒</td><td>${x.pop}人気</td></tr>`)}</table><div class="actions">${btn("結果をシェア", "share")}${btn("タイトル", "home")}</div></section><section class="panel pad"><h2>払戻　<span class="gold">${yen(paid)}</span></h2><small>100円あたりの配当 ／ 的中した口数</small>${join(pays, (list, i) => join(list, (x) => `<div class="between slip ${x.units ? "gold" : ""}"><b>${tickets[i]}</b>${x.k}<span>${x.votes ? yen(x.price) : "的中なし"} ${x.units ? "× " + x.units : ""}</span></div>`))}<p>TOP5　${G.winners.join(" → ")}　繰越 ${yen(G.carry)}</p>${G.money < 100 && !pending() ? "<h2>ゲームオーバー</h2>" + btn("新しい資金で再スタート", "restart", "primary full") : btn("次のレースへ ▸", "next", "primary full")}</section></div></main>`;
}
function pending() {
  return (
    G.i < 4 &&
    G.top.some((b) =>
      b.keys.some(
        (k) =>
          k
            .split("-")
            .slice(0, G.i + 1)
            .join("-") === G.winners.join("-"),
      ),
    )
  );
}
function share() {
  let { order, paid } = G.result,
    s =
      "競電 KEIDEN 第" +
      G.r +
      "R " +
      courses[P.c] +
      "\n" +
      order
        .slice(0, 3)
        .map((x, i) => i + 1 + "着 " + names[x.id])
        .join(" ／ ") +
      "\n払戻 " +
      yen(paid) +
      " #競電",
    url = encodeURIComponent(s);
  let b = document.createElement("canvas");
  b.width = 1080;
  b.height = 630;
  let g = b.getContext("2d");
  g.fillStyle = "#0b172b";
  g.fillRect(0, 0, 1080, 630);
  g.fillStyle = "#ff3448";
  g.fillRect(0, 0, 20, 630);
  g.font = "68px race";
  g.fillText("KEIDEN   /   " + G.r + "R", 68, 98);
  g.fillStyle = "white";
  g.font = "bold 48px sans-serif";
  g.fillText(courses[P.c] + "　決勝結果", 68, 190);
  order
    .slice(0, 3)
    .forEach((x, i) =>
      g.fillText(
        i + 1 + "着　" + names[x.id] + "　" + x.end.toFixed(2) + "秒",
        68,
        280 + i * 80,
      ),
    );
  g.fillStyle = "#ffcb56";
  g.fillText("払戻　" + yen(paid), 68, 565);
  modal(
    `<img width="100%" src="${b.toDataURL()}"><div class="actions"><a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${url}">X</a><a target="_blank" rel="noopener" href="https://line.me/R/share?text=${url}">LINE</a><a download="KEIDEN-${G.r}.png" href="${b.toDataURL()}">画像保存</a>${btn("テキストコピー", "copy")}</div>`,
  );
  dlg.dataset.s = s;
}
let gallery = null;
function showFleet(index) {
  if (dlg.open) dlg.close();
  const sim = simulation(P);
  for (let a of sim.cars) {
    a.d = 69;
    a.side = 1;
    a.markers = [Infinity, Infinity];
    a.lane = 0.5;
  }
  const config = {
    center: 3.85,
    angle: 0.59,
    elevation: 0.083,
    distance: innerWidth < innerHeight ? 23 : 11.9,
  };
  let fingers = new Map(),
    scheduled = false;
  canvas.style.display = "block";
  canvas.style.touchAction = "none";
  app.innerHTML = `<section id="gallery"><div class="show-top"><div id="vehicle"></div>${btn("出走表へ", "backCars")}</div><div class="show-bottom"><div class="flex">${btn("‹", "prevCar")}<select aria-label="展示車両" id="chooseCar">${join(sim.cars, (a) => '<option value="' + (a.n - 1) + '">' + a.n + "　" + names[a.id] + "</option>")}</select>${btn("›", "nextCar")}</div><div class="flex">${btn("先頭", "carView 0")}${btn("屋根", "carView 1")}${btn("台車", "carView 2")}${btn("全景", "carView 3")}</div><small>ドラッグで回転　ピンチで拡大</small></div></section>`;
  let v;
  try {
    v = world(canvas, P, sim);
  } catch (e) {
    console.error(e);
    canvas.style.display = "none";
    paddock();
    toast("WebGL2の起動に失敗");
    return;
  }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function render() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (gallery?.v === v) v.draw(sim.cars[index], 1, config);
    });
  }
  function choose(i) {
    index = (10 + i) % 10;
    let a = sim.cars[index];
    $("vehicle").innerHTML =
      num(a.n) + "　" + names[a.id] + " <small>" + types[a.k] + "</small>";
    $("chooseCar").value = index;
    render();
  }
  const span = () => {
    let [a, b] = [...fingers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => fingers.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    let old = fingers.get(e.pointerId);
    if (!old) return;
    let dist = fingers.size === 2 ? span() : null;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dist)
      config.distance = clamp((config.distance * dist) / span(), 4.7, 115);
    else {
      config.angle -= (e.clientX - old.x) * 0.009;
      config.elevation = clamp(
        config.elevation + (e.clientY - old.y) * 0.006,
        -0.066,
        1.44,
      );
    }
    render();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    config.distance = clamp(
      config.distance * Math.exp(e.deltaY * 0.001),
      4.7,
      115,
    );
    render();
  };
  addEventListener("resize", render);
  $("chooseCar").onchange = (e) => choose(+e.target.value);
  gallery = {
    v,
    cycle: (delta) => choose(index + delta),
    preset: (n) => {
      let portrait = innerWidth < innerHeight;
      let [angle, elevation, distance, center, height] = [
        [0.59, 0.083, portrait ? 23 : 11.9, 3.85, 2],
        [1.09, 0.38, portrait ? 14 : 8.8, 25, 4.2],
        [1.38, 0.064, portrait ? 10.4 : 5.8, 13, 0.89],
        [
          1.57,
          0.247,
          Math.min(115, Math.max(29, (78 * innerHeight) / innerWidth)),
          24.4,
          2.1,
        ],
      ][n];
      Object.assign(config, { angle, elevation, distance, center, height });
      render();
    },
    close() {
      removeEventListener("resize", render);
      canvas.onwheel =
        canvas.onpointermove =
        canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
          null;
      canvas.style.display = "none";
      v.dispose();
      gallery = null;
      paddock();
    },
  };
  choose(index);
}

const cams = [
  "オート",
  "先頭追従",
  "追走",
  "中継",
  "俯瞰",
  "運転席",
  "ゴール観客席",
];
function start() {
  live = true;
  centerView();
  speed = 1;
  selected = 0;
  S = simulation(P);
  const sceneState = animationState(S);
  canvas.style.display = "block";
  app.innerHTML = `<div class="hud"><div class="board" id="board"></div><aside class="raceRight"><div class="metrics" id="metrics"></div><button id="centerView" data-act="center">ドラッグで見回す</button>${G.bets.length || G.top.length ? '<details id="liveSlips" open></details>' : ""}</aside><div class="caption" id="caption">まもなく発車</div><div class="controls"><select id="cam">${join(cams, (s, i) => '<option value="' + i + '">' + (i + 1) + " " + s + "</option>")}</select>${[1, 2, 4].map((i) => btn("×" + i, "speed " + i, i === 1 ? "on" : "")).join("")}${btn(muted ? "音×" : "音♪", "mute")}${btn("結果へ", "skip", "primary")}</div></div>`;
  try {
    W = world(canvas, P, sceneState);
  } catch (e) {
    console.error(e);
    $("caption").textContent = "WebGL2を起動できない。「結果へ」で精算できる。";
    return;
  }
  audio?.race();
  let before = performance.now(),
    acc = 0,
    last = -10,
    leader = 0,
    alarm = false,
    update = -1;
  function loop(now) {
    if (!live) return;
    acc += Math.max(0, Math.min(0.5, (now - before) / 1000)) * speed;
    before = now;
    while (acc >= 0.05) {
      sceneState.tick();
      acc -= 0.05;
    }
    let rank = S.rank(),
      a = rank[0],
      x = selected ? S.cars[selected - 1] : a,
      D = length(P.c) * 2,
      rem = D - a.d,
      tm = S.time;
    // Menu values and the renderer share a zero-based camera index.
    sceneState.sample(acc / 0.05);
    const loc = W.draw(sceneState.cars[x.n - 1], +$("cam").value, null, look);
    let tunnel = inside(P.c, ((((x.d * 2) / D) % 1) + 1) % 1);
    audio?.update(S, loc, x, tunnel, rem);
    if (tm - update > 0.2) {
      update = tm;
      liveSlips(rank);
      $("board").innerHTML =
        "<div><b>" +
        G.r +
        "R　" +
        courses[P.c] +
        '</b><div class="bar"><div style="width:' +
        Math.min(100, (a.d / D) * 100) +
        '%"></div></div></div>' +
        join(rank, (y, i) =>
          btn(
            i +
              1 +
              " " +
              num(y.n) +
              "<b>" +
              names[y.id] +
              "</b><small>" +
              (y.end ? "着" : Math.round(y.vv * 3.6)) +
              "</small>",
            "follow " + y.n,
            selected === y.n ? "on" : "",
          ),
        );
      $("metrics").innerHTML =
        "LAP " +
        (a.d < D / 2 ? 1 : 2) +
        " / 2　残り " +
        Math.max(0, Math.round(rem)) +
        ' m<br><span class="race">' +
        Math.round(x.vv * 3.6) +
        " km/h</span><br>" +
        names[x.id] +
        " ・ " +
        (x.end ? "入線" : x.state) +
        "<br><small>" +
        (x.lap < 2 ? "次の停車　" + stations[P.c][x.stop[x.lap]] : "停車完了") +
        "</small>";
    }
    if (rem < 260 && a.pop >= 6 && !alarm) {
      alarm = true;
      app.firstChild.insertAdjacentHTML(
        "beforeend",
        '<div class="upset">波乱！</div>',
      );
      audio?.scream();
      setTimeout(() => document.querySelector(".upset")?.remove(), 3200);
    }
    if (tm - last > 7 || (leader !== a.n && tm - last > 3)) {
      let msg =
        tm < 2
          ? "各編成、一斉に発車しました！"
          : names[a.id] +
            (a.end
              ? "、今ゴールイン！"
              : rem < 320
                ? "、最後の直線、逃げ切れるか！"
                : leader !== a.n
                  ? "、先頭に躍り出た！"
                  : a.wait > 0
                    ? "、指定駅に停車中です。"
                    : "が先頭。続くのは" + names[rank[1].id] + "。");
      $("caption").textContent = msg;
      audio?.say(msg);
      last = tm;
      leader = a.n;
    }
    if (rank[9].end) finish();
    else requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
function finish() {
  if (!live) return;
  live = false;
  while (!S.cars.every((x) => x.end)) S.tick();
  settle(G, M, S.rank());
  save();
  W?.dispose();
  W = null;
  audio?.end(resultAlerts(G.result).length);
  canvas.style.display = "none";
  scrollTo(0, 0);
  results();
}
document.addEventListener("change", (e) => {
  if (e.target.id === "unit") {
    unit = +e.target.value;
    sheet();
  }
  if (e.target.id === "cam") syncCameraHud();
});
function syncCameraHud() {
  centerView();
  const cab = $("cam").selectedIndex === 5;
  $("caption").style.bottom = cab ? "28%" : "";
}
document.addEventListener("keydown", (e) => {
  if (gallery && e.key === "Escape") gallery.close();
  if (live && !e.altKey && !e.metaKey && !e.ctrlKey && /^[1-7]$/.test(e.key)) {
    e.preventDefault();
    $("cam").selectedIndex = Number(e.key) - 1;
    syncCameraHud();
  }
});
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-act]");
  if (!b) return;
  let [cmd, i, j] = b.dataset.act.split(" ");
  i = +i;
  j = +j;
  if (!audio)
    try {
      audio = sound();
    } catch {}
  switch (cmd) {
    case "center":
      centerView();
      break;
    case "home":
      home();
      break;
    case "mute":
      muted = !muted;
      audio?.mute(muted);
      if (live) b.textContent = muted ? "音×" : "音♪";
      else document.querySelector(".tools").outerHTML = tools();
      break;
    case "help":
      modal(
        "<h2>競電の遊び方</h2><p>10編成が抽選で2列並走・前後5段に並び、2周を走る。駅間は2線。駅では4線に分かれ、毎周1駅で外側の待避線に停車。出走表の予想印は◎本命、○対抗、▲単穴、△連下。車番を選び、100円単位で購入。買わずに観戦もできる。</p><p>枠連は7・8番が橙枠、9・10番が桃枠。ボックスは選んだ全組合せ、フォーメーションは列ごとの組合せを購入する。オッズは投票で変動。</p><p>TOP5は5レース連続の優勝予想。発売は1・6・11R…。レース中は順位をタップで追従、もう一度で解除。視点メニューか数字キー1〜7で切替。7は決勝線の観客席。画面をドラッグして見回し、右上のボタンで向きを戻す。電券欄の◆は現在の順位で的中圏内の買い目。TOP5はここまでの優勝と現在の先頭で判定。欄の見出しで開閉できる。</p><small>すべて架空のゲーム内資金。換金不可。購入時・精算時にこのブラウザへ保存。実況音声は端末に依存。</small>",
      );
      break;
    case "close":
      dlg.close();
      break;
    case "open":
      G.result ? results() : paddock();
      break;
    case "info": {
      let x = P.trains[i - 1];
      modal(
        "<h2>" +
          num(i) +
          " " +
          names[x.id] +
          "</h2><p>" +
          types[x.k] +
          " ／ " +
          x.pop +
          "番人気 ／ 発車位置 " +
          (gridSlot(P.seed, x.n).row + 1) +
          "列目</p>" +
          join(
            [
              "最高速",
              "加速",
              "コーナー",
              "スタミナ",
              "スパート",
              "コース適性",
              "調子",
            ],
            (s, l) => {
              let v = Math.round(
                x[["v", "a", "b", "h", "s", "fit", "form"][l]],
              );
              return (
                s +
                "　" +
                v +
                '<div class="bar"><div style="width:' +
                v +
                '%"></div></div>'
              );
            },
          ) +
          "停車順　" +
          x.stop.map((v) => stations[P.c][v]).join(" → ") +
          btn("3Dで車両を見る　›", "showCar " + (x.n - 1), "primary full"),
      );
      break;
    }
    case "program":
      modal(
        "<h2>TOP5　番組</h2>" +
          join(
            G.list,
            (p, l) =>
              '<details class="slip"><summary>' +
              (G.r - G.i + l) +
              "R　" +
              courses[p.c] +
              " " +
              weather[p.w] +
              (G.winners[l] ? "　優勝 " + G.winners[l] + "番" : "") +
              "</summary>" +
              join(
                p.trains,
                (x) =>
                  "<p>" +
                  num(x.n) +
                  " " +
                  names[x.id] +
                  " " +
                  x.pop +
                  "人気</p>",
              ) +
              "</details>",
          ),
      );
      break;
    case "type":
      t = i;
      mode = 0;
      reset();
      sheet();
      break;
    case "mode":
      mode = i;
      reset();
      if (t === 8 && i === 2)
        rows = rows.map(() => [1 + ((Math.random() * 10) | 0)]);
      sheet();
      break;
    case "random":
      rows = rows.map((a) =>
        mode === 1 && a.length ? a : [1 + ((Math.random() * 10) | 0)],
      );
      sheet();
      break;
    case "mark": {
      let a = rows[i] || [];
      rows[i] = a.includes(j)
        ? a.filter((n) => n !== j)
        : mode && t !== 8
          ? [...a, j]
          : [j];
      sheet();
      break;
    }
    case "clear":
      reset();
      sheet();
      break;
    case "buy": {
      let ks = keys(),
        cost = ks.length * unit * 100;
      if (!cost || G.money < cost || (t === 8 && G.i)) return;
      G.money -= cost;
      (t === 8 ? G.top : G.bets).push({ keys: ks, unit, t });
      save();
      reset();
      paddock();
      toast("購入完了　" + yen(cost));
      break;
    }
    case "slip": {
      let a = [...G.bets, ...G.top][i];
      detail(a.t, a.keys);
      break;
    }
    case "detail":
      detail(t, keys());
      break;
    case "odds": {
      let z = t === 8 ? 0 : t;
      detail(
        z,
        combos(
          z,
          A(count[z], () => A(z === 2 ? 8 : 10, (j) => j + 1)),
        ),
      );
      break;
    }
    case "showCar":
      showFleet(i);
      break;
    case "backCars":
      gallery?.close();
      break;
    case "prevCar":
      gallery?.cycle(-1);
      break;
    case "nextCar":
      gallery?.cycle(1);
      break;
    case "carView":
      gallery?.preset(i);
      break;
    case "go":
      start();
      break;
    case "follow":
      selected = selected === i ? 0 : i;
      break;
    case "speed":
      speed = i;
      document
        .querySelectorAll('[data-act^="speed"]')
        .forEach((el) => el.classList.toggle("on", el === b));
      break;
    case "skip":
      finish();
      break;
    case "restart":
      fresh();
      t = mode = 0;
      reset();
      paddock();
      break;
    case "next":
      scrollTo(0, 0);
      G.r++;
      G.bets = [];
      G.result = null;
      if (++G.i === 5) block();
      save();
      t = mode = 0;
      reset();
      paddock();
      break;
    case "share":
      share();
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText(dlg.dataset.s);
        b.textContent = "コピー完了";
      } catch {
        modal(
          '<textarea readonly rows="6" style="width:100%">' +
            dlg.dataset.s +
            "</textarea>",
        );
        dlg.querySelector("textarea").select();
      }
      break;
  }
});
reset();
home();
