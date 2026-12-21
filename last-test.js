import assert from "node:assert/strict";
import {
  assign,
  archive,
  advanceOffer,
  offer,
  depart,
  finalStake,
  tourShot,
} from "./last.js";
import {
  newCut,
  readCollection,
  countAttack,
  revealLine,
  collectionKey,
  resetRecords,
  clearMessages,
  reachedTerminus,
} from "./ending.js";
import { simulation, length } from "./engine.js";
const saved = new Map();
const storage = {
  getItem: (k) => saved.get(k),
  setItem: (k, v) => saved.set(k, v),
  removeItem: (k) => saved.delete(k),
};
const record = (n) => ({
  seen: Array.from({ length: n }, (_, i) => i + 1),
  hits: n,
});
assert.equal(archive(record(10)), "");
assert.equal((archive(record(11)).match(/？？？/g) || []).length, 9);
assert.equal(archive(record(19), true), "");
assert.equal(
  (archive(record(20), true).match(/class="read"/g) || []).length,
  20,
);
const bank = { r: 5, money: 1999 };
assert.equal(offer(bank), false);
bank.r = 6;
bank.money = 2000;
assert.equal(offer(bank), false);
bank.money = 1999;
const draws = [];
for (; bank.r <= 70; bank.r++) {
  const show = offer(bank, () => (bank.r % 2 === 0 ? 0 : 0.999));
  assert.equal(offer(JSON.parse(JSON.stringify(bank))), show);
  if (show) draws.push(bank.r);
  advanceOffer(bank);
}
assert.equal(draws[0], 6);
for (const [i, n] of draws.slice(1).entries())
  assert.ok(n - draws[i] >= 4 && n - draws[i] <= 8);
saved.set(collectionKey, JSON.stringify(record(19)));
for (let r = 1; r <= 6; r++) {
  const b = { missionR: r };
  const job = assign(b, storage, 334555 + r);
  assert.equal(Boolean(job.last), r % 3 === 0);
  assert.equal(assign(b, storage, 123), job);
  depart(job, storage);
  const state = storage.getItem(collectionKey);
  depart(JSON.parse(JSON.stringify(job)), storage);
  assert.equal(storage.getItem(collectionKey), state);
  if (!job.last) {
    const cut = newCut("idol", 0);
    countAttack(cut, storage);
    resetRecords(storage);
    assert.equal(cut.silent, true);
    assert.equal(cut.line, null);
    revealLine(cut, storage);
    assert.equal(readCollection(storage).seen.length, 19);
    continue;
  }
  assert.equal(job.stake, finalStake);
  const sim = simulation(job.p),
    idol = sim.cars[job.idol - 1];
  const visits = new Set(
    Array.from({ length: 10 }, (_, i) => tourShot(sim.cars, i / 10).x.n),
  );
  assert.equal(visits.size, 10);
  const start = idol.d;
  while (!idol.end && sim.time < 680) {
    sim.tick();
    assert.equal(idol.vv, 1000 / 3.6);
  }
  assert.equal(idol.lap, 20);
  assert.ok(
    Math.abs(idol.end - (length(job.p.c) * 20 - start) / (1000 / 3.6)) < 0.001,
  );
  assert.equal(sim.cars[job.client - 1].markers.length, 20);
  if (r === 6) {
    const cut = newCut("idol", 0);
    cut.last = true;
    countAttack(cut, storage);
    revealLine(cut, storage);
    assert.equal(cut.remaining, 0);
    assert.equal(readCollection(storage).hits, 24);
  }
}
// A login can start a special race with a fresh or unfinished archive.
for (let c = 0; c < 4; c++) {
  saved.set(collectionKey, JSON.stringify({ hits: 7, seen: [12] }));
  assert.equal(clearMessages(storage), false);
  const g = { money: 5400, bets: [{ t: 1, unit: 3, keys: ["1"] }] };
  const pending = assign(g, storage, 393 + c);
  const job = assign(g, storage, 1311 + c, true);
  assert.equal(job.resume, pending);
  assert.equal(assign(g, storage, 1, true), job);
  const sim = simulation({ ...job.p, c });
  const idol = sim.cars[job.idol - 1];
  const d = idol.d;
  while (!idol.end && sim.time < 190) {
    sim.tick();
    assert.equal(idol.vv, 1000 / 3.6);
  }
  assert.equal(idol.lap, 20);
  assert.ok(Math.abs(idol.end - ((length(c) * 20 - d) * 3.6) / 1000) < 0.001);
  const cut = newCut("idol", 0);
  cut.last = true;
  countAttack(cut, storage, () => 0);
  revealLine(cut, storage);
  const record = readCollection(storage);
  assert.equal(reachedTerminus(record), true);
  assert.deepEqual(record.seen, [12, 1]);
  assert.equal((archive(record, true).match(/？？？/g) || []).length, 18);
  const before = JSON.stringify(g);
  saved.set("keiden3", before);
  assert.equal(clearMessages(storage), true);
  assert.deepEqual(readCollection(storage), { hits: 8, seen: [] });
  assert.equal(storage.getItem("keiden3"), before);
}
console.log(
  "PASS: help, rescue draws, silent turns, event cadence, 10 camera targets, 20 laps at 1000 km/h, all messages",
);
