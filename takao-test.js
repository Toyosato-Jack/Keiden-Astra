import assert from "node:assert/strict";
import {
  season,
  springProgram,
  springJob,
  TAKAO,
  MOUNT,
  wrap,
  single,
  leap,
  mountStops,
  mountLane,
  split,
  monkeyZone,
} from "./takao.js";
import {
  program,
  simulation,
  animationState,
  tracksAt,
  length,
  laneAt,
} from "./engine.js";
import { mountPath } from "./takao-world.js";
import { assign } from "./last.js";
import { flightState, advanceFlight, shotBlocked } from "./air-race.js";
for (const [date, mode] of [
  ["2026-12-30T14:59:59Z", "normal"],
  ["2026-12-30T15:00:00Z", "bay"],
  ["2026-12-31T14:59:59.999Z", "bay"],
  ["2026-12-31T15:00:00Z", "spring"],
  ["2027-01-03T14:59:59.999Z", "spring"],
  ["2027-01-03T15:00:00Z", "normal"],
]) {
  assert.equal(season(Date.parse(date), "auto"), mode);
  for (const override of ["spring", "bay", "normal"])
    assert.equal(season(Date.parse(date), override), override);
}
const path = mountPath();
for (const s of [0, 580, 1510, 3900, 4510, 4720, 5199]) {
  assert.ok(path(s).pos.distanceTo(path(s + MOUNT).pos) < 1e-6);
  assert.ok(path(s - 0.001).pos.distanceTo(path(s + 0.001).pos) < 0.01);
}
assert.ok(path(3900).pos.y > path(0).pos.y + 200);
assert.equal(length(TAKAO), MOUNT);
for (const [a, b] of single)
  assert.deepEqual(tracksAt((a + b) / 2, MOUNT), [0]);
for (const m of mountStops) assert.equal(tracksAt(m, MOUNT).length, 4);
assert.equal(split(1510), 0.5);
for (const side of [-1, 1]) assert.equal(mountLane({ side }, 1510), -0.5);
for (let i = 1; i <= 4; i++) {
  const p = program(4, i);
  assert.deepEqual(springProgram(p, i), { ...p, spring: true });
}
for (let i = 0; i < 40; i++) {
  const base = program(i * 331, 5);
  const p = springProgram(base, 5);
  assert.equal(p.c, TAKAO);
  assert.equal(p.laps, 1);
  assert.equal(base.trains[0].stop.length, 2);
  const order = i % 2 ? [2, 9, 3] : null;
  const sim = simulation(p, order);
  while (sim.time < 280 && !sim.rank().at(-1).end) {
    sim.tick();
    if (i > 3) continue;
    const rank = sim.rank();
    for (const [j, x] of rank.entries()) {
      if (x.end) continue;
      if (x.d > leap[0] && x.d < leap[1]) continue;
      assert.ok(
        tracksAt(x.d, MOUNT).some((l) => Math.abs(l - laneAt(x, x.d)) < 1e-6),
      );
      if (!split(x.d) && j > 0) assert.ok(rank[j - 1].d - x.d > 51);
    }
  }
  assert.ok(sim.time < 280);
  assert.ok(sim.cars.every((x) => x.lap === 1 && x.end > 0));
  if (order)
    assert.deepEqual(
      sim
        .rank()
        .slice(0, 3)
        .map((x) => x.n),
      order,
    );
}
const base = assign({}, null, 74340060, true),
  job = springJob(base);
const s = simulation(job.p),
  a = animationState(s);
const idol = s.cars[job.idol - 1];
assert.equal(base.p.air, undefined);
assert.equal(idol.kmh, 1000);
assert.equal(job.p.laps, 20);
assert.ok(s.cars.every((x) => x === idol || (x.kmh >= 200 && x.kmh <= 500)));
while (!idol.end && s.time < 390) {
  a.tick();
  a.sample(0.5);
}
assert.equal(idol.d, MOUNT * 20);
assert.ok(a.cars.every((x) => x.s >= 0 && x.s < MOUNT));
const helicopter = { ...flightState(() => 0.5), takao: true };
for (const s of [2460, 3900]) {
  assert.ok(monkeyZone(s));
  assert.ok(shotBlocked(helicopter, { s }));
  assert.ok(shotBlocked({ ...helicopter, s }, null));
}
assert.equal(shotBlocked(helicopter, { s: 1200 }), false);
helicopter.keys.add("s");
helicopter.axisY = -1;
advanceFlight(helicopter, 0.5);
assert.equal(helicopter.s, wrap(-285));
helicopter.hits = 29;
helicopter.wave = [{ at: 0.51, side: 0, index: 1, done: false }];
assert.ok(advanceFlight(helicopter, 0.05).lost);
console.log(
  "PASS 2027 JST, overrides, track geometry, 40 runs, one stop, 20 laps, flight and monkey zones",
);
