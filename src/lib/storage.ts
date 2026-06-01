// localStorage を使ったデータ層（外部DB不要のMVP）
"use client";

import type {
  Assignment,
  DB,
  Event,
  Member,
  Preference,
  PreferenceLevel,
  Slot,
  User,
} from "./types";

const KEY = "festival_shift_db_v1";

const EMPTY: DB = {
  users: [],
  events: [],
  slots: [],
  members: [],
  preferences: [],
  assignments: [],
  session: {},
};

function isBrowser() {
  return typeof window !== "undefined";
}

export function loadDB(): DB {
  if (!isBrowser()) return structuredClone(EMPTY);
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const parsed = JSON.parse(raw) as Partial<DB>;
    return { ...structuredClone(EMPTY), ...parsed };
  } catch {
    return structuredClone(EMPTY);
  }
}

export function saveDB(db: DB) {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEY, JSON.stringify(db));
  // 同一タブの他コンポーネントへ変更を通知
  window.dispatchEvent(new Event("festival-db-change"));
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function genInviteCode(db: DB): string {
  let code = "";
  do {
    code = Math.floor(100000 + Math.random() * 900000).toString();
  } while (db.events.some((e) => e.inviteCode === code));
  return code;
}

// ---- 会員アカウント（ローカル・デモ用） ----
// 注意: パスワードは簡易ハッシュでlocalStorageに保存します。クライアント保存のため
// 本番レベルの安全性はありません（学校文化祭向けデモ用途）。実運用では
// Supabase Auth 等のサーバー認証へ置き換えてください。

function hashPassword(pw: string): string {
  // 簡易ハッシュ（FNV-1a風）。平文保存を避けるための最低限の難読化。
  let h = 0x811c9dc5;
  for (let i = 0; i < pw.length; i++) {
    h ^= pw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

export interface AuthResult {
  ok: boolean;
  error?: string;
}

export function registerUser(
  name: string,
  email: string,
  password: string
): AuthResult {
  const db = loadDB();
  const cleanEmail = email.trim().toLowerCase();
  if (!name.trim()) return { ok: false, error: "名前を入力してください" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail))
    return { ok: false, error: "メールアドレスの形式が正しくありません" };
  if (password.length < 4)
    return { ok: false, error: "パスワードは4文字以上にしてください" };
  if (db.users.some((u) => u.email === cleanEmail))
    return { ok: false, error: "このメールアドレスは既に登録されています" };

  const user: User = {
    id: uid("us"),
    name: name.trim(),
    email: cleanEmail,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
  };
  db.users.push(user);
  db.currentUserId = user.id;
  saveDB(db);
  return { ok: true };
}

export function loginUser(email: string, password: string): AuthResult {
  const db = loadDB();
  const cleanEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user || user.passwordHash !== hashPassword(password))
    return { ok: false, error: "メールアドレスまたはパスワードが違います" };
  db.currentUserId = user.id;
  saveDB(db);
  return { ok: true };
}

export function logoutUser() {
  const db = loadDB();
  db.currentUserId = undefined;
  saveDB(db);
}

export function getCurrentUser(): User | undefined {
  const db = loadDB();
  return db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId)
    : undefined;
}

/** ログイン中の会員が作成（所有）したイベント一覧（新しい順） */
export function getMyEvents(userId: string): Event[] {
  return loadDB()
    .events.filter((e) => e.ownerUserId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ---- Event ----

export interface SlotInput {
  date: string;
  timeRange: string;
  location: string;
  requiredCount: number;
}

export function createEvent(
  name: string,
  dates: string[],
  adminName: string,
  slots: SlotInput[],
  ownerUserId?: string
): { event: Event; adminId: string } {
  const db = loadDB();
  const eventId = uid("ev");
  const adminId = uid("mb");

  const event: Event = {
    id: eventId,
    name,
    dates,
    inviteCode: genInviteCode(db),
    adminId,
    ownerUserId: ownerUserId ?? db.currentUserId,
    status: "collecting",
    createdAt: Date.now(),
  };

  const admin: Member = {
    id: adminId,
    eventId,
    name: adminName,
    isAdmin: true,
    joinedAt: Date.now(),
  };

  const newSlots: Slot[] = slots.map((s) => ({
    id: uid("sl"),
    eventId,
    date: s.date,
    timeRange: s.timeRange,
    location: s.location,
    requiredCount: s.requiredCount,
  }));

  db.events.push(event);
  db.members.push(admin);
  db.slots.push(...newSlots);
  db.session[eventId] = adminId;
  saveDB(db);

  return { event, adminId };
}

export function getEvent(eventId: string): Event | undefined {
  return loadDB().events.find((e) => e.id === eventId);
}

export function getEventByCode(code: string): Event | undefined {
  return loadDB().events.find((e) => e.inviteCode === code.trim());
}

export function updateEventStatus(eventId: string, status: Event["status"]) {
  const db = loadDB();
  const ev = db.events.find((e) => e.id === eventId);
  if (ev) {
    ev.status = status;
    saveDB(db);
  }
}

// ---- Slot ----

export function getSlots(eventId: string): Slot[] {
  return loadDB()
    .slots.filter((s) => s.eventId === eventId)
    .sort((a, b) =>
      a.date === b.date
        ? a.timeRange.localeCompare(b.timeRange) ||
          a.location.localeCompare(b.location)
        : a.date.localeCompare(b.date)
    );
}

// ---- Member ----

export function getMembers(eventId: string): Member[] {
  return loadDB()
    .members.filter((m) => m.eventId === eventId)
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

export function getMember(memberId: string): Member | undefined {
  return loadDB().members.find((m) => m.id === memberId);
}

export function findMemberByName(
  eventId: string,
  name: string
): Member | undefined {
  const trimmed = name.trim();
  return loadDB().members.find(
    (m) => m.eventId === eventId && m.name === trimmed
  );
}

/**
 * イベントに参加する。名前=本人とみなし、同名メンバーが既にいれば
 * その人として復帰する（希望の再編集が可能）。いなければ新規作成。
 * これにより1ブラウザ内で名前を変えて複数メンバーを切り替えられる。
 */
export function joinEvent(eventId: string, name: string): string {
  const db = loadDB();
  const trimmed = name.trim();
  const existing = db.members.find(
    (m) => m.eventId === eventId && m.name === trimmed
  );
  if (existing) {
    db.session[eventId] = existing.id;
    saveDB(db);
    return existing.id;
  }
  const memberId = uid("mb");
  db.members.push({
    id: memberId,
    eventId,
    name: trimmed,
    isAdmin: false,
    joinedAt: Date.now(),
  });
  db.session[eventId] = memberId;
  saveDB(db);
  return memberId;
}

// ---- Session（このブラウザで自分が誰か） ----

export function getCurrentMemberId(eventId: string): string | undefined {
  return loadDB().session[eventId];
}

export function setCurrentMember(eventId: string, memberId: string) {
  const db = loadDB();
  db.session[eventId] = memberId;
  saveDB(db);
}

// ---- Preference ----

export function getPreferences(eventId: string): Preference[] {
  const slotIds = new Set(getSlots(eventId).map((s) => s.id));
  return loadDB().preferences.filter((p) => slotIds.has(p.slotId));
}

export function getMemberPreferences(memberId: string): Preference[] {
  return loadDB().preferences.filter((p) => p.memberId === memberId);
}

export function saveMemberPreferences(
  memberId: string,
  prefs: { slotId: string; level: PreferenceLevel }[]
) {
  const db = loadDB();
  // 既存のこのメンバー分を削除して入れ替え
  db.preferences = db.preferences.filter((p) => p.memberId !== memberId);
  for (const p of prefs) {
    db.preferences.push({ memberId, slotId: p.slotId, level: p.level });
  }
  saveDB(db);
}

/** 希望提出済みメンバーIDの集合 */
export function getSubmittedMemberIds(eventId: string): Set<string> {
  const prefs = getPreferences(eventId);
  return new Set(prefs.map((p) => p.memberId));
}

// ---- Assignment ----

export function getAssignments(eventId: string): Assignment[] {
  const slotIds = new Set(getSlots(eventId).map((s) => s.id));
  return loadDB().assignments.filter((a) => slotIds.has(a.slotId));
}

export function saveAssignments(eventId: string, assignments: Assignment[]) {
  const db = loadDB();
  const slotIds = new Set(getSlots(eventId).map((s) => s.id));
  db.assignments = db.assignments.filter((a) => !slotIds.has(a.slotId));
  db.assignments.push(...assignments);
  saveDB(db);
}

// ---- デモ用リセット ----

export function resetAll() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("festival-db-change"));
}
