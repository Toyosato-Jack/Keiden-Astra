// One draw per race, independent of redraws, the amount bet and page reloads.
import {
  collectionKey,
  memories,
  readCollection,
  reachedTerminus,
} from "./ending.js";
import { makeContract } from "./contract.js";

export const rescuePrompts = [
  "おやおや、何かお金にお困りな20歳以上の方でしょうか。",
  "そうですか。だったら正解ですね。一発逆転の可能性がありますよ。挑戦します？",
  "結構メンタルな必要なものだけど大丈夫？",
  "本当に20歳以上で合ってます？",
  "ただ後で失敗して後悔しても知りませんよwwwww",
];

export function offer(bank, random = Math.random) {
  if (bank.r < 6 || bank.result || bank.money >= 2000) return false;
  if (!Number.isInteger(bank.offerRace))
    bank.offerRace = bank.r + Math.floor(random() * 5);
  if (bank.offerRace < bank.r) bank.offerRace = bank.r;
  if (bank.offerRace === bank.r && !bank.nextOffer)
    bank.nextOffer = bank.r + 4 + Math.floor(random() * 5);
  return bank.offerRace === bank.r;
}
export function advanceOffer(bank) {
  if (bank.nextOffer && bank.offerRace === bank.r) {
    bank.offerRace = bank.nextOffer;
    delete bank.nextOffer;
  }
}
export const finalStake = 5000 * 1e12;
export function assign(bank, storage, seed, forceLast = false) {
  const pending = bank.assignment;
  if (pending && (!forceLast || pending.last)) return pending;
  const record = readCollection(storage);
  const last =
    forceLast ||
    (record.seen.length === memories.length - 1 && record.turns === 2);
  const job = makeContract(
    seed,
    bank.missionR || 1,
    last ? finalStake : undefined,
  );
  if (last) {
    if (pending) job.resume = pending;
    job.last = true;
    job.p.last = { idol: job.idol, client: job.client };
    job.p.laps = 20;
  }
  bank.assignment = job;
  return job;
}
// Only a new departure consumes a turn. The contract itself is the reload lock.
export function depart(job, storage) {
  if (job.locked) return;
  job.locked = true;
  const record = readCollection(storage);
  if (record.seen.length !== memories.length - 1) return;
  if (job.last) delete record.turns;
  else record.turns = Math.min(2, (record.turns || 0) + 1);
  storage?.setItem(collectionKey, JSON.stringify(record));
}
export function archive(record, title = false) {
  const count = record.seen.length;
  if (title ? !reachedTerminus(record) : count < memories.length - 9) return "";
  return (
    '<section class="archive"><h3>全メッセージ一覧 <span>' +
    count +
    " / " +
    memories.length +
    "</span></h3><p>襲撃回数　" +
    record.hits +
    " 回</p><ol>" +
    memories
      .map((message, i) => {
        const known = record.seen.includes(i + 1);
        return (
          '<li class="' +
          (known ? "read" : "unknown") +
          '"><b>' +
          String(i + 1).padStart(2, "0") +
          "</b><span>" +
          (known ? message : "？？？") +
          "</span></li>"
        );
      })
      .join("") +
    "</ol></section>"
  );
}
export function tourShot(cars, progress) {
  const pos = Math.max(0, Math.min(9.99999, progress * 10));
  const index = Math.floor(pos);
  const x = cars.find(
    (a) => a.row === Math.floor(index / 2) && a.side === (index % 2 ? 1 : -1),
  );
  return { x, index, phase: pos - index };
}

// A separate non-interactive distortion layer never edits controls, saved names or amounts.
export function interference() {
  let timer;
  const letters = "繧迚縺蟆∽∴◢▓▒縲虚隕◆√緇終点";
  const fx = document.createElement("div");
  fx.className = "signalLoss";
  fx.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  canvas.width = 280;
  canvas.height = 240;
  fx.append(canvas);
  const ctx = canvas.getContext("2d"),
    pixels = ctx.createImageData(canvas.width, canvas.height);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let previous = [];
  function restore() {
    for (const [node, initial, changed] of previous)
      if (node.nodeValue === changed) node.nodeValue = initial;
    previous = [];
  }
  function step() {
    restore();
    if (document.hidden) return;
    for (let i = 0; i < pixels.data.length; i += 4) {
      const g = Math.random() * 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = g;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    fx.style.setProperty("--tear", Math.floor(Math.random() * 100) + "%");
    if (!reduced && Math.random() < 0.9) {
      const nodes = document.querySelectorAll(
        ".corrupt, .seized h1, .assignment .banner small, .assignment .banner h2, .assignment h3, .contractTable td.left, .contractTable th, .nightOps .board b, .nightOps .caption:not(.chaosCaption), .nightOps .sendoff small, .brief h2, .brief small",
      );
      for (const el of nodes) {
        if (Math.random() > 0.74) continue;
        const n = el.firstChild;
        if (n?.nodeType !== 3) continue;
        const text = n.nodeValue,
          changed = text.replace(/[ぁ-ヿ一-龯A-Z]/g, (ch) =>
            Math.random() < 0.68
              ? letters[Math.floor(Math.random() * letters.length)]
              : ch,
          );
        if (text !== changed) {
          previous.push([n, text, changed]);
          n.nodeValue = changed;
        }
      }
    }
  }
  return (enabled) => {
    if (enabled && !timer) {
      document.body.append(fx);
      step();
      timer = setInterval(step, reduced ? 750 : 96);
    }
    if (!enabled) {
      clearInterval(timer);
      timer = null;
      restore();
      fx.remove();
    }
  };
}
