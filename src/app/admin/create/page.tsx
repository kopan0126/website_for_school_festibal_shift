"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Page, SiteHeader } from "@/components/ui";
import { createEvent, SlotInput } from "@/lib/storage";
import { useCurrentUser } from "@/lib/useAuth";

function ListEditor({
  title,
  hint,
  placeholder,
  items,
  setItems,
  type = "text",
}: {
  title: string;
  hint?: string;
  placeholder: string;
  items: string[];
  setItems: (v: string[]) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="label">
        {title}
        {hint && (
          <span style={{ color: "var(--text-dim)" }}>　{hint}</span>
        )}
      </label>
      <div className="flex flex-col gap-2">
        {items.map((v, i) => (
          <div key={i} className="flex gap-2">
            <input
              type={type}
              className="input"
              placeholder={placeholder}
              value={v}
              onChange={(e) => {
                const next = [...items];
                next[i] = e.target.value;
                setItems(next);
              }}
            />
            <button
              type="button"
              className="btn btn-ghost px-3"
              onClick={() => setItems(items.filter((_, j) => j !== i))}
              disabled={items.length === 1}
              aria-label="削除"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn btn-ghost self-start text-[13px]"
          onClick={() => setItems([...items, ""])}
        >
          ＋ 追加
        </button>
      </div>
    </div>
  );
}

export default function CreateEventPage() {
  const router = useRouter();
  const user = useCurrentUser();
  const [name, setName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminNameEdited, setAdminNameEdited] = useState(false);

  // ログイン中なら代表名を自動入力（ユーザーが手入力するまで）
  useEffect(() => {
    if (user && !adminNameEdited && !adminName) setAdminName(user.name);
  }, [user, adminNameEdited, adminName]);
  const [dates, setDates] = useState<string[]>([""]);
  const [times, setTimes] = useState<string[]>(["10:00-12:00", "12:00-14:00"]);
  const [locations, setLocations] = useState<string[]>(["受付", "調理"]);
  const [requiredCount, setRequiredCount] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  const cleanDates = dates.map((d) => d.trim()).filter(Boolean);
  const cleanTimes = times.map((t) => t.trim()).filter(Boolean);
  const cleanLocations = locations.map((l) => l.trim()).filter(Boolean);

  const slots: SlotInput[] = useMemo(() => {
    const out: SlotInput[] = [];
    for (const date of cleanDates)
      for (const timeRange of cleanTimes)
        for (const location of cleanLocations)
          out.push({ date, timeRange, location, requiredCount });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cleanDates.join(),
    cleanTimes.join(),
    cleanLocations.join(),
    requiredCount,
  ]);

  const canSubmit =
    name.trim() &&
    adminName.trim() &&
    cleanDates.length &&
    cleanTimes.length &&
    cleanLocations.length &&
    slots.length > 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    const { event } = createEvent(
      name.trim(),
      cleanDates,
      adminName.trim(),
      slots
    );
    router.push(`/admin/${event.id}`);
  }

  return (
    <>
      <SiteHeader />
      <Page>
        <h1 className="mb-1 text-[24px] font-bold">イベントを作成</h1>
        <p className="mb-8 text-[13px]" style={{ color: "var(--text-muted)" }}>
          日程・時間帯・ブースを設定すると、シフトコマ（時間帯×場所）が自動で組まれます。
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="card flex flex-col gap-5">
            <div>
              <label className="label">文化祭名</label>
              <input
                className="input"
                placeholder="例: 第50回 桜丘祭 2年A組 たこ焼き屋"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">あなたの名前（代表）</label>
              <input
                className="input"
                placeholder="例: 森谷"
                value={adminName}
                onChange={(e) => {
                  setAdminName(e.target.value);
                  setAdminNameEdited(true);
                }}
              />
              {user && (
                <p
                  className="mt-1 text-[11px]"
                  style={{ color: "var(--accent3)" }}
                >
                  ログイン中：{user.name} さんとして作成します
                </p>
              )}
            </div>
          </div>

          <div className="card flex flex-col gap-5">
            <ListEditor
              title="開催日"
              type="date"
              placeholder=""
              items={dates}
              setItems={setDates}
            />
            <ListEditor
              title="時間帯"
              hint="例: 10:00-12:00"
              placeholder="10:00-12:00"
              items={times}
              setItems={setTimes}
            />
            <ListEditor
              title="場所 / ブース"
              hint="例: 受付・調理・呼び込み"
              placeholder="受付"
              items={locations}
              setItems={setLocations}
            />
            <div>
              <label className="label">各コマの必要人数（既定）</label>
              <input
                type="number"
                min={1}
                max={20}
                className="input w-32"
                value={requiredCount}
                onChange={(e) =>
                  setRequiredCount(Math.max(1, Number(e.target.value) || 1))
                }
              />
            </div>
          </div>

          {/* プレビュー */}
          <div
            className="rounded-xl p-4 text-[13px]"
            style={{
              background: "rgba(79,142,247,0.06)",
              border: "1px solid rgba(79,142,247,0.2)",
            }}
          >
            <span style={{ color: "var(--text-muted)" }}>生成されるコマ数： </span>
            <span className="font-bold" style={{ color: "var(--accent)" }}>
              {slots.length} コマ
            </span>
            <span style={{ color: "var(--text-dim)" }}>
              （{cleanDates.length}日 × {cleanTimes.length}時間帯 ×{" "}
              {cleanLocations.length}場所）
            </span>
          </div>

          <button
            type="submit"
            className="btn btn-primary self-start px-6"
            disabled={!canSubmit || submitting}
          >
            作成して招待コードを発行 →
          </button>
        </form>
      </Page>
    </>
  );
}
