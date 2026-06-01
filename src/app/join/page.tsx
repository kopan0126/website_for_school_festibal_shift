"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Page, SiteHeader } from "@/components/ui";
import {
  getCurrentMemberId,
  getCurrentUser,
  getEventByCode,
  getMember,
  joinEvent,
} from "@/lib/storage";

function JoinInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [eventName, setEventName] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);

  // URL の ?code= があれば反映してイベントを解決
  useEffect(() => {
    // ログイン中なら名前を自動入力（既存メンバー名があれば後で上書き）
    const u = getCurrentUser();
    if (u) setName(u.name);
    const c = params.get("code") ?? "";
    if (c) setCode(c);
    if (c.length === 6) resolveEvent(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resolveEvent(c: string) {
    const ev = getEventByCode(c);
    if (!ev) {
      setEventName(null);
      setEventId(null);
      return;
    }
    setEventName(ev.name);
    setEventId(ev.id);
    // 既にこのブラウザで参加済みなら名前を復元
    const existing = getCurrentMemberId(ev.id);
    if (existing) {
      const m = getMember(existing);
      if (m && !m.isAdmin) setName(m.name);
    }
  }

  function handleCodeChange(v: string) {
    const c = v.replace(/\D/g, "").slice(0, 6);
    setCode(c);
    setError("");
    if (c.length === 6) resolveEvent(c);
    else {
      setEventName(null);
      setEventId(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ev = getEventByCode(code);
    if (!ev) {
      setError("そのコードのイベントが見つかりません");
      return;
    }
    if (!name.trim()) {
      setError("名前を入力してください");
      return;
    }
    // 名前=本人。同名なら復帰、なければ新規参加（storage側で判定）
    joinEvent(ev.id, name.trim());
    router.push(`/event/${ev.id}/preferences`);
  }

  return (
    <Page>
      <h1 className="mb-1 text-[24px] font-bold">イベントに参加</h1>
      <p className="mb-8 text-[13px]" style={{ color: "var(--text-muted)" }}>
        代表から受け取った6桁の招待コードと、あなたの名前を入力してください。
      </p>

      <form onSubmit={handleSubmit} className="card flex flex-col gap-5">
        <div>
          <label className="label">招待コード</label>
          <input
            className="input mono text-center text-[22px] tracking-[8px]"
            placeholder="000000"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
          />
          {eventName && (
            <p className="mt-2 text-[13px]" style={{ color: "var(--accent3)" }}>
              ✓ 「{eventName}」に参加します
            </p>
          )}
          {code.length === 6 && !eventName && (
            <p className="mt-2 text-[13px]" style={{ color: "var(--danger)" }}>
              そのコードのイベントが見つかりません
            </p>
          )}
        </div>

        <div>
          <label className="label">あなたの名前</label>
          <input
            className="input"
            placeholder="例: 田中"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
          />
        </div>

        {error && (
          <p className="text-[12px]" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-accent3 self-start px-6"
          disabled={!eventId || !name.trim()}
        >
          希望入力へ進む →
        </button>
      </form>

      <div className="mt-6">
        <Link href="/" className="btn btn-ghost text-[13px]">
          ← トップ
        </Link>
      </div>
    </Page>
  );
}

export default function JoinPage() {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<Page>読み込み中…</Page>}>
        <JoinInner />
      </Suspense>
    </>
  );
}
