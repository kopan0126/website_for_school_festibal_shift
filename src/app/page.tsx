"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page, SiteHeader, StatusBadge, Tag } from "@/components/ui";
import {
  getEventByCode,
  getMyEvents,
  loginUser,
  logoutUser,
  registerUser,
} from "@/lib/storage";
import { useCurrentUser } from "@/lib/useAuth";
import { useDb, useHydrated } from "@/lib/useDb";

export default function Home() {
  const router = useRouter();
  const hydrated = useHydrated();
  const user = useCurrentUser();
  const [myEvents] = useDb(() => (user ? getMyEvents(user.id) : []));

  const [code, setCode] = useState("");
  const [joinError, setJoinError] = useState("");

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const ev = getEventByCode(code);
    if (!ev) {
      setJoinError("そのコードのイベントが見つかりません");
      return;
    }
    router.push(`/join?code=${ev.inviteCode}`);
  }

  return (
    <>
      <SiteHeader />
      <Page>
        {/* Hero */}
        <div
          className="mb-10 border-l-[3px] pl-5"
          style={{ borderColor: "var(--accent)" }}
        >
          <div className="mb-2">
            <Tag>Shift Scheduler</Tag>
          </div>
          <h1 className="mb-3 text-[28px] font-bold leading-tight sm:text-[34px]">
            文化祭のシフト、
            <br />
            希望を集めて自動で組む。
          </h1>
          <p
            className="max-w-[560px] text-[14px]"
            style={{ color: "var(--text-muted)" }}
          >
            クラス代表がイベントを作成し、メンバーは招待コードで参加。
            時間帯×場所のマトリクスで希望を集め、最適なシフトを自動生成します。
          </p>
        </div>

        {/* アカウント / ログイン・会員登録 */}
        {!hydrated ? (
          <div className="card mb-4" style={{ color: "var(--text-dim)" }}>
            読み込み中…
          </div>
        ) : user ? (
          <AccountPanel
            name={user.name}
            email={user.email}
            events={myEvents}
          />
        ) : (
          <AuthPanel />
        )}

        {/* アクション: 作成 / 参加 */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {/* 作成 */}
          <div className="card flex flex-col">
            <div className="mb-2 text-2xl">👑</div>
            <h2 className="mb-1 text-[16px] font-bold">イベントを作成</h2>
            <p
              className="mb-5 flex-1 text-[13px]"
              style={{ color: "var(--text-muted)" }}
            >
              日程・ブース・必要人数を設定して作成。招待コードが自動発行されます。
              {hydrated && user
                ? "（ログイン中：あなたの名前が自動で入ります）"
                : ""}
            </p>
            <Link href="/admin/create" className="btn btn-primary w-full">
              イベントを作成する →
            </Link>
          </div>

          {/* 参加 */}
          <div className="card flex flex-col">
            <div className="mb-2 text-2xl">🙋</div>
            <h2 className="mb-1 text-[16px] font-bold">メンバーとして参加</h2>
            <p
              className="mb-4 text-[13px]"
              style={{ color: "var(--text-muted)" }}
            >
              代表から受け取った6桁の招待コードを入力します。
            </p>
            <form onSubmit={handleJoin} className="mt-auto flex flex-col gap-2">
              <input
                className="input mono text-center text-[18px] tracking-[6px]"
                placeholder="000000"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setJoinError("");
                  setCode(e.target.value.replace(/\D/g, ""));
                }}
              />
              {joinError && (
                <p className="text-[12px]" style={{ color: "var(--danger)" }}>
                  {joinError}
                </p>
              )}
              <button
                type="submit"
                className="btn btn-accent3 w-full"
                disabled={code.length !== 6}
              >
                参加する →
              </button>
            </form>
          </div>
        </div>

        {/* 流れ */}
        <div className="mt-12">
          <div className="mb-4 flex items-center gap-2">
            <span
              className="mono rounded px-2 py-[2px] text-[11px]"
              style={{
                color: "var(--accent)",
                background: "rgba(79,142,247,0.1)",
                border: "1px solid rgba(79,142,247,0.25)",
              }}
            >
              FLOW
            </span>
            <h2 className="text-[16px] font-bold">利用の流れ</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["1", "代表が作成", "日程・ブース・必要人数を設定し招待コード発行"],
              ["2", "メンバーが希望入力", "◎○△× のマトリクスで希望を提出"],
              ["3", "自動生成", "希望・人数・公平性を考慮して最適化"],
              ["4", "確定・公開", "全員が自分のシフトを確認できる"],
            ].map(([n, t, d]) => (
              <div key={n} className="card">
                <div
                  className="mono mb-2 grid h-7 w-7 place-items-center rounded-full text-[12px] font-bold"
                  style={{
                    color: "var(--accent)",
                    background: "rgba(79,142,247,0.12)",
                    border: "1px solid var(--accent)",
                  }}
                >
                  {n}
                </div>
                <div className="mb-1 text-[14px] font-bold">{t}</div>
                <div
                  className="text-[12px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {d}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Page>
    </>
  );
}

/** ログイン中の会員パネル（マイイベント管理） */
function AccountPanel({
  name,
  email,
  events,
}: {
  name: string;
  email: string;
  events: { id: string; name: string; inviteCode: string; status: string }[];
}) {
  return (
    <div className="card mb-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="grid h-10 w-10 place-items-center rounded-full text-lg"
            style={{
              background: "rgba(62,207,142,0.12)",
              border: "1px solid rgba(62,207,142,0.3)",
            }}
          >
            👤
          </span>
          <div>
            <div className="text-[15px] font-bold">{name} さん</div>
            <div
              className="mono text-[11px]"
              style={{ color: "var(--text-dim)" }}
            >
              {email}
            </div>
          </div>
        </div>
        <button className="btn btn-ghost text-[13px]" onClick={() => logoutUser()}>
          ログアウト
        </button>
      </div>

      <div
        className="mb-2 text-[13px] font-bold"
        style={{ color: "var(--text-muted)" }}
      >
        管理中のイベント（{events.length}）
      </div>
      {events.length === 0 ? (
        <div
          className="rounded-lg border border-dashed p-4 text-[13px]"
          style={{ borderColor: "var(--border)", color: "var(--text-dim)" }}
        >
          まだイベントがありません。下の「イベントを作成」から作成すると、
          ここでいつでも管理できます。
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {events.map((ev) => (
            <Link
              key={ev.id}
              href={`/admin/${ev.id}`}
              className="flex items-center justify-between rounded-lg p-3 transition hover:brightness-110"
              style={{
                background: "var(--surface2)",
                border: "1px solid var(--border)",
              }}
            >
              <div className="min-w-0">
                <div className="truncate text-[14px] font-bold">{ev.name}</div>
                <div className="mt-1 flex items-center gap-2">
                  <StatusBadge status={ev.status} />
                  <span
                    className="mono text-[11px]"
                    style={{ color: "var(--text-dim)" }}
                  >
                    コード {ev.inviteCode}
                  </span>
                </div>
              </div>
              <span
                className="ml-3 shrink-0 text-[13px] font-medium"
                style={{ color: "var(--accent)" }}
              >
                管理する →
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** ログイン / 会員登録パネル */
function AuthPanel() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res =
      mode === "login"
        ? loginUser(email, password)
        : registerUser(name, email, password);
    if (!res.ok) {
      setError(res.error ?? "エラーが発生しました");
      return;
    }
    // 成功すると useCurrentUser が更新され AccountPanel に切り替わる
  }

  return (
    <div className="card mb-4">
      {/* タブ */}
      <div
        className="mb-4 inline-flex overflow-hidden rounded-lg"
        style={{ border: "1px solid var(--border)" }}
      >
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setError("");
            }}
            className="px-4 py-1.5 text-[13px] font-medium"
            style={{
              background: mode === m ? "var(--accent)" : "transparent",
              color: mode === m ? "#fff" : "var(--text-muted)",
            }}
          >
            {m === "login" ? "ログイン" : "会員登録"}
          </button>
        ))}
      </div>

      <p className="mb-4 text-[12px]" style={{ color: "var(--text-muted)" }}>
        会員登録すると、自分が作成したイベントをいつでも管理できます。
        アカウントが無くても作成・参加は可能です。
      </p>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "register" && (
          <div>
            <label className="label">名前</label>
            <input
              className="input"
              placeholder="例: 森谷"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}
        <div>
          <label className="label">メールアドレス</label>
          <input
            className="input"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="label">パスワード</label>
          <input
            className="input"
            type="password"
            placeholder="4文字以上"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p className="text-[12px]" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary self-start px-6">
          {mode === "login" ? "ログイン" : "登録してはじめる"}
        </button>
      </form>

      <p className="mt-3 text-[11px]" style={{ color: "var(--text-dim)" }}>
        ※ デモ版のためアカウント情報はこのブラウザ内にのみ保存されます。
      </p>
    </div>
  );
}
