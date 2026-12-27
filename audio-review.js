import { sound } from "./sound.js";
import { chaosLines, rageText } from "./chaos.js";
import { soundLineNumbers } from "./chaos-voices.js";
import { playPayout } from "./payout.js";
import { playEndCard } from "./ending.js";
import { playCollapseMessages } from "./collapse.js";

const $ = (id) => document.getElementById(id);
const status = $("status"),
  tray = $("lines"),
  stage = $("stage"),
  panel = $("panel");
let mixer,
  version = 0,
  timeout,
  active,
  ctrl;
const stops = new Set();
function halt() {
  ++version;
  clearTimeout(timeout);
  ctrl?.abort();
  ctrl = null;
  for (const stop of stops) stop();
  stops.clear();
  mixer?.stopChaos();
  mixer?.stopStorm();
  if (panel.open) panel.close();
  stage.replaceChildren();
  active?.removeAttribute("aria-pressed");
  active = null;
  status.textContent = "停止中";
}
function run(btn) {
  halt();
  if (!mixer) mixer = sound();
  mixer.resume();
  active = btn;
  active.setAttribute("aria-pressed", "true");
  status.textContent = "準備中…";
  ctrl = new AbortController();
  return version;
}
function ready(t, ms, label) {
  if (t !== version) return;
  status.textContent = label;
  timeout = setTimeout(() => {
    if (t === version) halt();
  }, ms);
}
function failed(t) {
  if (t !== version) return;
  halt();
  status.textContent = "再生できませんでした";
}
$("stop").onclick = halt;
$("back").onclick = halt;
panel.oncancel = (e) => {
  e.preventDefault();
  halt();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !document.querySelector(".jackpotFilm")) halt();
});
$("jackpot").onclick = async (e) => {
  const t = run(e.currentTarget);
  try {
    const buf = await mixer.preparePayout();
    if (t !== version) return;
    if (!buf) return failed(t);
    const dia = playPayout(12345678, { preview: true, audio: mixer });
    status.textContent = "高額払い戻し";
    dia.addEventListener(
      "close",
      () => {
        if (t === version) halt();
      },
      { once: true },
    );
  } catch {
    failed(t);
  }
};
$("rage").onclick = async (e) => {
  const t = run(e.currentTarget);
  try {
    const ok = await mixer.prepareChaos();
    if (t !== version) return;
    if (!ok) return failed(t);
    const h = document.createElement("h1");
    h.className = "collapseRage";
    h.textContent = rageText;
    stage.append(h);
    panel.showModal();
    const stop = mixer.collapseShout();
    if (stop) stops.add(stop);
    ready(t, 4100, "男女の怒号");
  } catch {
    failed(t);
  }
};
$("storm").onclick = async (e) => {
  const t = run(e.currentTarget);
  try {
    const ok = await mixer.prepareChaos();
    if (t !== version) return;
    if (!ok) return failed(t);
    panel.showModal();
    status.textContent = "赤文字と異常実況";
    await playCollapseMessages(stage, mixer, ctrl.signal);
    if (t === version) halt();
  } catch {
    failed(t);
  }
};
$("cry").onclick = async (e) => {
  const t = run(e.currentTarget);
  try {
    const [score, cry] = await Promise.all([
      mixer.prepareEnding(null).score,
      mixer.prepareCry(),
    ]);
    if (t !== version) return;
    if (!cry) return failed(t);
    panel.showModal();
    status.textContent = "「滅」と男性の悲鳴";
    const view = {
      playClip(...args) {
        if (t !== version) return;
        const stop = mixer.playClip(...args);
        if (stop) stops.add(stop);
        return stop;
      },
    };
    const done = playEndCard(stage, view, score, {
      grade: "滅",
      lastLine: "さようなら・・・",
      scream: cry,
    });
    ctrl.signal.addEventListener(
      "abort",
      () => {
        for (const animation of stage.getAnimations({ subtree: true })) {
          if (animation.playState !== "finished")
            try {
              animation.finish();
            } catch {}
        }
      },
      { once: true },
    );
    await done;
    if (t === version) halt();
  } catch {
    failed(t);
  }
};
const latest = new Set([16, 17, 18, 19, 20, 21]);
chaosLines.forEach((text, i) => {
  const row = document.createElement("article");
  const title = document.createElement("p");
  const num = document.createElement("strong");
  num.textContent = String(i + 1).padStart(2, "0");
  title.append(num, text);
  row.append(title);
  for (const b of [0, 1]) {
    const btn = document.createElement("button");
    const fresh = soundLineNumbers[b].includes(i + 1);
    const added = fresh && !b && latest.has(i + 1);
    btn.textContent = added
      ? "男性・新録"
      : fresh
        ? b
          ? "女性"
          : "男性"
        : b
          ? "従来 B"
          : "従来 A";
    if (added) btn.className = "latest";
    if (!fresh) btn.className = "legacy";
    btn.setAttribute("aria-label", i + 1 + "番 " + btn.textContent);
    btn.onclick = async () => {
      const t = run(btn);
      try {
        const ok = await mixer.prepareChaos();
        if (t !== version) return;
        if (!ok) return failed(t);
        const mode = $("tone").value;
        const rate =
          mode === "low"
            ? 0.46
            : mode === "high"
              ? 2.15
              : mode === "alien"
                ? 1.16
                : 1;
        const d = mixer.chaosLine(i, rate, b, mode);
        if (!d) return failed(t);
        ready(
          t,
          d * 1000 + 100,
          i +
            1 +
            "番　" +
            btn.textContent +
            "　" +
            $("tone").selectedOptions[0].textContent,
        );
      } catch {
        failed(t);
      }
    };
    row.append(btn);
  }
  tray.append(row);
});
// A standalone audition link can open on the later lines without starting
// any audio or touching storage. A tap remains necessary for playback.
function selectBlock(which, focus = false) {
  halt();
  const recent = which === "latest";
  const start = which === "rest" ? 11 : 1;
  const end = which === "first" ? 10 : chaosLines.length;
  let index = 1,
    count = 0,
    clips = 0;
  for (const row of tray.children) {
    row.hidden = recent ? !latest.has(index) : index < start || index > end;
    if (!row.hidden) count++;
    for (const button of row.querySelectorAll("button")) {
      button.hidden = recent && !button.classList.contains("latest");
      if (!row.hidden && !button.hidden) clips++;
    }
    index++;
  }
  for (const btn of $("range").children) {
    btn.setAttribute("aria-pressed", String(btn.dataset.block === which));
  }
  $("lines").classList.toggle("latestOnly", recent);
  $("total").textContent = count + "文 ・ " + clips + "音声";
  $("source").textContent = recent
    ? "16〜21番の男性版です。強い叫び声があるので、音量を下げてから再生してください。"
    : which === "rest"
      ? "16〜21番の男性版を新録。22番の読みは両方とも「ちちゆれ」です。"
      : which === "first"
        ? "Soundで収録した男性・女性の音声です。"
        : "1〜10番は男女、16〜21番は男性を新録。他の箇所は従来の音声です。";
  if (focus) $("speech").scrollIntoView({ block: "start" });
}
for (const btn of $("range").children)
  btn.onclick = () => selectBlock(btn.dataset.block, true);
const initial = location.hash.slice(1) || document.body.dataset.start;
if (initial === "16") selectBlock("latest", true);
else if (initial === "11") selectBlock("rest", true);
