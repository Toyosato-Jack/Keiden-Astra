import {wrap,monkeyZone} from "./takao.js";
import { FINISH, RINKAI, bridge, platforms, rinkaiLane } from "./rinkai.js";

// The odometer never wraps. 's' is the centre of the whole consist on the
// Shimbashi–East Hall line. Switch cabs in place when the direction reverses.
export const legs = 40,
  distance = FINISH * legs,
  halfTrain = 24.35;
export const limits = [bridge[0] - 30, bridge[3] + 30];
export const protectedSpan = (s) => s >= limits[0] && s <= limits[1];
export const speeds = { idol: 1000, min: 200, max: 500 };
export const lossLimit = 30;
export function specialJob(job, active) {
  // Keep the stored contract/seed intact. A new departure can fall on another day.
  if (!active || !job.last) return job;
  return { ...job, p: { ...job.p, air: true, c: RINKAI, w: 4, laps: legs } };
}
export function locate(d) {
  const leg = Math.min(legs - 1, Math.max(0, Math.floor(d / FINISH)));
  const dir = leg % 2 ? -1 : 1;
  return { leg, dir, s: dir === 1 ? d - leg * FINISH : (leg + 1) * FINISH - d };
}
export function airLane(x, s) {
  // Directional running tracks between stations. Fan back out into each
  // consist's departure or arrival road before reversing.
  if (s > 3980 || s < 255) return rinkaiLane(x, s);
  const split = s < 435 ? (s - 255) / 180 : s > 3800 ? (3980 - s) / 180 : 1;
  const t = split * split * (3 - 2 * split);
  return Math.abs(rinkaiLane(x, s)) * (x.side + (x.dir - x.side) * t);
}
export function sampleAir(x, odometer) {
  Object.assign(x, locate(odometer));
  x.d = x.s + halfTrain * x.dir;
  x.lane = airLane(x, x.d);
}

export function shuttleRace(cars, random) {
  let time = 0,
    hits = 0,
    token = 0;
  const [west, east] = limits;
  const inBlock = (x) => x.s > west && x.s < east;
  for (const x of cars) {
    x.air = true;
    x.kmh = x.express
      ? speeds.idol
      : speeds.min + Math.floor(random() * (speeds.max - speeds.min + 1));
    x.kick = 0;
    x.queued = 0;
    // The original course has four stops and the sprint has three.
    // This marker selects a turnout only. No station dwell is scheduled.
    x.markers = [platforms[x.stop[0] % platforms.length]];
    Object.assign(x, locate(x.d));
  }
  function tick() {
    time += 0.05;
    // Sub-step at 200 Hz so a 1000 km/h cab cannot tunnel past a signal.
    for (let part = 0; part < 10; part++) {
      const active = cars.filter((x) => !x.out && !x.end);
      const crossing = active.find(inBlock);
      token = crossing?.dir || 0;
      const entrants = [];
      for (const x of active) {
        const stop = x.dir === 1 ? west : east,
          gap = x.dir * (stop - x.s);
        x.step = x.kmh / 720;
        x.waiting = false;
        if (x.kick > 0) {
          x.step = -0.39;
          x.kick = Math.max(0, x.kick - 0.005);
        }
        if (gap >= 0 && gap < x.step) {
          x.toStop = gap;
          entrants.push(x);
        }
      }
      entrants.sort(
        (a, b) => b.queued - a.queued || a.toStop / a.step - b.toStop / b.step || a.n - b.n,
      );
      if (!token && entrants.length) token = entrants[0].dir;
      for (const x of entrants)
        if (x.dir !== token) {
          x.step = x.toStop;
          x.waiting = true;
        }
      // Work from the head of each convoy, propagating the queue backwards.
      for (const dir of [1, -1]) {
        const train = active.filter((x) => x.dir === dir).sort((a, b) => dir * (b.s - a.s));
        for (let i = 1; i < train.length; i++) {
          const rear = train[i];
          if (rear.kick > 0) continue;
          for (let j = i - 1; j >= 0; j--) {
            const front = train[j],
              gap = dir * (front.s - rear.s);
            if (gap > 58) break;
            if (front.kick > 0 || Math.abs(front.lane - rear.lane) > 0.62) continue;
            // Once the rear cab is clear, do not propagate a slowdown from
            // the open racing lanes back into the single-track section.
            const clear = dir > 0 ? rear.s >= east : rear.s <= west;
            if (clear && rear.s > west - 65 && rear.s < east + 65) continue;
            const convoy =
              !clear &&
              (front.waiting || inBlock(rear) || (front.s > west - 65 && front.s < east + 65));
            if (convoy) {
              const allowed = Math.max(0, gap - 53 + front.step);
              if (allowed < rear.step) {
                rear.step = allowed;
                rear.waiting = allowed < 0.001;
              }
              break;
            }
            if (
              front.kmh < rear.kmh &&
              gap >= 46 &&
              gap + front.step - rear.step < 49 &&
              front.s > 78 &&
              front.s < FINISH - 78 &&
              front.d > 35
            ) {
              front.kick = 0.25;
              front.step = 0;
              front.struck = (front.struck || 0) + 1;
              hits++;
              break;
            }
          }
        }
      }
      for (const x of active) {
        x.queued = x.waiting ? x.queued + 0.005 : 0;
        x.d = Math.min(distance, x.d + x.step);
        Object.assign(x, locate(x.d));
        // Snap exactly to a signal in odometer space to avoid float creep.
        if (x.waiting && Math.abs(x.s - (x.dir === 1 ? west : east)) < 1e-5) {
          x.s = x.dir === 1 ? west : east;
          x.d = x.leg * FINISH + (x.dir === 1 ? x.s : FINISH - x.s);
        }
        x.lane = airLane(x, x.s);
        if (x.d >= distance) x.end = time;
      }
    }
    for (const x of cars) {
      x.lap = x.end ? legs : x.leg;
      x.vv = x.out || x.end ? 0 : Math.abs(x.step) * 200;
      x.state = x.end
        ? "入線"
        : x.out
          ? "脱落"
          : x.waiting
            ? "単線待ち"
            : x.kick > 0
              ? "追突"
              : x.dir > 0
                ? "往路"
                : "復路";
    }
  }
  return {
    cars,
    tick,
    get time() {
      return time;
    },
    get token() {
      return token;
    },
    get hits() {
      return hits;
    },
    rank: () => cars.filter((x) => !x.out).sort((a, b) => b.d - a.d || a.n - b.n),
  };
}

// Flight input, damage and timing use real seconds. No frame-rate based hit rolls.
export function flightState(random = Math.random) {
  return {
    random,
    clock: 0,
    side: 0,
    axisX: 0,
    axisY: 0,
    keys: new Set(),
    s: 0,
    next: 5 + random() * 3,
    wave: [],
    hits: 0,
    bank: 0,
    evade: 0,
    ready: 0,
    protect: 0,
    flash: 0,
    alert: 0,
    evaded: 0,
  };
}
export function dodge(f) {
  if (f.ready > 0) return false;
  f.evade = 1.45;
  f.ready = 2.65;
  f.roll = f.side > 0 ? -1 : 1;
  return true;
}
export const lateralReach = 4.8;
export function advanceFlight(f, dt) {
  f.clock += dt;
  for (const name of ["evade", "ready", "protect", "flash", "alert", "evaded"])
    f[name] = Math.max(0, f[name] - dt);
  const held = (k, c) => Number(f.keys.has(k) || f.keys.has(c));
  const dx = f.axisX + held("ArrowRight", "KeyD") - held("ArrowLeft", "KeyA");
  const dy = f.axisY + held("ArrowUp", "KeyW") - held("ArrowDown", "KeyS");
  // The controls are always relative to the two termini. Trains can reverse
  // without moving or turning the player's helicopter.
  f.s = f.takao?wrap(f.s+dy*570*dt):Math.min(FINISH, Math.max(0, f.s + dy * 570 * dt));
  f.side = Math.max(-1, Math.min(1, f.side + dx * dt * 2.3));
  f.bank = f.side + (f.evade > 0 ? f.roll * Math.sin((Math.PI * f.evade) / 1.45) * 1.35 : 0);
  let shout = false;
  if (f.clock >= f.next) {
    f.next = f.clock + 7 + f.random() * 3.8;
    const size = 2 + Math.floor(f.random() * 3);
    f.wave = Array.from({ length: size }, (_, i) => ({
      at: f.clock + 1.9 + 0.46 * i,
      side: f.side,
      index: i,
      done: false,
    }));
    f.alert = 1.8;
    shout = true;
  }
  let hit = false;
  for (const u of f.wave) {
    if (!u.done && f.clock >= u.at) {
      u.done = true;
      if (f.evade > 0 || Math.abs(u.side - f.side) > 0.48) f.evaded = 0.55;
      else {
        f.hits = Math.min(lossLimit, f.hits + 1);
        f.flash = 0.32;
        hit = true;
      }
    }
  }
  f.wave = f.wave.filter((u) => f.clock < u.at + 0.43);
  return { hit, shout, lost: f.hits >= lossLimit };
}
export const shotBlocked = (f, train) => f.takao ? (monkeyZone(f.s)||!!train&&monkeyZone(train.s)) : protectedSpan(f.s) || (!!train && protectedSpan(train.s));
