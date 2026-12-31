// All positions are chainage in metres. Rendering, routing, signals and radar share them.
import {
  offsetAt,
  rinkaiActive,
  rinkaiOverride,
  setRinkaiOverride,
  isGrandPrix,
} from "./rinkai.js";
const key = "keiden-calendar-v1";
const options = ["auto", "normal", "bay", "spring"];
let choice = "auto";
try {
  const saved = sessionStorage.getItem(key);
  if (options.includes(saved)) choice = saved;
  else if (rinkaiOverride()) choice = "bay";
} catch {}
export const seasonOverride = () => choice;
export function pickSeason(value) {
  if (!options.includes(value)) return;
  choice = value;
  setRinkaiOverride(value === "bay");
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}
export function season(now = Date.now(), override = choice) {
  if (override !== "auto") return override;
  if (now >= Date.UTC(2026, 11, 31, 15) && now < Date.UTC(2027, 0, 3, 15))
    return "spring";
  return rinkaiActive(now, false) ? "bay" : "normal";
}
export const TAKAO = 9,
  MOUNT = 5200,
  SUMMIT = 3900,
  leap = [4510, 4720];
export const landmarks = [
  [0, "KO高尾", "高架駅"],
  [580, "高尾山口", "単線から複線へ"],
  [820, "お土産街", "参道"],
  [1050, "清滝", "ケーブルカー"],
  [1510, "すれ違い場", "停車中"],
  [1960, "高尾山駅", "ケーブルカー"],
  [2460, "さる園", "登山単線"],
  [2890, "呪われた駄菓子屋", "複線"],
  [3530, "薬王院", "単線区間あり"],
  [SUMMIT, "高尾山頂", "初日の出"],
  [4370, "稲荷山", "ジャンプ台"],
  [4615, "空中飛躍", "夜空"],
  [4830, "高尾山口の美術館", "着地"],
  [MOUNT, "KO高尾", "決勝"],
];
export const mountStops = [580, 1050, 2890, SUMMIT];
export const wrap = (d) => ((d % MOUNT) + MOUNT) % MOUNT;
export const mountPlace = (d) => {
  const s = wrap(d);
  for (let i = 1; i < landmarks.length; i++)
    if (s < (landmarks[i][0] + landmarks[i - 1][0]) / 2)
      return landmarks[i - 1][1];
  return "KO高尾";
};
export const monkeyZone = (d) =>
  [2460, SUMMIT].some((m) => Math.abs(wrap(d) - m) < 155);
export function springProgram(base, race) {
  if (!isGrandPrix(race)) return { ...base, spring: true };
  return {
    ...base,
    spring: true,
    c: TAKAO,
    laps: 1,
    w: 0,
    trains: base.trains.map((x) => ({ ...x, stop: [x.stop[0]] })),
  };
}
export function springJob(job) {
  const p = job.last
    ? { ...job.p, c: TAKAO, air: true, laps: 20, w: 0, spring: true }
    : springProgram(job.p, job.r);
  return { ...job, p };
}
export const single = [
  [205, 405],
  [1195, 1415],
  [1605, 1860],
  [2050, 2330],
  [3030, 3100],
  [3200, 3270],
  [3370, 3440],
];
export const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export function split(d) {
  const s = wrap(d);
  for (const [a, b] of single) {
    if (s < a - 40) break;
    if (s <= b + 40) return 0.5 * smooth(Math.max(a - s, s - b) / 40);
  }
  return 0.5;
}
export function mountLane(x, d) {
  const s = wrap(d),
    side = s > 1300 && s < 1710 ? -1 : x.side;
  return (
    side *
    (split(s) +
      (!x.takaoAir && x.markers?.length && d >= 0
        ? offsetAt(d - x.markers[0])
        : 0))
  );
}
export function mountTracks(d) {
  const s = wrap(d),
    w = split(s);
  if (!w) return [0];
  for (const m of mountStops) {
    const extra = offsetAt(s - m);
    if (extra) return [-w, w, -w - extra, w + extra];
  }
  return [-w, w];
}
// The two single cable sections behave as one block: the other road holds a local car.
export function mergeLimit(x, limit) {
  for (const [a, b] of single) {
    if (a === 1605) continue;
    if (limit < (a === 1195 ? 1860 : b) + 40) return Math.max(a - 52, limit);
  }
  return Infinity;
}
export function mountainRace(cars, random, laps) {
  let time = 0,
    hits = 0;
  const distance = laps * MOUNT;
  for (const x of cars)
    Object.assign(x, {
      takaoAir: true,
      dir: 1,
      s: wrap(x.d),
      leg: 0,
      kick: 0,
      kmh: x.express ? 1000 : 200 + Math.floor(301 * random()),
    });
  function tick() {
    time += 0.05;
    const active = cars.filter((x) => !x.out && !x.end);
    for (const x of active) {
      if (x.kick > 0) continue;
      for (const y of active) {
        const gap = wrap(y.d - x.d);
        if (
          y === x ||
          y.kmh >= x.kmh ||
          y.kick > 0 ||
          gap < 40 ||
          gap > 52 ||
          Math.abs(x.lane - y.lane) > 0.6
        )
          continue;
        if (gap - (x.kmh - y.kmh) / 72 <= 46) {
          y.kick = 0.25;
          hits++;
        }
      }
    }
    for (const x of active) {
      const step = x.kick > 0 ? -64 : x.kmh / 3.6;
      x.vv = Math.abs(step);
      x.d = Math.min(distance, x.d + step * 0.05);
      x.kick = Math.max(0, x.kick - 0.05);
      x.s = wrap(x.d);
      x.leg = x.lap = Math.max(0, Math.floor(x.d / MOUNT));
      x.lane = mountLane(x, x.d);
      if (x.d >= distance) x.end = time;
      x.state = x.end ? "入線" : x.kick > 0 ? "追突" : mountPlace(x.d);
    }
  }
  return {
    cars,
    tick,
    get time() {
      return time;
    },
    get hits() {
      return hits;
    },
    rank: () =>
      cars.filter((x) => !x.out).sort((a, b) => b.d - a.d || a.n - b.n),
  };
}
