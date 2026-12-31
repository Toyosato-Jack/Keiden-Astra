import { TAKAO,MOUNT,mountStops,mountLane,mountTracks,mergeLimit,mountainRace,wrap } from "./takao.js";
import {airLane,shuttleRace,sampleAir} from "./air-race.js";
import { circuits, circuitFor, bend } from "./bay-courses.js";
import {
  RINKAI, FINISH, bridge, platforms, stationNames, rinkaiLane, rinkaiTracks,
  rinkaiTurn, turnout, offsetAt, separated, yard, relief
} from "./rinkai.js";
export { turnout, offsetAt };
export const courses = ["オフィス街", "住宅地", "トンネル", "田舎", "臨海副都心", ...circuits.map(r=>r.name), "高尾周回"],
  stations = [
    "中央ターミナル 虎ノ門ヒルズ前 新都心 汐留ベイ",
    "桜ヶ丘中央 つつじ台 緑町 光が丘",
    "山麓 峠ノ湯 奥谷 霧ヶ峰口",
    "田中 稲穂 上ノ原 かかし前",
    stationNames.join(" "),
    ...circuits.map(r=>r.stations.join(" ")), "高尾山口 清滝 呪われた駄菓子屋 高尾山頂",
  ].map((x) => x.split(" ")),
  weather = ["晴", "曇", "小雨", "雨", "小雪"],
  track = ["良", "良", "稍重", "重", "稍重"],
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
export const length = (c) => [1800, 2100, 2300, 2540, FINISH, ...circuits.map(r=>r.length),MOUNT][c],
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
    [],
    ...circuits.map(()=>[]), [],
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
export function winningKeys(order, winners) {
  let ns = order.map((x) => x.n),
    top = ns.slice(0, 3),
    pair = top.slice(0, 2);

  let sets = [
    [ns[0]],
    top,
    pair.map(frame),
    pair,
    top,
    pair,
    top,
    top,
    winners,
  ];
  return sets.map((ns, t) =>
    t === 4 ? combos(t, [top, top]) : t === 1 ? top.map(String) : [key(t, ns)],
  );
}
export function rankPopularity(P, M) {
  const byRating = [...P.trains].sort((a, b) => b.rating - a.rating);
  byRating.forEach((x, i) => (x.mark = i + 1));
  const votes = M[0].v;
  byRating
    .sort((a, b) => (votes[b.n] || 0) - (votes[a.n] || 0))
    .forEach((x, i) => (x.pop = i + 1));
}
export function resultAlerts({ order, pays }) {
  const reasons = order
    .slice(0, 3)
    .flatMap((x, i) =>
      x.pop >= 6 ? [i + 1 + "着 " + x.n + "番（単勝" + x.pop + "番人気）"] : [],
    );
  for (const [t, amount] of [
    [7, 1000000],
    [8, 100000000],
  ]) {
    const win = pays[t]?.[0];
    if (win?.votes && win.price >= amount)
      reasons.push(tickets[t] + " " + win.price.toLocaleString("ja-JP") + "円");
  }
  return reasons;
}
export function purchased(G, rank = null) {
  const leaders = rank ? [...G.winners, rank[0].n] : G.winners;
  const prefix = leaders.join("-") + (leaders.length < 5 ? "-" : "");
  const current = rank ? winningKeys(rank, leaders) : null;
  return [...G.bets, ...G.top]
    .flatMap(({ keys, t, unit }) =>
      keys.map((k) => {
        const ongoing = t === 8 && leaders.length < 5;
        const price = rank
          ? 0
          : G.result.pays[t].find((w) => w.k === k)?.price || 0;
        const hit =
          t === 8
            ? k.startsWith(prefix)
            : rank
              ? current[t].includes(k)
              : price > 0;
        return { t, k, unit, hit, ongoing, amount: price * unit };
      }),
    )
    .sort((a, b) => b.hit - a.hit || b.amount - a.amount);
}
export const testTop5Minimum = 10_000_000;
export function settle(G, M, order, { testTop5 = false } = {}) {
  G.winners.push(order[0].n);
  order.forEach((x, i) => (G.history[x.id] = i + 1));
  let paid = 0;
  let pays = winningKeys(order, G.winners).map((wins, t) => {
    if (t === 8 && G.i !== 4) return [];
    return wins.map((k) => {
      let price = Math.round(100 * odds(G, M, t, k, wins)),
        units = (t === 8 ? G.top : G.bets).reduce(
          (a, b) => a + (b.t === t && b.keys.includes(k) ? b.unit : 0),
          0,
        );
      // Test-only floor for the actual winning TOP5 ticket; no fabricated hits,
      // and no effect on ordinary races or other ticket types.
      if (testTop5 && t === 8 && units > 0)
        price = Math.max(price, Math.ceil(testTop5Minimum / units / 10) * 10);
      paid += price * units;
      return { k, price, units, votes: M[t].v[k] || 0 };
    });
  });
  if (G.i === 4) G.carry = pays[8][0].votes ? 0 : G.carry + M[8].sum * 70;
  G.money += paid;
  G.result = { order, pays, paid };
}
export const straight = (c) => [300, 510, 460, 710, 0][c] ?? 0;
export function tracksAt(d, L) {
  if(L===MOUNT) return mountTracks(d);
  if (L === FINISH) return rinkaiTracks(d);
  const u = ((d % L) + L) % L;
  const lanes = [-0.5, 0.5];
  for (const station of stops) {
    const off = offsetAt(u - station * L);
    if (off > 0) return [...lanes, -0.5 - off, 0.5 + off];
  }
  return lanes;
}
export function gridSlot(seed, n) {
  const order = A(10, (i) => i + 1),
    r = rand(seed + 4403);
  for (let i = 9; i > 0; i--) {
    let j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const i = order.indexOf(n);
  return { row: Math.floor(i / 2), side: i % 2 ? 1 : -1 };
}
export function laneAt(x, d) {
  if(x.loop===MOUNT) return mountLane(x,d);
  if(x.air)return airLane(x,d);
  if (x.loop === FINISH) return rinkaiLane(x,d);
  if (x.express) return x.side * 0.5;
  if (x.markers.length === 2)
    return (
      x.side * (0.5 + offsetAt(d - x.markers[0]) + offsetAt(d - x.markers[1]))
    );
  const i = Math.floor(d / x.loop);
  return (
    x.side *
    (0.5 + (i >= 0 && i < x.markers.length ? offsetAt(d - x.markers[i]) : 0))
  );
}
const GAP = 56;
// While one consist uses a platform loop the other can pass on the main.
// Guard both switches until the preceding rear car has cleared them.
function advanceLimit(x, other) {
  let limit = other.d - GAP;
  if(x.loop===MOUNT && x.side!==other.side) return mergeLimit(x,limit);
  if (x.loop === FINISH) {
    if (x.side !== other.side) {
      // Hold a conflicting train before the single line. Release it only
      // after the other train has cleared the far switch, including its tail.
      if (limit >= bridge[3]) return Infinity;
      return Math.max(bridge[0] - 12, limit);
    }
    if (separated(x,other)) return Infinity;
    if (relief(x) !== relief(other) && limit >= yard + turnout.open &&
        x.d <= yard + turnout.close && limit < yard + turnout.close)
      return yard + turnout.close;
  }
  for (let i = 0; i < x.markers.length; i++) {
    if (x.markers[i] === other.markers[i]) continue;
    for (const marker of [x.markers[i], other.markers[i]]) {
      const start = marker + turnout.open,
        end = marker + turnout.close;
      if (limit >= start && x.d <= end && limit < end) return end;
    }
  }
  return limit;
}
export const lastSpeedKmh = 1000;
export function validTestOrder(order) {
  return (
    Array.isArray(order) &&
    order.length === 3 &&
    order.every((n) => Number.isInteger(n) && n >= 1 && n <= 10) &&
    new Set(order).size === 3
  );
}
export function testGrid(P, order, n) {
  if (!validTestOrder(order)) return gridSlot(P.seed, n);
  const sequence = [
    ...order,
    ...P.trains.map((x) => x.n).filter((n) => !order.includes(n)),
  ];
  const i = sequence.indexOf(n);
  return { row: Math.floor(i / 2), side: i % 2 ? 1 : -1, index: i };
}
export function simulation(P, order = null) {
  const testing = !P.last && validTestOrder(order);
  const reference = testing ? P.trains.find((x) => x.n === order[0]) : null;
  let { c, w, laps = 2 } = P,
    circuit = circuitFor(c),
    L = length(c),
    r = rand(P.seed + 225),
    grip = [1, 0.99, 0.93, 0.85, 0.95][w],
    time = 0;
  let cars = P.trains.map((x) => {
    const { row, side } = testGrid(P, testing ? order : null, x.n);
    const stop = c === RINKAI ? (testing ? reference.stop : x.stop) :
      laps === 2
        ? testing
          ? reference.stop
          : x.stop
        : Array.from({ length: laps }, (_, i) =>
            i < 2 ? x.stop[i] : (x.stop[i % 2] + Math.floor(i / 2)) % 4,
          );
    const express = P.last?.idol === x.n;
    return {
      ...x,
      ...(testing
        ? Object.fromEntries(
            ["v", "a", "b", "h", "s", "fit", "form"].map((k) => [
              k,
              reference[k],
            ]),
          )
        : {}),
      d: -row * 58,
      side,
      row,
      loop: L,
      stop,
      express,
      markers: stop.map((idx, lap) => c === RINKAI ? platforms[idx] : c===TAKAO ? lap*L+mountStops[idx] : (lap + stops[idx]) * L),
      state: "発車待ち",
      lane: side * 0.5,
      vv: 0,
      delay: r() < 0.14 ? 1 + r() * 2 : r() * 0.5,
      event: r() < 0.17 ? L * (0.4 + r()) : Infinity,
      lap: 0,
      luck: 0.94 + r() * 0.12,
      wait: 0,
    };
  });
  if(P.air&&c===TAKAO) return mountainRace(cars,r,laps);
  if(P.air)return shuttleRace(cars,r);
  if (testing)
    for (const x of cars) {
      const { index } = testGrid(P, order, x.n);
      x.delay = index * 1.4;
      x.event = Infinity;
      x.luck = 1;
    }
  function tick() {
    time += 0.05;
    let ranked = cars.filter((x) => !x.out).sort((a, b) => b.d - a.d);
    for (let x of ranked) {
      if (x.end) {
        // Terminal buffer stops are 128 m beyond the timing gantry.
        x.vv = c === RINKAI ? Math.max(0, Math.min(x.vv, (L+100-x.d)*.9) - .25) : 100;
        x.d += x.vv * 0.05;
        continue;
      }
      if (x.express) {
        x.vv = lastSpeedKmh / 3.6;
        x.state = "特別通過";
        const left = L * laps - x.d;
        if (left <= x.vv * 0.05) x.end = time - 0.05 + left / x.vv;
        x.d += x.vv * 0.05;
        x.lap = Math.max(0, Math.floor(x.d / L));
        continue;
      }
      let u = (((x.d / L) % 1) + 1) % 1,
        turn = c === TAKAO ? (u>.22&&u<.7) : c === RINKAI ? rinkaiTurn(x.d) : circuit ? bend(circuit,x.d) : Math.abs((u % 0.5) * L - L / 4) < (L / 2 - straight(c)) / 2,
        remaining = laps * L - x.d,
        stop =
          x.lap < laps ? x.markers[x.lap] - x.d : Infinity,
        accel = (2.6 + (x.a - 60) * 0.125) * grip,
        brake = 8 * grip,
        max =
          (29 + x.v * 0.42) *
          (turn ? 0.63 + x.b * 0.0037 : 1) *
          x.luck *
          (0.68 + x.form * 0.002 + x.fit * 0.002) *
          (1 - ((100 - x.h) * 0.003 * x.d) / ((L * laps) / 2)) *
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
      let clearance = Infinity,
        leaderSpeed = 0;
      for (const other of ranked) {
        if (
          other === x ||
          other.express ||
          (c !== RINKAI && c !== TAKAO && other.side !== x.side) ||
          other.d < x.d ||
          other.d - x.d > 420
        )
          continue;
        if (other.d === x.d && other.n > x.n) continue;
        const limit = testing && ((c === RINKAI && x.d > bridge[1])||(c===TAKAO && x.d>205)) && !other.end ? other.d - GAP : advanceLimit(x, other);
        if (limit - x.d < clearance) {
          clearance = Math.max(0, limit - x.d);
          leaderSpeed = limit > other.d - GAP + 0.001 ? 0 : other.vv;
        }
        if (other.d - x.d < 54 && other.vv < x.vv) x.pass = time + 1.5;
      }
      const safeSpeed = Math.sqrt(leaderSpeed ** 2 + 2 * brake * clearance);
      if (safeSpeed < max) {
        max = safeSpeed;
        x.state = max < 1 ? "信号待ち" : "信号減速";
      }
      x.vv = Math.max(
        0,
        x.vv + Math.max(-brake * 0.05, Math.min(accel * 0.05, max - x.vv)),
      );
      let delta = Math.min(clearance, x.vv * 0.05);
      if (delta < 0.05 * x.vv) {
        x.vv = delta / 0.05;
        x.state = "信号待ち";
      }
      if (stop <= delta + 0.01 && stop <= clearance + 0.000001) {
        x.d += stop;
        x.lap++;
        x.vv = 0;
        x.wait = testing ? 3 : 2.2 + r() * 1.6;
      } else {
        if (remaining <= delta) x.end = time - 0.05 + remaining / x.vv;
        x.d += delta;
      }
      x.lane = laneAt(x, x.d);
    }
  }
  return {
    cars,
    tick,
    get time() {
      return time;
    },
    rank: () =>
      cars
        .filter((x) => !x.out)
        .sort((a, b) =>
          a.end || b.end ? (a.end || 1e6) - (b.end || 1e6) : b.d - a.d,
        ),
  };
}

// Render the fixed simulation one step behind, interpolating on each display refresh.
export function animationState(sim) {
  const cars = sim.cars.map((a) => ({ ...a })),
    prev = sim.cars.map((a) => a.d);
  return {
    cars,
    time: 0,
    tick() {
      for (let i = 0; i < cars.length; i++) prev[i] = sim.cars[i].d;
      sim.tick();
    },
    sample(alpha) {
      this.time = Math.max(0, sim.time - (1 - alpha) * 0.05);
      for (let i = 0; i < cars.length; i++) {
        const a = sim.cars[i],
          b = cars[i];
        b.d = prev[i] + (a.d - prev[i]) * alpha;
        if(a.air){sampleAir(b,b.d);b.kick=a.kick;b.waiting=a.waiting;}
        else b.lane = laneAt(b, b.d);
        if(a.takaoAir){b.s=wrap(b.d);b.leg=a.leg;b.kick=a.kick;}
        b.vv = a.vv;
        b.pass = a.pass;
        b.end = a.end;
        b.out = a.out;
      }
    },
  };
}
