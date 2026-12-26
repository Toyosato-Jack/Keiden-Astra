const digest =
  "aa6c24d93b1707aad3cbfcf5b8a51ad97645964f97fbf0c98d3157d552d1a3ef5dea5d81fbd739fef006970ca46411d4d19f78709f45683b253dc72576f91b88";
import { clearMessages, readCollection, reachedTerminus } from "./ending.js";

// Local game setting. Do not persist the input or the unlocked state.
export async function matchesPassword(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-512", bytes);
  return (
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === digest
  );
}

export function titleSettings({
  dlg,
  btn,
  storage,
  back,
  startLast,
  toast,
  onTitle,
  horseOverride = () => false,
  setHorseOverride = () => {},
}) {
  let unlocked = false;
  const lock = () => {
    unlocked = false;
  };
  const active = () => dlg.open && onTitle();
  const markup = (record) =>
    '<div class="titleSettings">' +
    btn(
      "管理者設定 <span>" + (unlocked ? "解放中" : "ロック中") + "</span>",
      "admin",
    ) +
    (reachedTerminus(record) ? btn("メッセージクリア", "clearMessages") : "") +
    "</div>";
  function panel(content) {
    dlg.innerHTML = '<section class="settings">' + content + "</section>";
    dlg.scrollTop = 0;
  }
  function login() {
    if (!active()) return;
    if (unlocked) return configure();
    panel(
      "<small>KEIDEN　/　ADMIN</small><h2>管理者設定</h2>" +
        '<form autocomplete="off"><label for="accessKey">パスワード</label>' +
        '<input id="accessKey" type="password" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="go" required>' +
        '<p id="accessError" role="alert"></p><div class="actions">' +
        '<button type="button" data-act="backToHelp">戻る</button>' +
        '<button class="primary" type="submit">解放する</button></div></form>',
    );
    const form = dlg.querySelector("form");
    const field = form.querySelector("input");
    const submit = form.querySelector('button[type="submit"]');
    // Focus synchronously during the tap so Safari can open the keyboard.
    field.focus();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!active() || submit.disabled) return;
      const error = form.querySelector('[role="alert"]');
      error.textContent = "";
      submit.disabled = true;
      const check = matchesPassword(field.value);
      field.value = "";
      try {
        const valid = await check;
        if (!form.isConnected || !active()) return;
        if (valid) {
          unlocked = true;
          configure();
          return;
        }
        error.textContent = "パスワードが違います。";
        field.focus();
      } catch {
        error.textContent =
          "認証を利用できません。HTTPSの公開ページで開いてください。";
      } finally {
        submit.disabled = false;
      }
    };
  }
  dlg.addEventListener("close", () => {
    const field = dlg.querySelector("#accessKey");
    if (field && !dlg.open) field.value = "";
  });
  function configure() {
    if (!active() || !unlocked) return;
    panel(
      "<small>KEIDEN　/　ADMIN</small><h2>管理者設定</h2>" +
        '<label class="lastChoice"><input id="forceLast" type="checkbox" role="switch">' +
        '<span>ラストチャンス</span><b aria-hidden="true"></b></label>' +
        "<p>オンにすると、収集数にかかわらず次の1レースを特別レースにします。レース終了後は再認証が必要です。</p>" +
        '<div class="lastCaution" hidden><strong>20歳以上向け　／　G1・20周</strong>' +
        "<p>強い光・流血・ホラー演出があります。開始後は同じ依頼に固定されます。</p>" +
        "<p>依頼車に命中すると収集メッセージを含む競電の全記録が消えます。♥への命中でも所持金・電券・競走記録が消えます。</p></div>" +
        '<label class="lastChoice"><input id="forceHorse" type="checkbox" role="switch">' +
        '<span>競走馬特別演出</span><b aria-hidden="true"></b></label>' +
        "<p>12/27以外でも競走馬の限定演出を有効にします。オフにすると通常の日付判定に戻ります。このタブのセッション内で有効です。</p>" +
        '<div class="actions">' +
        btn("ロックする", "adminLock") +
        btn("設定を適用", "applyAdmin", "primary") +
        "</div>",
    );
    dlg.querySelector("#forceHorse").checked = horseOverride();
    const choice = dlg.querySelector("#forceLast");
    choice.onchange = () => {
      dlg.querySelector(".lastCaution").hidden = !choice.checked;
      dlg.querySelector('[data-act="applyAdmin"]').textContent = choice.checked
        ? "ラストチャンスを開始"
        : "設定を適用";
    };
  }
  function confirmClear() {
    if (!active()) return;
    const record = readCollection(storage());
    if (!reachedTerminus(record)) return;
    panel(
      "<small>KEIDEN　/　ARCHIVE</small><h2>メッセージクリア</h2>" +
        "<p>保存済みのメッセージ全" +
        record.seen.length +
        "件を削除しますか？</p>" +
        "<p>元には戻せません。襲撃回数・所持金・電券・レース記録は残ります。</p>" +
        '<div class="actions">' +
        btn("いいえ", "backToHelp") +
        btn("はい、全て削除", "eraseMessages", "primary") +
        "</div>",
    );
    dlg.querySelector("button").focus();
  }
  function handle(action) {
    if (!active()) return false;
    switch (action) {
      case "admin":
        login();
        break;
      case "adminLock":
        lock();
        back();
        break;
      case "applyAdmin":
        if (!unlocked) break;
        if (dlg.querySelector("#forceHorse"))
          setHorseOverride(dlg.querySelector("#forceHorse").checked);
        if (dlg.querySelector("#forceLast")?.checked) {
          dlg.close();
          startLast();
        } else back();
        break;
      case "backToHelp":
        back();
        break;
      case "clearMessages":
        confirmClear();
        break;
      case "eraseMessages":
        if (!dlg.querySelector('[data-act="eraseMessages"]')) break;
        try {
          const erased = clearMessages(storage());
          back();
          if (erased) {
            const status = document.createElement("p");
            status.setAttribute("role", "status");
            status.className = "cleared";
            status.textContent = "メッセージを全て削除しました。";
            dlg.querySelector(".titleSettings").after(status);
          }
        } catch {
          dlg.close();
          toast("メッセージを削除できませんでした");
        }
        break;
      default:
        return false;
    }
    return true;
  }
  return { markup, handle, lock };
}
