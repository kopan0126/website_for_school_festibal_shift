"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Page, SiteHeader } from "@/components/ui";
import {
  getCurrentMemberId,
  getEvent,
  getMember,
  getMemberPreferences,
  getSlots,
  saveMemberPreferences,
} from "@/lib/storage";
import { LEVEL_LABEL, LEVEL_TEXT, PreferenceLevel } from "@/lib/types";

const LEVELS: PreferenceLevel[] = [3, 2, 1, 0];
const LEVEL_COLOR: Record<PreferenceLevel, string> = {
  3: "var(--accent3)",
  2: "var(--accent)",
  1: "var(--warn)",
  0: "var(--danger)",
};

export default function PreferencesPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");
  const [levels, setLevels] = useState<Record<string, PreferenceLevel>>({});
  const [saved, setSaved] = useState(false);

  const event = getEvent(eventId);
  const slots = useMemo(() => getSlots(eventId), [eventId]);

  useEffect(() => {
    const mid = getCurrentMemberId(eventId);
    if (!mid) {
      // 未参加 → 参加ページへ
      const ev = getEvent(eventId);
      router.replace(ev ? `/join?code=${ev.inviteCode}` : "/join");
      return;
    }
    const m = getMember(mid);
    setMemberId(mid);
    setMemberName(m?.name ?? "");
    const existing = getMemberPreferences(mid);
    const init: Record<string, PreferenceLevel> = {};
    for (const s of getSlots(eventId)) init[s.id] = 2; // 既定: ○
    for (const p of existing) init[p.slotId] = p.level;
    setLevels(init);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  // マウント前(SSR/初回描画)は localStorage を読まず、必ずローディングを描画して
  // ハイドレーション不一致を防ぐ。ready は useEffect で true になる。
  if (!ready) {
    return (
      <>
        <SiteHeader />
        <Page>読み込み中…</Page>
      </>
    );
  }

  if (!event) {
    return (
      <>
        <SiteHeader />
        <Page>
          <div className="card">
            <p style={{ color: "var(--text-muted)" }}>
              イベントが見つかりませんでした。
            </p>
            <Link href="/" className="btn btn-ghost mt-4">
              ← トップ
            </Link>
          </div>
        </Page>
      </>
    );
  }

  // 日付ごと → 場所ごとにグループ化して行列表示
  const byDate = slots.reduce<Record<string, typeof slots>>((acc, s) => {
    (acc[s.date] ??= []).push(s);
    return acc;
  }, {});

  function setLevel(slotId: string, lvl: PreferenceLevel) {
    setLevels((prev) => ({ ...prev, [slotId]: lvl }));
    setSaved(false);
  }

  function handleSave() {
    if (!memberId) return;
    saveMemberPreferences(
      memberId,
      slots.map((s) => ({ slotId: s.id, level: levels[s.id] ?? 2 }))
    );
    setSaved(true);
  }

  return (
    <>
      <SiteHeader />
      <Page>
        <h1 className="mb-1 text-[24px] font-bold">{event.name}</h1>
        <p className="mb-6 text-[13px]" style={{ color: "var(--text-muted)" }}>
          {memberName} さんの希望入力です。各コマに、入りたい度合いを選んでください。
        </p>

        {/* 凡例 */}
        <div className="card mb-4">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {LEVELS.map((lvl) => (
              <span
                key={lvl}
                className="inline-flex items-center gap-1.5 text-[13px]"
              >
                <span
                  className="mono font-bold"
                  style={{ color: LEVEL_COLOR[lvl] }}
                >
                  {LEVEL_LABEL[lvl]}
                </span>
                <span style={{ color: "var(--text-muted)" }}>
                  {LEVEL_TEXT[lvl]}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* マトリクス */}
        <div className="flex flex-col gap-5">
          {Object.entries(byDate).map(([date, dateSlots]) => (
            <div key={date} className="card">
              <div
                className="mono mb-3 text-[12px]"
                style={{ color: "var(--text-dim)" }}
              >
                {date}
              </div>
              <div className="flex flex-col gap-3">
                {dateSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-b-0 last:pb-0"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div className="text-[13px]">
                      <span className="mono">{slot.timeRange}</span>{" "}
                      <span className="font-bold">{slot.location}</span>
                      <span
                        className="ml-2 text-[11px]"
                        style={{ color: "var(--text-dim)" }}
                      >
                        必要{slot.requiredCount}人
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {LEVELS.map((lvl) => {
                        const active = (levels[slot.id] ?? 2) === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setLevel(slot.id, lvl)}
                            className="mono grid h-9 w-9 place-items-center rounded-lg text-[15px] font-bold transition"
                            style={{
                              background: active
                                ? LEVEL_COLOR[lvl]
                                : "var(--surface2)",
                              color: active ? "#0d0f14" : LEVEL_COLOR[lvl],
                              border: `1px solid ${
                                active ? LEVEL_COLOR[lvl] : "var(--border)"
                              }`,
                            }}
                            aria-label={LEVEL_TEXT[lvl]}
                          >
                            {LEVEL_LABEL[lvl]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* 保存バー */}
        <div
          className="sticky bottom-4 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
            {saved ? "✓ 希望を保存しました" : "入力したら保存してください"}
          </span>
          <div className="flex gap-2">
            <button className="btn btn-primary" onClick={handleSave}>
              {saved ? "保存済み" : "希望を保存"}
            </button>
            {saved && (
              <Link
                href={`/event/${eventId}/shift`}
                className="btn btn-ghost text-[13px]"
              >
                シフト確認へ →
              </Link>
            )}
          </div>
        </div>
      </Page>
    </>
  );
}
