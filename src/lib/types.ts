// 文化祭シフト調整サイト 共通型定義

/** 会員アカウント（ローカル保存・デモ用） */
export interface User {
  id: string;
  name: string;
  email: string;
  /** 簡易ハッシュ（クライアント保存のため本番の安全性はない・デモ用） */
  passwordHash: string;
  createdAt: number;
}

export type EventStatus =
  | "collecting" // 希望収集中
  | "generated" // シフト案生成済み（未公開）
  | "published"; // 確定・公開済み

/** イベント（文化祭） */
export interface Event {
  id: string;
  name: string;
  /** 開催日（YYYY-MM-DD） */
  dates: string[];
  inviteCode: string; // 6桁
  adminId: string; // 作成者(代表)のmemberId
  /** 作成した会員のID（ログインして作成した場合のみ）。マイイベント管理に使用 */
  ownerUserId?: string;
  status: EventStatus;
  createdAt: number;
}

/** シフトコマ（時間帯×場所） */
export interface Slot {
  id: string;
  eventId: string;
  date: string; // YYYY-MM-DD
  timeRange: string; // 例: "10:00-12:00"
  location: string; // ブース/場所名
  requiredCount: number; // 必要人数
}

/** メンバー（代表・一般どちらも） */
export interface Member {
  id: string;
  eventId: string;
  name: string;
  isAdmin: boolean;
  joinedAt: number;
}

/** 希望レベル: 3=◎ 2=○ 1=△ 0=×(不可) */
export type PreferenceLevel = 0 | 1 | 2 | 3;

/** 希望（メンバー×コマ） */
export interface Preference {
  memberId: string;
  slotId: string;
  level: PreferenceLevel;
}

/** 確定シフト（割り当て） */
export interface Assignment {
  slotId: string;
  memberId: string;
  isConfirmed: boolean;
  note?: string; // 「第1希望」などの備考
}

/** localStorage に保存するDB全体 */
export interface DB {
  users: User[];
  /** ログイン中の会員ID */
  currentUserId?: string;
  events: Event[];
  slots: Slot[];
  members: Member[];
  preferences: Preference[];
  assignments: Assignment[];
  /** このブラウザでの「自分が誰か」 eventId -> memberId */
  session: Record<string, string>;
}

export const LEVEL_LABEL: Record<PreferenceLevel, string> = {
  3: "◎",
  2: "○",
  1: "△",
  0: "×",
};

export const LEVEL_TEXT: Record<PreferenceLevel, string> = {
  3: "ぜひ入りたい",
  2: "入ってもよい",
  1: "できれば避けたい",
  0: "入れない",
};
