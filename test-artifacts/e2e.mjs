// 文化祭シフト調整サイト E2Eテスト（インストール済みChromeを puppeteer-core で駆動）
import puppeteer from "puppeteer-core";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CHROME =
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BASE = "http://localhost:3000";
const shot = (p, name) =>
  p.screenshot({ path: join(__dirname, name), fullPage: true });

const log = (...a) => console.log("•", ...a);
const fail = (msg) => {
  console.error("✗ FAIL:", msg);
  process.exitCode = 1;
};

// React制御コンポーネントへ確実に値を入れる
async function setInput(page, selector, value, index = 0) {
  await page.waitForSelector(selector);
  await page.evaluate(
    (sel, val, idx) => {
      const el = document.querySelectorAll(sel)[idx];
      const proto =
        el.tagName === "SELECT"
          ? HTMLSelectElement.prototype
          : el.tagName === "TEXTAREA"
          ? HTMLTextAreaElement.prototype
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

// テキストでボタン/リンクをクリック
async function clickByText(page, text) {
  const ok = await page.evaluate((t) => {
    const els = [...document.querySelectorAll("button, a")];
    const el = els.find((e) => e.textContent.replace(/\s+/g, " ").includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) throw new Error(`button/link not found: ${text}`);
}

function readDB(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("festival_shift_db_v1");
    return raw ? JSON.parse(raw) : null;
  });
}

const main = async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--window-size=1100,1400"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 1400 });
  page.on("pageerror", (e) => fail("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("  [browser error]", m.text());
  });

  try {
    // 0. クリーンスタート
    await page.goto(BASE + "/", { waitUntil: "networkidle0" });
    await page.evaluate(() => localStorage.clear());
    await shot(page, "01-landing.png");
    log("ランディング表示 OK");

    // 1. イベント作成
    await page.goto(BASE + "/admin/create", { waitUntil: "networkidle0" });
    await setInput(page, 'input[placeholder*="桜丘祭"]', "テスト文化祭 2年A組 たこ焼き");
    await setInput(page, 'input[placeholder="例: 森谷"]', "森谷（代表）");
    await setInput(page, 'input[type="date"]', "2026-06-01");
    // 時間帯/場所はデフォルト（10:00-12:00, 12:00-14:00 × 受付, 調理）→ 4コマ
    await setInput(page, 'input[type="number"]', "2"); // 必要人数2
    await shot(page, "02-create-filled.png");
    await clickByText(page, "作成して招待コードを発行");
    await page.waitForFunction(
      () =>
        location.pathname.startsWith("/admin/") &&
        location.pathname !== "/admin/create",
      { timeout: 8000 }
    );
    const db1 = await readDB(page);
    const ev = db1.events[0];
    if (!ev) throw new Error("イベントが作成されていない");
    if (db1.slots.filter((s) => s.eventId === ev.id).length !== 4)
      throw new Error("コマ数が4ではない");
    log(`イベント作成 OK / 招待コード=${ev.inviteCode} / 4コマ生成`);
    await shot(page, "03-admin-empty.png");

    // 2. メンバー3名が参加 → 希望入力
    const memberNames = ["田中", "佐藤", "鈴木"];
    for (const nm of memberNames) {
      await page.goto(BASE + `/join?code=${ev.inviteCode}`, {
        waitUntil: "networkidle0",
      });
      // 2つ目のinput(名前)に入力。1つ目はコード(プレフィル済)
      await setInput(page, "input", nm, 1);
      await clickByText(page, "希望入力へ進む");
      await page.waitForFunction(
        () => location.pathname.endsWith("/preferences"),
        { timeout: 8000 }
      );
      // 先頭コマを ◎（ぜひ入りたい）に
      await page.waitForSelector('button[aria-label="ぜひ入りたい"]');
      await page.evaluate(() => {
        document.querySelector('button[aria-label="ぜひ入りたい"]').click();
      });
      await clickByText(page, "希望を保存");
      await page.waitForFunction(
        () => document.body.textContent.includes("希望を保存しました"),
        { timeout: 5000 }
      );
      log(`${nm} 参加＆希望保存 OK`);
    }

    const db2 = await readDB(page);
    const mCount = db2.members.filter(
      (m) => m.eventId === ev.id && !m.isAdmin
    ).length;
    if (mCount !== 3) throw new Error(`メンバー数が3でない: ${mCount}`);
    const prefCount = db2.preferences.length;
    if (prefCount === 0) throw new Error("希望が保存されていない");
    log(`メンバー3名・希望${prefCount}件 を確認`);

    // 3. 代表ダッシュボードで自動生成
    await page.goto(BASE + `/admin/${ev.id}`, { waitUntil: "networkidle0" });
    // 収集状況に✓が3つ出ているはず
    await page.waitForFunction(
      () => document.body.textContent.includes("3 / 3 人"),
      { timeout: 5000 }
    );
    log("収集状況 3/3人 表示 OK");
    await clickByText(page, "シフトを自動生成");
    await page.waitForFunction(
      () => document.body.textContent.includes("シフト案"),
      { timeout: 5000 }
    );
    const db3 = await readDB(page);
    const asg = db3.assignments.length;
    if (asg === 0) throw new Error("割り当てが生成されていない");
    log(`シフト自動生成 OK / 割り当て${asg}件`);
    await shot(page, "04-admin-generated.png");

    // 4. 確定・公開
    await clickByText(page, "シフトを確定・公開");
    await page.waitForFunction(
      () => {
        const raw = localStorage.getItem("festival_shift_db_v1");
        const db = JSON.parse(raw);
        return db.events[0].status === "published";
      },
      { timeout: 5000 }
    );
    log("確定・公開 OK");
    await shot(page, "05-admin-published.png");

    // 5. メンバー(田中)が自分のシフトを確認
    await page.goto(BASE + `/join?code=${ev.inviteCode}`, {
      waitUntil: "networkidle0",
    });
    await setInput(page, "input", "田中", 1);
    await clickByText(page, "希望入力へ進む");
    await page.waitForFunction(() =>
      location.pathname.endsWith("/preferences")
    );
    await page.goto(BASE + `/event/${ev.id}/shift`, {
      waitUntil: "networkidle0",
    });
    await page.waitForFunction(
      () =>
        document.body.textContent.includes("あなたの担当") ||
        document.body.textContent.includes("担当コマはありません"),
      { timeout: 5000 }
    );
    const shiftText = await page.evaluate(() =>
      document.body.textContent.replace(/\s+/g, " ")
    );
    log(
      "メンバーのシフト確認画面 OK：" +
        (shiftText.includes("あなたの担当")
          ? shiftText.match(/あなたの担当：\d+コマ/)?.[0] ?? "担当あり"
          : "担当なし")
    );
    await shot(page, "06-member-shift.png");

    // 充足統計をレポート
    const filled = db3.slots
      .filter((s) => s.eventId === ev.id)
      .filter(
        (s) =>
          db3.assignments.filter((a) => a.slotId === s.id).length >=
          s.requiredCount
      ).length;
    log(
      `結果サマリ: 4コマ中 充足${filled}コマ / 割り当て${asg}件 / メンバー3名（必要2人×4コマ=8枠に対し3名のため一部不足は想定どおり）`
    );

    console.log("\n✓ E2E 全ステップ完了");
  } catch (e) {
    fail(e.message);
    try {
      await shot(page, "99-error.png");
    } catch {}
  } finally {
    await browser.close();
  }
};

main();
