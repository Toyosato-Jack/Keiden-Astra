import assert from "node:assert/strict";
import * as T from "three";
import { animationState, names, simulation } from "./engine.js";
import {
  attention,
  bill,
  dispatch,
  makeContract,
  quote,
  secretVisit,
} from "./contract.js";
import { pickTrain } from "./stunt.js";

let counter;
const storage = {
  getItem: () => counter,
  setItem: (k, v) => {
    assert.equal(k, "keiden.title");
    counter = v;
  },
};
for (let visit = 1; visit <= 25; visit++)
  assert.equal(secretVisit(storage), visit % 5 === 0);
assert.equal(attention(0, true, false, 10), 100);
assert.equal(attention(35, false, false, 5), 35);
assert.equal(attention(90, true, true, 2), 40);
assert.equal(attention(24, false, true, 1), 0);

for (let i = 0; i < 12; i++) {
  const job = makeContract(12374067 * i + 56, i + 1);
  const bank = { money: 120000, bets: ["held"], top: ["held"] };
  assert.notEqual(job.idol, job.client);
  assert.ok(job.stake >= 50000 && job.stake <= 200000);
  const low = quote(job);
  job.rate = 30;
  const high = quote(job);
  assert.ok(low.bonus < high.bonus && low.fine < high.fine);
  assert.equal(bill(bank, { ...job }, true), high.bonus);
  assert.equal(bill(bank, job, false), -high.fine);
  assert.equal(bill(bank, JSON.parse(JSON.stringify(job)), false), 0);
  assert.equal(bank.money, 120000 + high.bonus - high.fine);
  assert.deepEqual(bank.bets, ["held"]);
  assert.deepEqual(bank.top, ["held"]);
  const broke = { money: 300 };
  bill(broke, { ...job, charged: false }, false);
  assert.equal(broke.money, 0);
  const sim = simulation(job.p);
  const view = animationState(sim);
  const victim = sim.cars.find((x) => x.n !== job.idol && x.n !== job.client);
  for (let n = 0; n < 9; n++) view.tick();
  victim.out = true;
  const old = victim.d;
  const calls = [];
  while (sim.time < 320 && sim.rank().some((x) => !x.end)) {
    view.tick();
    calls.push(...dispatch(sim.rank(), calls.length));
  }
  view.sample(0.5);
  assert.equal(view.cars[victim.n - 1].out, true);
  assert.equal(old, victim.d);
  assert.equal(sim.rank().length, 9);
  assert.ok(sim.rank().every((x) => x.end));
  const podium = sim.rank().slice(0, 3);
  assert.deepEqual(
    calls,
    podium.map((x, n) => n + 1 + "着、" + names[x.id] + "、ゴールイン！"),
  );
  assert.deepEqual(dispatch(sim.rank(), 0), calls);
  assert.deepEqual(dispatch(sim.rank(), 1), calls.slice(1));
  assert.deepEqual(dispatch(sim.rank(), 3), []);
}
// The nearer carriage shields the farther one until it leaves the race.
const camera = new T.PerspectiveCamera();
camera.position.y = 1.8;
const dyn = [20, 10].map((d, i) => ({
  x: { n: i + 1 },
  car: { matrix: new T.Matrix4().makeRotationY(0.3).setPosition(0, 0, -d) },
}));
assert.equal(pickTrain(camera, dyn).n, 2);
dyn[1].x.out = true;
assert.equal(pickTrain(camera, dyn).n, 1);
dyn[0].x.end = 90;
assert.equal(pickTrain(camera, dyn), null);
console.log(
  "OK: title, contracts, payouts, risk, targeting, eliminations, podium calls",
);
