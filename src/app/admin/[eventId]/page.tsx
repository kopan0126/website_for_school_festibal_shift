"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Empty, Page, SiteHeader, StatusBadge } from "@/components/ui";
import { generateShift } from "@/lib/generateShift";
import {
  getAssignments,
  getEvent,
  getMembers,
  getPreferences,
  getSlots,
  getSubmittedMemberIds,
  saveAssignments,
  updateEventStatus,
} from "@/lib/storage";
import { Assignment, LEVEL_LABEL, PreferenceLevel } from "@/lib/types";
import { useDb, useHydrated } from "@/lib/useDb";

export default function AdminDashboard() {
  const { eventId } = useParams<{ eventId: string }>();

  const [event] = useDb(() => getEvent(eventId));
  const [slots] = useDb(() => getSlots(eventId));
  const [members] = useDb(() => getMembers(eventId));
  const [preferences] = useDb(() => getPreferences(eventId));
  const [assignments] = useDb(() => getAssignments(eventId));
  const [submitted] = useDb(() => getSubmittedMemberIds(eventId));

  const hydrated = useHydrated();
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"slot" | "member">("slot");

  // 希望レベル参照 `${memberId}__${slotId}` -> level
  const levelMap = useMemo(() => {
    const m = new Map<string, PreferenceLevel>();
    for (const p of preferences) m.set(`${p.memberId}__${p.slotId}`, p.level);
    return m;
  }, [preferences]);
  const levelOf = (memberId: string, slotId: string): PreferenceLevel =>
    levelMap.get(`${memberId}__${slotId}`) ?? 0;

  const result = useMemo(
    () => generateShift(slots, members, preferences),
    [slots, members, preferences]
  );

  if (!hydrated) {
    return (
      <>
        <SiteHeader />
        <Page>
          <div style={{ color: "var(--text-dim)" }}>読み込み中…</div>
        </Page>
      </>
    );
  }

  if (!event) {
    return (
      <>
        <SiteHeader />
        <Page>
          <div className="card">
            <p className="text-[14px]" style={{ color: "var(--text-muted)" }}>
              イベントが見つかりませんでした。このブラウザで作成したイベントのみ表示できます。
            </p>
            <Link href="/" className="btn btn-ghost mt-4">
              ← トップへ
            </Link>
          </div>
        </Page>
      </>
    );
  }

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/join?code=${event.inviteCode}`
      : "";

  const memberMembers = members.filter((m) => !m.isAdmin);
  const submittedCount = memberMembers.filter((m) => submitted.has(m.id)).length;

  function handleGenerate() {
    const r = generateShift(slots, members, preferences);
    saveAssignments(eventId, r.assignments);
    updateEventStatus(eventId, "generated");
  }

  function handlePublish() {
    const confirmed: Assignment[] = assignments.map((a) => ({
      ...a,
      isConfirmed: true,
    }));
    saveAssignments(eventId, confirmed);
    updateEventStatus(eventId, "published");
  }

  // --- 手動調整: コマへメンバー追加/削除 ---
  function addToSlot(slotId: string, memberId: string) {
    const lvl = levelOf(memberId, slotId);
    const next = [
      ...assignments,
      {
        slotId,
        memberId,
        isConfirmed: false,
        note: lvl > 0 ? "手動追加" : "手動追加（希望外）",
      },
    ];
    saveAssignments(eventId, next);
    if (event!.status === "published") updateEventStatus(eventId, "generated");
  }
  function removeFromSlot(slotId: string, memberId: string) {
    const next = assignments.filter(
      (a) => !(a.slotId === slotId && a.memberId === memberId)
    );
    saveAssignments(eventId, next);
    if (event!.status === "published") updateEventStatus(eventId, "generated");
  }

  const nameOf = (id: string) =>
    members.find((m) => m.id === id)?.name ?? "(不明)";

  // 日付ごとにコマをグループ化
  const byDate = slots.reduce<Record<string, typeof slots>>((acc, s) => {
    (acc[s.date] ??= []).push(s);
    return acc;
  }, {});

  const hasShift = assignments.length > 0;

  return (
    <>
      <SiteHeader />
      <Page>
        {/* ヘッダ */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-bold">{event.name}</h1>
            <div className="mt-2">
              <StatusBadge status={event.status} />
            </div>
          </div>
        </div>

        {/* 招待コード */}
        <div className="card mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div
                className="label mb-1"
                style={{ color: "var(--text-muted)" }}
              >
                招待コード
              </div>
              <div
                className="mono text-[32px] font-bold tracking-[8px]"
                style={{ color: "var(--accent)" }}
              >
                {event.inviteCode}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                className="btn btn-ghost text-[13px]"
                onClick={() => {
                  navigator.clipboard?.writeText(inviteUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "✓ コピーしました" : "📋 招待リンクをコピー"}
              </button>
              <span
                className="mono max-w-[280px] truncate text-[11px]"
                style={{ color: "var(--text-dim)" }}
                title={inviteUrl}
              >
                {inviteUrl}
              </span>
            </div>
          </div>
        </div>

        {/* 収集状況 */}
        <div className="card mb-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold">
              希望の収集状況{" "}
              <span style={{ color: "var(--text-muted)" }}>
                {submittedCount} / {memberMembers.length} 人
              </span>
            </h2>
            <span className="text-[12px]" style={{ color: "var(--text-dim)" }}>
              全 {slots.length} コマ
            </span>
          </div>
          {memberMembers.length === 0 ? (
            <Empty>
              まだ誰も参加していません。招待コードを共有しましょう。
            </Empty>
          ) : (
            <div className="flex flex-wrap gap-2">
              {memberMembers.map((m) => {
                const done = submitted.has(m.id);
                return (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px]"
                    style={{
                      background: done
                        ? "rgba(62,207,142,0.12)"
                        : "var(--surface2)",
                      border: `1px solid ${
                        done ? "rgba(62,207,142,0.3)" : "var(--border)"
                      }`,
                      color: done ? "var(--accent3)" : "var(--text-muted)",
                    }}
                  >
                    {done ? "✓" : "…"} {m.name}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* 生成アクション */}
        <div className="card mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-bold">シフト自動生成</h2>
              <p
                className="mt-1 text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                希望・必要人数・公平性を考慮して最適なシフト案を作成します。
                {submittedCount === 0 && "（希望が0件でも空のコマ案を作成できます）"}
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={handleGenerate}
              disabled={slots.length === 0}
            >
              {hasShift ? "↻ 再生成する" : "⚡ シフトを自動生成"}
            </button>
          </div>

          {hasShift && (
            <div
              className="mt-4 grid grid-cols-3 gap-3 rounded-lg p-3"
              style={{ background: "var(--surface2)" }}
            >
              <Stat
                label="充足コマ"
                value={`${result.stats.filledSlots}/${result.stats.totalSlots}`}
              />
              <Stat label="希望充足率" value={`${result.stats.satisfaction}%`} />
              <Stat
                label="参加メンバー"
                value={`${memberMembers.length}人`}
              />
            </div>
          )}

          {hasShift && result.warnings.length > 0 && (
            <div
              className="mt-3 rounded-lg p-3 text-[12px]"
              style={{
                background: "rgba(245,166,35,0.08)",
                border: "1px solid rgba(245,166,35,0.25)",
                color: "var(--warn)",
              }}
            >
              <div className="mb-1 font-bold">⚠ 注意点</div>
              <ul className="list-disc pl-5">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* シフト表 + 手動調整 */}
        {hasShift && (
          <div className="card mb-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[15px] font-bold">
                シフト案
                <span
                  className="ml-2 text-[12px] font-normal"
                  style={{ color: "var(--text-dim)" }}
                >
                  ✕で外す / ＋で追加して微調整できます
                </span>
              </h2>
              <div
                className="flex overflow-hidden rounded-lg"
                style={{ border: "1px solid var(--border)" }}
              >
                {(["slot", "member"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    className="px-3 py-1.5 text-[12px]"
                    style={{
                      background:
                        view === v ? "var(--accent)" : "transparent",
                      color: view === v ? "#fff" : "var(--text-muted)",
                    }}
                  >
                    {v === "slot" ? "コマ別" : "人別"}
                  </button>
                ))}
              </div>
            </div>

            {view === "slot" ? (
              <div className="flex flex-col gap-5">
                {Object.entries(byDate).map(([date, dateSlots]) => (
                  <div key={date}>
                    <div
                      className="mono mb-2 text-[12px]"
                      style={{ color: "var(--text-dim)" }}
                    >
                      {date}
                    </div>
                    <div className="grid gap-2">
                      {dateSlots.map((slot) => {
                        const assigned = assignments.filter(
                          (a) => a.slotId === slot.id
                        );
                        const assignedIds = new Set(
                          assigned.map((a) => a.memberId)
                        );
                        const available = members
                          .filter((m) => !assignedIds.has(m.id))
                          .sort(
                            (a, b) =>
                              levelOf(b.id, slot.id) - levelOf(a.id, slot.id)
                          );
                        const ok = assigned.length >= slot.requiredCount;
                        return (
                          <div
                            key={slot.id}
                            className="rounded-lg p-3"
                            style={{
                              background: "var(--surface2)",
                              border: "1px solid var(--border)",
                            }}
                          >
                            <div className="mb-2 flex items-center justify-between">
                              <div className="text-[13px]">
                                <span className="font-bold">
                                  {slot.timeRange}
                                </span>{" "}
                                <span style={{ color: "var(--text-muted)" }}>
                                  {slot.location}
                                </span>
                              </div>
                              <span
                                className="text-[12px]"
                                style={{
                                  color: ok
                                    ? "var(--accent3)"
                                    : "var(--warn)",
                                }}
                              >
                                {assigned.length}/{slot.requiredCount}人
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {assigned.map((a) => {
                                const lvl = levelOf(a.memberId, slot.id);
                                return (
                                  <span
                                    key={a.memberId}
                                    className="inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1 text-[12px]"
                                    style={{
                                      background: "var(--surface)",
                                      border: "1px solid var(--border)",
                                    }}
                                  >
                                    {nameOf(a.memberId)}
                                    <span
                                      className="mono text-[11px]"
                                      style={{
                                        color:
                                          lvl >= 2
                                            ? "var(--accent3)"
                                            : lvl === 1
                                            ? "var(--warn)"
                                            : "var(--danger)",
                                      }}
                                    >
                                      {LEVEL_LABEL[lvl]}
                                    </span>
                                    <button
                                      onClick={() =>
                                        removeFromSlot(slot.id, a.memberId)
                                      }
                                      className="grid h-4 w-4 place-items-center rounded-full text-[11px]"
                                      style={{ color: "var(--text-dim)" }}
                                      aria-label="外す"
                                    >
                                      ✕
                                    </button>
                                  </span>
                                );
                              })}
                              {available.length > 0 && (
                                <select
                                  className="select w-auto py-1 text-[12px]"
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value)
                                      addToSlot(slot.id, e.target.value);
                                  }}
                                >
                                  <option value="">＋ 追加</option>
                                  {available.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.name}（
                                      {LEVEL_LABEL[levelOf(m.id, slot.id)]}）
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <MemberView
                members={memberMembers}
                slots={slots}
                assignments={assignments}
              />
            )}
          </div>
        )}

        {/* 公開 */}
        {hasShift && (
          <div className="card mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-bold">確定して公開</h2>
              <p
                className="mt-1 text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                {event.status === "published"
                  ? "公開済みです。調整するとステータスは未公開に戻ります。再度公開してください。"
                  : "公開すると、各メンバーが自分のシフトを確認できるようになります。"}
              </p>
            </div>
            <button className="btn btn-accent3" onClick={handlePublish}>
              {event.status === "published" ? "✓ 再公開する" : "📣 シフトを確定・公開"}
            </button>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <Link href="/" className="btn btn-ghost text-[13px]">
            ← トップ
          </Link>
        </div>
      </Page>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <div
        className="mono text-[20px] font-bold"
        style={{ color: "var(--text)" }}
      >
        {value}
      </div>
      <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
        {label}
      </div>
    </div>
  );
}

function MemberView({
  members,
  slots,
  assignments,
}: {
  members: { id: string; name: string }[];
  slots: { id: string; date: string; timeRange: string; location: string }[];
  assignments: Assignment[];
}) {
  const slotMap = new Map(slots.map((s) => [s.id, s]));
  return (
    <div className="flex flex-col gap-2">
      {members.map((m) => {
        const mine = assignments
          .filter((a) => a.memberId === m.id)
          .map((a) => slotMap.get(a.slotId)!)
          .filter(Boolean)
          .sort((a, b) =>
            a.date === b.date
              ? a.timeRange.localeCompare(b.timeRange)
              : a.date.localeCompare(b.date)
          );
        return (
          <div
            key={m.id}
            className="rounded-lg p-3"
            style={{
              background: "var(--surface2)",
              border: "1px solid var(--border)",
            }}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-bold">{m.name}</span>
              <span className="text-[12px]" style={{ color: "var(--text-dim)" }}>
                {mine.length}コマ
              </span>
            </div>
            {mine.length === 0 ? (
              <span className="text-[12px]" style={{ color: "var(--text-dim)" }}>
                担当なし
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {mine.map((s, i) => (
                  <span
                    key={i}
                    className="rounded-full px-2.5 py-1 text-[12px]"
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      color: "var(--text-muted)",
                    }}
                  >
                    {s.date.slice(5)} {s.timeRange} {s.location}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
