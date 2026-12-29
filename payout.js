export const jackpotMinimum = 10_000_000;
export const isJackpot = (paid) =>
  Number.isFinite(paid) && paid >= jackpotMinimum;
export const payoutAmount = (paid) => "¥" + paid.toLocaleString("ja-JP");

// Presentation only: the amount is already settled, and this screen never
// touches the game balance or storage.
export function playPayout(paid, { preview = false, audio = null } = {}) {
  if (!isJackpot(paid) || document.querySelector(".jackpotFilm")) return;
  const track = audio?.preparePayout();
  const reveal = 3.02;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dia = document.createElement("dialog");
  dia.className = "jackpotFilm";
  dia.setAttribute("aria-label", "高額払い戻し演出");
  dia.innerHTML =
    '<div class="jackpotSky"></div><canvas aria-hidden="true"></canvas>' +
    '<div class="jackpotPlaque" hidden><div class="jackpotRays"></div><div class="jackpotFrame">' +
    '<div class="jackpotTop">KEIDEN <span>★</span> BIG PAYOUT</div>' +
    '<div class="jackpotLabel jackpotMetal" data-text="払い戻し金">払い戻し金</div>' +
    '<div class="jackpotValue jackpotMetal"></div><div class="jackpotBottom">SPECIAL　PAYOUT</div>' +
    '</div><i class="jackpotSpark s1">✦</i><i class="jackpotSpark s2">✦</i><i class="jackpotSpark s3">✦</i></div>' +
    '<button class="jackpotSkip" type="button">演出を閉じる</button>';
  const title = dia.querySelector(".jackpotPlaque"),
    value = dia.querySelector(".jackpotValue");
  value.textContent = payoutAmount(paid);
  value.dataset.text = value.textContent;
  value.style.setProperty("--chars", value.textContent.length);
  if (preview)
    dia.insertAdjacentHTML(
      "afterbegin",
      '<div class="jackpotPreview">管理者プレビュー ／ 実際の払い戻しではありません</div>',
    );
  document.body.append(dia);
  dia.showModal();
  if (preview) audio?.menu?.preview(true);
  const canvas = dia.querySelector("canvas"),
    ctx = canvas.getContext("2d");
  let raf,
    width,
    height,
    dpr,
    start,
    hiddenAt = null,
    stopAudio,
    revision = 0;
  // Seek to the same point as the fireworks even on a cold decode or app switch.
  function sync() {
    const token = ++revision;
    stopAudio?.();
    stopAudio = null;
    if (document.hidden) {
      if (hiddenAt === null) hiddenAt = performance.now();
      cancelAnimationFrame(raf);
      return;
    }
    if (hiddenAt !== null) {
      start += performance.now() - hiddenAt;
      hiddenAt = null;
      raf = requestAnimationFrame(frame);
    }
    if (!track) return;
    track.then((buffer) => {
      if (!buffer || !dia.open || token !== revision || document.hidden) return;
      const elapsed = Math.max(0, (performance.now() - start) / 1000);
      const offset = (reduced ? reveal : 0) + elapsed;
      if (offset < buffer.duration)
        stopAudio = audio.playClip(buffer, offset, buffer.duration - offset);
    });
  }
  function resize() {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);
  function cleanup() {
    cancelAnimationFrame(raf);
    ++revision;
    stopAudio?.();
    document.removeEventListener("visibilitychange", sync);
    if (preview) audio?.menu?.preview(false);
    window.removeEventListener("resize", resize);
    dia.remove();
  }
  dia.addEventListener("close", cleanup, { once: true });
  dia.querySelector("button").onclick = () => dia.close();
  const bursts = Array.from({ length: 11 }, (_, i) => {
    const colors = [42, 350, 189, 285, 115, 26, 215];
    const particles = Array.from({ length: 112 }, (_, j) => {
      const ar = (j / 112) * Math.PI * 2 + Math.random() * 0.1;
      const radius = 0.28 + 0.72 * Math.random();
      return {
        ar,
        radius,
        hue: colors[(i + (j % 7 === 0 ? 1 : 0)) % colors.length],
        flicker: Math.random() * 6,
      };
    });
    return {
      launch: 0.05 + (i % 6) * 0.25,
      x: 0.12 + ((i * 0.618) % 1) * 0.76,
      y: 0.14 + (i % 4) * 0.1,
      rise: 0.58 + (i % 3) * 0.08,
      particles,
    };
  });
  function frame(now) {
    if (!dia.open) return;
    const t = (now - start) / 1000;
    // Follow the rising fireworks, then let the camera movement carry the
    // entire shower past the upper edge before revealing the award.
    const pan =
      Math.pow(Math.max(0, Math.min(1, (t - 2.05) / 1.0)), 1.7) * height * 1.5;
    const sky = dia.querySelector(".jackpotSky");
    sky.style.setProperty("--rise", Math.min(1, t / 3));
    if (ctx && !reduced) {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      const scale = Math.min(width, height);
      for (const b of bursts) {
        const age = t - b.launch,
          cx = b.x * width,
          cy = b.y * height - pan;
        if (age < 0 || age > 2.8) continue;
        if (age < b.rise) {
          const p = age / b.rise,
            y =
              height -
              (height - b.y * height) * Math.sin(p * Math.PI * 0.5) -
              pan;
          const grad = ctx.createLinearGradient(cx, y, cx, y + scale * 0.15);
          grad.addColorStop(0, "#fff8d0");
          grad.addColorStop(0.25, "#ffc441aa");
          grad.addColorStop(1, "#f60a0000");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + scale * 0.15);
          ctx.stroke();
          ctx.fillStyle = "#fff9d9";
          ctx.beginPath();
          ctx.arc(cx, y, 3, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        const e = age - b.rise,
          alpha = Math.max(0, 1 - e / 1.85);
        if (!alpha) continue;
        const radius = scale * 0.42 * (1 - Math.exp(-e * 2.25));
        const glow = ctx.createRadialGradient(
          cx,
          cy,
          0,
          cx,
          cy,
          Math.max(1, radius * 0.9),
        );
        glow.addColorStop(0, "rgba(255,214,160," + alpha * 0.16 + ")");
        glow.addColorStop(1, "rgba(255,129,65,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        for (const p of b.particles) {
          const x = cx + Math.cos(p.ar) * radius * p.radius,
            y = cy + Math.sin(p.ar) * radius * p.radius + e * e * scale * 0.047,
            k = alpha * (0.59 + 0.41 * Math.sin(e * 14 + p.flicker) ** 2);
          ctx.strokeStyle = "hsla(" + p.hue + ",100%,65%," + k * 0.7 + ")";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(
            x - Math.cos(p.ar) * scale * 0.028 * alpha,
            y - Math.sin(p.ar) * scale * 0.028 * alpha - 2,
          );
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.fillStyle = "hsla(" + p.hue + ",100%,86%," + k + ")";
          ctx.fillRect(x - 1, y - 1, 2.2, 2.2);
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
    if (reduced || t >= reveal) {
      if (title.hidden) {
        title.hidden = false;
        dia.classList.add("jackpotReveal");
      }
      if (t >= (reduced ? 6.3 : reveal + 6.3)) return dia.close();
    }
    raf = requestAnimationFrame(frame);
  }
  start = performance.now();
  raf = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", sync);
  sync();
  return dia;
}
