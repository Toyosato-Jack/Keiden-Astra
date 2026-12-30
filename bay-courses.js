// The four waterfront circuits share a five-race card with the existing sprint.
// A turn is [entry, exit, fraction of 180 degrees], measured in laps.
// A mirrored half turn closes the track exactly, even with asymmetric bends.
export const circuits = [
  {
    id: 5,
    name: "お台場",
    slug: "ODAIBA",
    goal: "お台場テレビ局前",
    length: 2200,
    stations: ["台場海浜公園", "マリンデッキ", "青海埠頭", "台場シティ"],
    turns: [
      [0.153, 0.238, 0.44],
      [0.254, 0.35, 0.56],
    ],
    views: [
      [0, "テレビ局前"],
      [0.065, "台場海浜公園"],
      [0.185, "レインボー水道"],
      [0.32, "マリンデッキ"],
      [0.431, "青海観覧車"],
      [0.57, "青海埠頭"],
      [0.72, "台場シティ"],
      [0.9, "テレビ局前"],
    ],
    sky: ["#164684", "#a7cce1"],
    accent: "#38d9ff",
    sun: 1.5,
  },
  {
    id: 6,
    name: "勝どき・晴海",
    slug: "HARUMI",
    goal: "晴海埠頭",
    length: 2560,
    stations: ["晴海運河", "勝どき橋", "勝どき駅前", "晴海中央"],
    turns: [
      [0.1, 0.205, 0.35],
      [0.23, 0.339, 0.65],
    ],
    views: [
      [0, "晴海埠頭"],
      [0.063, "晴海運河"],
      [0.2, "朝潮大橋"],
      [0.31, "勝どき橋"],
      [0.412, "勝どきタワー街"],
      [0.571, "勝どき駅前"],
      [0.776, "晴海中央"],
      [0.912, "晴海埠頭"],
    ],
    sky: ["#313369", "#f2b08b"],
    accent: "#ffbb60",
    sun: 1.08,
  },
  {
    id: 7,
    name: "豊洲",
    slug: "TOYOSU",
    goal: "豊洲駅前ショッピングモール",
    length: 2400,
    stations: ["豊洲公園", "市場前", "新豊洲", "豊洲運河"],
    turns: [
      [0.138, 0.214, 0.404],
      [0.219, 0.329, 0.596],
    ],
    views: [
      [0, "豊洲駅前モール"],
      [0.07, "豊洲公園"],
      [0.23, "豊洲大橋"],
      [0.318, "市場前"],
      [0.433, "豊洲市場内"],
      [0.567, "新豊洲"],
      [0.78, "豊洲運河"],
      [0.914, "豊洲駅前モール"],
    ],
    sky: ["#165677", "#b6dce2"],
    accent: "#4af0c5",
    sun: 1.35,
  },
  {
    id: 8,
    name: "有明",
    slug: "ARIAKE",
    goal: "防災公園",
    length: 2640,
    stations: ["有明駅前", "国際展示場", "西展示棟前", "有明ガーデン"],
    turns: [
      [0.129, 0.285, 0.676],
      [0.317, 0.398, 0.324],
    ],
    views: [
      [0, "防災公園"],
      [0.07, "有明駅前"],
      [0.29, "国際展示場"],
      [0.408, "東京ビッグサイト"],
      [0.577, "西展示棟前"],
      [0.746, "有明ガーデン"],
      [0.915, "防災公園"],
    ],
    sky: ["#0e1e4c", "#9a99c7"],
    accent: "#bab0ff",
    sun: 0.78,
  },
];
export const circuitFor = (c) => circuits[c - 5];
export const wrap = (d, L) => ((d % L) + L) % L;
export function circuitPlace(route, d) {
  const f = wrap(d, route.length) / route.length;
  let name = route.views[0][1];
  for (const [u, title] of route.views) if (f >= u) name = title;
  return name;
}
export function bend(route, d) {
  const f = wrap(d, route.length / 2) / route.length;
  for (const [a, b] of route.turns) if (f > a && f < b) return true;
  return false;
}
function azimuth(route, d) {
  const f = d / route.length,
    k = f >= 0.5 ? 1 : 0;
  let a = k;
  for (const [lo, hi, s] of route.turns) {
    const t = Math.min(1, Math.max(0, (f - 0.5 * k - lo) / (hi - lo)));
    a += s * t * t * (3 - 2 * t);
  }
  return Math.PI * a;
}
// Preintegrate the actual path in metres. Map, cant, camera and rails use this table.
const lines = new Map();
export function circuitLine(route) {
  if (lines.has(route.id)) return lines.get(route.id);
  const L = route.length,
    x = new Float64Array(L + 1),
    z = new Float64Array(L + 1);
  for (let i = 1; i <= L; i++) {
    const h = azimuth(route, i - 0.5);
    x[i] = x[i - 1] + Math.cos(h);
    z[i] = z[i - 1] + Math.sin(h);
  }
  const line = (distance, lateral = 0) => {
    const d = wrap(distance, L),
      i = Math.floor(d),
      f = d - i,
      theta = azimuth(route, d);
    const curvature = azimuth(route, d + 0.5) - azimuth(route, d - 0.5);
    return {
      x: x[i] + (x[i + 1] - x[i]) * f - lateral * Math.sin(theta),
      z: z[i] + (z[i + 1] - z[i]) * f + lateral * Math.cos(theta),
      theta,
      curvature,
    };
  };
  lines.set(route.id, line);
  return line;
}
