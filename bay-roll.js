// Seconds within the original 210-second score, sheet, quadrant, focal point.
// The seam of each sheet stays beyond the crop, even after a phone rotates.
const coast = "./bay-odaiba.webp";
const hall = "./bay-fair.webp";
export const bayRoll = [
  [0, coast, 0, 0.385, 0.54], // 海浜公園の日の出
  [18, coast, 1, 0.5, 0.4], // テレビ局
  [37, hall, 0, 0.52, 0.49], // 東ホール
  [59, hall, 1, 0.473, 0.39], // サークルスペース
  [82, hall, 2, 0.53, 0.55], // 受け渡し
  [107, hall, 3, 0.506, 0.56], // 閉会
  [127, coast, 2, 0.51, 0.51], // 会議棟
  [149, coast, 3, 0.6, 0.5], // 夜の車窓
];

export function plateCrop(w, h, [, , tile, fx, fy], aspect) {
  const x = w / 2,
    y = h / 2;
  const width = Math.min(x - 12, (y - 12) * aspect);
  const height = width / aspect;
  const clip = (c, n, max) => Math.max(6, Math.min(max - 6 - n, c * max - n / 2));
  return [
    (tile % 2) * x + clip(fx, width, x),
    (tile >> 1) * y + clip(fy, height, y),
    width,
    height,
  ];
}

// Start loading during the prelude. No traffic for the ordinary ending.
export function bayStills() {
  return new Map(
    [coast, hall].map((file) => {
      const img = new Image();
      img.decoding = "async";
      img.src = file;
      return [file, img];
    }),
  );
}

export function bayCinema(film, stills) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  film.append(canvas);
  let previous = -1,
    dirty = true;
  const observer = new ResizeObserver(() => {
    dirty = true;
  });
  observer.observe(film);
  function paint(i, t) {
    if (i < 0) return;
    const shot = bayRoll[i];
    if (i !== previous || dirty) {
      const img = stills.get(shot[1]);
      if (!img.naturalWidth) return;
      const w = film.clientWidth,
        h = film.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio || 1, 1600 / Math.max(w, h));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        ...plateCrop(img.naturalWidth, img.naturalHeight, shot, w / h),
        0,
        0,
        canvas.width,
        canvas.height,
      );
      previous = i;
      dirty = false;
    }
    // A gentle push into a still photo, clocked with the lyrics and pauses.
    if (!reduce) {
      const u = (t - shot[0]) / ((bayRoll[i + 1]?.[0] ?? 174) - shot[0]);
      canvas.style.transform = "scale(" + (1 + 0.055 * (i % 2 ? 1 - u : u)) + ")";
    }
  }
  return {
    paint,
    remove() {
      observer.disconnect();
      canvas.remove();
      stills.clear();
    },
  };
}
