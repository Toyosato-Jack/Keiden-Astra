// Original scores for KEIDEN. All timings are in sixteenths. Render once per
// scene into a gapless stereo buffer; no JS timers or note scheduling in play.
const rate = 24000,
  bars = 16;
const title = [
  // bass, then upper voicing
  [33, 52, 59, 61, 68],
  [35, 54, 59, 63, 68],
  [37, 52, 59, 63, 68],
  [32, 54, 59, 63, 66],
  [30, 52, 57, 61, 68],
  [33, 52, 59, 61, 68],
  [35, 54, 59, 64, 69],
  [32, 54, 60, 63, 68],
];
const paddock = [
  [38, 54, 57, 61, 64],
  [37, 52, 56, 59, 64],
  [35, 50, 54, 57, 61],
  [28, 50, 56, 61, 66],
  [30, 52, 57, 61, 68],
  [37, 52, 56, 59, 63],
  [31, 54, 57, 59, 62],
  [28, 50, 56, 61, 66],
];
// Each entry is [onset, MIDI note, gate]. The second eight bars answer the first.
const neon = [
  [
    [0, 76, 3],
    [3, 75, 1],
    [6, 71, 2],
    [10, 73, 4],
    [15, 76, 1],
  ],
  [
    [0, 78, 5],
    [6, 75, 2],
    [9, 71, 2],
    [12, 68, 3],
  ],
  [
    [0, 68, 2],
    [3, 71, 2],
    [6, 73, 5],
    [12, 75, 1],
    [14, 76, 2],
  ],
  [
    [2, 75, 5],
    [9, 71, 3],
    [14, 68, 2],
  ],
  [
    [0, 69, 3],
    [3, 73, 1],
    [6, 76, 4],
    [12, 73, 3],
  ],
  [
    [1, 71, 2],
    [4, 68, 3],
    [9, 64, 2],
    [12, 68, 2],
    [15, 71, 1],
  ],
  [
    [0, 73, 4],
    [6, 76, 2],
    [8, 78, 5],
  ],
  [
    [0, 75, 3],
    [4, 72, 2],
    [7, 68, 4],
    [14, 75, 1],
  ],
  [
    [0, 76, 3],
    [3, 75, 1],
    [6, 71, 2],
    [10, 73, 3],
    [13, 76, 1],
    [15, 80, 1],
  ],
  [
    [0, 78, 4],
    [6, 75, 2],
    [9, 71, 2],
    [12, 75, 2],
    [14, 78, 2],
  ],
  [
    [0, 80, 5],
    [6, 76, 2],
    [9, 75, 1],
    [10, 73, 4],
  ],
  [
    [2, 71, 3],
    [6, 68, 4],
    [13, 66, 2],
  ],
  [
    [0, 69, 3],
    [3, 73, 1],
    [6, 76, 3],
    [10, 80, 4],
  ],
  [
    [0, 76, 2],
    [3, 73, 3],
    [8, 71, 3],
    [13, 73, 2],
  ],
  [
    [0, 78, 6],
    [7, 76, 2],
    [10, 75, 3],
    [14, 71, 2],
  ],
  [
    [0, 72, 3],
    [4, 75, 2],
    [7, 68, 4],
    [14, 71, 1],
    [15, 72, 1],
  ],
];
const blue = [
  [
    [2, 69, 2],
    [5, 73, 1],
    [7, 76, 4],
    [13, 73, 1],
  ],
  [
    [0, 71, 3],
    [6, 68, 2],
    [9, 64, 4],
  ],
  [
    [3, 66, 1],
    [5, 69, 2],
    [8, 73, 3],
    [12, 76, 2],
  ],
  [
    [1, 73, 2],
    [4, 71, 4],
    [12, 68, 1],
    [14, 64, 1],
  ],
  [
    [0, 66, 4],
    [6, 69, 1],
    [7, 73, 2],
    [11, 68, 3],
  ],
  [
    [4, 64, 1],
    [6, 68, 3],
    [10, 71, 1],
    [13, 73, 2],
  ],
  [
    [0, 74, 3],
    [5, 71, 2],
    [8, 69, 2],
    [11, 66, 3],
  ],
  [
    [3, 64, 2],
    [6, 61, 4],
    [14, 64, 2],
  ],
  [
    [0, 66, 3],
    [5, 69, 1],
    [7, 73, 2],
    [10, 76, 4],
  ],
  [
    [2, 75, 1],
    [4, 71, 2],
    [7, 68, 2],
    [10, 64, 3],
  ],
  [
    [0, 62, 3],
    [5, 66, 1],
    [7, 69, 2],
    [11, 73, 2],
    [14, 74, 2],
  ],
  [
    [1, 71, 1],
    [3, 68, 2],
    [6, 66, 5],
  ],
  [
    [1, 73, 3],
    [6, 76, 2],
    [9, 80, 3],
    [13, 76, 2],
  ],
  [
    [3, 75, 2],
    [6, 71, 2],
    [11, 68, 3],
  ],
  [
    [0, 69, 4],
    [5, 71, 1],
    [7, 74, 2],
    [10, 78, 3],
  ],
  [
    [1, 76, 3],
    [6, 73, 1],
    [8, 71, 2],
    [11, 68, 3],
  ],
];

function instruments() {
  const bank = new Map();
  // Wavetable, phase in cycles. A fixed noise seed keeps replays identical.
  const table = Float32Array.from({ length: 8192 }, (_, i) =>
    Math.sin((i * Math.PI) / 4096),
  );
  const sin = (p) => table[(p * 8192) & 8191];
  let seed = 7537;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  const lengths = {
    kick: 0.43,
    clap: 0.28,
    hat: 0.075,
    open: 0.27,
    rim: 0.12,
    bass: 0.66,
    keys: 1.35,
    pad: 2.7,
    pluck: 0.5,
    lead: 1.16,
    bell: 1.24,
  };
  return (kind, pitch) => {
    const key = kind + pitch;
    if (bank.has(key)) return bank.get(key);
    const out = new Float32Array(Math.floor(rate * lengths[kind]));
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    let prev = 0,
      lp = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate,
        p = t * hz,
        a = Math.min(1, t * 260);
      let v;
      switch (kind) {
        case "kick":
          v =
            sin(
              49 * t +
                2.15 * (1 - Math.exp(-49 * t)) +
                0.38 * (1 - Math.exp(-550 * t)),
            ) *
              (0.87 * Math.exp(-12.5 * t)) +
            0.14 * noise() * Math.exp(-620 * t);
          break;
        case "clap": {
          const n = noise();
          lp += 0.44 * (n - lp);
          const burst = t < 0.032 ? Math.exp(-170 * (t % 0.0105)) : 0;
          v =
            (n - lp) * (0.64 * burst + 0.65 * Math.exp(-16 * t)) +
            0.43 *
              sin(186 * t + 0.6 * (1 - Math.exp(-60 * t))) *
              Math.exp(-23 * t);
          break;
        }
        case "hat":
        case "open": {
          const n = noise();
          v =
            ((n - prev) * 0.48 + 0.11 * sin(7140 * t) + 0.08 * sin(9197 * t)) *
            Math.exp((kind === "hat" ? -70 : -17) * t);
          prev = n;
          break;
        }
        case "rim":
          v =
            (sin(541 * t) + 0.44 * sin(1188 * t) + 0.45 * noise()) *
            Math.exp(-44 * t);
          break;
        case "bass":
          v =
            a *
            (0.64 * sin(p) +
              (0.25 + 0.24 * Math.exp(-12 * t)) * sin(2 * p) +
              0.22 * sin(3 * p) +
              0.13 * sin(5 * p) +
              0.13 * sin(7 * p) * Math.exp(-14 * t)) *
            Math.exp(-1.3 * t);
          break;
        case "pad":
          v =
            Math.min(1, t * 3.9) *
            (0.48 * sin(p * 0.997) +
              0.48 * sin(p * 1.003) +
              0.22 * sin(p * 2) +
              0.1 * sin(p * 3.006));
          break;
        case "keys":
          v =
            a *
            Math.exp(-2.6 * t) *
            (sin(p + 0.085 * sin(3 * p) * Math.exp(-8 * t)) +
              0.31 * sin(2.004 * p) +
              0.2 * sin(5.015 * p) * Math.exp(-7 * t));
          break;
        case "pluck":
          v =
            a *
            Math.exp(-11 * t) *
            (sin(p) +
              0.43 * sin(2 * p) +
              0.21 * sin(3 * p) +
              0.13 * sin(4.006 * p));
          break;
        case "lead": {
          const q = p + 0.035 * Math.min(1, t * 3) * sin(t * 5.6);
          v =
            Math.min(1, t * 105) *
            Math.exp(-1.7 * t) *
            (0.45 * sin(q * 0.997) +
              0.48 * sin(q * 1.003) +
              0.28 * sin(q * 2) +
              0.17 * sin(q * 3.005) +
              0.11 * sin(q * 4) +
              0.07 * sin(q * 5));
          break;
        }
        case "bell":
          v =
            a *
            Math.exp(-3.6 * t) *
            (sin(p + 0.125 * sin(2.003 * p) * Math.exp(-5 * t)) +
              0.26 * sin(2.001 * p) +
              0.11 * sin(4.02 * p) * Math.exp(-7 * t));
          break;
      }
      out[i] = v * Math.min(1, i / 13, (out.length - i) / 160);
    }
    bank.set(key, out);
    return out;
  };
}

// 125 BPM for Night Runner, 112.5 BPM with swung sixteenths for Odds in Blue.
export async function renderMenu(scene, last, valid = () => true) {
  const run = scene === "title",
    step = run ? 2880 : 3200,
    total = bars * 16 * step;
  const left = new Float32Array(total),
    right = new Float32Array(total);
  const sample = instruments();
  let stamp = performance.now();
  async function checkpoint() {
    if (performance.now() - stamp > 7) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      stamp = performance.now();
    }
    return valid();
  }
  for (let bar = 0; bar < bars; bar++) {
    if (!(await checkpoint())) return;
    const [root, ...keys] = (run ? title : paddock)[bar % 8];
    // Wrap release tails and stereo delay taps into bar one.
    function hit(at, kind, pitch, level, pan = 0, gate = 20) {
      const data = sample(kind, pitch);
      const start = Math.round(
        (bar * 16 + at + (!run && at % 2 === 1 ? 0.14 : 0)) * step,
      );
      const size = Math.min(data.length, Math.floor(gate * step));
      const release = Math.min(
        size * 0.42,
        kind === "pad" ? rate * 0.38 : kind === "bass" ? 310 : rate * 0.09,
      );
      const l = level * Math.sqrt(1 - pan),
        r = level * Math.sqrt(1 + pan);
      for (let i = 0, j = start % total; i < size; i++) {
        const s = data[i] * Math.min(1, (size - i) / release);
        left[j] += s * l;
        right[j] += s * r;
        if (++j === total) j = 0;
      }
    }
    const fill = bar % 4 === 3,
      stop = bar % 8 === 7;
    if (run) {
      keys.forEach((k, i) =>
        hit(0, "pad", k, 0.095, [-0.87, 0.81, -0.59, 0.91][i], 17),
      );
      for (let n = 0; n < 8; n++) {
        const at = 2 * n;
        if (stop && at >= 12) break;
        const k = keys[[0, 1, 2, 1, 3, 2, 1, 2][n]] + (n === 6 ? 12 : 0);
        hit(at, "pluck", k, n % 2 ? 0.115 : 0.079, n % 2 ? 0.62 : -0.68, 3);
        hit(at + 3, "pluck", k, 0.028, n % 2 ? -0.68 : 0.62, 3);
      }
      for (const at of [0, 4, 8, 12]) {
        if (stop && at === 12) break;
        hit(at, "kick", 0, 0.62);
        hit(at + 0.18, "bass", root, 0.22, 0, 1.7);
        hit(at + 2, "bass", root, 0.34, 0, 1.82);
      }
      if (!stop)
        for (const at of [3.5, 7.5, 11.5, 15])
          hit(at, "bass", root + 12, 0.16, 0, 0.63);
      for (const at of bar >= 8 ? [2, 7, 10] : [2, 10]) {
        keys.forEach((k, i) =>
          hit(at, "keys", k, 0.09, (i % 2 ? 1 : -1) * 0.63, 2.3),
        );
      }
    } else {
      // Broken electric piano voicings, a walking pickup and a double rail click.
      for (const at of bar % 2 ? [0, 6, 11] : [0, 3, 9, 14]) {
        keys.forEach((k, i) => {
          const pitch = k + (i === 0 && at > 7 ? 12 : 0);
          hit(
            at + i * 0.042,
            "keys",
            pitch,
            at === 0 ? 0.14 : 0.107,
            (i - 1.5) * 0.51,
            at === 0 ? 4.7 : 2.6,
          );
          hit(at + 3.1, "keys", pitch, 0.026, (1.5 - i) * 0.44, 3);
        });
      }
      const next = paddock[(bar + 1) % 8][0];
      for (const [at, n, len] of [
        [0, root, 3.6],
        [5, root + 7, 1.3],
        [7, root + 12, 1.6],
        [10, root, 2.7],
        [13, root + 7, 1.6],
        [15, next - 1, 0.91],
      ]) {
        hit(at, "bass", n, at === 0 ? 0.39 : at === 10 ? 0.36 : 0.255, 0, len);
      }
      for (const at of bar % 2 ? [0, 3, 7, 10] : [0, 6, 10, 13])
        hit(at, "kick", 0, at === 0 ? 0.59 : 0.48);
      for (const at of [3, 3.44, 11, 11.44])
        hit(at, "rim", 0, at % 1 ? 0.036 : 0.079, at < 6 ? -0.54 : 0.54);
    }
    for (const at of [4, 12]) {
      hit(at, "clap", 0, run ? 0.32 : 0.26);
      hit(at + 0.13, "clap", 0, 0.085, 0.66);
    }
    if (fill)
      for (const at of stop ? [13.5, 14, 14.5, 15] : [13, 14.5, 15]) {
        hit(at, "clap", 0, 0.09 + (at - 13) * 0.045, (at - 14) * 0.48);
      }
    for (let at = 0; at < 16; at++) {
      if ((stop && at > 12) || (at % 2 && bar < 4)) continue;
      hit(
        at,
        at % 4 === 2 && (run || at === 14) ? "open" : "hat",
        0,
        at % 4 === 2 ? 0.14 : at % 2 ? 0.047 : 0.078,
        at % 4 === 2 ? 0.49 : -0.35,
      );
    }
    for (const [at, n, len] of (run ? neon : blue)[bar]) {
      const type = run ? "lead" : "bell";
      const level = (run ? 0.228 : 0.209) * (len === 1 ? 0.82 : 1);
      hit(at, type, n, level, 0, len + 0.32);
      hit(at + 0.18, type, n, level * 0.22, 0.93, len + 0.36);
      hit(at + 0.31, type, n, level * 0.17, -0.93, len + 0.38);
      hit(at + 3, type, n, level * 0.35, -0.76, len + 0.6);
      hit(at + 6, type, n, level * 0.21, 0.83, len + 0.6);
      if (bar >= 8 && len >= 3) hit(at, "pluck", n - 12, 0.082, 0.32, len);
    }
  }
  // Mild soft clipping leaves headroom for coin and voice effects.
  for (let offset = 0; offset < total; offset += 16 * step) {
    if (!(await checkpoint())) return;
    for (const channel of [left, right])
      for (let i = offset; i < offset + 16 * step; i++) {
        const x = channel[i] * 1.18;
        channel[i] = x / Math.sqrt(1 + 1.42 * x * x);
      }
  }
  if (!last) return { left, right, rate };

  // Last Chance: damage the actual mix on the beat grid. Every splice has
  // short ramps, even on a one-sixty-fourth-note repeat. Never add loud noise.
  const l = new Float32Array(total),
    r = new Float32Array(total);
  const patterns = [
    ["jam", "back", "clean", "fall"],
    ["half", "chop", "jam", "missing"],
    ["back", "clean", "skip", "jam"],
    ["fall", "chop", "rewind", "missing"],
    ["clean", "jam", "half", "skip"],
    ["chop", "back", "fall", "jam"],
    ["half", "rewind", "clean", "chop"],
    ["jam", "skip", "jam", "fall"],
  ];
  const beat = step * 4;
  for (let b = 0; b < bars * 4; b++) {
    if (b % 4 === 0 && !(await checkpoint())) return;
    const fx = patterns[Math.floor(b / 4) % 8][b % 4];
    const at = b * beat;
    if (fx === "missing") continue;
    const grain =
      fx === "jam"
        ? step / (b % 2 ? 4 : 2)
        : fx === "chop"
          ? step
          : fx === "skip"
            ? 2 * step
            : beat;
    for (let i = 0; i < beat; i++) {
      const j = i % grain,
        pass = Math.floor(i / grain);
      let pos;
      switch (fx) {
        case "jam":
          pos = j * (pass % 3 === 1 ? 2 : 1);
          break;
        case "skip":
          pos = j + beat;
          break;
        case "chop":
          pos = pass % 2 ? beat - 1 - j * 2 : j * 0.5;
          break;
        case "back":
          pos = beat - 1 - i;
          break;
        case "half":
          pos = i * 0.5;
          break;
        case "rewind":
          pos = -i * 1.86;
          break;
        case "fall":
          pos = i * (1.22 - (0.61 * i) / beat);
          break;
        default:
          pos = i;
      }
      const crush = fx === "jam" || fx === "half" || fx === "rewind";
      const hold = crush ? 5 : 1;
      const index = (total + at + Math.floor(pos / hold) * hold) % total;
      const amp =
        Math.min(1, j / 65, (grain - j) / 65) *
        (fx === "fall" ? 1 - (0.95 * i) / beat : 1);
      const a = left[index],
        d = right[index];
      const pan = fx === "jam" || fx === "chop" ? (pass % 2 ? 0.42 : -0.42) : 0;
      l[at + i] =
        amp * (crush ? Math.round(d * 20) / 20 : a) * (1 + pan) * 0.88;
      r[at + i] =
        amp * (crush ? Math.round(a * 20) / 20 : d) * (1 - pan) * 0.88;
    }
  }
  return { left: l, right: r, rate };
}

// The four masters are exactly 16 bars at 120 BPM. Some WebKit decoders
// retain the LAME encoder delay plus decoder latency and frame padding.
async function decodeLoop(context, url) {
  const bytes = await (await fetch(url)).arrayBuffer();
  const Offline =
    window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const decoder = Offline ? new Offline(2, 1, 48000) : context;
  const decoded = await decoder.decodeAudioData(bytes);
  const hz = decoded.sampleRate;
  const length = 32 * hz;
  const extra = decoded.length - length;
  if (decoded.numberOfChannels !== 2 || extra < 0 || extra > hz * 0.065)
    throw new Error("Unexpected menu loop format");
  if (!extra) return decoded;
  const start = Math.min(extra, Math.round(((576 + 529) * hz) / 48000));
  const loop = context.createBuffer(2, length, hz);
  for (let ch = 0; ch < 2; ch++)
    loop
      .getChannelData(ch)
      .set(decoded.getChannelData(ch).subarray(start, start + length));
  return loop;
}

// One deck in the existing Web Audio graph. Only retain the two arrangements
// of the current mode. A late render must never start over the race fanfare.
export function createMenuPlayer(context, output, recordings) {
  let bank = new Map();
  let scene = null,
    damaged = false,
    classic = false,
    muted = false,
    preview = false;
  let selection = null,
    current = null,
    offset = 0;
  function stop(fade, pause) {
    if (!current) return;
    const { source, volume, started } = current;
    const now = context.currentTime;
    if (pause)
      offset = (offset + Math.max(0, now - started)) % source.buffer.duration;
    const gain = volume.gain;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade);
    current = null;
  }
  async function prepare(target, ticket) {
    const last = damaged;
    if (!classic && recordings) {
      try {
        const buffer = await decodeLoop(
          context,
          recordings[target][Number(last)],
        );
        return { buffer, level: target === "title" ? 0.68 : 0.48 };
      } catch (error) {
        console.warn("Using classic menu music", error);
      }
    }
    const valid = () => ticket === bank && selection === target;
    const mix = valid() && (await renderMenu(target, last, valid));
    if (!mix) {
      ticket.delete(target);
      return null;
    }
    const buffer = context.createBuffer(2, mix.left.length, mix.rate);
    buffer.getChannelData(0).set(mix.left);
    buffer.getChannelData(1).set(mix.right);
    return { buffer, level: target === "title" ? 0.54 : 0.46 };
  }
  async function refresh() {
    const target = muted || preview || document.hidden ? null : scene;
    if (target === selection) return;
    selection = target;
    stop(document.hidden ? 0 : target ? 0.19 : 0.055, !!scene && !target);
    if (!target) return;
    const ticket = bank;
    if (!bank.has(target)) bank.set(target, prepare(target, ticket));
    try {
      const track = await ticket.get(target);
      if (!track || ticket !== bank || selection !== target || current) return;
      const { buffer, level } = track;
      const source = context.createBufferSource(),
        volume = context.createGain();
      source.loop = true;
      source.buffer = buffer;
      source.connect(volume);
      volume.connect(output);
      const started = context.currentTime;
      volume.gain.setValueAtTime(0, started);
      volume.gain.linearRampToValueAtTime(level, started + 0.12);
      source.onended = () => {
        source.disconnect();
        volume.disconnect();
      };
      source.start(started, offset);
      current = { source, volume, started };
    } catch (error) {
      ticket.delete(target);
      if (ticket === bank && selection === target) selection = null;
      console.warn("Menu BGM unavailable", error);
    }
  }
  document.addEventListener("visibilitychange", refresh);
  return {
    select(next, last = false, useClassic = false) {
      const changed = next && (damaged !== last || classic !== useClassic);
      if (next !== scene || changed) offset = 0;
      if (changed) {
        bank = new Map();
        damaged = last;
        classic = useClassic;
        selection = null;
      }
      scene = next;
      refresh();
    },
    mute(value) {
      muted = value;
      refresh();
    },
    preview(value) {
      preview = value;
      refresh();
    },
  };
}
