import assert from "node:assert/strict";
import {
  resultAlerts,
  purchased,
  rankPopularity,
  winningKeys,
  program,
  market,
  settle,
} from "./engine.js";
const order = [8, 7, 3, 2, 4, 6, 5, 9, 10, 1].map((n, i) => ({
  n,
  pop: i + 1,
  id: n,
}));
let pays = Array.from({ length: 9 }, () => []);
const reasons = () => resultAlerts({ order, pays }).length;
assert.equal(reasons(), 0);
for (let i = 0; i < 4; i++) {
  order[i].pop = 6;
  assert.equal(reasons(), Number(i < 3));
  order[i].pop = i + 1;
}
for (const [t, min] of [
  [7, 1e6],
  [8, 1e8],
]) {
  pays[t] = [{ votes: 1, price: min - 10 }];
  assert.equal(reasons(), 0);
  pays[t][0].price = min;
  assert.equal(reasons(), 1);
  pays[t][0].votes = 0;
  assert.equal(reasons(), 0);
}
pays[7][0].votes = pays[8][0].votes = 1;
order[2].pop = 10;
assert.equal(reasons(), 3);
let G = {
  list: Array.from({ length: 5 }, (_, i) => program(1926 + i, i + 1)),
  i: 0,
  history: {},
  bets: [],
  top: [{ t: 8, unit: 2, keys: ["8-8-8-8-8", "8-2-3-4-5"] }],
  winners: [],
  carry: 0,
  money: 0,
};
const hits = winningKeys(order, [8]);
assert.deepEqual(hits[2], ["7-7"]);
assert.deepEqual(hits[5], ["8-7"]);
assert.deepEqual(hits[7], ["8-7-3"]);
assert.deepEqual(hits[6], ["3-7-8"]);
G.bets = hits.slice(0, 8).map((keys, t) => ({ keys, t, unit: 2 }));
G.bets.push({ keys: ["7-8-3"], t: 7, unit: 1 });
for (let i = 0; i < 5; i++) {
  G.i = i;
  let M = market(G);
  rankPopularity(G.list[i], M);
  assert.equal(
    G.list[i].trains.find((x) => x.pop === 1).n,
    +Object.keys(M[0].v).sort((a, b) => M[0].v[b] - M[0].v[a])[0],
  );
  let live = purchased(G, order);
  assert.equal(live.filter((x) => x.hit).length, i === 0 ? 14 : 1);
  settle(G, M, order);
  const slips = purchased(G);
  assert.deepEqual(
    live.map((x) => x.hit),
    slips.map((x) => x.hit),
  );
  assert.equal(
    slips.reduce((v, x) => v + x.amount, 0),
    G.result.paid,
  );
  assert.equal(slips.find((x) => x.t === 8).ongoing, i < 4);
  G.bets = [];
}
console.log("PASS");
