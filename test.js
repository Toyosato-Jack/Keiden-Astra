import assert from "node:assert/strict";
import {
  simulation,
  program,
  market,
  settle,
  combos,
  frame,
  odds,
} from "./engine.js";
let history = {},
  G = {
    i: 0,
    carry: 0,
    money: 10000,
    history,
    bets: [],
    top: [],
    winners: [],
    list: [],
  };
const run = (p) => {
  let s = simulation(p);
  while (!s.cars.every((x) => x.end) && s.time < 350) s.tick();
  assert.ok(s.time < 350);
  assert.ok(s.cars.every((x) => x.lap === 2));
  return s.rank();
};
for (let i = 0; i < 120; i++) {
  let p = program(9182551 * i, i + 1);
  let a = run(p);
  assert.deepEqual(a, run(p));
  if (i < 5) G.list.push(p);
}
assert.equal(combos(7, Array(3).fill([1, 2, 3])).length, 6);
assert.equal(combos(6, Array(3).fill([1, 2, 3])).length, 1);
assert.deepEqual(
  combos(2, [
    [7, 1],
    [7, 1],
  ]),
  ["7-7", "1-7"],
);
let win = G.list.map((p) => run(p)[0].n).join("-");
G.top = [{ t: 8, keys: [win], unit: 1 }];
for (; G.i < 5; G.i++) {
  let order = run(G.list[G.i]),
    n = order[0].n;
  G.bets = [{ t: 0, keys: [String(n)], unit: 1 }];
  let m = market(G),
    expected = Math.round(odds(G, m, 0, n) * 100);
  settle(G, m, order);
  assert.ok(G.result.paid >= expected);
  if (G.i === 4) assert.ok(G.result.pays[8][0].units === 1 && G.carry === 0);
}
console.log("PASS");
