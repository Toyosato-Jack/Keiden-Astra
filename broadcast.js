import { names } from "./engine.js";
import { recordings } from "./voices.js";

// Use exactly the same words for subtitles and for the clips in the recording.
// Runner numbers change every heat. Only the roster IDs identify the trains.
export function raceCalls() {
  let leader = 0,
    last = -Infinity,
    lap = false,
    six = false,
    straight = false,
    final = false,
    duel = false,
    pairs = 0,
    passes = 0;
  return function call(rank, time, distance, remaining, speed, laps = 2) {
    const [a, b] = rank;
    if (!a || a.end) return;
    const name = names[a.id],
      changed = leader !== a.n,
      gap = time - last;
    const secondsLeft = remaining / Math.max(1, a.vv) / speed;
    let lines;
    if (last === -Infinity) {
      lines = ["各編成、一斉に発車しました！"];
    } else if (gap < 1.5 || (remaining < 300 && secondsLeft < 1.45)) {
      return;
    } else if (remaining <= 200) {
      if (final) return;
      final = true;
      lines = [
        changed || straight
          ? "さあ、残り二百メートル！"
          : name + "、もうひと伸び！",
      ];
    } else if (remaining <= 320 && !straight && secondsLeft > 2.8) {
      straight = true;
      lines = [
        changed
          ? name + "、もうひと伸び！"
          : name + "、最後の直線、逃げ切れるか！",
      ];
    } else if (
      remaining <= 600 &&
      remaining >= 500 &&
      !six &&
      secondsLeft > 2.4
    ) {
      six = true;
      lines = ["残り六百メートル、勝負どころです！"];
    } else if (
      laps > 1 &&
      remaining <= distance / laps &&
      remaining > distance / laps - 150 &&
      !lap
    ) {
      lap = true;
      lines = ["さあ、残り一周です！"];
    } else if (changed && gap > 3) {
      lines = [
        passes++ % 2
          ? "先頭に替わった、" + name + "！"
          : name + "、先頭に躍り出た！",
      ];
    } else if (
      !duel &&
      b &&
      a.d - b.d < 3 &&
      time > 9 &&
      a.vv > 10 &&
      gap > 3
    ) {
      duel = true;
      lines = ["両者、並んだ！"];
    } else if (a.wait > 0 && gap > 3) {
      lines = [name + "、指定駅に停車中です。"];
    } else if (gap > 7 && remaining > 320 && secondsLeft > 3.5) {
      const alternate = pairs++ % 2;
      lines = [name + (alternate ? "、依然として先頭！" : "が先頭。")];
      if (b)
        lines.push(
          alternate
            ? "追いかけるのは、" + names[b.id] + "！"
            : "続くのは、" + names[b.id] + "。",
        );
    } else return;
    leader = a.n;
    last = time;
    return lines;
  };
}

export function createBroadcast(context, effects) {
  // Each train has one mono MP3 with multiple whole sentences. Keep the original
  // 24 kHz rate when decoding, so a race takes about 25 MB even on 48 kHz devices.
  let decoder = context;
  try {
    decoder = new OfflineAudioContext(1, 1, 24000);
  } catch {}
  const files = new Map(),
    clips = new Map(),
    cache = new Map(),
    playing = new Set();
  for (const [key, url, cues] of recordings) {
    files.set(key, url);
    for (const [line, [offset, duration]] of Object.entries(cues)) {
      clips.set(line, { key, offset, duration });
    }
  }
  const channel = context.createGain();
  channel.gain.value = 0.93;
  channel.connect(context.destination);
  let until = 0,
    serial = 0;
  function load(key) {
    if (cache.has(key)) return cache.get(key).ready;
    const record = {};
    cache.set(key, record);
    record.ready = (async () => {
      try {
        // Files are embedded as data URLs by build.js. No voice service or
        // network request is required while watching the race.
        const url = files.get(key);
        if (!url) throw new Error("Missing commentary: " + key);
        const binary = atob(url.slice(url.indexOf(",") + 1));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        try {
          record.audio = await decoder.decodeAudioData(bytes.buffer.slice(0));
        } catch (err) {
          if (decoder === context) throw err;
          record.audio = await context.decodeAudioData(bytes.buffer);
        }
        return true;
      } catch (err) {
        if (cache.get(key) === record) cache.delete(key);
        console.warn("実況音声を読み込めません", key, err);
        return false;
      }
    })();
    return record.ready;
  }
  function stop() {
    serial++;
    for (const src of playing) {
      src.onended = null;
      src.stop();
      src.disconnect();
    }
    playing.clear();
    until = 0;
    effects.gain.cancelScheduledValues(context.currentTime);
    effects.gain.setTargetAtTime(1, context.currentTime, 0.035);
  }
  function busy() {
    return context.currentTime < until;
  }
  function say(lines, place = 0) {
    if (place === 1) stop();
    if (!place && busy()) return false;
    const parts = (Array.isArray(lines) ? lines : [lines]).map((line) =>
      clips.get(line),
    );
    if (!parts.length || parts.some((clip) => !cache.get(clip?.key)?.audio))
      return false;
    const now = context.currentTime;
    // Always schedule on the real audio clock, even if multiple finishers
    // cross in a single 4x frame. A winner interrupts the field call only.
    until = Math.max(until, now + 0.012);
    for (const { key, offset, duration } of parts) {
      const src = context.createBufferSource();
      src.buffer = cache.get(key).audio;
      src.connect(channel);
      playing.add(src);
      src.onended = () => {
        playing.delete(src);
        src.disconnect();
      };
      src.start(until, offset, duration);
      until += duration;
    }
    effects.gain.cancelScheduledValues(now);
    effects.gain.setTargetAtTime(0.38, now, 0.022);
    effects.gain.setTargetAtTime(1, until, 0.105);
    return true;
  }
  return {
    busy,
    say,
    stop,
    async prepare(trains) {
      stop();
      const needed = new Set(["common", ...trains.map((x) => names[x.id])]);
      for (const key of cache.keys()) if (!needed.has(key)) cache.delete(key);
      const ok = await Promise.all([...needed].map(load));
      return ok.every(Boolean);
    },
    async preview(id, race) {
      stop();
      const request = serial;
      const name = names[id];
      const ready = await load(name);
      if (request !== serial) return;
      if (!ready) return false;
      return say(race ? "1着、" + name + "、ゴールイン！" : name);
    },
  };
}
