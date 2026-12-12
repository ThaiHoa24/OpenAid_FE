"use client";

import { useCallback, useEffect, useState } from "react";

interface QueryResult<T> {
  key: string;
  revision: number;
  data?: T;
  error?: string;
}

export function useResourceQuery<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<QueryResult<T>>();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const updateData = useCallback((update: (data: T) => T) => {
    setResult((previous) => previous?.key === key && previous.data !== undefined
      ? { ...previous, data: update(previous.data) }
      : previous);
  }, [key]);

  useEffect(() => {
    if (key === null) return;

    const controller = new AbortController();
    const { signal } = controller;
    void load(signal).then(
      (data) => {
        if (!signal.aborted) setResult({ key, revision, data });
      },
      (error: unknown) => {
        if (signal.aborted) return;
        const message = error instanceof Error ? error.message : "Không thể tải dữ liệu.";
        setResult((previous) => ({
          key,
          revision,
          data: previous?.key === key ? previous.data : undefined,
          error: message,
        }));
      },
    );
    return () => controller.abort();
  }, [key, load, revision]);

  const current = result?.key === key ? result : undefined;
  const pending = key !== null && current?.revision !== revision;
  return {
    data: current?.data,
    error: pending ? undefined : current?.error,
    isLoading: pending && current?.data === undefined,
    refresh,
    updateData,
  };
}
