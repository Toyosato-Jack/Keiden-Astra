// Last-chance-only captions and real-time attack gating. No persistent state.
export const chaosLines = [
  "スラックスJKに冷笑は当然",
  "演劇に来ない奴は演劇を舐めているゴミ",
  "AI使ってる漫画家は努力を冒涜",
  "AI作品は58億人の著作権がああああ",
  "AIエンジニアは倫理観ゼロや",
  "イラストの子供にも人権がああ",
  "シェディングがあああ",
  "戦争式典粉砕だああ",
  "原爆なんてない！地上起爆だ！！",
  "どう見てもAI捏造だろうが！",
  "お客を不便に慣れさせろや！",
  "オタク共のコールうるせぇから禁止にしてほしい！",
  "客に媚びた演者は即座に降板させるんだ！",
  "被害者家族の住所晒して圧力かける！",
  "店炊き好きな奴は治療しろや！s",
  "ペンラを持たず素手の奴はコンテンツ終わらせる野朗",
  "一番後ろでもジャンプするな！雑音があああ",
  "SNS規制という名で個人情報ばら撒きだ！",
  "日本人は汚い水道水を美味しいと洗脳されている",
  "SESがなければ就職率低下だああ！",
  "離婚したけど不同意性交で刑事告訴！！",
  "乳揺れシーンは性犯罪助長！",
  "あたしに賛同しない奴は名誉男性だ！",
  "アニクラはエロゲソング著作権料未払いがああ！",
  "不正アクセスでデータ抹消！",
  "スタジアムを税金で建てろや！",
];
export const restartText = "最初からやり直しです。";
export const rageText = "ぬくもりを、\n無断学習するなあああああ！";
export function nextChaos(previous = -1, random = Math.random) {
  const n = Math.floor(
    random() * (chaosLines.length - (previous >= 0 ? 1 : 0)),
  );
  return previous >= 0 && n >= previous ? n + 1 : n;
}
export function riotStarted(idol, lapLength) {
  return idol.d >= lapLength * 3;
}
export function disabledUntil(mission, now) {
  return Math.max(0, (mission.stunnedUntil || 0) - now);
}
export function hitPlayer(mission, now) {
  if (!mission.last || mission.hidden || disabledUntil(mission, now))
    return false;
  mission.stunnedUntil = now + 2000;
  return true;
}
// The optional asset pipeline reads the same indexed captions; it never
// substitutes ordinary commentary clips for these lines.
export const voiceRates = [0.46, 1.95, 0.67, 1.58, 0.52, 2.15];
export function chaosVoiceRate(index, cycle = 0) {
  return voiceRates[(index + cycle) % voiceRates.length];
}
