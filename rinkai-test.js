import { makeContract } from "./contract.js";
import assert from "node:assert/strict";
import { circuits, circuitLine, bend } from "./bay-courses.js";
import { length, stops, stations, courses, program, simulation, tracksAt, laneAt } from "./engine.js";
import {
  eventCourse,
  isGrandPrix,
  eventProgram,
  rinkaiActive,
  FINISH,
  platforms,
  yard,
  RINKAI,
} from "./rinkai.js";

for (const [when, active] of [
  ["2026-12-30T14:59:59.999Z", false],
  ["2026-12-30T15:00:00Z", true],
  ["2026-12-31T14:59:59.999Z", true],
  ["2026-12-31T15:00:00Z", false],
]) {
  assert.equal(rinkaiActive(Date.parse(when), false), active);
  assert.equal(rinkaiActive(Date.parse(when), true), true);
}
for (const [d, count] of [
  [0, 2],
  [640, 1],
  [1100, 1],
  [1560, 1],
  [1700, 2],
  ...platforms.map((d) => [d, 4]),
  [yard, 4],
  [3650, 2],
  [3980, 2],
  [4400, 10],
  [FINISH, 10],
]) {
  assert.equal(tracksAt(d, FINISH).length, count);
}
assert.ok(makeContract(19922, 4).p.c < RINKAI);
let passes = 0,
  worst = 0;
for (let i = 0; i < 104; i++) {
  const base = program(132991 * i + 449, i + 1);
  const p = eventProgram(base, RINKAI);
  assert.equal(p.c, RINKAI);
  assert.equal(p.laps, 1);
  assert.equal(eventProgram(base, null), base);
  assert.ok(base.c < 4 && base.trains.every((t) => t.stop.length === 2));
  const order = i < 96 ? null : [10, 8, 1],
    sim = simulation(p, order);
  const stopped = new Set();
  let lead = 0;
  for (let step = 0; step < 5000 && !sim.cars.every((x) => x.end); step++) {
    sim.tick();
    const first = sim.rank()[0];
    if (lead && lead !== first.n && first.d > 1660) passes++;
    lead = first.n;
    if (step % 4) continue;
    for (const a of sim.cars) {
      if (a.wait > 0) {
        assert.equal(a.d, platforms[a.stop[0]]);
        assert.equal(Math.abs(a.lane), 1.5);
        stopped.add(a.n);
      }
      assert.ok(tracksAt(a.d, FINISH).includes(laneAt(a, a.d)));
      for (const b of sim.cars) {
        if (a === b || b.d < a.d || b.d - a.d >= 52) continue;
        // Check the part of the lines occupied at the same chainage.
        for (const at of [a.d, b.d - 49]) {
          if (at > a.d) continue;
          assert.ok(
            Math.abs(laneAt(a, at) - laneAt(b, at)) > 0.68,
            "collision " + [i, step, a.n, b.n, a.d, b.d, at],
          );
        }
      }
    }
  }
  assert.ok(
    sim.cars.every((a) => a.end && a.lap === 1 && a.d < FINISH + 122),
    "seed " + i,
  );
  assert.equal(stopped.size, 10);
  assert.equal(new Set(sim.cars.map((a) => a.lane)).size, 10);
  if (order)
    assert.deepEqual(
      sim
        .rank()
        .slice(0, 3)
        .map((x) => x.n),
      order,
    );
  worst = Math.max(worst, sim.time);
}
assert.ok(passes > 0);
console.log({ races: 104, passes, worst });

for (let race = 1; race <= 100; race++) {
  assert.equal(eventCourse(race), [5, 6, 7, 8, 4][(race - 1) % 5]);
  assert.equal(isGrandPrix(race), eventCourse(race) === RINKAI);
}
for (const route of circuits) {
  const c = route.id,
    L = length(c),
    line = circuitLine(route);
  assert.equal(courses[c], route.name);
  assert.deepEqual(stations[c], route.stations);
  for (const delta of [0, 0.375, 60, -218.5, 237]) assert.deepEqual(line(delta), line(L + delta));
  const prev = line(-0.5),
    next = line(0.5);
  assert.ok(Math.abs(next.x - prev.x - 1) < 1e-6 && Math.abs(next.z - prev.z) < 1e-6);
  for (let d = 0; d < L; d++) {
    const a = line(d),
      b = line(d + 1);
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - 1) < 1e-6);
    if (Math.abs(a.curvature) > 0.0001) assert.ok(bend(route, d));
    assert.ok([2, 4].includes(tracksAt(d, L).length));
  }
  for (const u of stops) assert.equal(tracksAt(u * L, L).length, 4);
  assert.equal(tracksAt(0, L).length, 2);
  for (let i = 0; i < 40; i++) {
    const base = program((14293379 * i + 9149 * c) >>> 0, i + 1);
    const original = JSON.stringify(base);
    const p = eventProgram(base, c);
    assert.equal(p.w, 4);
    assert.equal(p.laps, 2);
    const order = i >= 34 ? [9, 2, 5] : null;
    const sim = simulation(p, order);
    const dwell = new Set();
    for (let step = 0; step < 6400 && !sim.cars.every((x) => x.end); step++) {
      sim.tick();
      if (step % 5 === 0)
        for (const a of sim.cars) {
          if (a.end) continue;
          assert.ok(tracksAt(a.d, L).some((l) => Math.abs(l - a.lane) < 0.00001));
          if (a.wait > 0) {
            dwell.add(a.n + "-" + a.lap);
            assert.equal(a.d, a.markers[a.lap - 1]);
            assert.equal(Math.abs(a.lane), 1.5);
          }
        }
    }
    assert.equal(dwell.size, 20);
    assert.ok(sim.cars.every((a) => a.lap === 2 && a.end && a.d >= 2 * L));
    if (order)
      assert.deepEqual(
        sim
          .rank()
          .slice(0, 3)
          .map((x) => x.n),
        order,
      );
    assert.equal(JSON.stringify(base), original);
  }
  console.log(route.name, L, "m x 2, 40 races passed");
}
