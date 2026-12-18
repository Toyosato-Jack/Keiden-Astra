import assert from "node:assert/strict";
import {
  length,
  program,
  simulation,
  stops,
  tracksAt,
  laneAt,
} from "./engine.js";
let passes = 0,
  slowest = 0;
for (let c = 0; c < 4; c++) {
  let L = length(c);
  for (let u of stops) {
    assert.equal(tracksAt(u * L, L).length, 4);
    assert.equal(tracksAt(u * L + 125, L).length, 2);
  }
  for (let d = 0; d < L; d++) assert.ok([2, 4].includes(tracksAt(d, L).length));
}
for (let i = 0; i < 120; i++) {
  let p = program(9327137 * i + 79, i + 1),
    s = simulation(p),
    L = length(p.c);
  let last = s.rank()[0].n,
    steps = 0;
  while (s.time < 340 && !s.cars.every((a) => a.end)) {
    s.tick();
    if (++steps % 5 !== 0) continue;
    let lead = s.rank()[0].n;
    if (last !== lead) passes++;
    last = lead;
    for (const a of s.cars) {
      if (a.end) continue;
      assert.ok(tracksAt(a.d, L).some((t) => Math.abs(t - a.lane) < 1e-7));
      for (const b of s.cars) {
        if (b.end || a.n === b.n || b.side !== a.side) continue;
        const gap = (((b.d - a.d) % L) + L) % L;
        if (gap < 54) {
          const space = Math.abs(a.lane - laneAt(b, b.d - gap));
          if (space < 0.75)
            throw Error(
              JSON.stringify([i, s.time, a.d, b.d, a.n, b.n, space, gap]),
            );
        }
      }
    }
  }
  assert.ok(
    s.time < 340,
    JSON.stringify([i, s.cars.map((a) => [a.n, a.d, a.vv, a.lap])]),
  );
  assert.ok(s.cars.every((a) => a.lap === 2));
  slowest = Math.max(slowest, s.time);
}
console.log("PASS", passes, slowest);
import { animationState } from "./engine.js";
let sim = simulation(program(9, 1)),
  state = animationState(sim);
for (let j = 0; j < 60; j++) state.tick();
let samples = [];
for (let i = 0; i < 60; i++) {
  if (i % 3 === 0) state.tick();
  state.sample((i % 3) / 3);
  samples.push(state.cars.find((a) => a.row === 0).d);
}
assert.equal(new Set(samples).size, 60);
assert.ok(samples.slice(1).every((d, i) => d > samples[i]));
console.log("60 distinct poses per simulated second");
