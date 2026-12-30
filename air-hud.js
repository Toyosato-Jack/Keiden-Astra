import { protectedSpan, lossLimit, speeds, dodge, advanceFlight } from "./air-race.js";
import { locationName, FINISH } from "./rinkai.js";
export const lines = ["事件は会議室で起きている！", "オダイバブリッジ、封鎖できません！"];
export const rules = `<div class="finalRules flightRules"><b>12.31　臨海副都心 G1 ／ 20往復</b><p>新橋 ⇄ 東ホール　全184 km。♥ は${speeds.idol.toLocaleString("ja-JP")} km/h、ほかは${speeds.min}〜${speeds.max} km/h。橋では対向列車を待つ。橋の付近は刑事が射撃を阻止する。</p><p>ヘリは新橋上空で待機。左スティックで自由飛行。順位表の編成をタップで追尾、再タップで解除。画面をドラッグして照準を調整し、構えて発射。赤い目が近づいたら横に避けるか「回避」を押せ。</p><p>依頼車への命中、またはヘリが30回被弾すると、メッセージを含む競電の全記録が消えます。♥ の20往復完了で次の依頼へ。</p><small>キーボード　WASD / 矢印で飛行　Spaceで回避　Fで構え　Enterで発射</small></div>`;
const $ = (id) => document.getElementById(id);
const text = (id, s) => {
  const e = $(id);
  if (e.textContent !== s) e.textContent = s;
};
export function resetFlight(f, selected) {
  f.free = !selected;
  if (f.free) return;
  f.side = f.bank = 0;
  f.axisX = f.axisY = 0;
}
export function installFlight(hud, f, btn) {
  hud.classList.add("airMission");
  const evade = hud.querySelector('[data-act="cover"]');
  evade.classList.add("evade");
  $("watch").querySelector("b").textContent = "ヘリ被弾";
  hud.insertAdjacentHTML(
    "beforeend",
    '<div id="radar"><div class="skyHead"><b>H-31　/　臨海副都心</b><span id="legNo"></span></div><div class="skyLine"><i></i><em></em><span id="fleetMarks"></span></div><div class="skyHead"><span>新橋</span><span id="flightPlace"></span><span>東ホール</span></div></div><div id="stick" aria-label="ヘリ操縦"><i></i></div><div id="airWarn" role="status"></div>' +
      btn("追尾に戻す", "attach", "attach"),
  );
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
    "KeyR",
  ];
  const cmd = { Space: "cover", KeyF: "aim", Enter: "fire", KeyR: "attach" };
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
export function flightHud(m, dt, x, cars, audio, selected) {
  const f = m.flight;
  if (!selected) f.free = true;
  f.speaking = Math.max(0, (f.speaking || 0) - dt);
  const { hit, shout, lost } = advanceFlight(f, m.started ? dt : 0, x);
  if (lost) return true;
  if (shout && !f.protect) announce(f, 0, audio);
  if (hit) audio?.strike(1);
  const locked = protectedSpan(f.s);
  const root = $("radar").parentElement;
  root.classList.toggle("airDamage", f.flash > 0);
  root.classList.toggle("officer", f.protect > 0);
  root.classList.toggle("intercepted", f.protect > 0 || f.wave.length > 0);
  root.classList.toggle("manual", !!selected && (f.free || Math.abs(f.side) > 0.05));
  $("radar").classList.toggle("blocked", locked);
  $("radar").style.setProperty("--here", (100 * Math.max(0, f.s)) / FINISH + "%");
  text("legNo", Math.floor(x.leg / 2) + 1 + " / 20 往復　" + (x.dir === 1 ? "往路 →" : "← 復路"));
  text("flightPlace", locked ? "単線 ・ 射撃禁止" : locationName(f.s));
  for (const a of cars) {
    const dot = f.dots[a.n - 1];
    dot.hidden = !!a.out;
    dot.style.left = Math.max(0, (a.s / FINISH) * 100) + "%";
    dot.className = a.n === m.idol ? "idol" : a.n === m.client ? "client" : "";
  }
  text("risk", f.hits + " / " + lossLimit);
  $("riskfill").style.width = (f.hits / lossLimit) * 100 + "%";
  f.evadeBtn.disabled = f.ready > 0 || !m.started;
  text("range", f.free ? "自由飛行" : "追尾 ×" + m.zoom);
  const evadeText = f.evade > 0 ? "回避中" : f.ready > 0 ? f.ready.toFixed(1) + "秒" : "回避";
  if (f.evadeBtn.textContent !== evadeText) f.evadeBtn.textContent = evadeText;
  const first = f.wave.find((u) => !u.done);
  const warn = f.protect
    ? "刑事介入　射撃阻止"
    : f.flash
      ? "被弾　" + f.hits + " / 30"
      : f.evaded
        ? "回避成功"
        : first
          ? "赤眼フェミ隊　襲撃まで " + Math.max(0, first.at - f.clock).toFixed(1) + " 秒"
          : "";
  text("airWarn", warn);
  $("airWarn").className = f.evaded && !f.protect && !f.flash ? "clear" : "";
  if (f.speaking > 0) text("caption", lines[f.line]);
  else if (lines.includes($("caption").textContent)) text("caption", "");
  return false;
}
