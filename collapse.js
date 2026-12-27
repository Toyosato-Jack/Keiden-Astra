import { chaosLines, rageText, restartText } from "./chaos.js";

// Begin with isolated, impactful words, then compress the gaps continuously
// until the final barrage. Each stamp starts its own matching voice.
export const stormTimes = Array.from({ length: 156 }, (_, i) => i).reduce(
  (times, i) => {
    times.push(
      i === 0 ? 0 : times[i - 1] + 24 + 1876 * Math.exp(-(i - 1) / 5.8),
    );
    return times;
  },
  [],
);
export const stormDuration = stormTimes.at(-1) + 600;

// Each scene has its own visible clock. Suspended tabs do not skip a stage.
function visibleTimeline(duration, draw, signal) {
  return new Promise((resolve, reject) => {
    let elapsed = 0,
      previous = null,
      id;
    function abort() {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", sync);
      reject(new DOMException("Preview stopped", "AbortError"));
    }
    if (signal?.aborted) return abort();
    signal?.addEventListener("abort", abort, { once: true });
    function tick(now) {
      if (document.hidden) {
        previous = null;
        return;
      }
      if (previous !== null) elapsed += Math.max(0, now - previous);
      previous = now;
      draw(Math.min(duration, elapsed));
      if (elapsed >= duration) {
        document.removeEventListener("visibilitychange", sync);
        signal?.removeEventListener("abort", abort);
        resolve();
      } else id = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(id);
      previous = null;
      if (!document.hidden) id = requestAnimationFrame(tick);
    }
    document.addEventListener("visibilitychange", sync);
    sync();
  });
}
export async function playCollapseMessages(host, audio, signal) {
  host.innerHTML =
    '<section class="collapseMessages"><div class="redStorm" aria-hidden="true"></div></section>';
  const root = host.firstChild,
    storm = root.firstChild;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const total = stormTimes.length,
    cols = 6,
    rows = 13;
  let count = 0;
  const order = Array.from({ length: cols * rows }, (_, i) => i)
    .map((i) => ({ i, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.i);
  // Buffers were decoded before the race; retry only if an earlier network load failed.
  await audio?.prepareChaos?.();
  // Load the embedded Mincho subset before the first visible stamp.
  try {
    await document.fonts.load('700 28px "Keiden Storm Mincho"');
  } catch {}
  const silenceStorm = () => {
    if (document.hidden) audio?.stopStorm?.();
  };
  document.addEventListener("visibilitychange", silenceStorm);
  try {
    await visibleTimeline(
      stormDuration,
      (ms) => {
        while (count < total && stormTimes[count] <= ms) {
          const cell = order[count % order.length],
            stamp = document.createElement("b");
          const index = Math.floor(Math.random() * chaosLines.length);
          stamp.textContent = chaosLines[index];
          stamp.dataset.line = String(index);
          const x = (((cell % cols) + 0.5) / cols) * 2 - 1;
          stamp.style.setProperty(
            "--x",
            (((cell % cols) + 0.5) / cols) * 100 +
              (Math.random() - 0.5) * 10 +
              "%",
          );
          stamp.style.setProperty(
            "--y",
            ((Math.floor(cell / cols) + 0.5) / rows) * 100 +
              (Math.random() - 0.5) * 7 +
              "%",
          );
          stamp.style.setProperty("--r", (Math.random() - 0.5) * 160 + "deg");
          stamp.style.setProperty("--size", 6 + Math.random() * 11 + "vmin");
          storm.append(stamp);
          const variant = Math.random() < 0.5 ? 0 : 1;
          stamp.dataset.bank = String(variant);
          audio?.stormLine?.(index, variant, 0.75 + Math.random() * 0.65, x);
          if (!reduced)
            stamp.animate(
              [
                {
                  transform: "translate(-50%,-50%) rotate(var(--r)) scale(1.8)",
                  opacity: 0.2,
                },
                {
                  transform: "translate(-50%,-50%) rotate(var(--r)) scale(1)",
                  opacity: 1,
                },
              ],
              { duration: 160, fill: "both" },
            );
          count++;
        }
        storm.style.setProperty(
          "--fill",
          Math.max(0, (count / total - 0.78) / 0.22),
        );
      },
      signal,
    );
  } finally {
    document.removeEventListener("visibilitychange", silenceStorm);
    audio?.stopStorm?.();
  }
  root.replaceChildren();
  await visibleTimeline(850, () => {}, signal);
  const rage = document.createElement("h1");
  rage.className = "collapseRage";
  rage.textContent = rageText;
  root.append(rage);
  let offset = 0,
    stop;
  function syncRage() {
    stop?.();
    stop = document.hidden ? null : audio?.collapseShout?.(offset);
  }
  document.addEventListener("visibilitychange", syncRage);
  syncRage();
  try {
    await visibleTimeline(
      4100,
      (ms) => {
        offset = ms / 1000;
      },
      signal,
    );
  } finally {
    document.removeEventListener("visibilitychange", syncRage);
    stop?.();
  }
  rage.remove();
  const notes = document.createElement("div");
  notes.className = "collapseReflection";
  for (const line of ["嫌な言葉だったでしょ。", "製作者の自分も嫌だよ。"]) {
    const p = document.createElement("p");
    p.textContent = line;
    notes.append(p);
  }
  root.append(notes);
  await visibleTimeline(
    6500,
    (ms) => {
      notes.firstChild.style.opacity = Math.min(1, ms / 1500);
      notes.lastChild.style.opacity = Math.min(
        1,
        Math.max(0, (ms - 2300) / 1600),
      );
    },
    signal,
  );
}
export function scrambleRestart(el) {
  if (!el) return;
  const letters = Array.from(restartText),
    corrupted = Array.from("縺繧蟆迚∵◆▓▒?終滅");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spans = letters.map((ch) => {
    const span = document.createElement("span");
    span.textContent = ch;
    span.setAttribute("aria-hidden", "true");
    el.append(span);
    return span;
  });
  if (reduced) return;
  let i = 0;
  const timer = setInterval(() => {
    if (!el.isConnected || el.closest("dialog")?.open === false)
      return clearInterval(timer);
    if (document.hidden) return;
    i++;
    const distort = i % 17 < 11;
    for (const [j, span] of spans.entries()) {
      const noisy = distort && Math.random() < 0.54;
      span.textContent = noisy
        ? corrupted[Math.floor(Math.random() * corrupted.length)]
        : letters[j];
      span.style.transform = noisy
        ? `translate(${(Math.random() - 0.5) * 3}em,${(Math.random() - 0.5) * 3}em) rotate(${(Math.random() - 0.5) * 130}deg)`
        : "";
    }
  }, 105);
}
