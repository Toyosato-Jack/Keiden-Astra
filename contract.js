import { rules, takaoRules } from "./air-hud.js";
import {
  lastSpeedKmh,
  program,
  market,
  odds,
  rankPopularity,
  rand,
  names,
  gridSlot,
} from "./engine.js";
export function makeContract(seed, r, fixedStake) {
  const p = program(seed, r),
    random = rand(seed + 742),
    client = 1 + Math.floor(random() * 10);
  const candidates = p.trains.filter((x) => x.n !== client);
  const idol = candidates[Math.floor(random() * candidates.length)].n;
  const stake = fixedStake ?? (5 + Math.floor(random() * 16)) * 10000;
  const m = market({
    list: [p, p, p, p, p],
    bets: [{ t: 0, keys: [String(client)], unit: stake / 100 }],
    top: [],
    i: 0,
  });
  rankPopularity(p, m);
  return {
    p,
    r,
    client,
    idol,
    stake,
    rate: 10,
    dividend: Math.round(stake * odds({}, m, 0, client)),
    charged: false,
  };
}
export function quote(job) {
  return {
    bonus: Math.round((job.dividend * job.rate) / 100),
    fine: Math.round((job.stake * job.rate) / 100),
  };
}
export function bill(bank, job, win) {
  const delta = win ? quote(job).bonus : job.charged ? 0 : -quote(job).fine;
  if (!win) job.charged = true;
  bank.money = Math.max(0, bank.money + delta);
  return delta;
}
export function attention(level, aiming, hidden, dt) {
  return Math.max(
    0,
    Math.min(100, level + dt * (hidden ? -25 : aiming ? 11 : 0)),
  );
}
export function dispatch(rank, said) {
  const crossed = rank.filter((x) => x.end && !x.out).slice(0, 3);
  return crossed
    .slice(said)
    .map((x, i) => said + i + 1 + "着、" + names[x.id] + "、ゴールイン！");
}
export const prompts = [
  "ほんとうにプレイしますか。",
  "20歳以上ですよね。",
  "ほんとうにほんとうにプレイしますか",
  "場合によっては今までのデータが消されますよ。",
  "後悔しても知らねえぞおりゃああああああああああああああああああああああ！",
  "あなたは依頼者の勝電投票券を増やすために、ロケットランチャーで邪魔な電車の排除を協力します。",
];
export function secretVisit(storage) {
  let n = Number(storage.getItem("keiden.title") || 0);
  let show = n % 5 === 4;
  storage.setItem("keiden.title", String((n + 1) % 5));
  return show;
}
export function contractUI(job, fmt, num, btn) {
  let q = quote(job);
  return `<section class="brief panel pad"><div class="between"><strong class="scarlet corrupt">暗殺モード</strong><small>依頼 #${job.r}</small></div>
 <h2>依頼者の電券　単勝 ${num(job.client)} ${names[job.p.trains[job.client - 1].id]}</h2><p>依頼者が ${job.last ? "5000兆円" : fmt(job.stake)} を購入済み。あなたの資金からの購入はありません。</p>
 ${
   job.p.air && job.p.spring ? takaoRules : job.p.air ? rules : job.last
     ? `<div class="finalRules"><b>G1　／　20周</b><p>♥ は時速${lastSpeedKmh}kmで走行。バレバレメーターは0固定。♥ の入線で次の依頼へ。</p><p>依頼車に命中すると、集めたメッセージを含む競電の全記録が消えます。</p></div>`
     : `<div class="between"><b>報酬割合</b><div class="rate">${[5, 10, 20, 30].map((r) => btn(r + "%", "rate " + r, r === job.rate ? "on" : "", job.locked)).join("")}</div></div>
 <div class="terms"><div>的中報酬<strong class="gold">＋${fmt(q.bonus)}</strong></div><div>失敗時の賠償<strong class="scarlet">−${fmt(q.fine)}</strong></div></div>
 <p>依頼の編成を１着に。依頼車への命中は即時に賠償。残高ゼロで終了。同じ依頼での二重請求はありません。<b class="heart"> ♥ </b>は現役アイドル。命中で両モードの所持金とレース記録を消去。</p>
 <small>観客席でドラッグして照準を合わせ、構えて発射。隠れるとバレバレメーターが下がります。</small>`
 }
 </section><section class="panel pad"><h3>出走表</h3><table class="contractTable"><tr><th>車番</th><th class="left">編成名</th><th>アイドル</th><th>人気</th><th>発車列</th></tr>
 ${job.p.trains.map((x) => `<tr class="${x.n === job.client ? "clientRow" : ""}"><td>${num(x.n)}</td><td class="left">${names[x.id]}${x.n === job.client ? ' <b class="gold">依頼</b>' : ""}</td><td class="heart">${x.n === job.idol ? "♥" : ""}</td><td>${x.pop}</td><td>${gridSlot(job.p.seed, x.n).row + 1}</td></tr>`).join("")}</table></section>`;
}
export function aimUI(job, btn, num) {
  return `<div id="sight"><div id="optic"><div id="cross"></div></div><div id="cover">身を隠している</div><div id="readout"></div><div id="blast"></div></div>
 <div id="watch"><div class="between"><b>バレバレメーター</b><b id="risk">0%</b></div><div class="level"><div id="riskfill"></div></div>
 <div class="between"><span>依頼 ${num(job.client)}　<span class="heart">♥</span> ${num(job.idol)}</span><span id="range">×1　∞</span></div></div>
 <div class="weapons">${btn("隠れる", "cover", "", true)}${btn("構える", "aim", "", true)}${btn("−", "zoom -1")}${btn("＋", "zoom 1")}${btn("発射 ∞", "fire", "primary", true)}</div>`;
}
