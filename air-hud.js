import {monkeyZone, mountPlace, MOUNT} from "./takao.js";
const calls=["お前はまだ2026年！","キキィーーッ！"];
export const takaoRules = `<div class="finalRules flightRules"><b>迎春 2027　高尾周回 G1 ／ 20周</b><p>KO高尾上空から手動操縦。♥ は時速1,000km、ほかは時速200〜500km。レーダーの金色区間（さる園・高尾山頂付近）では猿が射撃を阻止する。</p><p>左スティックで前後左右に飛行。ドラッグで狙いを定めて構え、発射。天狗の襲撃は左右移動か「回避」でかわそう。</p><p>依頼車への命中か30回被弾で高尾山が噴火し、全記録が消えます。♥ の20周完走で次の依頼へ。</p><small>WASD / 矢印で飛行　Spaceで回避　Fで構え　Enterで発射</small></div>`;
import { protectedSpan, lossLimit, speeds, dodge, advanceFlight } from "./air-race.js";
import { locationName, FINISH } from "./rinkai.js";
export const lines = ["事件は会議室で起きている！", "オダイバブリッジ、封鎖できません！"];
export const rules = `<div class="finalRules flightRules"><b>12.31　臨海副都心 G1 ／ 20往復</b><p>新橋 ⇄ 東ホール　全184 km。♥ は${speeds.idol.toLocaleString("ja-JP")} km/h、ほかは${speeds.min}〜${speeds.max} km/h。橋では対向列車を待つ。橋の付近は刑事が射撃を阻止する。</p><p>新橋上空から手動操縦でスタート。左スティックは上で東ホール、下で新橋へ。左右で線路を横切り、レーダーで列車の位置を確認。画面をドラッグして照準を調整し、構えて発射。赤い目が近づいたら横に避けるか「回避」を押せ。</p><p>依頼車への命中、またはヘリが30回被弾すると、メッセージを含む競電の全記録が消えます。♥ の20往復完了で次の依頼へ。</p><small>キーボード　WASD / 矢印で飛行　Spaceで回避　Fで構え　Enterで発射</small></div>`;
const $ = (id) => document.getElementById(id);
const text = (id, s) => {
  const e = $(id);
  if (e.textContent !== s) e.textContent = s;
};
export function installFlight(hud, f) {
  hud.classList.add("airMission");
  const evade = hud.querySelector('[data-act="cover"]');
  evade.classList.add("evade");
  $("watch").querySelector("b").textContent = "ヘリ被弾";
  hud.insertAdjacentHTML(
    "beforeend",
    '<div id="radar"><div class="skyHead"><b>H-31　/　臨海副都心</b><span id="legNo"></span></div><div class="skyLine"><i></i><em></em><span id="fleetMarks"></span></div><div class="skyHead"><span>新橋</span><span id="flightPlace"></span><span>東ホール</span></div></div><div id="stick" aria-label="ヘリ操縦"><i></i></div><div id="airWarn" role="status"></div>',
  );
  if(f.takao){
    const radar=$("radar");
    radar.classList.add("mountRadar");
    radar.querySelector("b").textContent="H-01　/　高尾周回";
    radar.querySelectorAll(".skyHead:last-child span:not(#flightPlace)").forEach(el=>el.textContent="KO高尾");
  }
  const stick = $("stick"),
    knob = stick.firstChild;
  let finger = null;
  function move(e) {
    if (finger !== e.pointerId) return;
    const r = stick.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (0.38 * r.width),
      y = (e.clientY - r.top - r.height / 2) / (0.38 * r.height),
      len = Math.max(1, Math.hypot(x, y));
    f.axisX = Math.abs(x / len) > 0.19 ? x / len : 0;
    f.axisY = Math.abs(y / len) > 0.32 ? -y / len : 0;
    knob.style.transform = "translate(" + (x / len) * 31 + "px," + (y / len) * 31 + "px)";
  }
  stick.onpointerdown = (e) => {
    finger = e.pointerId;
    stick.setPointerCapture(finger);
    move(e);
  };
  stick.onpointermove = move;
  stick.onlostpointercapture = () => {
    finger = null;
    knob.style.transform = "";
    f.axisX = f.axisY = 0;
  };
  const keys = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Space",
    "KeyF",
    "Enter",
  ];
  const cmd = { Space: "cover", KeyF: "aim", Enter: "fire" };
  function kb(e) {
    if (
      !keys.includes(e.code) ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !hud.isConnected ||
      hud.classList.contains("parade")
    )
      return;
    e.preventDefault();
    if (e.type === "keyup") f.keys.delete(e.code);
    else if (!e.repeat) {
      f.keys.add(e.code);
      if (cmd[e.code]) hud.querySelector('[data-act="' + cmd[e.code] + '"]')?.click();
    }
  }
  const blur = () => {
    f.keys.clear();
    f.axisX = f.axisY = 0;
  };
  addEventListener("keydown", kb);
  addEventListener("keyup", kb);
  addEventListener("blur", blur);
  f.cleanup = () => {
    removeEventListener("keydown", kb);
    removeEventListener("keyup", kb);
    removeEventListener("blur", blur);
  };
  f.dodge = () => dodge(f);
  f.evadeBtn = evade;
  f.dots = Array.from({ length: 10 }, () => {
    let a = document.createElement("i");
    $("fleetMarks").appendChild(a);
    return a;
  });
}
export function announce(f, clip, audio) {
  f.line = clip;
  f.speaking = 3.2;
  audio?.airCall(clip);
}
export function flightHud(m, dt, x, cars, audio) {
  const f = m.flight;
  f.speaking = Math.max(0, (f.speaking || 0) - dt);
  const { hit, shout, lost } = advanceFlight(f, m.started ? dt : 0);
  if (lost) return true;
  if (shout && !f.protect) announce(f, 0, audio);
  if (hit) audio?.strike(1);
  const locked = f.takao ? monkeyZone(f.s) : protectedSpan(f.s);
  const distance=f.takao?MOUNT:FINISH;
  const root = $("radar").parentElement;
  root.classList.toggle("airDamage", f.flash > 0);
  root.classList.toggle("officer", f.protect > 0);
  root.classList.toggle("intercepted", f.protect > 0 || f.wave.length > 0);
  $("radar").classList.toggle("blocked", locked);
  $("radar").style.setProperty("--here", (100 * Math.max(0, f.s)) / distance + "%");
  text("legNo", f.takao?Math.min(20,x.leg+1)+" / 20 周":Math.floor(x.leg / 2) + 1 + " / 20 往復　" + (x.dir === 1 ? "往路 →" : "← 復路"));
  text("flightPlace", f.takao?(locked?"猿 ・ 射撃禁止":mountPlace(f.s)):locked ? "単線 ・ 射撃禁止" : locationName(f.s));
  for (const a of cars) {
    const dot = f.dots[a.n - 1];
    dot.hidden = !!a.out;
    dot.style.left = Math.max(0, (a.s / distance) * 100) + "%";
    dot.className = a.n === m.idol ? "idol" : a.n === m.client ? "client" : "";
  }
  text("risk", f.hits + " / " + lossLimit);
  $("riskfill").style.width = (f.hits / lossLimit) * 100 + "%";
  f.evadeBtn.disabled = f.ready > 0 || !m.started;
  text("range", m.aim ? "手動照準 ×" + m.zoom : "自由飛行");
  const evadeText = f.evade > 0 ? "回避中" : f.ready > 0 ? f.ready.toFixed(1) + "秒" : "回避";
  if (f.evadeBtn.textContent !== evadeText) f.evadeBtn.textContent = evadeText;
  const first = f.wave.find((u) => !u.done);
  const warn = f.protect
    ? (f.takao?"猿が射撃を阻止！":"刑事介入　射撃阻止")
    : f.flash
      ? "被弾　" + f.hits + " / 30"
      : f.evaded
        ? "回避成功"
        : first
          ? (f.takao?"天狗　襲撃まで ":"赤眼フェミ隊　襲撃まで ") + Math.max(0, first.at - f.clock).toFixed(1) + " 秒"
          : "";
  text("airWarn", warn);
  $("airWarn").className = f.evaded && !f.protect && !f.flash ? "clear" : "";
  if (f.speaking > 0) text("caption", (f.takao?calls:lines)[f.line]);
  else if ((f.takao?calls:lines).includes($("caption").textContent)) text("caption", "");
  return false;
}
