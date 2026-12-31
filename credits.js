import { bayCinema, bayRoll } from "./bay-roll.js";
// The song, captions, film cuts and rolling credits share one 210-second clock.
export const duration = 210;
export const staff = [
  ["DIRECTOR", "監督・演出", "Toyosato"],
  ["ORIGINAL CONCEPT", "原作・企画・世界観設定", "Toyosato"],
  ["GAME DESIGN", "ゲームデザイン", "Toyosato", "OpenAI Codex"],
  [
    "SCENARIO",
    "脚本・ストーリー構成",
    "Toyosato",
    "Grok Bot（暗殺モード セリフ協力）",
  ],
  ["PROGRAMMING", "プログラム開発", "OpenAI Codex"],
  [
    "GAME SYSTEM",
    "ゲームシステム開発",
    "レースシミュレーション",
    "AI出走編成・順位予測",
    "パリミュチュエル方式オッズ計算",
    "電券購入・払戻システム",
    "TOP5・キャリーオーバー",
    "セーブデータ管理",
    "暗殺モード",
    "一発逆転・ラストチャンス",
    "全20話の記録と正規エンディング分岐",
    "着順指定・TOP5の検証モード",
  ],
  [
    "3DCG & VISUAL EFFECTS",
    "3DCG・映像制作",
    "OpenAI Codex",
    "鉄道車両モデリング",
    "駅・線路・架線設備",
    "都市・住宅地・山岳・田園",
    "天候・照明・反射表現",
    "3D観客アニメーション",
    "爆発・パーティクル演出",
    "スローモーション演出",
    "GⅠの発車演出・高額払戻の花火と立体文字",
    "観客の襲撃・銀河崩壊・終点演出",
  ],
  [
    "CHARACTER MODELING",
    "キャラクターモデリング",
    "Toyosato",
    "Grok Bot",
    "train-driver-3d",
    "Seated Driver",
    "・Blender Python モデリング・運転台・テクスチャ",
    "Downed Driver",
    "・C++20 メッシュ・テクスチャ生成 / Blender 統合",
    "運転士の着地ポーズ3種",
    "・仰向け・横向き・うつ伏せ・靴の分離演出",
  ],
  [
    "BAD ENDING IMAGE",
    "バッド エンディングイメージ",
    "Toyosato",
    "・原案",
    "・構成",
    "Google Nanobanana 3",
    "・描画",
  ],
  [
    "CAST",
    "出演",
    "競電実況アナウンサー",
    "・VOICEVOX Nemo　男声3",
    "主人公",
    "・VOICEVOX Nemo　男声1",
    "アイドル運転士",
    "・VOICEVOX Nemo　女声2",
    "観客の男性たち",
    "・VOICEVOX Nemo　男声1・2・3",
    "謎の女性の声",
    "・VOICEVOX Nemo　女声2",
    "ラストチャンス特殊実況",
    "・男性・女性ナレーション",
    "臨海副都心のゲスト",
    "・赤い目の飛行隊・橋を守る刑事",
  ],
  [
    "SPECIAL EVENTS",
    "期間限定イベント",
    "Toyosato ／ OpenAI Codex",
    "12.25　雪のクリスマス競走",
    "12.27　競走馬と電車の共演",
    "12.31　臨海副都心 GⅠ",
    "・お台場・勝どき／晴海・豊洲・有明の周回競走",
  ],
  [
    "LAST CHANCE",
    "大晦日のラストチャンス",
    "新橋と東ホールを結ぶ20往復",
    "ヘリの自由飛行と空中戦",
    "レインボーブリッジの単線運転",
    "東京ビッグサイトの崩壊",
    "東ホールの観客・薄い本・虹色の飛沫",
  ],
  [
    "ENDING ART",
    "大晦日版エンディング美術",
    "お台場・有明と鉄道同人誌即売会",
    "・背景原画　OpenAI Image Generation",
    "・画面構成　OpenAI Codex",
  ],
  [
    "MUSIC",
    "音楽",
    "OpenAI Codex",
    "Night Platform ／ Departure Board",
    "・メニュー音源　OpenAI Sound",
    "Night Runner ／ Odds in Blue",
    "通常競走ファンファーレ",
    "GⅠ競走ファンファーレ",
    "終電ノイズ",
    "・ラストチャンス専用ファンファーレ",
    "高額払戻ファンファーレ",
    "・音源　OpenAI Sound",
    "終幕のレクイエム",
    "明日ゆきの切符",
    "・歌唱　VOICEVOX Nemo　女声2・女声1",
    "音源",
    "FluidSynth",
    "TimGM6mb",
  ],
  [
    "SOUND DESIGN",
    "音響制作",
    "OpenAI Codex",
    "VVVFインバータ走行音",
    "レール走行音",
    "警笛・制動音",
    "トンネル反響音",
    "観客の歓声・悲鳴",
    "爆発・衝撃音",
    "実況音声編集",
    "特殊実況26種・音程変化",
    "ヘリのローター音・薄い本の衝突音",
  ],
  ["VOICE SYNTHESIS", "音声合成", "VOICEVOX Nemo", "OpenAI Sound"],
  [
    "USER INTERFACE",
    "画面設計・UIデザイン",
    "Toyosato",
    "OpenAI Codex",
    "・購入電券の的中表示・結果画像の共有",
    "・メッセージ一覧・管理者設定",
    "・ヘリ操縦パネル・レーダー・被弾表示",
  ],
  [
    "DEVELOPMENT TECHNOLOGY",
    "使用技術",
    "JavaScript",
    "Three.js",
    "WebGL 2.0",
    "Web Audio API",
    "HTML5 / CSS3",
    "Blender",
    "Python",
    "C++20",
    "FFmpeg",
    "NumPy ／ SciPy",
    "Playwright",
    "esbuild",
  ],
  ["TYPOGRAPHY", "使用フォント", "Noto Sans JP", "Noto Serif CJK JP", "Racing Sans One"],
  ["QUALITY ASSURANCE", "動作検証・デバッグ", "Toyosato", "OpenAI Codex"],
  ["DEVELOPMENT SUPPORT", "開発支援", "OpenAI ChatGPT", "OpenAI Codex"],
  ["HOSTING", "配信・公開", "GitHub Pages", "GitHub Actions"],
  ["EXECUTIVE PRODUCER", "製作総指揮", "Toyosato"],
];
export const lyrics = [
  [12, "雨のホームに　傘がひとつ"],
  [18, "ふたりの靴音　もうしない"],
  [24, "あと五分だけ　早ければ"],
  [30, "違う明日が　あったかな"],
  [36, "さよならさえも　言わずに"],
  [42, "ドアの向こうで　笑ったね"],
  [48, "明日ゆきの　切符を"],
  [54, "二枚並べて　待っている"],
  [60, "君を乗せた　あの電車は"],
  [66, "どの空へ　消えたの"],
  [84, "古い時計が　鳴るたびに"],
  [90, "君の口笛　探してる"],
  [96, "左の指に　合うはずの"],
  [102, "小さな輪だけ　冷たくて"],
  [108, "踏切がまた　開いても"],
  [114, "僕はここから　動けない"],
  [120, "明日ゆきの　切符を"],
  [126, "二枚重ねて　握りしめ"],
  [132, "濡れたレールの　その先に"],
  [138, "君の名を　呼んだよ"],
  [156, "春の風が　ページをめくる"],
  [162, "止まった日付に　花が降る"],
  [168, "明日ゆきの　切符を"],
  [174, "一枚だけ　胸にしまう"],
  [180, "君が好きな　朝の街を"],
  [186, "僕は今日も　歩くよ"],
  [198, "君のいない　始発で"],
];
export const frames = [
  [0, "memory-0.webp", "61%"],
  [18, "journey-0.mp4"],
  [37, "IMG_5482.jpeg"],
  [53, "memory-1.webp", "36%"],
  [72, "journey-1.mp4"],
  [91, "IMG_5484.jpeg"],
  [107, "memory-0.webp", "60%"],
  [124, "journey-2.mp4"],
  [143, "IMG_5485.jpeg"],
  [155, "memory-2.webp", "69%"],
];
const clamp = (u) => Math.min(1, Math.max(0, u));
function envelope(t, start, end, fade = 1.1) {
  const u = clamp(Math.min(t - start, end - t) / fade);
  return u * u * (3 - 2 * u);
}
// CSS receives a single transform for the entire roll, including on rotation.
export function createCredits(host, bay = null) {
  const timeline = bay ? (bay.timeline||bayRoll) : frames;
  const cast=bay?.newYear ? staff.map(row=>row.map(v=>v==="明日ゆきの切符"?"明日ゆきの切符　正月MIX":v)) : staff;
  if(bay?.newYear)cast.splice(-2,0,["NEW YEAR 2027","新春特別開催","Toyosato","OpenAI Codex","・高尾周回・初日の出・晴れ着","・天狗と猿・高尾山噴火","・天狗の声　Open JTalk / HTS Voice Mei（加工）"]);
  host.innerHTML = `<section class="credits">
   <div class="cinema" aria-hidden="true"></div>
   <div class="rollWindow"><div class="staffRoll">${cast
     .map(
       ([en, ja, ...lines]) =>
         `<section><h3>${en}</h3><p>${ja}</p>${lines.map((name) => (name.startsWith("・") ? `<small>${name.slice(1)}</small>` : `<div>${name}</div>`)).join("")}</section>`,
     )
     .join("")}</div></div>
   <div class="special"><span>SPECIAL THANKS</span><strong>わざわざこのモードで<wbr>遊んでくれたお前！！</strong></div>
   <div class="fiction"><p>本作品は全てフィクションです。</p><p>特に暗殺モードはフィクションで<wbr>居続ければいけません。</p><p>皆様のご協力をお願いいたします。</p></div>
   <div class="thank"><b>THANK YOU</b><div><h1>競電</h1><div class="word">KEIDEN</div></div><small>@ ${bay?.newYear?"2027":"2026"} Toyosato</small></div>
   <div class="verse"></div>
 </section>`;
  const find = (s) => host.querySelector(s);
  const film = find(".cinema"),
    roll = find(".staffRoll"),
    mask = find(".rollWindow"),
    subtitle = find(".verse"),
    special = find(".special"),
    fiction = find(".fiction"),
    thanks = find(".thank");
  const harbour = bay && bayCinema(film, bay);
  let shot = -1,
    video,
    last = -1;
  function pause() {
    video?.pause();
  }
  function remove() {
    pause();
    if (video) {
      video.removeAttribute("src");
      video.load();
    }
    video = null;
    film.replaceChildren();
  }
  function resume(t) {
    if (video && !document.hidden) {
      if (video.readyState >= 1)
        video.currentTime = Math.max(0, t - frames[shot][0]);
      video.play().catch(() => {
        /* The fallback still remains visible on low power devices. */
      });
    }
  }
  function change(i, t) {
    remove();
    shot = i;
    if (i < 0) return;
    const [, file, position = "50%"] = frames[i];
    const image = new Image();
    image.style.objectPosition = position + " center";
    image.src = file.endsWith(".mp4")
      ? "./memory-" + file.at(-5) + ".webp"
      : "./" + file;
    film.append(image);
    if (file.endsWith(".mp4")) {
      video = document.createElement("video");
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.src = "./" + file;
      video.addEventListener("playing", (event) => {
        if (video === event.currentTarget) video.style.opacity = "1";
      });
      video.addEventListener("error", (event) => {
        if (video === event.currentTarget) video.style.opacity = "0";
      });
      film.append(video);
      resume(t);
    }
  }
  function paint(t) {
    const i =
      t >= 174 ? -1 : timeline.reduce((ix, [a], j) => (t >= a ? j : ix), -1);
    if (harbour) harbour.paint(i, t);
    else if (shot !== i) change(i, t);
    film.style.opacity =
      i < 0 ? 0 : envelope(t, timeline[i][0], timeline[i + 1]?.[0] ?? 174, 1.32);
    if (t <= 174) {
      const u = clamp(t / 171);
      roll.style.transform = `translate3d(0,calc(${(1 - u) * 100}cqh - ${u * 100}%),0)`;
    }
    mask.style.opacity = envelope(t, -2, 173);
    special.style.opacity = envelope(t, 174, 184, 0.9);
    fiction.style.opacity = envelope(t, 186.15, 196.5, 2.25);
    thanks.style.opacity = envelope(t, 197, 210, 2.7);
    const line = lyrics.reduce((ix, [a], j) => (t >= a ? j : ix), -1);
    if (line !== last) {
      last = line;
      subtitle.textContent = lyrics[line]?.[1] ?? "";
    }
    subtitle.style.opacity =
      line < 0 ? 0 : envelope(t, lyrics[line][0], lyrics[line][0] + 6, 0.35);
  }
  return { paint, pause, resume, remove() { harbour?.remove(); remove(); } };
}
export async function playCredits(host, audio, song, bay = null) {
  // Loading started at impact. Don't hold on black if the network stalls.
  let timeout;
  const score = await Promise.race([
    song,
    new Promise((resolve) => {
      timeout = setTimeout(resolve, 4000);
    }),
  ]).finally(() => clearTimeout(timeout));
  const roll = createCredits(host, bay);
  let frame,
    elapsed = 0,
    since,
    stop;
  await new Promise((resolve) => {
    function cleanup() {
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(frame);
      stop?.();
      roll.remove();
      resolve();
    }
    function tick() {
      const now = elapsed + (performance.now() - since) / 1000;
      if (now >= duration) return cleanup();
      roll.paint(now);
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (document.hidden) {
        if (since !== undefined) elapsed += (performance.now() - since) / 1000;
        since = undefined;
        stop?.();
        stop = null;
        roll.pause();
        cancelAnimationFrame(frame);
      } else if (since === undefined) {
        if (elapsed >= duration) return cleanup();
        since = performance.now();
        roll.resume(elapsed);
        stop = audio?.playClip(score, elapsed, duration - elapsed);
        tick();
      }
    }
    document.addEventListener("visibilitychange", sync);
    sync();
  });
}
