// シフト自動生成アルゴリズム（希望スコア最大化 + 人数制約 + 公平性）
import { Assignment, Member, Preference, PreferenceLevel, Slot } from "./types";

export interface GenerateResult {
  assignments: Assignment[];
  warnings: string[]; // 人数不足など
  stats: {
    totalSlots: number;
    filledSlots: number; // 必要人数を満たしたコマ数
    loadByMember: Record<string, number>; // memberId -> 担当コマ数
    satisfaction: number; // 希望充足率(0-100)
  };
}

const LEVEL_NOTE: Record<PreferenceLevel, string> = {
  3: "第1希望（◎）",
  2: "希望（○）",
  1: "やむを得ず（△）",
  0: "希望外",
};

function timeKey(slot: Slot) {
  return `${slot.date}__${slot.timeRange}`;
}

/**
 * 希望データから最適なシフト案を生成する。
 *
 * 方針:
 *  - level=0(×) のメンバーは原則そのコマに割り当てない（ハード制約）
 *  - 埋めにくいコマ（候補が少ないコマ）から先に確定（被覆を優先）
 *  - 各コマ内では「希望が高い人 → 現在の担当数が少ない人」の順で選ぶ（公平性）
 *  - 同一 日付×時間帯 の二重割り当ては禁止
 */
export function generateShift(
  slots: Slot[],
  members: Member[],
  preferences: Preference[]
): GenerateResult {
  const prefMap = new Map<string, PreferenceLevel>(); // `${memberId}__${slotId}` -> level
  for (const p of preferences) {
    prefMap.set(`${p.memberId}__${p.slotId}`, p.level);
  }
  const getLevel = (memberId: string, slotId: string): PreferenceLevel =>
    prefMap.get(`${memberId}__${slotId}`) ?? 0;

  const load: Record<string, number> = {};
  for (const m of members) load[m.id] = 0;

  // 各コマの候補（level>0 のメンバー）
  const candidatesOf = (slot: Slot) =>
    members
      .map((m) => ({ member: m, level: getLevel(m.id, slot.id) }))
      .filter((c) => c.level > 0);

  // 埋めにくい順（候補が少ない → 必要人数が多い）にコマを並べる
  const ordered = [...slots].sort((a, b) => {
    const ca = candidatesOf(a).length;
    const cb = candidatesOf(b).length;
    const slackA = ca - a.requiredCount;
    const slackB = cb - b.requiredCount;
    return slackA - slackB;
  });

  const assignments: Assignment[] = [];
  const warnings: string[] = [];
  // memberId -> Set(timeKey) 既に埋まっている時間帯
  const busy: Record<string, Set<string>> = {};
  for (const m of members) busy[m.id] = new Set();

  let satisfiedWeight = 0;
  let assignedCount = 0;

  for (const slot of ordered) {
    const tk = timeKey(slot);
    const candidates = candidatesOf(slot)
      .filter((c) => !busy[c.member.id].has(tk)) // 時間衝突を除外
      .sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level; // 希望が高い順
        if (load[a.member.id] !== load[b.member.id])
          return load[a.member.id] - load[b.member.id]; // 担当が少ない順
        return a.member.joinedAt - b.member.joinedAt; // 安定化
      });

    const picked = candidates.slice(0, slot.requiredCount);
    for (const c of picked) {
      assignments.push({
        slotId: slot.id,
        memberId: c.member.id,
        isConfirmed: false,
        note: LEVEL_NOTE[c.level],
      });
      busy[c.member.id].add(tk);
      load[c.member.id] += 1;
      satisfiedWeight += c.level;
      assignedCount += 1;
    }

    if (picked.length < slot.requiredCount) {
      warnings.push(
        `${slot.date} ${slot.timeRange} ${slot.location}：必要${slot.requiredCount}人に対し${picked.length}人（${slot.requiredCount - picked.length}人不足）`
      );
    }
  }

  const filledSlots = slots.filter((s) => {
    const cnt = assignments.filter((a) => a.slotId === s.id).length;
    return cnt >= s.requiredCount;
  }).length;

  // 希望充足率: 割り当てた人の平均希望レベルを最大3として%換算
  const satisfaction =
    assignedCount === 0
      ? 0
      : Math.round((satisfiedWeight / (assignedCount * 3)) * 100);

  // 公平性の警告（担当数の偏り）
  const loads = members.map((m) => load[m.id]);
  const maxLoad = Math.max(0, ...loads);
  const minLoad = Math.min(0, ...loads);
  if (maxLoad - minLoad >= 3) {
    warnings.push(
      `担当数の偏りがあります（最多${maxLoad}コマ / 最少${minLoad}コマ）。希望の追加提出で改善できます。`
    );
  }

  return {
    assignments,
    warnings,
    stats: {
      totalSlots: slots.length,
      filledSlots,
      loadByMember: load,
      satisfaction,
    },
  };
}
