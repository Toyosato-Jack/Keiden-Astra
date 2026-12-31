const digest =
  "aa6c24d93b1707aad3cbfcf5b8a51ad97645964f97fbf0c98d3157d552d1a3ef5dea5d81fbd739fef006970ca46411d4d19f78709f45683b253dc72576f91b88";
import { validTestOrder } from "./engine.js";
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
  seasonOverride = () => "auto",
  setSeasonOverride = () => {},
  horseOverride = () => false,
  setHorseOverride = () => {},
  testTrains = () => [],
  startOrderTest = () => {},
  previewPayout = () => {},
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
        '<div class="lastCaution" hidden><strong>20歳以上向け　／　G1</strong>' +
        "<p>通常は20周、湾岸シリーズの開催時は20往復。強い光・流血・ホラー演出があります。開始後は同じ依頼に固定されます。</p>" +
        "<p>依頼車への命中、またはヘリの30回被弾で収集メッセージを含む競電の全記録が消えます。♥への命中でも所持金・電券・競走記録が消えます。</p></div>" +
        '<label class="seasonPicker">開催モード<select id="forceRinkai"><option value="auto">自動（日本時間）</option><option value="normal">通常モード</option><option value="bay">湾岸モード</option><option value="spring">正月モード</option></select></label>' +
        "<p>自動では12/31が湾岸、2027年1/1〜3が正月。日程外も「設定を適用」でこのタブの開催を切り替えられます。正月のG1は高尾周回。ラストチャンスは高尾上空のヘリ戦です。</p>" +
        '<label class="lastChoice"><input id="forceHorse" type="checkbox" role="switch">' +
        '<span>競走馬特別演出</span><b aria-hidden="true"></b></label>' +
        "<p>12/27以外でも競走馬の限定演出を有効にします。オフにすると通常の日付判定に戻ります。このタブのセッション内で有効です。</p>" +
        '<section class="testOrder"><h3>着順指定テスト（TOP5・5連戦）</h3><p>現在のTOP5番組を最初のレースから5戦テストします。1〜3着は各レース別に指定。TOP5的中時は最低1,000万円を保証します。資金・記録は保存されません。</p>' +
        testTrains()
          .map(
            (race, i) =>
              '<details class="testRace"' +
              (i === 0 ? " open" : "") +
              "><summary>第" +
              race.race +
              "R　" +
              '<span class="testCourse">' + race.course + '</span>' +
              ' <span class="testRaceSummary">1 → 2 → 3</span></summary><div>' +
              [1, 2, 3]
                .map((rank) => {
                  const id = "testRank" + i + "-" + rank;
                  return (
                    '<label for="' +
                    id +
                    '">' +
                    rank +
                    '着<select id="' +
                    id +
                    '" data-test-race="' +
                    i +
                    '">' +
                    race.trains
                      .map(
                        (x) =>
                          '<option value="' +
                          x.n +
                          '"' +
                          (x.n === rank ? " selected" : "") +
                          ">" +
                          x.n +
                          "番　" +
                          x.name +
                          "</option>",
                      )
                      .join("") +
                    "</select></label>"
                  );
                })
                .join("") +
              "</div></details>",
          )
          .join("") +
        '<p id="testOrderError" role="alert"></p>' +
        btn("指定着順で5連戦テスト開始", "startOrderTest", "primary full") +
        btn("1000万円以上の演出をプレビュー", "previewPayout", "full") +
        '</section><div class="actions">' +
        btn("ロックする", "adminLock") +
        btn("設定を適用", "applyAdmin", "primary") +
        "</div>",
    );
    const seasonPicker = dlg.querySelector("#forceRinkai");
    seasonPicker.value = seasonOverride();
    seasonPicker.onchange = () => {
      const tests = testTrains(seasonPicker.value);
      dlg.querySelectorAll(".testCourse").forEach((el,i) => el.textContent = tests[i].course);
    };
    dlg.querySelector("#forceHorse").checked = horseOverride();
    for (const section of dlg.querySelectorAll(".testRace")) {
      section.onchange = () => {
        section.querySelector(".testRaceSummary").textContent = [
          ...section.querySelectorAll("select"),
        ]
          .map((e) => e.value)
          .join(" → ");
      };
    }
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
        if (dlg.querySelector("#forceRinkai"))
          setSeasonOverride(dlg.querySelector("#forceRinkai").value);
        if (dlg.querySelector("#forceHorse"))
          setHorseOverride(dlg.querySelector("#forceHorse").checked);
        if (dlg.querySelector("#forceLast")?.checked) {
          dlg.close();
          startLast();
        } else back();
        break;
      case "startOrderTest": {
        if (!unlocked || !dlg.querySelector("#testRank0-1")) break;
        const sections = [...dlg.querySelectorAll(".testRace")];
        const order = sections.map((section) =>
          [...section.querySelectorAll("select")].map((e) => Number(e.value)),
        );
        const invalid = order.findIndex((x) => !validTestOrder(x));
        if (order.length !== 5 || invalid !== -1) {
          dlg.querySelector("#testOrderError").textContent =
            "第" +
            (invalid + 1) +
            "戦：1〜3着は異なる3編成を選択してください。";
          if (invalid !== -1) {
            sections[invalid].open = true;
            sections[invalid].scrollIntoView({ block: "nearest" });
          }
          break;
        }
        setSeasonOverride(dlg.querySelector("#forceRinkai").value);
        dlg.close();
        lock();
        startOrderTest(order);
        break;
      }
      case "previewPayout":
        if (!unlocked) break;
        dlg.close();
        previewPayout();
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
