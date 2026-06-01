"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * クライアントでマウント済みかを返す。localStorage 依存の描画は
 * これが true になるまで遅延させ、SSRと初回クライアント描画の
 * ハイドレーション不一致を防ぐ。
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

/**
 * localStorage(DB) の変更に追従して再レンダリングするためのフック。
 * selector の結果を返し、saveDB() 実行時 / 別タブ更新時に再評価する。
 */
export function useDb<T>(selector: () => T): [T, () => void] {
  const [value, setValue] = useState<T>(selector);

  const refresh = useCallback(() => {
    setValue(() => selector());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("festival-db-change", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("festival-db-change", onChange);
      window.removeEventListener("storage", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [value, refresh];
}
