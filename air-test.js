import assert from "node:assert/strict";
import { assign } from "./last.js";
import { simulation, animationState } from "./engine.js";
import { rinkaiActive, FINISH, RINKAI } from "./rinkai.js";
import {
  specialJob,
  locate,
  legs,
  distance,
  protectedSpan,
  flightState,
  advanceFlight,
  dodge,
  shotBlocked,
} from "./air-race.js";

assert.equal(rinkaiActive(Date.parse("2026-12-30T15:00:00Z"), false), true);
assert.equal(rinkaiActive(Date.parse("2026-12-31T15:00:00Z"), false), false);
const normal = assign({}, null, 434, false);
assert.equal(specialJob(normal, true), normal);
const pending = assign({}, null, 134, true);
assert.equal(specialJob(pending, false).p.laps, 20);
assert.equal(specialJob(pending, true).p.laps, 40);
assert.equal(pending.p.air, undefined);
assert.equal(distance, 184000);
assert.deepEqual(locate(FINISH + 35), { leg: 1, s: FINISH - 35, dir: -1 });
assert.equal(locate(FINISH * 2).s, 0);
assert.equal(locate(distance).s, 0);
assert.equal(shotBlocked({ s: 1041 }, null), true);
assert.equal(shotBlocked({ s: 1710 }, { s: 1650 }), true);
assert.equal(shotBlocked({ s: 435 }, { s: 410 }), false);

let queued = 0,
  bumps = 0,
  worst = 0;
for (let n = 1; n <= 12; n++) {
  const job = specialJob(assign({}, null, n * 1887, true), true),
    p = job.p;
  assert.equal(p.c, RINKAI);
  const sim = simulation(p);
  const idol = sim.cars[job.idol - 1],
    legsSeen = new Set();
  for (let x of sim.cars) {
    if (x === idol) assert.equal(x.kmh, 1000);
    else assert.ok(200 <= x.kmh && x.kmh <= 500);
  }
  const samples = animationState(sim);
  while (!idol.end && sim.time < 3600) {
    samples.tick();
    legsSeen.add(idol.leg);
    const bridge = sim.cars.filter((x) => !x.out && x.s > 510 && x.s < 1690);
    assert.ok(bridge.every((x) => x.dir === bridge[0].dir));
    for (const x of sim.cars) {
      if (x.waiting) {
        queued++;
        assert.ok(x.s <= 510 || x.s >= 1690);
      }
      if (x.kick > 0) assert.ok(!protectedSpan(x.s));
      if (!x.waiting && !x.kick && x === idol && bridge.length === 0 && x.s > 1900 && x.s < 3700)
        assert.ok(Math.abs(x.vv * 3.6 - 1000) < 0.01);
    }
    if (sim.time > 15 && n === 3 && !sim.removed && bridge.length && bridge[0] !== idol) {
      bridge[0].out = true;
      sim.removed = true;
    }
    if (Math.round(sim.time * 20) % 20 === 0) {
      samples.sample(0.5);
      for (const x of samples.cars) {
        assert.ok(Number.isFinite(x.lane));
        assert.ok(x.d >= -340 && x.d <= FINISH + 25);
      }
    }
  }
  assert.ok(idol.end);
  assert.equal(idol.d, distance);
  assert.equal(idol.s, 0);
  assert.equal(legsSeen.size, legs);
  bumps += sim.hits;
  worst = Math.max(worst, idol.end);
}
assert.ok(queued > 0 && bumps > 0);
const heli = flightState(() => 0.5);
for (let j = 0; j < 10000 && heli.hits < 30; j++) {
  const { lost } = advanceFlight(heli, 0.05);
  assert.equal(lost, heli.hits >= 30);
}
assert.equal(heli.hits, 30);
assert.ok(heli.clock < 200);
const pilot = flightState(() => 0.4);
for (let i = 0; i < 50; i++) {
  advanceFlight(pilot, 0.05);
  assert.equal(pilot.s, 0);
}
pilot.wave = [{ at: pilot.clock + 0.18, side: 0 }];
dodge(pilot);
assert.equal(dodge(pilot), false);
advanceFlight(pilot, 0.21);
assert.equal(pilot.hits, 0);
pilot.axisX = 1;
pilot.axisY = 1;
advanceFlight(pilot, 1.5);
assert.equal(pilot.s, 855);
pilot.axisX = pilot.axisY = 0;
advanceFlight(pilot, .5);
assert.equal(pilot.s, 855);
pilot.axisY = -1;
advanceFlight(pilot, .5);
assert.equal(pilot.s, 570);
pilot.wave = [{ at: pilot.clock + 0.02, side: 0 }];
advanceFlight(pilot, 0.04);
assert.equal(pilot.hits, 0);
console.log({ races: 12, legs, queued, bumps, worst });
