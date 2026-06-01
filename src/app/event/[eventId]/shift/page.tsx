"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Empty, Page, SiteHeader, StatusBadge } from "@/components/ui";
import {
  getAssignments,
  getCurrentMemberId,
  getEvent,
  getMember,
  getSlots,
} from "@/lib/storage";
import { useDb, useHydrated } from "@/lib/useDb";

export default function MyShiftPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const hydrated = useHydrated();

  const [event] = useDb(() => getEvent(eventId));
  const [slots] = useDb(() => getSlots(eventId));
  const [assignments] = useDb(() => getAssignments(eventId));
  const memberId = getCurrentMemberId(eventId);
  const member = memberId ? getMember(memberId) : undefined;

  const myShift = useMemo(() => {
    if (!memberId) return [];
    const slotMap = new Map(slots.map((s) => [s.id, s]));
    return assignments
      .filter((a) => a.memberId === memberId)
      .map((a) => ({ slot: slotMap.get(a.slotId)!, note: a.note }))
      .filter((x) => x.slot)
      .sort((a, b) =>
        a.slot.date === b.slot.date
          ? a.slot.timeRange.localeCompare(b.slot.timeRange)
          : a.slot.date.localeCompare(b.slot.date)
      );
  }, [assignments, slots, memberId]);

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

  const published = event.status === "published";

  return (
    <>
      <SiteHeader />
      <Page>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] font-bold">{event.name}</h1>
          <StatusBadge status={event.status} />
        </div>
        <p className="mb-6 text-[13px]" style={{ color: "var(--text-muted)" }}>
          {member ? `${member.name} さんのシフト` : "あなたのシフト"}
        </p>

        {!published ? (
          <div className="card">
            <Empty>
              シフトはまだ公開されていません。
              <br />
              代表が確定・公開すると、ここに自分の担当が表示されます。
            </Empty>
            <div className="mt-4 flex gap-2">
              <Link
                href={`/event/${eventId}/preferences`}
                className="btn btn-ghost text-[13px]"
              >
                希望を編集する
              </Link>
            </div>
          </div>
        ) : myShift.length === 0 ? (
          <div className="card">
            <Empty>
              今回のシフトでは、あなたの担当コマはありませんでした。
            </Empty>
          </div>
        ) : (
          <div className="card">
            <div
              className="mb-3 text-[13px] font-bold"
              style={{ color: "var(--accent3)" }}
            >
              あなたの担当：{myShift.length}コマ
            </div>
            <div className="flex flex-col gap-2">
              {myShift.map(({ slot, note }, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-lg p-3"
                  style={{
                    background: "var(--surface2)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <div className="text-[14px] font-bold">
                      {slot.location}
                    </div>
                    <div
                      className="mono text-[12px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {slot.date} ／ {slot.timeRange}
                    </div>
                  </div>
                  {note && (
                    <span
                      className="rounded-full px-2.5 py-1 text-[11px]"
                      style={{
                        background: "rgba(62,207,142,0.1)",
                        color: "var(--accent3)",
                      }}
                    >
                      {note}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-2">
          <Link href="/" className="btn btn-ghost text-[13px]">
            ← トップ
          </Link>
        </div>
      </Page>
    </>
  );
}
