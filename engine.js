export const courses = ["オフィス街", "住宅地", "トンネル", "田舎"],
  stations = [
    "中央ターミナル 虎ノ門ヒルズ前 新都心 汐留ベイ",
    "桜ヶ丘中央 つつじ台 緑町 光が丘",
    "山麓 峠ノ湯 奥谷 霧ヶ峰口",
    "田中 稲穂 上ノ原 かかし前",
  ].map((x) => x.split(" ")),
  weather = ["晴", "曇", "小雨", "雨"],
  track = ["良", "良", "稍重", "重"],
  types = ["新幹線", "特急", "通勤形", "地下鉄", "レトロ"],
  names =
    "ハヤテスカイ ブルーアロー イエローサンダー コマチルージュ ナイトホーク アカイイナズマ サクラライナー ムラサキノユメ ゴールドラッシュ ミドリノカゼ オレンジバレット ウグイスマル アオゾラトレイン シルバーメテオ クロガネ号 ヤマビコ".split(
      " ",
    ),
  colors =
    "03ceb4 1463d4 ffcc00 ed2555 18326b d92420 ff8fad 8653ca e7ab32 17b679 ff7013 a2ce29 22baff 818cb1 292d35 a82f20"
      .split(" ")
      .map((s) => "#" + s),
  frames = [
    "#fff",
    "#141822",
    "#f3334c",
    "#2974fb",
    "#ffda29",
    "#10af63",
    "#ff8024",
    "#ff93cb",
  ],
  frame = (n) => (n < 7 ? n : n < 9 ? 7 : 8);
export const tickets = [
    "単勝",
    "複勝",
    "枠連",
    "電連",
    "ワイド",
    "電単",
    "3連複",
    "3連単",
    "TOP5",
  ],
  count = [1, 1, 2, 2, 2, 2, 3, 3, 5],
  cut = [20, 20, 22.5, 22.5, 22.5, 25, 25, 27.5, 30],
  ordered = (t) => [5, 7, 8].includes(t),
  A = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  rand = (s) => () =>
    (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
export const length = (c) => [1800, 2100, 2300, 2540][c],
  stops = [0.12, 0.36, 0.61, 0.85],
  tunnels = [
    [[0.44, 0.49]],
    [],
    [
      [0.16, 0.31],
      [0.4, 0.57],
      [0.66, 0.81],
    ],
    [[0.68, 0.78]],
  ],
  inside = (c, u) => tunnels[c].some(([a, b]) => u >= a && u < b);
export function program(seed, idx, history = {}) {
  let r = rand(seed),
    c = (idx + Math.floor(r() * 4)) % 4,
    w = Math.floor(r() * 4),
    ids = A(16, (i) => i),
    score = () => Math.round(63 + r() * 35);
  c = (idx - 1) % 4;
  if (idx === 1) w = 0;
  let trains = A(10, (i) => {
    let id = ids.splice(Math.floor(r() * ids.length), 1)[0],
      k =
        id < 5 ? 0 : id < 9 || id === 15 ? 1 : id < 13 ? 2 : id === 13 ? 3 : 4,
      p = rand(id * 99177 + 523),
      base = [100, 91, 81, 78, 75][k],
      v = base - p() * 9,
      a = 149 - base * 0.85 + p() * 16,
      b = 148 - base * 0.8 + p() * 15,
      h = 70 + p() * 30,
      s = 70 + p() * 30,
      fit = A(4, () => 68 + p() * 32),
      form = score(),
      prev = history[id] || 1 + Math.floor(r() * 10);
    let rating =
      v * [0.17, 0.28, 0.2, 0.38][c] +
      a * [0.24, 0.16, 0.12, 0.09][c] +
      b * [0.14, 0.11, 0.08, 0.08][c] +
      h * (c === 2 ? 0.25 : 0.1) +
      s * 0.1 +
      fit[c] * 0.12 +
      form * 0.13 -
      prev * 0.34;
    return {
      n: i + 1,
      id,
      k,
      v,
      a,
      b,
      h,
      s,
      fit: fit[c],
      form,
      prev,
      rating,
      stop: [(r() * 4) | 0, (r() * 4) | 0],
    };
  });
  let sorted = [...trains].sort((a, b) => b.rating - a.rating);
  sorted.forEach((x, i) => {
    x.pop = i + 1;
    x.weight = Math.exp((x.rating - sorted[0].rating) / 4);
  });
  return { seed, c, w, trains };
}
export function pick(P, r, skip = []) {
  let pool = P.trains.filter((x) => !skip.includes(x.n)),
    v = r() * pool.reduce((a, x) => a + x.weight + 0.035, 0);
  return (pool.find((x) => (v -= x.weight + 0.035) <= 0) || pool[0]).n;
}
export const key = (t, ns) =>
  (ordered(t) ? ns : [...ns].sort((a, b) => a - b)).join("-");
export function combos(t, rows) {
  let out = new Set();
  function add(ns) {
    if (ns.length === count[t]) return out.add(key(t, ns));
    for (let n of rows[ns.length] || [])
      if (!ns.includes(n) || t === 8 || (t === 2 && n >= 7)) add([...ns, n]);
  }
  add([]);
  return [...out];
}
export function market(G) {
  let P = G.list[G.i],
    r = rand(P.seed + 923),
    m = A(9, () => ({ sum: 0, v: {} }));
  function vote(t, k, n) {
    let x = m[t];
    x.sum += n;
    x.v[k] = (x.v[k] || 0) + n;
  }
  for (let t = 0; t < 9; t++) {
    let rng = t === 8 ? rand(G.list[0].seed + 95) : r;
    for (let j = 0; j < (t === 8 ? 4200 : 6500); j++) {
      let ns = [];
      for (let l = 0; l < count[t]; l++)
        ns.push(pick(t === 8 ? G.list[l] : P, rng, t === 8 ? [] : ns));
      vote(t, key(t, t === 2 ? ns.map(frame) : ns), 1 + ((rng() * 5) | 0));
    }
  }
  for (let x of [...G.bets, ...G.top])
    for (let k of x.keys) vote(x.t, k, x.unit);
  return m;
}
export function odds(G, M, t, k, win) {
  let { sum, v } = M[t],
    n = v[k] || 1,
    multi = t === 1 || t === 4,
    div = multi ? 3 : 1;
  let pool = sum * (1 - cut[t] / 100) + (t === 8 ? G.carry / 100 : 0);
  if (multi && win) {
    let h = win.filter((k) => v[k]);
    pool = (pool - h.reduce((a, k) => a + v[k], 0)) / Math.max(1, h.length) + n;
  } else pool /= div;
  return Math.max(1, Math.floor((pool * 10) / n) / 10);
}
export function settle(G, M, order) {
  let ns = order.map((x) => x.n),
    top = ns.slice(0, 3),
    pair = top.slice(0, 2);
  G.winners.push(ns[0]);
  order.forEach((x, i) => (G.history[x.id] = i + 1));
  let sets = [
      [ns[0]],
      top,
      pair.map(frame),
      pair,
      top,
      pair,
      top,
      top,
      G.winners,
    ],
    paid = 0;
  let pays = sets.map((ns, t) => {
    if (t === 8 && G.i !== 4) return [];
    let wins =
      t === 4
        ? combos(t, [top, top])
        : t === 1
          ? top.map(String)
          : [key(t, ns)];
    return wins.map((k) => {
      let price = Math.round(100 * odds(G, M, t, k, wins)),
        units = (t === 8 ? G.top : G.bets).reduce(
          (a, b) => a + (b.t === t && b.keys.includes(k) ? b.unit : 0),
          0,
        );
      paid += price * units;
      return { k, price, units, votes: M[t].v[k] || 0 };
    });
  });
  if (G.i === 4) G.carry = pays[8][0].votes ? 0 : G.carry + M[8].sum * 70;
  G.money += paid;
  G.result = { order, pays, paid };
}
export const straight = (c) => [300, 510, 460, 710][c];
export function simulation(P) {
  let { c, w } = P,
    L = length(c),
    r = rand(P.seed + 225),
    grip = [1, 0.99, 0.93, 0.85][w],
    time = 0;
  let cars = P.trains.map((x) => ({
    ...x,
    d: 0,
    state: "発車待ち",
    changes: [],
    lane: x.n - 5.5,
    target: x.n - 5.5,
    vv: 0,
    delay: r() < 0.14 ? 1 + r() * 2 : r() * 0.5,
    event: r() < 0.17 ? L * (0.4 + r()) : Infinity,
    lap: 0,
    luck: 0.94 + r() * 0.12,
    wait: 0,
  }));
  function tick() {
    time += 0.05;
    let ranked = [...cars].sort((a, b) => b.d - a.d);
    for (let x of ranked) {
      if (x.end) {
        x.vv = Math.max(0, x.vv - 0.3);
        x.d += x.vv * 0.05;
        continue;
      }
      let u = (x.d / L) % 1,
        turn = Math.abs((x.d % (L / 2)) - L / 4) < (L / 2 - straight(c)) / 2,
        remaining = 2 * L - x.d,
        stop = x.lap < 2 ? (x.lap + stops[x.stop[x.lap]]) * L - x.d : Infinity,
        accel = (2.6 + (x.a - 60) * 0.125) * grip,
        brake = 8 * grip,
        max =
          (29 + x.v * 0.42) *
          (turn ? 0.63 + x.b * 0.0037 : 1) *
          x.luck *
          (0.68 + x.form * 0.002 + x.fit * 0.002) *
          (1 - ((100 - x.h) * 0.003 * x.d) / L) *
          grip;
      if (inside(c, u)) max *= 0.6 + x.fit * 0.0047;
      if (remaining < 310) max *= 1 + x.s * 0.0024;
      x.state = remaining < 310 ? "スパート" : "走行";
      if (time < x.delay) {
        x.state = x.delay > 1 ? "出遅れ" : "発車";
        continue;
      }
      if (x.wait > 0) {
        x.wait -= 0.05;
        x.state = "停車";
        continue;
      }
      if (x.d > x.event && x.d < x.event + 95) {
        max *= 0.46;
        x.state = "点検減速";
      }
      max = Math.min(max, Math.sqrt(2 * brake * Math.max(0, stop)));
      if (stop < 90) x.state = "制動";
      // Reserve a turnout before entering it. The rear car follows the same path.
      let diff = stop - 79;
      if (diff < 0 && diff > -4 && x.changeLap !== x.lap) {
        x.changeLap = x.lap;
        let next = x.target + (x.n % 2 ? -1 : 1);
        if (
          Math.abs(next) <= 5.5 &&
          cars.every(
            (y) =>
              y === x ||
              Math.abs(y.d - x.d) > 80 ||
              Math.min(Math.abs(y.lane - next), Math.abs(y.target - next)) >
                0.95,
          )
        ) {
          x.changes.push({ at: x.d, from: x.lane, to: next });
          x.target = next;
        } else if (r() < 0.22) x.red = time + 1.6;
      }
      if (time < x.red) {
        max = 0;
        x.state = "信号待ち";
      }
      let ahead = cars
        .filter((y) => y !== x && y.d > x.d && Math.abs(y.lane - x.lane) < 0.86)
        .sort((a, b) => a.d - b.d)[0];
      if (ahead && ahead.d - x.d < 112 && ahead.vv < x.vv + 3) {
        let free = [x.target - 1, x.target + 1].find(
          (l) =>
            Math.abs(l) <= 5.5 &&
            cars.every(
              (y) =>
                y === x ||
                Math.abs(y.d - x.d) > 92 ||
                Math.min(Math.abs(y.lane - l), Math.abs(y.target - l)) > 0.95,
            ),
        );
        if (
          free !== undefined &&
          Math.abs(x.target - x.lane) < 0.02 &&
          stop > 100
        ) {
          x.changes.push({ at: x.d, from: x.lane, to: free });
          x.target = free;
          x.pass = time + 2;
        }
        if (ahead.d - x.d < 70) {
          max = Math.min(
            max,
            Math.max(0, ahead.vv + (ahead.d - x.d - 58) * 0.6),
          );
          x.state = "信号待ち";
        }
      }
      x.lane = laneAt(x, x.d);
      x.vv = Math.max(
        0,
        x.vv + Math.max(-brake * 0.05, Math.min(accel * 0.05, max - x.vv)),
      );
      let delta = x.vv * 0.05;
      if (stop <= delta + 0.01) {
        x.d += stop;
        x.lap++;
        x.vv = 0;
        x.wait = 2.2 + r() * 1.6;
      } else {
        if (remaining <= delta) x.end = time - 0.05 + remaining / x.vv;
        x.d += delta;
      }
    }
  }
  return {
    cars,
    tick,
    get time() {
      return time;
    },
    rank: () =>
      [...cars].sort((a, b) =>
        a.end || b.end ? (a.end || 1e6) - (b.end || 1e6) : b.d - a.d,
      ),
  };
}

export function laneAt(x, d) {
  for (let i = x.changes.length - 1; i >= 0; i--) {
    let a = x.changes[i];
    if (d >= a.at)
      return a.from + (a.to - a.from) * Math.min(1, (d - a.at) / 32);
  }
  return x.n - 5.5;
}
