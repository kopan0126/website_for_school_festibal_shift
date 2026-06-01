"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { useCurrentUser } from "@/lib/useAuth";
import { useHydrated } from "@/lib/useDb";

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[920px] px-5 py-10 sm:py-14">
      {children}
    </div>
  );
}

export function SiteHeader() {
  const hydrated = useHydrated();
  const user = useCurrentUser();
  return (
    <header className="mx-auto mb-8 flex w-full max-w-[920px] items-center justify-between px-5 pt-6">
      <Link href="/" className="inline-flex items-center gap-3">
        <span
          className="grid h-9 w-9 place-items-center rounded-lg text-lg"
          style={{
            background: "rgba(79,142,247,0.12)",
            border: "1px solid rgba(79,142,247,0.3)",
          }}
        >
          🎪
        </span>
        <span>
          <span className="block text-[15px] font-bold leading-tight">
            文化祭シフト調整
          </span>
          <span
            className="mono block text-[10px] tracking-[2px]"
            style={{ color: "var(--text-dim)" }}
          >
            SHIFT SCHEDULER
          </span>
        </span>
      </Link>

      {hydrated && user && (
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px]"
          style={{
            background: "rgba(62,207,142,0.1)",
            border: "1px solid rgba(62,207,142,0.25)",
            color: "var(--accent3)",
          }}
          title="マイイベント管理へ"
        >
          👤 {user.name}
        </Link>
      )}
    </header>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span
      className="mono inline-block rounded px-2 py-[2px] text-[10px] uppercase tracking-[2px]"
      style={{
        color: "var(--accent)",
        background: "rgba(79,142,247,0.1)",
        border: "1px solid rgba(79,142,247,0.25)",
      }}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; bg: string }> = {
    collecting: {
      label: "希望収集中",
      color: "var(--accent3)",
      bg: "rgba(62,207,142,0.12)",
    },
    generated: {
      label: "シフト案あり（未公開）",
      color: "var(--warn)",
      bg: "rgba(245,166,35,0.12)",
    },
    published: {
      label: "公開済み",
      color: "var(--accent)",
      bg: "rgba(79,142,247,0.12)",
    },
  };
  const s = map[status] ?? map.collecting;
  return (
    <span
      className="inline-block rounded-full px-3 py-1 text-[12px] font-medium"
      style={{ color: s.color, background: s.bg }}
    >
      {s.label}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div
      className="rounded-xl border border-dashed py-10 text-center text-[13px]"
      style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
    >
      {children}
    </div>
  );
}
