"use client";

import { getCurrentUser } from "./storage";
import { User } from "./types";
import { useDb } from "./useDb";

/** ログイン中の会員を返す（ログイン/ログアウトに追従して再レンダリング） */
export function useCurrentUser(): User | undefined {
  const [user] = useDb(() => getCurrentUser());
  return user;
}
