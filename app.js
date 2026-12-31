import {TAKAO,season,seasonOverride,pickSeason,springProgram,springJob,landmarks,mountPlace} from "./takao.js";
import { bayStills } from "./bay-roll.js";
import { bookTimes, sprayLens } from "./air-finale.js";
import { flightState, shotBlocked, specialJob } from "./air-race.js";
import { installFlight, flightHud, announce, takaoRules, rules as airRules } from "./air-hud.js";
import { circuitFor, circuitLine, circuitPlace } from "./bay-courses.js";
import {
  RINKAI,
  eventProgram, eventCourse, isGrandPrix as grade, itinerary, locationName
} from "./rinkai.js";
import { horseActive, horseOverride, setHorseOverride } from "./horses.js";
import { isJackpot, playPayout } from "./payout.js";
import { titleSettings } from "./admin.js";
import {
  assign,
  depart,
  archive,
  offer,
  advanceOffer,
  rescuePrompts,
  tourShot,
  interference,
} from "./last.js";
import { spectacle } from "./spectacle.js";
import {
  chaosLines,
  nextChaos,
  riotStarted,
  disabledUntil,
  hitPlayer,
  restartText,
  chaosVoiceRate,
} from "./chaos.js";
import { playCollapseMessages, scrambleRestart } from "./collapse.js";
import { collectionKey, readCollection, playEndCard } from "./ending.js";
import { playCredits } from "./credits.js";
import {
  countAttack,
  revealLine,
  remainingLabel,
  memories,
  advance,
  finale,
  impactAt,
  newCut,
  resetRecords,
  playEpilogue,
  smooth,
  photograph,
  resultPoster,
  makeShareImage,
  verdict,
} from "./ending.js";
import { loadDrivers } from "./stunt.js";
import {
  dispatch,
  quote,
  bill,
  contractUI,
  aimUI,
  attention,
  secretVisit,
  prompts,
} from "./contract.js";
import {
  A,
  lastSpeedKmh,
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
  testGrid,
  validTestOrder,
  animationState,
  length,
  stops,
  inside,
} from "./engine.js";
import { world } from "./world.js";
import { raceCalls } from "./broadcast.js";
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
// The admin race uses a copy, never the durable game. No test state is saved.
let orderTest = null, originalGame = null;
const currentTestOrder = () => orderTest?.[G.i] ?? null;
const testBadge = () => orderTest ? '<div class="testBadge">動作確認専用 ／ '+(G.i+1)+'/5戦　記録・資金は保存されません</div>' : "";
function startOrderTest(orders) {
  if (!onTitle() || !Array.isArray(orders) || orders.length !== 5 ||
      !orders.every(validTestOrder) || orderTest) return;
  originalGame = G;
  G = JSON.parse(JSON.stringify(G));
  // Test the whole current TOP5 program, even when the live save is mid-block.
  G.r -= G.i;
  G.i = 0;
  G.money = 10_000_000;
  G.result = null;
  G.bets = [];
  G.top = [];
  G.winners = [];
  for (let i=0; i<5; i++) {
    const roster = G.list[i].trains;
    const stops = roster.find(x => x.n === orders[i][0]).stop;
    for (const x of roster) x.stop = [...stops];
  }
  orderTest = orders.map(order => [...order]);
  t = mode = 0;
  reset();
  paddock();
}
function endOrderTest() {
  if (!orderTest) return;
  G = originalGame;
  originalGame = orderTest = null;
  t = mode = 0;
  reset();
  home();
}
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
// A previously open game must not resurrect records erased in another tab.
let erasedElsewhere = false;
window.addEventListener("storage", (e) => {
  if (e.key === "keiden3" && e.newValue === null) {
    erasedElsewhere = true;
    admin.lock();
  }
});
function save() {
  if (!G || erasedElsewhere || orderTest) return;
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
  '<span class="brand"><svg viewBox="0 0 50 34" fill="#ff303b"><path d="M0 2h22L10 32H1L10 10H0zM25 2h12L24 15 36 32H22l-8-13zM39 2h11L33 17l-4-5z"/></svg>KEIDEN</span>';
let menuScene = null, brokenMusic = false, bgm = true;
const musicKey = "keiden.menuMusic";
let classicMusic = false;
try {
  classicMusic = localStorage.getItem(musicKey) === "classic";
} catch {}
function setMenu(scene, broken = false) {
  menuScene = scene;
  brokenMusic = broken;
  audio?.menu.select(bgm ? scene : null, broken, classicMusic);
}
function musicSettings() {
  if (!menuScene) return "";
  return `<section class="musicSettings" aria-label="メニューBGM">
    <h3>メニューBGM</h3>
    <div><button data-act="soundtrack 0" aria-pressed="${!classicMusic}">新音源</button>
    <button data-act="soundtrack 1" aria-pressed="${classicMusic}">従来曲</button></div>
    <small aria-live="polite">${musicTitles()}</small>
  </section>`;
}
function musicTitles() {
  return classicMusic
    ? "Night Runner ／ Odds in Blue"
    : "Night Platform ／ Departure Board";
}
function musicButton() {
  if (!menuScene) return "";
  const playing = !!audio && bgm && !muted;
  const label = muted ? "全体ミュート中" : playing ? "BGMを止める" : "BGMを再生";
  return `<button data-act="music" class="musicSwitch" aria-label="${label}" title="${label}" aria-pressed="${playing}" ${muted ? "disabled" : ""}>
    <i aria-hidden="true">${playing ? "<b></b><b></b><b></b><b></b>" : "▶"}</i><strong>BGM</strong></button>`;
}
function tools() {
  return (
    '<div class="tools flex">' + musicButton() +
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
const distort = interference();
const storage = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};
// Keep each completed result tied to the route it ran, across midnight and reloads.
function cardAt(i) {
  const done = i < G.i || (i === G.i && !!G.result);
  const base = G.list[i];
  // Pre-series saves marked the sprint with a boolean, even on non-G1 races.
  const recorded = base.bayCourse ?? (base.ranRinkai ? RINKAI : null);
  const race=G.r-G.i+i;
  if(done ? base.ranSpring : season()==="spring") return springProgram(base,race);
  const scheduled = season()==="bay" ? eventCourse(G.r - G.i + i) : null;
  return eventProgram(base, done ? recorded : scheduled);
}
function eventHeadline() {
  if(season()==="spring") return P.c===TAKAO?"新春 GⅠ　／　高尾周回":"新春特別開催　／　1.1 — 1.3";
  if (P.c === RINKAI && season()==="bay") return "12.31　" + (grade(G.r) ? "G1" : "特別競走") + "　／　臨海副都心";
  if (circuitFor(P.c)&&season()==="bay") return "12.31　湾岸シリーズ　／　" + courses[P.c];
  return "ギャンブルモード　／　鉄道レース";
}
function refreshEventTitle() {
  if (!onTitle()) return;
  const el=app.querySelector(".home");
  el.classList.toggle("spring",season()==="spring");
  if(el.dataset.season===season())return;
  el.dataset.season=season();
  P = cardAt(G.i);
  app.querySelector(".home .eyebrow").textContent = eventHeadline();
  $("titleCourse").textContent = courses[P.c];
}
const onTitle = () =>
  !live && !job && !!app.querySelector(".home:not(.seized)");
const admin = titleSettings({
  dlg,
  btn,
  storage,
  onTitle,
  toast,
  back: help,
  startLast: () => openJob(true),
  horseOverride,
  seasonOverride,
  setSeasonOverride: (v) => {
    pickSeason(v);
    refreshEventTitle();
  },
  testTrains: (force = seasonOverride()) => G.list.map((program,i) => ({
    race: G.r-G.i+i,
    course: courses[season(Date.now(),force)==="bay" ? eventCourse(G.r-G.i+i) : season(Date.now(),force)==="spring"&&grade(G.r-G.i+i)?TAKAO:program.c],
    trains: program.trains.map(x => ({n:x.n, name:names[x.id]}))
  })),
  startOrderTest,
  previewPayout: () => playPayout(12_345_678, {preview:true, audio}),
  setHorseOverride: (v) => {
    setHorseOverride(v);
    refreshHorseTitle();
  },
});
function help() {
  const record = onTitle() ? readCollection(storage()) : null;
  modal(
    "<h2>競電の遊び方</h2>" +
      musicSettings() +
      (record ? admin.markup(record) : "") +
      "<p><b>新春特別開催　2027年1月1〜3日（日本時間）</b><br>通常戦は晴れ着の観客が迎える沿線。5戦ごとのG1は、高架のKO高尾を発着する5,200mの高尾周回。先頭が山頂を通ると初日の出。ラストチャンスは高尾上空のヘリ戦。</p>" +
      "<p><b>12月31日限定　湾岸シリーズ</b><br>2026年12月31日（日本時間）のギャンブルモードは5戦ごとに繰り返し。お台場、勝どき・晴海、豊洲、有明を順に2周ずつ走り、毎周1駅に停車する。</p>" +
      "<p><b>G1限定　臨海副都心</b><br>5・10・15R…は新橋SL広場前から東京ビッグサイト東4・5・6ホールまで片道4,600 m。橋上は単線、途中3駅のうち1駅に停車。東館信号場を抜けて10線のゴールへ。</p>" +
      "<p>通常は5レースごとにG1を開催。ファンファーレの後、3・2・1で発車。10編成が抽選で2列並走・前後5段に並び、2周を走る。駅間は2線。駅では4線に分かれ、毎周1駅で外側の待避線に停車。出走表の予想印は◎本命、○対抗、▲単穴、△連下。車番を選び、100円単位で購入。買わずに観戦もできる。</p><p>枠連は7・8番が橙枠、9・10番が桃枠。ボックスは選んだ全組合せ、フォーメーションは列ごとの組合せを購入する。オッズは投票で変動。</p><p>TOP5は5レース連続の優勝予想。発売は1・6・11R…。レース中は順位をタップで追従、もう一度で解除。視点メニューか数字キー1〜7で切替。7は決勝線の観客席。画面をドラッグして見回し、右上のボタンで向きを戻す。電券欄の◆は現在の順位で的中圏内の買い目。TOP5はここまでの優勝と現在の先頭で判定。欄の見出しで開閉できる。</p><small>すべて架空のゲーム内資金。換金不可。購入時・精算時にこのブラウザへ保存。実況音声は事前収録。音声制作　VOICEVOX Nemo（男声3）。</small>" +
      (record ? archive(record, true) : ""),
  );
  dlg.scrollTop = 0;
}
function refreshHorseTitle() {
  // Refresh an idle betting screen at midnight, keeping the card, marks and wallet.
  if(!live && !initializing && !job && !G?.result && !dlg.open && $("sheet")) {
    const next=cardAt(G.i);
    if(P.c!==next.c||!!P.spring!==!!next.spring) paddock();
  }
  refreshEventTitle();
  app
    .querySelector(".home:not(.seized)")
    ?.classList.toggle("horse-title", horseActive());
}
setInterval(refreshHorseTitle, 1000);
function home() {
  if (orderTest) return endOrderTest();
  setMenu("title", !!G.assignment?.last);
  if (G.assignment?.last) {
    job = null;
    mission = null;
    app.innerHTML =
      '<div class="home seized' + (season()==="spring"?" spring":"") + '"><div class="hero"><h1>競電</h1><div class="word corrupt">KEIDEN</div>' +
      btn("ラスト", "returnLast", "lastButton") +
      "</div></div>";
    distort(true);
    return;
  }
  distort(false);
  collapseShare = false;
  lossImage = null;
  lossText = "";
  job = null;
  mission = null;
  P = cardAt(G.i);
  app.innerHTML = `<div class="home${season()==="spring"?" spring":""}${horseActive() ? " horse-title" : ""}"><header>${brand}${tools()}</header><div class="hero"><div class="newYearSeal"><i>迎春</i><span>二〇二七</span></div><h1>競電</h1><div class="word">KEIDEN</div><div class="eyebrow">${eventHeadline()}</div>${btn("<span>" + "電券を買う" + ico('<path d="m5 5 7 7-7 7m8-14 7 7-7 7" stroke-width="3"/>') + "</span>", "open", "start")}${gate()}</div><footer><div class="flex"><i class="dot"></i><small>${G.result ? "RESULT" : "NEXT RACE"}</small><span class="race">${G.r}R</span><i class="divider"></i><span id="titleCourse">${courses[P.c]}</span></div><div class="flex"><small>BALANCE</small>所持金 <span class="race">${yen(G.money)}</span></div></footer></div>`;
}
dlg.addEventListener("close", () => {
  if (!live && !dlg.open && $("voiceCredit")) audio?.stopCommentary();
});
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
function loopCard(route) {
  const line = circuitLine(route);
  const points = A(128,i=>line(route.length*i/128));
  const x0 = Math.min(...points.map(v=>v.x)), x1 = Math.max(...points.map(v=>v.x));
  const z1 = Math.max(...points.map(v=>v.z));
  const project = v => [9+(v.x-x0)*142/(x1-x0), 12+v.z*53/z1].map(n=>n.toFixed(1));
  const path = points.map(v=>project(v).join(",")).join(" ");
  const dots = join([0, ...stops], (u,i)=>{
    const [x,y] = project(line(route.length*u));
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(i?4:6)+'" fill="'+(i?"white":"#ffc343")+'" stroke="#0c1d30" stroke-width="2.5"/>';
  });
  return '<section class="circuitCard" style="--route:'+route.accent+'">' +
    '<svg viewBox="0 0 160 78" aria-hidden="true"><polygon points="'+path+'" fill="none" stroke="currentColor" stroke-width="3.5"/>'+dots+'</svg>' +
    '<div><small>FINISH　／　'+route.slug+'</small><strong>'+route.goal+'</strong>' +
    '<ol>'+join(route.stations, s=>'<li>'+s+'</li>')+'</ol></div></section>';
}
function routeStrip() {
  if(P.c===TAKAO) return '<ol class="mountRoute" aria-label="高尾周回の経路">'+landmarks.map(([,name,area])=>'<li><small>'+area+'</small><b>'+name+'</b></li>').join("")+'</ol>';
  if (circuitFor(P.c)) return loopCard(circuitFor(P.c));
  return '<ol class="bayLine" aria-label="臨海副都心の経路">' +
    join(itinerary, ([,name,kind]) =>
      '<li><small>'+kind+'</small><b>'+name+'</b></li>') + '</ol>';
}
function head() {
  const bay = P.c >= RINKAI && !P.spring;
  const trip = P.c===TAKAO?"5,200 m ／ 1周":P.c === RINKAI ? "片道 " + length(P.c).toLocaleString("ja-JP") + " m" :
    (length(P.c) * 2).toLocaleString("ja-JP") + " m ／ 2周";
  return `<header><button class="homeLink" aria-label="タイトルへ戻る" data-act="home">${brand}</button><div class="flex"><span class="cash">${yen(G.money)}</span>${tools()}</div></header>${stored ? "" : "保存が無効。ブラウザの設定を確認してくれ。"}<main><div class="banner between${P.spring?' springBanner':bay ? ' bayBanner' : ''}"><div>${P.spring?'<strong class="bayDate">迎春 2027　／　新春特別開催</strong>':bay ? '<strong class="bayDate">12.31　湾岸シリーズ　'+ (G.i+1) +'/5</strong>' : ''}<h2>第 ${G.r} R　${grade(G.r) ? "G1　" : ""}${courses[P.c]}</h2>${weather[P.w]}　線路 ${track[P.w]}　${trip}　10編成</div>${G.result ? "" : btn(G.bets.length || G.top.length ? "発車する ▸" : "観戦する ▸", "go", "primary")}</div>${(bay||P.c===TAKAO) && !G.result ? routeStrip() : ""}`;
}
function num(n, fr = false) {
  let f = fr ? n : frame(n);
  return `<span class="num" style="--bg:${frames[f - 1]};--fg:${[1, 5, 8].includes(f) ? "#111" : "white"}">${n}</span>`;
}
function paddock() {
  setMenu("paddock");
  P = cardAt(G.i);
  M = market(G);
  rankPopularity(P, M);
  const rescue = !orderTest && offer(G);
  save();
  app.innerHTML =
    head() + testBadge() +
    `<div class="grid"><div><section class="panel"><div class="pad between"><strong>出走表</strong><small class="hide">編成をタップで詳細</small>${btn("3D 車両展示", "showCar 0")}</div><div class="scroll"><table><tr><th>印</th><th>車番</th><th class="left">編成名</th><th>単勝</th><th>人気</th><th>調子</th><th>前走</th><th>発車列</th><th>${P.laps === 1 ? "指定停車駅" : "停車駅 ① ／ ②"}</th></tr>${join(P.trains, (x) => `<tr data-act="info ${x.n}" style="cursor:pointer"><td class="gold">${"◎○▲△"[x.mark - 1] || ""}</td><td>${num(x.n)}</td><td class="left"><button class="voiceDetails" aria-haspopup="dialog">${names[x.id]}</button></td><td class="${x.pop < 4 ? "gold" : ""}">${odds(G, M, 0, x.n).toFixed(1)}</td><td>${x.pop}</td><td>${x.form}</td><td>${x.prev}着</td><td>${testGrid(P, currentTestOrder(), x.n).row + 1}列</td><td><small>${x.stop.map((i) => stations[P.c][i]).join(" ／ ")}</small></td></tr>`)}</table></div></section><div class="actions">${btn("全オッズ", "odds")}${btn("TOP5 番組", "program")}${btn("タイトル", "home")}</div></div><section class="panel pad"><div class="between markHead"><h3>電券マークシート</h3>${rescue ? btn("一発逆転", "rescue", "rescue") : ""}</div><div id="sheet"></div><div id="bought"></div></section></div></main>`;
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
        (orderTest ? '<p class="testTop5Note">動作確認：TOP5的中時の合計払戻は最低1,000万円（保存なし）。</p>' : "") +
        (G.i
          ? "発売終了。次回は第" + (G.r + 5 - G.i) + "Rから。"
          : "5レースすべての1着を予想")
      : "") +
    (top && G.i
      ? ""
      : `<div class="tabs">${join(top ? ["完全セレクト", "一部セレクト", "ランダム"] : count[t] > 1 ? ["通常", "ボックス", "フォーメーション"] : [], (s, i) => btn(s, "mode " + i, mode === i ? "on" : ""))}</div>
 <small>${["1着", "3着以内", "1・2着の枠順不同", "1・2着 順不同", "3着以内の2編成", "1・2着 順番通り", "上位3編成 順不同", "上位3編成 順番通り", "各レースの車番"][t]}　控除 ${cut[t]}%</small>
 ${A(n, (j) => `<div style="margin-top:8px">${top ? G.r + j + "R　" + courses[cardAt(j).c] : mode === 1 ? "複数選択" : t === 2 ? "枠 " + (j + 1) : [5, 7].includes(t) ? j + 1 + "着" : j + 1 + "編成目"}</div><div class="nums">${A(t === 2 ? 8 : 10, (i) => btn(num(i + 1, t === 2), "mark " + j + " " + (i + 1), rows[j]?.includes(i + 1) ? "on" : "")).join("")}</div>`).join("")}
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
  if (!live || onTour || mission?.cut || !e.isPrimary || e.button !== 0) return;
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
  if (!live || mission?.cut || drag?.id !== e.pointerId) return;
  const scale =
    Math.PI /
    Math.min(innerWidth, innerHeight) /
    (mission?.aim ? mission.zoom * 1.8 : 1);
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
  setMenu(null);
  let { order, pays, paid } = G.result;
  app.innerHTML =
    head() +
    testBadge() + report() +
    `<div class="grid"><section class="panel pad"><h2 class="gold">優勝　${num(order[0].n)} ${names[order[0].id]}</h2><table>${join(order, (x, i) => `<tr><td>${i + 1}着</td><td>${num(x.n)}</td><td class="left">${names[x.id]}</td><td>${x.end.toFixed(2)}秒</td><td>${x.pop}人気</td></tr>`)}</table><div class="actions">${orderTest ? "" : btn("結果をシェア", "share")}${btn("タイトル", "home")}</div></section><section class="panel pad"><h2>払戻　<span class="gold">${yen(paid)}</span></h2><small>100円あたりの配当 ／ 的中した口数</small>${join(pays, (list, i) => join(list, (x) => `<div class="between slip ${x.units ? "gold" : ""}"><b>${tickets[i]}</b>${x.k}<span>${x.votes ? yen(x.price) : "的中なし"} ${x.units ? "× " + x.units : ""}</span></div>`))}<p>TOP5　${G.winners.join(" → ")}　繰越 ${yen(G.carry)}</p>${orderTest && G.i === 4 ? '<p class="testTop5Note">TOP5の的中時のみ、テスト専用の最低1,000万円保証を適用します。</p>' : ""}${orderTest ? (G.i < 4 ? btn("次のテストレースへ ▸", "next", "primary full") + btn("テストを中止", "home", "full") : btn("テストを終了（通常セーブに戻る）", "home", "primary full")) : G.money < 100 && !pending() ? "<h2>ゲームオーバー</h2>" + btn("新しい資金で再スタート", "restart", "primary full") : btn("次のレースへ ▸", "next", "primary full")}</section></div></main>`;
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
let job = null,
  mission = null,
  onTour = false,
  rescueStep = -1,
  secretStep = -1,
  initializing = false,
  epoch = 0;
let collapseShare = false;
let lossText = "",
  lossImage = null;
const act = (name) => document.querySelector('[data-act="' + name + '"]');
function gate() {
  let rare;
  try {
    rare = secretVisit(localStorage);
  } catch {
    rare = Math.random() < 0.2;
  }
  if (!rare) return "";
  return (
    '<div class="secret"><label><input id="adult" type="checkbox">あなたは20歳以上ですか</label>' +
    btn("？？？", "mystery", "rattle", true) +
    "</div>"
  );
}
function reversal(step) {
  rescueStep = step;
  dlg.innerHTML = `<section class="gate reversal ${step === 4 ? "lastWarning" : ""}"><small>一発逆転　／　${step + 1} / 5</small><h2>${rescuePrompts[step]}</h2>
   ${step === 0 ? "<p>20歳以上向けの架空のゲーム。流血・ホラー・強い光や揺れ、プレイ記録の消去を含みます。</p>" : ""}
   <div class="actions">${btn("いいえ", "decline")}${btn("はい", "acceptRescue " + step, "primary")}</div></section>`;
  dlg.scrollTop = 0;
  if (!dlg.open) dlg.showModal();
  if (step === 4) audio?.strike(4);
}
function challenge(step) {
  secretStep = step;
  if (step === 5) {
    dlg.innerHTML = `<section class="dispatch" aria-labelledby="dispatchHead">
       <div class="dispatchTop"><b>KEIDEN</b><span>暗殺モード</span></div>
       <div class="dispatchBody">
         <div class="dispatchStamp" aria-hidden="true">極秘</div>
         <h2 id="dispatchHead">依頼受信</h2>
         <p>${prompts[5]}</p>
         <div class="fatal"><b>♥</b><span>アイドル編成に命中すると、両モードの所持金とレース記録が消えます。</span></div>
         ${btn("依頼を受ける", "agree 5", "full primary")}
       </div>
     </section>`;
    audio?.dispatch();
  } else {
    dlg.innerHTML = `<section class="gate ${step === 4 ? "lastWarning" : ""}"><small>${step + 1} / 5</small><h2>${prompts[step]}</h2>${step === 0 ? "<p>流血・ホラー・画面の揺れを含む架空のゲームです。</p>" : ""}<div class="actions">${btn("いいえ", "decline")}${btn("はい", "agree " + step, "primary")}</div></section>`;
    if (step === 4) audio?.strike(4);
  }
  dlg.scrollTop = 0;
  if (!dlg.open) dlg.showModal();
}
function openJob(forceLast = false) {
  window.scrollTo(0, 0);
  const rawJob=assign(G,storage(),Math.floor(Math.random()*0xffffffff),forceLast);
  job = season()==="spring"?springJob(rawJob):specialJob(rawJob,season()==="bay");
  setMenu("paddock", !!job.last);
  distort(!!job.last);
  save();
  P = job.p;
  app.innerHTML =
    "<header>" +
    brand +
    '<div class="flex"><b>' +
    yen(G.money) +
    "</b>" +
    tools() +
    '</div></header><main class="assignment"><div class="banner between"><div><small>依頼者の投票</small><h2>' +
    job.r +
    "R　" +
    courses[P.c] +
    (P.air && !P.spring ? ' <span class="lastGrade">G1 ／ 20往復</span>' : job.last
      ? ' <span class="lastGrade">G1 ／ 20周</span>'
      : grade(job.r)
        ? "　G1"
        : "") +
    "</h2></div>" +
    btn("発車する ▸", "go", "primary") +
    "</div>" +
    (P.c===TAKAO?routeStrip():"")+contractUI(job, yen, num, btn) +
    '<div class="actions">' +
    btn("タイトル", "home") +
    "</div></main>";
  if (job.last) {
    app.insertAdjacentHTML(
      "beforeend",
      '<div class="omen"><strong>LAST CHANS<span>( ◠‿◠ )</span></strong></div>',
    );
    const omen = app.querySelector(".omen");
    omen.addEventListener("animationend", () => omen.remove(), { once: true });
    audio?.dispatch();
  }
  if (job.charged) toast("賠償済みのため依頼の編成は脱落");
}
function escaped() {
  // A finish by the express is not a financial settlement of the special stake.
  audio?.stop();
  release();
  S = null;
  if (job.resume) G.assignment = job.resume;
  else {
    G.missionR = job.r + 1;
    delete G.assignment;
  }
  save();
  openJob();
  toast("♥ ゴールイン　取得済みメッセージは保持されました");
}
function missionResults(order, natural) {
  setMenu(null);
  lossImage = null;
  const won = order[0]?.n === job.client;
  const delta = bill(G, job, won),
    change = won ? delta : -quote(job).fine;
  G.missionR = job.r + 1;
  delete G.assignment;
  save();
  if (G.money === 0 && !won) return lose("client");
  lossText =
    "競電 暗殺モード 第" +
    job.r +
    "R " +
    (won ? "依頼成功" : "依頼失敗") +
    "　" +
    (won ? "報酬 " : "賠償 ") +
    yen(Math.abs(change));
  const entries = [...order, ...S.cars.filter((x) => x.out)];
  const description = won
    ? "的中報酬 ＋" + yen(change)
    : "賠償 −" + yen(-change) + (delta === 0 ? "（精算済み）" : "");
  release();
  audio?.end(0, natural);
  app.innerHTML = `<header>${brand}<div class="flex">${yen(G.money)}${tools()}</div></header><main class="assignment"><section class="panel pad"><small>暗殺モード ／ 第${job.r}R</small><h2 class="${won ? "gold" : "scarlet"}">${won ? "依頼成功" : "依頼失敗"}　${description}</h2><p>依頼者の電券　単勝 ${num(job.client)} ${yen(job.stake)}　払戻 ${yen(won ? job.dividend : 0)}</p>
 <table>${join(entries, (x, i) => `<tr><td>${x.out ? "脱落" : i + 1 + "着"}</td><td>${num(x.n)}</td><td class="left">${names[x.id]}</td><td>${x.out ? "—" : x.end.toFixed(2) + "秒"}</td></tr>`)}</table>
 <div class="actions">${btn("タイトル", "home")}${btn("共有", "darkshare")}${btn("次のレースへ ▸", "brief", "primary")}</div></section></main>`;
}
function darkShare() {
  const terminus = lossImage?.name.startsWith("KEIDEN-terminus-");
  const text = collapseShare ? restartText : lossText + " #競電",
    url = encodeURIComponent(
      text + " https://toyosato-jack.github.io/Keiden-Astra/",
    );
  dlg.dataset.s = text;
  modal(
    (collapseShare
      ? '<section class="collapseShare"><p class="restartGlitch" aria-label="最初からやり直しです。"></p></section>' +
        (lossImage
          ? '<div class="actions collapseShareActions">' +
            (lossImage.file
              ? btn("画像付きで共有", "sendImage", "primary")
              : "") +
            '<a download="' +
            lossImage.name +
            '" href="' +
            lossImage.src +
            '">地球破壊画像を保存</a></div><small id="shareTip">投稿に地球破壊画像を添付できます。下のX・LINEボタンはテキスト共有です。</small>'
          : "")
      : lossImage
        ? '<section class="shareCard"><h2>' +
          (terminus ? "終点を共有" : "ゲームオーバーを共有") +
          '</h2><img class="preview" alt="' +
          (terminus
            ? (lossImage.newYear?"Happy New Year 2027　振袖の運転士":"終点　六翼の運転士と虹色の立体文字")
            : lossImage.name.includes("idol")
              ? "ポーズ2　" + verdict
              : "GAME OVER") +
          '" src="' +
          lossImage.src +
          '"><div class="actions">' +
          (lossImage.file
            ? btn("画像付きで共有", "sendImage", "primary")
            : "") +
          '<a download="' +
          lossImage.name +
          '" href="' +
          lossImage.src +
          '">画像保存</a></div><small id="shareTip">下のX・LINEボタンはテキスト用です。画像は保存して投稿時に添付できます。</small></section>'
        : "<h2>共有</h2>") +
      (collapseShare ? "" : "<p>" + text + "</p>") +
      '<div class="actions"><a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' +
      url +
      '">X</a><a target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=https%3A%2F%2Ftoyosato-jack.github.io%2FKeiden-Astra%2F&text=' +
      encodeURIComponent(text) +
      '">LINE</a>' +
      btn("コピー", "copy") +
      "</div>",
  );
  if (collapseShare) scrambleRestart(dlg.querySelector(".restartGlitch"));
}
function missionHud() {
  const hud = app.firstChild;
  hud.classList.add("nightOps");
  $("cam").selectedIndex = 6;
  hud.insertAdjacentHTML("beforeend", aimUI(job, btn, num));
  if(mission.flight) installFlight(hud,mission.flight);
  for (const a of ["aim", "cover"]) act(a).disabled = false;
}
function controls() {
  const m = mission;
  if (!m || m.cut) return;
  act("aim").disabled = m.hidden;
  act("aim").textContent = m.aim ? "下ろす" : "構える";
  act("cover").textContent = m.flight ? "回避" : m.hidden ? "出る" : "隠れる";
  const wait = disabledUntil(m, performance.now());
  act("fire").disabled = !m.aim || m.hidden || !m.started || wait > 0;
  act("fire").textContent =
    wait > 0 ? "発射不能 " + (wait / 1000).toFixed(1) + "秒" : "発射 ∞";
  $("sight").className = m.hidden ? "covered" : m.aim ? "armed" : "";
  $("range").textContent = "×" + m.zoom + "　∞";
  act("aim").classList.toggle("on", m.aim);
  act("cover").classList.toggle("on", m.hidden);
}
function updateRisk(dt) {
  const m = mission;
  if (!m || m.cut) return;
  const sight = W.stage.pick();
  const readout = sight?.horse
    ? "競走馬　攻撃無効"
    : sight?.person
      ? "暴走観客　照準内"
      : sight
        ? sight.n +
          "番　" +
          names[S.cars[sight.n - 1].id] +
          (sight.n === job.idol ? " ♥" : sight.n === job.client ? " 依頼" : "")
        : "照準内に車両なし";
  if ($("readout").textContent !== readout) $("readout").textContent = readout;
  $("readout").className = sight ? "locked" : "";
  if (!m.started || m.flight) return;
  if (m.last && (m.stunnedUntil || m.wasStunned)) {
    const wait = disabledUntil(m, performance.now());
    if (wait || m.wasStunned) controls();
    m.wasStunned = wait > 0;
  }
  m.level = job.last ? 0 : attention(m.level, m.aim, m.hidden, dt);
  $("risk").textContent = Math.floor(m.level) + "%";
  $("riskfill").style.width = m.level + "%";
  if (m.level >= 100) lose("police");
}
function collapseStart(now,point) {
    if(mission.cut)return;
    mission.cut = newCut("collapse", now);
    if(mission.flight){
      mission.cut.point=point?.clone();
      mission.cut.directing=true;
      mission.flight.cleanup?.();
    }
    lossImage = null;
    collapseShare = true;
    audio?.stop();
    distort(false);
    app.innerHTML = mission.flight ? '<div class="wipeAir"></div>' : "";
    try {
      resetRecords(localStorage);
      localStorage.removeItem(collectionKey);
    } catch {
      stored = false;
    }
    G = null;
}
function shoot() {
  const m = mission,
    now = performance.now();
  if (
    !live ||
    !m?.started ||
    m.hidden ||
    !m.aim ||
    m.cut ||
    now < m.next ||
    disabledUntil(m, now)
  )
    return;
  m.next = now + 325;
  const hit = W.stage.pick();
  if(m.flight && shotBlocked(m.flight,hit && S.cars[hit.n-1])){
    if(m.flight.protect<=0){
      m.flight.protect=2.95;
      announce(m.flight,1,audio);
    }
    return;
  }
  audio?.boom();
  $("blast").animate(
    [
      { opacity: 0.84, transform: "scale(.7)" },
      { opacity: 0, transform: "scale(1.2)" },
    ],
    { duration: 240 },
  );
  if (!hit) return;
  if (hit.horse) {
    W.stage.explode(hit.point);
    toast("競走馬には攻撃が効かない！");
    return;
  }
  if (hit.person) {
    W.stage.fling(hit.person, now);
    toast("暴走観客を吹き飛ばした");
    return;
  }
  const x = S.cars[hit.n - 1];
  if (x.end || x.out) return;
  W.stage.explode(hit.point);
  if (job.last && hit.n === job.client) {
    collapseStart(now,hit.point);
    return;
  }
  if (job.last && hit.n !== job.idol) W.stage.launch(hit.n, now);
  if (hit.n === job.idol) {
    lose("idol");
    return;
  }
  x.out = true;
  x.vv = 0;
  x.state = "脱落";
  if (selected === hit.n) selected = 0;
  if (hit.n === job.client) {
    let cost = -bill(G, job, false);
    if(G.assignment)G.assignment.charged=job.charged;
    save();
    if (G.money <= 0) return lose("client");
    toast("依頼車に命中　−" + yen(cost));
  } else toast(hit.n + "番　" + names[x.id] + " 脱落");
}
function release() {
  admin.lock();
  document.querySelectorAll(".note").forEach((item) => item.remove());
  live = false;
  onTour = false;
  epoch++;
  mission?.flight?.cleanup?.();
  mission = null;
  W?.dispose();
  W = null;
  canvas.style.display = "none";
  canvas.className = "";
  window.scrollTo(0, 0);
}
function lose(type) {
  if (!mission || mission.cut) return;
  const idol = type === "idol";
  const cut = (mission.cut = newCut(type, performance.now()));
  cut.last = !!job.last;
  mission.flight?.cleanup?.();
  cut.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".note").forEach((item) => item.remove());
  lossImage = null;
  if (idol) {
    // The penalty takes effect at impact, including when the film is interrupted by reload.
    G = null;
    P = null;
    M = null;
    try {
      if (!cut.last) resetRecords(localStorage);
      countAttack(cut, localStorage);
    } catch {
      stored = false;
    }
  } else {
    delete G.assignment;
    G.missionR = job.r + 1;
    save();
  }
  audio?.stop();
  audio?.boom();
  const cause = idol
    ? "うらむぞおりゃ！"
    : type === "client"
      ? "依頼者に射殺された"
      : "警察に射殺された";
  lossText = "競電 暗殺モード 第" + job.r + "R　" + cause;
  app.innerHTML =
    '<div id="horror" class="' +
    (idol ? "vengeance" : "dead " + type) +
    '"><div class="blood"></div><div class="fadeOut"></div>' +
    (idol ? "" : "<section><b>GAME OVER</b><p>" + cause + "</p></section>") +
    "</div>";
  if (idol) {
    if (!cut.collection) countAttack(cut, null);
    cut.reveal = () => {
      try {
        revealLine(cut, localStorage);
      } catch {
        stored = false;
        revealLine(cut, null);
      }
    };
    if (cut.last || cut.remaining === 0) {
      cut.song = audio?.prepareSong(!!mission.flight?.takao);
      cut.pictures = preparePictures();
    }
    cut.tracks = audio?.prepareEnding(cut.line);
    if (cut.last) {
      $("horror").classList.add("prism");
    }
    cut.tracks?.scream.then((buffer) => {
      if (mission?.cut !== cut) return;
      cut.scream = buffer;
      syncScream(cut);
    });
    return;
  }
  audio?.fear();
  const race = job.r;
  const poster = resultPoster(type, race, quote(job).fine);
  lossImage = makeShareImage(poster, type, race);
  setTimeout(() => {
    if (mission?.cut !== cut) return;
    release();
    app.innerHTML =
      '<main class="lossScreen"><div class="poster"></div><div class="actions">' +
      btn("タイトル", "home") +
      btn("共有", "darkshare", "primary") +
      "</div></main>";
    poster.setAttribute("role", "img");
    poster.setAttribute("aria-label", "GAME OVER　" + cause);
    document.querySelector(".poster").append(poster);
  }, 3450);
}
function syncScream(cut) {
  cut.stopScream?.();
  cut.stopScream = null;
  if (
    document.hidden ||
    !cut.scream ||
    cut.t < finale.blast ||
    cut.t >= finale.contacts[0]
  )
    return;
  cut.stopScream = audio.playClip(
    cut.scream,
    cut.t - finale.blast,
    finale.contacts[0] - cut.t,
  );
}
document.addEventListener("visibilitychange", () => {
  const cut = mission?.cut;
  if (cut?.type !== "idol") return;
  cut.previous = null;
  syncScream(cut);
});
function preparePictures() {
  return [
    "IMG_5482.jpeg",
    "IMG_5484.jpeg",
    "IMG_5485.jpeg",
    mission?.flight?.takao ? "ny-angel.webp":"terminus-angel.jpeg",
  ].map((file) => {
    const image = new Image();
    image.src = "./" + file;
    return image;
  });
}
function collapse(cut, sceneState, acc) {
  const t = (performance.now() - cut.startedAt) / 1000;
  if(mission.flight){
    if(t>=10.2){void endWorld();return}
    if(t>=9.45)app.firstChild.style.opacity=smooth((t-9.45)/.74);
    sceneState.sample(acc/.05);
    W.draw(sceneState.cars[job.client-1],6,null,null);
    const wave=t<3.95?-1:Math.min(15,Math.floor((t-3.95)*3));
    if(cut.wave!==wave){
      cut.wave=wave;audio?.boom(wave<1?1:.52);
    }
    return true;
  }
  if (t >= 5) {
    void endWorld();
    return;
  }
  const wave = Math.floor(t * 3);
  if (wave !== cut.wave) {
    cut.wave = wave;
    W.stage.catastrophe(wave);
    audio?.boom(0.82);
  }
  sceneState.sample(acc / 0.05);
  W.draw(sceneState.cars[job.client - 1], 6, null, null);
  return true;
}
async function endWorld() {
  const race = job.r;
  release();
  S = job = P = M = null;
  const poster = await spectacle(app, audio, { collapse: true });
  try {
    lossImage = makeShareImage(poster, "collapse", race);
  } catch {
    lossImage = null;
  }
  await playCollapseMessages(app, audio);
  await playEndCard(app, audio, audio?.prepareEnding(null).score, {
    grade: "滅",
    lastLine: "さようなら・・・",
    scream: audio?.prepareCry(),
  });
  fresh();
  t = mode = 0;
  reset();
  lossText = restartText;
  app.innerHTML =
    '<section class="collapseResult"><p class="restartGlitch" aria-label="最初からやり直しです。"></p><div class="actions">' +
    btn("共有", "darkshare") +
    btn("タイトル", "home", "primary") +
    "</div></section>";
  scrambleRestart(app.querySelector(".restartGlitch"));
}
async function finishIdol(cut) {
  // Preserve the race variant through release(), including a midnight finish.
  const newYear=!!mission?.flight?.takao;
  const bay = mission?.flight ? bayStills(newYear) : null;
  const race = job.r;
  release();
  S = null;
  job = null;
  if (cut.last) {
    distort(false);
    try {
      resetRecords(localStorage);
    } catch {
      stored = false;
    }
    cut.reveal();
  } else await playEpilogue(app, audio, cut);
  if (cut.last || cut.remaining === 0) {
    const poster = await spectacle(app, audio, {
      pictures: cut.pictures,newYear,
      line: memories[cut.line],
      voice: cut.last ? await cut.tracks?.line : null,
      stillOnly: !cut.last,
    });
    try {
      lossImage = makeShareImage(poster, "terminus", race);
      if(newYear&&lossImage)lossImage.newYear=true;
    } catch {
      // A browser may block canvas export for files launched without a server.
      lossImage = null;
    }
    lossText += (newYear?"　Happy New Year 2027":"")+"　これが正規のエンディングです";
    await playCredits(app, audio, cut.song ?? audio?.prepareSong(newYear), bay);
    app.innerHTML =
      '<div class="terminus"><div>'+(newYear?'<h2 class="nyEnd">Happy New Year<br>2027</h2>':'<h2>終　点</h2>')+'<p>引き続きの賭博は、できません</p></div>' +
      btn("共有", "darkshare") +
      "</div>";
    return;
  }
  app.innerHTML =
    '<div class="television">' +
    ["5482", "5484", "5485"]
      .map((n) => '<img alt="" src="./IMG_' + n + '.jpeg">')
      .join("") +
    remainingLabel(cut.remaining) +
    btn("共有", "darkshare") +
    "</div>";
}
function idolScene(cut, sceneState, acc) {
  if (document.hidden) {
    cut.previous = null;
    return;
  }
  const t = advance(cut, performance.now(), mission.flight && !mission.flight.takao ? bookTimes : undefined);
  if (t >= finale.end) {
    void finishIdol(cut);
    return;
  }
  sceneState.sample(acc / 0.05);
  W.draw(sceneState.cars[mission.idol - 1], 6, null, look);
  if (t === finale.blast) {
    audio?.boom(0.48);
    syncScream(cut);
  }
  const contact = finale.contacts.indexOf(t);
  if (contact >= 0) {
    if (!contact) syncScream(cut);
    audio?.bounce(contact);
  }
  if (t >= finale.landing && t < finale.turn) {
    if (!cut.pictures && !lossImage && t >= finale.photo) {
      lossImage = makeShareImage(photograph(canvas, job.r), "idol", job.r);
    }
    if (t >= cut.pulse) {
      audio?.pulse();
      cut.pulse = t + 0.99 - 0.24 * ((t - finale.landing) / 20);
    }
  }
  if (t === finale.turn) audio?.fear();
  const { count, recoil } = impactAt(t);
  if (count > cut.impacts) {
    cut.impacts = count;
    audio?.strike(count);
    $("horror").dataset.hits = count;
    if (!cut.reduced)
      canvas.animate(
        [
          { transform: "scale(1.07) translate(0,0)" },
          { transform: "scale(1.07) translate(-2%,1.7%)" },
          { transform: "scale(1.07) translate(2%,-1%)" },
          { transform: "scale(1)" },
        ],
        { duration: 330 },
      );
  }
  if (mission.flight && !mission.flight.takao && t >= finale.rush) {
    const host = $("horror");
    cut.spray ??= sprayLens(host);
    cut.spray(t, cut.reduced);
    const index = bookTimes.indexOf(t);
    if (index >= 0 && index >= (cut.books ?? 0)) {
      cut.books = index + 1;
      host.dataset.books = cut.books;
      audio?.paperHit();
    }
  }
  if (count) {
    const strength =
      count * 0.174 + (cut.reduced ? 0 : Math.max(0, recoil) * 0.24);
    $("horror").style.setProperty("--wound", strength);
  }
  if (t >= finale.fade)
    $("horror").style.setProperty(
      "--black",
      smooth((t - finale.fade) / (finale.black - finale.fade)),
    );
}

async function prepareStart() {
  if (live || initializing) return;
  initializing = true;
  const button = act("go");
  button.disabled = true;
  button.textContent = "準備中…";
  const source = job,
    grand = !!job?.last || grade(job?.r ?? G.r);
  try {
    const [buffer, models] = await Promise.all([
      audio?.prepare(grand, P.trains, !!job?.last),
      job ? loadDrivers() : null,
      P.air ? audio?.prepareAir(P.c===TAKAO) : null,
    ]);
    if (!button.isConnected || source !== job) return;
    if (job) {
      mission = {
        models,
        last: !!job.last,
        flight: P.air ? {...flightState(),takao:P.c===TAKAO} : null,
        idol: job.idol,
        client: job.client,
        hidden: false,
        aim: false,
        zoom: 1,
        next: 0,
        level: 0,
        cut: null,
        started: false,
        onHorseHit(now) {
          if (!hitPlayer(this, now)) return;
          this.wasStunned = true;
          controls();
          const hud = app.querySelector(".hud");
          hud?.classList.add("crowdHit");
          setTimeout(() => hud?.classList.remove("crowdHit"), 450);
          toast("競走馬の襲撃！ 2秒間発射不能");
        },
        onCrowdHit(now) {
          if (!hitPlayer(this, now)) return;
          this.wasStunned = true;
          controls();
          const hud = app.querySelector(".hud");
          hud?.classList.add("crowdHit");
          setTimeout(() => hud?.classList.remove("crowdHit"), 450);
          toast("観客の攻撃！ 2秒間発射不能");
        },
      };
      try {
        depart(G.assignment ?? job, storage());
      } catch {
        stored = false;
      }
      save();
    }
    start(buffer, grand);
  } catch (error) {
    console.error(error);
    button.disabled = false;
    button.textContent = "再試行";
    toast("読み込みに失敗。接続を確認して再試行してください");
  } finally {
    initializing = false;
  }
}

function start(buffer, grand) {
  setMenu(null);
  const generation = ++epoch;
  live = true;
  centerView();
  speed = 1;
  selected = 0;
  S = simulation(P, currentTestOrder());
  if (job?.charged) S.cars[job.client - 1].out = true;
  const sceneState = animationState(S);
  canvas.style.display = "block";
  app.innerHTML = `<div class="hud">${testBadge()}<div class="board" id="board"></div><aside class="raceRight"><div class="metrics" id="metrics"></div><button id="centerView" data-act="center">ドラッグで見回す</button>${!job && (G.bets.length || G.top.length) ? '<details id="liveSlips" open></details>' : ""}</aside><div class="caption" id="caption">まもなく発車</div><div class="controls"><select id="cam">${join(cams, (s, i) => '<option value="' + i + '">' + (i + 1) + " " + s + "</option>")}</select>${[1, 2, 4].map((i) => btn("×" + i, "speed " + i, i === 1 ? "on" : "")).join("")}${btn(muted ? "音×" : "音♪", "mute")}${btn("結果へ", "skip", "primary")}</div></div>`;
  try {
    W = world(canvas, P, sceneState, mission, { grand });
    if (mission) missionHud();
  } catch (e) {
    console.error(e);
    if (job?.last) {
      release();
      openJob();
      toast("WebGL2を起動できません。同じ依頼で再試行できます");
      return;
    }
    $("caption").textContent = "WebGL2を起動できない。「結果へ」で精算できる。";
    return;
  }
  const splash = document.createElement("div");
  onTour = grand;
  if (grand) app.firstChild.classList.add("parade");
  if (job?.last) app.firstChild.classList.add("finalRace");
  splash.className = "sendoff";
  splash.innerHTML =
    "<small>" +
    (grand ? "G1  /  GRAND PRIX" : "KEIDEN  /  RACE " + (job?.r || G.r)) +
    "</small><strong>ファンファーレ</strong><div><i></i><i></i><i></i></div>";
  if (grand) {
    splash.insertAdjacentHTML(
      "beforeend",
      '<span class="tourName"></span><i class="tourBar"></i><section class="g1Title" hidden><span class="g1Race"></span><span class="g1Grade">G 1</span></section>',
    );
    splash.querySelector(".g1Race").textContent =
      "第 " + (job?.r ?? G.r) + " R　" + courses[P.c];
  }
  app.firstChild.append(splash);
  let said = 0,
    startAt = null,
    prior = 4,
    ready = false,
    prepared;
  Promise.resolve(buffer).then((v) => {
    ready = true;
    prepared = v;
  });
  const commentary = raceCalls();
  let running = false;
  if (mission) controls();
  let before = performance.now(),
    acc = 0,
    alarm = false,
    update = -1,
    chaosIndex = -1,
    chaosAt = -Infinity,
    chaosCycle = 0;
  function loop(now) {
    if (!live || generation !== epoch) return;
    if (mission?.cut) {
      const cut = mission.cut;
      if (cut.type === "collapse") {
        if (collapse(cut, sceneState, acc)) requestAnimationFrame(loop);
      } else if (cut.type === "idol") {
        idolScene(cut, sceneState, acc);
        if (live) requestAnimationFrame(loop);
      } else if (performance.now() - cut.previous < 620) {
        sceneState.sample(acc / 0.05);
        W.draw(sceneState.cars[mission.idol - 1], 6, null, look);
        requestAnimationFrame(loop);
      }
      return;
    }
    const dt = Math.max(0, Math.min(0.5, (now - before) / 1000));
    if (running) acc += dt * speed;
    before = now;
    while (acc >= 0.05) {
      sceneState.tick();
      acc -= 0.05;
    }
    let rank = S.rank(),
      a = rank[0],
      x = selected ? S.cars[selected - 1] : a,
      laps = P.laps || 2,
      D = length(P.c) * laps,
      rem = D - a.d,
      tm = S.time;
    if (job?.last && S.cars[job.idol - 1].end) return escaped();
    if (
      running &&
      job?.last &&
      !mission.flight && !mission.riot &&
      riotStarted(S.cars[job.idol - 1], length(P.c))
    ) {
      mission.riot = true;
      app.firstChild.classList.add("riot");
      toast("観客が暴走し始めた！");
    }
    // Menu values and the renderer share a zero-based camera index.
    sceneState.sample(acc / 0.05);
    const seconds = prepared?.duration ?? (grand ? 12 : 3.4);
    const progress =
      startAt === null ? 0 : 1 - (startAt - now - 3000) / (1000 * seconds);
    if (onTour && progress >= 1) {
      app.firstChild.classList.remove("parade");
      onTour = false;
      centerView();
      splash.querySelector(".tourName").remove();
      splash.querySelector(".tourBar").remove();
      splash.querySelector(".g1Title").remove();
      splash.classList.remove("g1-title-phase");
    }
    let loc;
    if(mission?.flight&&!onTour){
      const camTrain=sceneState.cars[x.n-1];
      if(flightHud(mission,dt,camTrain,sceneState.cars,audio)){
        collapseStart(now);
        requestAnimationFrame(loop);return;
      }
      if(S.hits!==mission.hits){
        if(S.hits)audio?.impactAir();
        mission.hits=S.hits;
      }
    }
    if (onTour) {
      // Keep the music and countdown unchanged: ten shots in 70%, title in 30%.
      const tourEnd = 0.7;
      const titlePhase = progress >= tourEnd;
      const shot = mission?.flight ? null : tourShot(sceneState.cars, Math.min(1, progress / tourEnd));
      const sign = splash.querySelector(".tourName");
      const title = splash.querySelector(".g1Title");
      if (!shot) {
        if (!sign.dataset.train) {
          sign.dataset.train = "heli";
          sign.textContent = P.c===TAKAO?"H-01　KO高尾上空":"H-31　新橋 SL 広場前";
        }
      } else if (sign.dataset.train !== String(shot.x.n)) {
        sign.dataset.train = shot.x.n;
        sign.innerHTML = num(shot.x.n) + " " + names[shot.x.id];
      }
      if (titlePhase && title.hidden) {
        title.hidden = false;
        splash.classList.add("g1-title-phase");
      }
      if (titlePhase) {
        const u = Math.max(
          0,
          Math.min(1, (progress - tourEnd) / (1 - tourEnd)),
        );
        const enter = smooth(Math.min(1, u * 4));
        const dance = Math.sin(u * Math.PI * 4) * (1 - u);
        const sway = Math.cos(u * Math.PI * 4) * (1 - u);
        title.style.setProperty("--entrance", enter);
        title.style.setProperty(
          "--race-y",
          (1 - enter) * -35 + dance * 3 + "vh",
        );
        title.style.setProperty(
          "--grade-y",
          (1 - enter) * 45 - dance * 4 + "vh",
        );
        title.style.setProperty(
          "--race-ry",
          (1 - enter) * -70 + sway * 15 + "deg",
        );
        title.style.setProperty(
          "--grade-ry",
          (1 - enter) * 75 - sway * 22 + "deg",
        );
        title.style.setProperty("--grade-rz", dance * 8 + "deg");
      }
      splash.style.setProperty("--progress", Math.max(0, progress));
      loc = shot
        ? W.draw(shot.x, 1, { parade: true, index: shot.index, phase: shot.phase }, null)
        : W.draw(sceneState.cars[0], 6, null, null);
    } else loc = W.draw(sceneState.cars[x.n - 1], +$("cam").value, null, look);
    if (!running && ready) {
      if (startAt === null) {
        audio?.fanfare(prepared, !!job?.last);
        startAt = performance.now() + 1000 * seconds + 3000;
      }
      const countdown = Math.ceil((startAt - now) / 1000);
      if (countdown <= 3 && countdown > 0 && prior !== countdown) {
        prior = countdown;
        audio?.count(countdown);
        splash.querySelector("strong").textContent = countdown;
        splash
          .querySelectorAll("i")
          .forEach((v, i) => v.classList.toggle("lit", i < 4 - countdown));
      }
      if (countdown <= 0) {
        running = true;
        if (job?.last) update = -1;
        splash.remove();
        before = performance.now();
        audio?.race();
        if(mission?.flight)audio?.rotor();
        if (mission) {
          mission.started = true;
          controls();
        }
      }
    }
    if (mission && !onTour) {
      updateRisk(dt);
      if (mission.cut) {
        requestAnimationFrame(loop);
        return;
      }
    }
    let tunnel = inside(P.c, ((((x.d * laps) / D) % 1) + 1) % 1);
    if (running) audio?.update(S, loc, x, !mission && tunnel, rem);
    if (tm - update > 0.2) {
      update = tm;
      liveSlips(rank);
      $("board").innerHTML =
        "<div><b>" +
        (job?.r ?? G.r) +
        "R　" +
        courses[P.c] +
        '</b><div class="bar"><div style="width:' +
        Math.min(100, (a.d / D) * 100) +
        '%"></div></div></div>' +
        join(rank, (y, i) => {
          const row = (i + 1) + " " + num(y.n) + "<b>" + names[y.id] + "</b><small>" +
            (y.end ? "着" : Math.round(y.vv * 3.6)) + "</small>";
          return mission?.flight
            ? '<span class="airRank">' + row + '</span>'
            : btn(row, "follow " + y.n, selected === y.n ? "on" : "");
        });
      $("metrics").innerHTML =
        (P.c===TAKAO ? '<b class="bayLocator">'+mountPlace(x.d)+'</b><br>':circuitFor(P.c) ? '<b class="bayLocator">'+circuitPlace(circuitFor(P.c), x.d)+'</b><br>' : '') +
        (P.c === RINKAI ? '<b class="bayLocator">' + locationName(P.air?x.s:x.d) + '</b><br>' :
          "LAP " + Math.max(1, Math.min(laps, 1 + Math.floor(a.d / length(P.c)))) + " / " + laps) +
        "　残り " +
        Math.max(0, Math.round(rem)) +
        ' m<br><span class="race">' +
        Math.round(x.vv * 3.6) +
        " km/h</span><br>" +
        names[x.id] +
        " ・ " +
        (x.end ? "入線" : x.state) +
        "<br><small>" +
        (P.air && P.c===TAKAO?"高尾周回　全駅通過":P.air ? (x.dir>0?"東ホール行":"新橋行")+"　"+(Math.floor(x.leg/2)+1)+"/20往復" : x.express
          ? "全駅通過"
          : x.lap < laps
            ? "次の停車　" + stations[P.c][x.stop[x.lap]]
            : "停車完了") +
        "</small>";
    }
    if (!running) {
      requestAnimationFrame(loop);
      return;
    }
    // Special commentary never falls through to the ordinary arrival/race dispatcher.
    if (job?.last) {
      if (now >= chaosAt && !(mission.flight?.speaking>0)) {
        chaosIndex = nextChaos(chaosIndex);
        const caption = $("caption");
        caption.textContent = chaosLines[chaosIndex];
        caption.classList.add("chaosCaption");
        const variant = Math.random() < 0.5 ? 0 : 1;
        caption.dataset.bank = String(variant);
        caption.dataset.effect = ++chaosCycle % 3 === 0 ? "alien" : "pitch";
        caption.dataset.voiceRate = chaosVoiceRate(chaosIndex, chaosCycle);
        const duration = audio?.chaosLine?.(
          chaosIndex,
          Number(caption.dataset.voiceRate),
          variant,
          caption.dataset.effect,
        );
        chaosAt =
          now +
          Math.max(
            2400,
            duration
              ? (duration + 0.22) * 1000
              : chaosLines[chaosIndex].length * 150,
          );
      }
      requestAnimationFrame(loop);
      return;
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
    const calls = dispatch(rank, said);
    for (const msg of calls) {
      said++;
      audio?.say(msg, said);
    }
    if (calls.length)
      $("caption").textContent = rank
        .filter((v) => v.end)
        .slice(0, 3)
        .map((v, i) => i + 1 + "着 " + names[v.id])
        .join(" ／ ");
    if (!said && !audio?.speaking()) {
      const lines = commentary(rank, tm, D, rem, speed, laps);
      if (lines) {
        $("caption").textContent = lines.join("");
        audio?.say(lines);
      }
    }
    if (rank.every((v) => v.end)) finish(true);
    else requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
function finish(natural = false) {
  if (!live || mission?.cut || job?.last || onTour) return;
  while (!S.cars.every((x) => x.end || x.out)) S.tick();
  if (job) {
    missionResults(S.rank(), natural);
    return;
  }
  settle(G, M, S.rank(), {testTop5: !!orderTest});
  if(P.spring) G.list[G.i].ranSpring=true;
  else if (P.c >= RINKAI) G.list[G.i].bayCourse = P.c;
  save();
  release();
  const jackpot = isJackpot(G.result.paid);
  audio?.end(resultAlerts(G.result).length, natural, jackpot);
  results();
  if (jackpot) playPayout(G.result.paid, {audio});
}
document.addEventListener("change", (e) => {
  if (e.target.id === "adult") act("mystery").disabled = !e.target.checked;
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
  if (
    live &&
    !onTour &&
    !mission &&
    !e.altKey &&
    !e.metaKey &&
    !e.ctrlKey &&
    /^[1-7]$/.test(e.key)
  ) {
    e.preventDefault();
    $("cam").selectedIndex = Number(e.key) - 1;
    syncCameraHud();
  }
});
// Unlock inside the gesture, including taps on the title art on iOS.
// Let the selected action choose its destination before starting a track.
function wakeAudio() {
  if (!audio) {
    try {
      audio = sound();
    } catch {
      return;
    }
    queueMicrotask(() => {
      setMenu(menuScene, brokenMusic);
      const button = document.querySelector(".musicSwitch");
      if (button) button.outerHTML = musicButton();
    });
  }
  audio.resume();
}
function unlockMenu(e) {
  if (menuScene && !muted && !e.target.closest?.("[data-act]")) wakeAudio();
}
document.addEventListener("touchend", unlockMenu, { passive: true });
document.addEventListener("keydown", unlockMenu);
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-act]");
  if (!b) return unlockMenu(e);
  if (erasedElsewhere) {
    location.reload();
    return;
  }
  let [cmd, i, j] = b.dataset.act.split(" ");
  i = +i;
  j = +j;
  const firstTap = !audio;
  if (onTour || (mission?.cut && live)) return;
  wakeAudio();
  if (dlg.open && admin.handle(cmd)) return;
  switch (cmd) {
    case "rescue":
      if (!orderTest && !job && offer(G)) reversal(0);
      break;
    case "acceptRescue":
      if (!dlg.open || rescueStep !== i || !offer(G)) break;
      if (i < 4) reversal(i + 1);
      else {
        dlg.close();
        rescueStep = -1;
        openJob();
      }
      break;
    case "returnLast":
      if (G.assignment?.last) openJob();
      break;
    case "mystery":
      if (!orderTest && $("adult")?.checked) challenge(0);
      break;
    case "decline":
      rescueStep = -1;
      dlg.close();
      secretStep = -1;
      break;
    case "agree":
      if (!dlg.open || secretStep !== i) break;
      // The next contract starts at the briefing, after the title gate was cleared.
      if (!$("adult")?.checked && !(i === 5 && job && !live)) break;
      if (i < 5) challenge(i + 1);
      else {
        dlg.close();
        secretStep = -1;
        openJob();
      }
      break;
    case "brief":
      audio?.stopCommentary();
      challenge(5);
      break;
    case "rate":
      if (job && !job.locked && [5, 10, 20, 30].includes(i)) {
        job.rate = i;
        if(G.assignment)G.assignment.rate=i;
        save();
        openJob();
      }
      break;
    case "sendImage":
      if (!lossImage?.file || !dlg.open) break;
      try {
        await navigator.share({
          files: [lossImage.file],
          text:
            dlg.dataset.s + " https://toyosato-jack.github.io/Keiden-Astra/",
        });
      } catch (err) {
        if (err.name !== "AbortError" && $("shareTip"))
          $("shareTip").textContent =
            "この端末では画像を保存してから、共有先で添付してください。";
      }
      break;
    case "darkshare":
      darkShare();
      break;
    case "cover":
      if(mission?.flight){
        if(mission.started && mission.flight.dodge()) audio?.swoop();
        break;
      }
      if (mission) {
        mission.hidden = !mission.hidden;
        mission.aim = false;
        controls();
      }
      break;
    case "aim":
      if (mission && !mission.hidden) {
        mission.aim = !mission.aim;
        controls();
      }
      break;
    case "zoom":
      if (mission) {
        mission.zoom = Math.min(5, Math.max(1, mission.zoom + i));
        controls();
      }
      break;
    case "fire":
      shoot();
      break;
    case "center":
      centerView();
      break;
    case "home":
      audio?.stopCommentary();
      home();
      break;
    case "music":
      bgm = firstTap || !bgm;
      setMenu(menuScene, brokenMusic);
      b.outerHTML = musicButton();
      break;
    case "soundtrack": {
      const panel = b.closest(".musicSettings");
      if (!panel || !menuScene) break;
      classicMusic = i === 1;
      try {
        localStorage.setItem(musicKey, classicMusic ? "classic" : "studio");
      } catch {
        toast("この端末では選曲を保存できません");
      }
      for (const option of panel.querySelectorAll("button"))
        option.setAttribute("aria-pressed", String(option === b));
      panel.querySelector("small").textContent = musicTitles();
      setMenu(menuScene, brokenMusic);
      break;
    }
    case "mute":
      muted = !muted;
      audio?.mute(muted);
      if (live) b.textContent = muted ? "音×" : "音♪";
      else document.querySelector(".tools").outerHTML = tools();
      break;
    case "help":
      if (job) {
        modal(
          (job.p.air && job.p.spring?takaoRules:job.p.air ? airRules : job.last
            ? `<h2>LAST CHANS( ◠‿◠ )</h2><p>20周制。♥ は時速${lastSpeedKmh}kmで走り続け、入線すると次の依頼に移ります。約3周後から観客が暴走します。観客の攻撃を受けると2秒間発射不能、暴走観客は照準で選んで吹き飛ばせます。バレバレメーターは0固定。依頼車に命中すると、収集したメッセージを含む競電の全記録が消えます。</p>`
            : "<h2>暗殺モード</h2><p>依頼者の単勝券を的中させよう。車番を確認し、報酬割合を選んで発車。払戻金から報酬が入る。不的中の場合は購入額に応じた賠償となる。</p><p>ゴール観客席からドラッグで照準を動かす。「構える」でレンズをのぞき、＋／−でズーム。発車後に「発射」で照準に重なる編成だけが脱落する。♥の編成に命中すると両モードの所持金と記録を消去。襲撃回数と見たメッセージの番号だけが残る。バレバレメーターが100％になるとゲーム終了。「隠れる」でメーターを下げよう。</p>") +
            musicSettings() +
            "<small>実況・終幕の音声　VOICEVOX Nemo（男声1・2・3、女声1・2）</small>" +
            archive(readCollection(storage())),
        );
        break;
      }
      help();
      break;
    case "close":
      dlg.close();
      break;
    case "open":
      if (G.money < 100 && !G.result && !G.bets.length && !G.top.length)
        modal(
          "<h2>ゲームオーバー</h2>" +
            btn("新しい資金で再スタート", "restart", "primary"),
        );
      else G.result ? results() : paddock();
      break;
    case "sample": {
      const played = await audio?.preview(i, j === 1);
      if (played === false && dlg.open && b.isConnected)
        $("voiceCredit").textContent =
          "再生できません。実況音声　VOICEVOX Nemo（男声3）";
      break;
    }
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
          (testGrid(P, currentTestOrder(), x.n).row + 1) +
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
          '<div class="actions">' +
          btn("▶ 編成名を聞く", "sample " + x.id + " 0", "", muted) +
          btn("▶ ゴール実況", "sample " + x.id + " 1", "", muted) +
          '</div><small id="voiceCredit">実況音声　VOICEVOX Nemo（男声3）' +
          (muted ? "　音声OFF" : "") +
          "</small>" +
          btn("3Dで車両を見る　›", "showCar " + (x.n - 1), "primary full"),
      );
      break;
    }
    case "program":
      modal(
        "<h2>TOP5　番組</h2>" +
          join(
            G.list.map((_, i) => cardAt(i)),
            (p, l) =>
              '<details class="slip"><summary>' +
              (G.r - G.i + l) +
              "R　" +
              (grade(G.r-G.i+l) ? "G1　" : "") +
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
      audio?.coin();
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
      if (job) prepareStart();
      else start(audio?.prepare(grade(G.r), P.trains), grade(G.r));
      break;
    case "follow":
      if (mission?.flight || S.cars[i - 1].out) break;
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
      if (orderTest) return endOrderTest();
      audio?.stopCommentary();
      dlg.close();
      job = null;
      fresh();
      t = mode = 0;
      reset();
      paddock();
      break;
    case "next":
      if (orderTest) {
        audio?.stopCommentary();
        if (G.i >= 4) return endOrderTest();
        scrollTo(0,0);
        G.r++;
        G.i++;
        G.bets = [];
        G.result = null;
        t = mode = 0;
        reset();
        paddock();
        break;
      }
      audio?.stopCommentary();
      scrollTo(0, 0);
      advanceOffer(G);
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
      if (!orderTest) share();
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
