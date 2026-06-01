// 会員登録・ログイン・マイイベント管理の E2Eテスト
import puppeteer from "puppeteer-core";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BASE = "http://localhost:3000";
const shot = (p, name) => p.screenshot({ path: join(__dirname, name), fullPage: true });
const log = (...a) => console.log("•", ...a);
const fail = (m) => {
  console.error("✗ FAIL:", m);
  process.exitCode = 1;
};

async function setInput(page, selector, value, index = 0) {
  await page.waitForSelector(selector);
  await page.evaluate(
    (sel, val, idx) => {
      const el = document.querySelectorAll(sel)[idx];
      const proto =
        el.tagName === "SELECT"
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    selector,
    value,
    index
  );
}
async function clickByText(page, text) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((e) =>
      e.textContent.replace(/\s+/g, " ").includes(t)
    );
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) throw new Error(`not found: ${text}`);
}
// フォーム送信ボタン（type=submit）をクリック。「ログイン」がタブと
// 送信ボタンで重複するため、送信は必ずこちらを使う。
async function clickSubmit(page) {
  await page.waitForSelector('button[type="submit"]');
  await page.evaluate(() =>
    document.querySelector('button[type="submit"]').click()
  );
}
// タブ（ログイン/会員登録）の切り替え
async function clickTab(page, label) {
  await page.evaluate((l) => {
    const el = [...document.querySelectorAll("button")].find(
      (b) => b.type !== "submit" && b.textContent.trim() === l
    );
    if (el) el.click();
  }, label);
}
const bodyText = (page) =>
  page.evaluate(() => document.body.textContent.replace(/\s+/g, " "));
const readDB = (page) =>
  page.evaluate(() => {
    const r = localStorage.getItem("festival_shift_db_v1");
    return r ? JSON.parse(r) : null;
  });

const main = async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 1500 });
  page.on("pageerror", (e) => fail("pageerror: " + e.message));

  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle0" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" });

    // 1. 未ログイン → ログイン/会員登録パネルが見える
    await page.waitForFunction(() =>
      document.body.textContent.includes("会員登録")
    );
    log("未ログイン時にログイン/会員登録パネル表示 OK");

    // 2. 会員登録
    await clickByText(page, "会員登録");
    await setInput(page, 'input[placeholder="例: 森谷"]', "森谷ゆうき");
    await setInput(page, 'input[type="email"]', "moriya@example.com");
    await setInput(page, 'input[type="password"]', "pass1234");
    await shot(page, "auth-01-register.png");
    await clickByText(page, "登録してはじめる");

    await page.waitForFunction(() =>
      document.body.textContent.includes("管理中のイベント")
    );
    let t = await bodyText(page);
    if (!t.includes("森谷ゆうき さん")) throw new Error("会員名が表示されない");
    log("会員登録 → ログイン状態（マイイベントパネル）表示 OK");
    await shot(page, "auth-02-loggedin-empty.png");

    let db = await readDB(page);
    if (db.users.length !== 1) throw new Error("ユーザーが保存されていない");
    if (db.users[0].passwordHash === "pass1234")
      throw new Error("パスワードが平文で保存されている");
    log("ユーザー保存・パスワードはハッシュ化 を確認");

    // 3. イベント作成（代表名が自動入力されているはず）
    await clickByText(page, "イベントを作成する");
    await page.waitForFunction(() => location.pathname === "/admin/create");
    const adminNameVal = await page.$eval(
      'input[placeholder="例: 森谷"]',
      (el) => el.value
    );
    if (adminNameVal !== "森谷ゆうき")
      throw new Error(`代表名が自動入力されていない: "${adminNameVal}"`);
    log(`イベント作成画面：代表名が自動入力 "${adminNameVal}" OK`);

    await setInput(page, 'input[placeholder*="桜丘祭"]', "会員テスト文化祭");
    await setInput(page, 'input[type="date"]', "2026-06-02");
    await clickByText(page, "作成して招待コードを発行");
    await page.waitForFunction(
      () =>
        location.pathname.startsWith("/admin/") &&
        location.pathname !== "/admin/create"
    );
    db = await readDB(page);
    const ev = db.events[0];
    if (ev.ownerUserId !== db.users[0].id)
      throw new Error("イベントに所有者(ownerUserId)が紐づいていない");
    log(`イベント作成 OK / 所有者ひも付け確認 / コード=${ev.inviteCode}`);

    // ヘッダーに会員名チップ
    if (!(await bodyText(page)).includes("👤 森谷ゆうき"))
      throw new Error("ヘッダーの会員チップが出ていない");
    log("ヘッダーに会員チップ表示 OK");

    // 4. トップへ戻ると「管理中のイベント」に出る
    await page.goto(BASE + "/", { waitUntil: "networkidle0" });
    await page.waitForFunction(() =>
      document.body.textContent.includes("管理中のイベント（1）")
    );
    t = await bodyText(page);
    if (!t.includes("会員テスト文化祭")) throw new Error("マイイベントに出ていない");
    if (!t.includes("管理する")) throw new Error("管理リンクがない");
    log("マイイベント一覧に作成イベント表示・管理リンク OK");
    await shot(page, "auth-03-myevents.png");

    // 「管理する」で管理画面へ遷移
    await clickByText(page, "管理する");
    await page.waitForFunction(() =>
      location.pathname.startsWith("/admin/ev_")
    );
    log("『管理する』→ 管理ダッシュボードへ遷移 OK");

    // 5. ログアウト → 再ログイン
    await page.goto(BASE + "/", { waitUntil: "networkidle0" });
    await page.waitForFunction(() =>
      document.body.textContent.includes("ログアウト")
    );
    await clickByText(page, "ログアウト");
    await page.waitForFunction(() =>
      document.body.textContent.includes("会員登録")
    );
    log("ログアウト OK");

    await clickTab(page, "ログイン");
    await setInput(page, 'input[type="email"]', "moriya@example.com");
    await setInput(page, 'input[type="password"]', "pass1234");
    await clickSubmit(page);
    await page.waitForFunction(() =>
      document.body.textContent.includes("管理中のイベント（1）")
    );
    log("再ログイン → マイイベント復元（イベント1件）OK");

    // 誤パスワード
    await clickByText(page, "ログアウト");
    await page.waitForFunction(() =>
      document.body.textContent.includes("会員登録")
    );
    await clickTab(page, "ログイン");
    await setInput(page, 'input[type="email"]', "moriya@example.com");
    await setInput(page, 'input[type="password"]', "wrongpass");
    await clickSubmit(page);
    await page.waitForFunction(() =>
      document.body.textContent.includes("メールアドレスまたはパスワードが違います")
    );
    log("誤パスワードでエラー表示 OK");

    console.log("\n✓ 認証フロー E2E 全ステップ完了");
  } catch (e) {
    fail(e.message);
    try {
      await shot(page, "auth-99-error.png");
    } catch {}
  } finally {
    await browser.close();
  }
};

main();
