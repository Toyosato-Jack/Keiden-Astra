import { circuitFor } from "./bay-courses.js";
// One chainage in metres for the line, its turnout routes and the race clock.
// This is a fictional sprint. The original five-race betting card stays intact.
export const RINKAI = 4,
  FINISH = 4600;
export const bridge = [540, 640, 1560, 1660];
export const platforms = [2050, 2820, 3380];
export const yard = 3840,
  loops = [...platforms, yard];
export const stationNames = ["お台場テレビ局前", "TFTビル", "ビッグサイト入口"];
export const itinerary = [
  [0, "新橋SL広場前", "発車"],
  [bridge[1], "レインボーブリッジ", "単線"],
  [platforms[0], "お台場テレビ局前", "4線駅"],
  [platforms[1], "TFTビル内", "4線駅"],
  [platforms[2], "東京ビッグサイト入口", "4線駅"],
  [yard, "東館連絡通路", "4線信号場"],
  [FINISH, "東4・5・6ホール", "10線決勝"],
];
export const locationName = (d) =>
  itinerary[
    d < 510 ? 0 : d < 1660 ? 1 : d < 2540 ? 2 : d < 3020 ? 3 : d < 3500 ? 4 : d < 4180 ? 5 : 6
  ][1];
export const enclosed = (d) => (d > 2650 && d < 2940) || (d >= 3260 && d < 3490) || d >= 3510;

const key = "keiden-rinkai-1231";
let forced = false;
try {
  forced = sessionStorage.getItem(key) === "1";
} catch {}
export const rinkaiOverride = () => forced;
export function setRinkaiOverride(value) {
  forced = !!value;
  try {
    if (forced) sessionStorage.setItem(key, "1");
    else sessionStorage.removeItem(key);
  } catch {}
}
const open = Date.parse("2026-12-31T00:00:00+09:00");
export const rinkaiActive = (now = Date.now(), override = forced) =>
  override || (open <= now && now < open + 86400000);
export const isGrandPrix = race => race > 0 && race % 5 === 0;
export const eventCourse = race => isGrandPrix(race) ? RINKAI : RINKAI + race % 5;
export function eventProgram(base, course) {
  if(circuitFor(course)) return {...base, c:course, w:4, laps:2, trains:base.trains.map(x=>({...x}))};
  if(course!==RINKAI) return base;
  return {
    ...base,
    c: RINKAI,
    w: 4,
    laps: 1,
    trains: base.trains.map((x) => ({
      ...x,
      stop: [(x.stop[0] + x.stop[1]) % platforms.length],
    })),
  };
}

// Each station has two through tracks and one platform loop per side.
// All distances use the stop marker as the local origin.
export const turnout = { start: -128, open: -84, close: 46, end: 90 };
export function offsetAt(u) {
  const { start, open, close, end } = turnout;
  const t = Math.max(0, Math.min(1, (u - start) / (open - start), (end - u) / (end - close)));
  return t * t * (3 - 2 * t);
}
const ease = (d, a, b) => {
  const t = Math.min(1, Math.max(0, (d - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function heading(d) {
  return (
    -0.68 +
    0.68 * ease(d, 120, 510) +
    0.55 * ease(d, 1650, 1900) -
    0.82 * ease(d, 2170, 2580) +
    0.27 * ease(d, 2950, 3220) +
    0.37 * ease(d, 3490, 3670)
  );
}
export const rinkaiTurn = (d) =>
  (d > 120 && d < 510) ||
  (d > 1650 && d < 1900) ||
  (d > 2170 && d < 2580) ||
  (d > 2950 && d < 3220) ||
  (d > 3490 && d < 3670);

const trunk = (d) => 0.5 * (1 - ease(d, bridge[0], bridge[1]) + ease(d, bridge[2], bridge[3]));
// Each outside track peels off its neighbour after the preceding switch.
const points = [4010, 4090, 4170, 4250];
function fan(d, row) {
  let lane = 0.5;
  for (let k = 0; k < row; k++) lane += ease(d, points[k], points[k] + 80);
  return lane;
}
export const relief = (x) => x.row % 2 === 1;
export function rinkaiLane(x, d) {
  if (d < 1800) return x.side * trunk(d);
  if (d >= points[0]) return x.side * fan(d, x.row);
  const loop = offsetAt(d - x.markers[0]) + (relief(x) ? offsetAt(d - yard) : 0);
  return x.side * (0.5 + loop);
}
export const separated = (a, b) => a.row !== b.row && a.d >= points[Math.min(a.row, b.row)] + 80;

// Only build one deck between the converging and diverging turnouts.
export const railRuns = [{ from: bridge[1], to: bridge[2], lane: () => 0 }];
for (const side of [-1, 1]) {
  const lane = (d) => side * trunk(d);
  railRuns.push({ from: -340, to: bridge[1], lane }, { from: bridge[2], to: FINISH + 128, lane });
  for (const marker of loops)
    railRuns.push({
      from: marker + turnout.start,
      to: marker + turnout.end,
      branch: true,
      lane: (d) => side * (0.5 + offsetAt(d - marker)),
    });
  points.forEach((from, k) =>
    railRuns.push({
      from,
      to: FINISH + 128,
      branch: true,
      lane: (d) => side * fan(d, k + 1),
    }),
  );
}
export function rinkaiTracks(d) {
  const lanes = [];
  for (const r of railRuns) {
    if (d < r.from || d > r.to) continue;
    const l = r.lane(d);
    if (!lanes.includes(l)) lanes.push(l);
  }
  return lanes;
}
