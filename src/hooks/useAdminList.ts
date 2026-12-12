"use client";

import { useCallback, useEffect, useState } from "react";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import type { AdminListParams, AdminPage } from "@/services/adminService";

const pageSize = 20;

export function useAdminList<T>(
  adminId: string | undefined,
  readPage: (params: AdminListParams, signal: AbortSignal) => Promise<AdminPage<T>>,
) {
  const [search, setSearch] = useState("");
  const [params, setParams] = useState({ search: "", status: "ALL", skip: 0 });

  useEffect(() => {
    const term = search.trim();
    const timer = setTimeout(() => {
      setParams((current) => current.search === term ? current : { ...current, search: term, skip: 0 });
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    (signal: AbortSignal) => readPage({
      search: params.search || undefined,
      status: params.status === "ALL" ? undefined : params.status,
      skip: params.skip,
      take: pageSize,
    }, signal),
    [params, readPage],
  );
  const query = useResourceQuery(adminId ? JSON.stringify([adminId, params]) : null, load);
  const nextSkip = query.data?.nextSkip;

  return {
    ...query,
    search,
    setSearch,
    status: params.status,
    setStatus: (status: string) => {
      const term = search.trim();
      setParams((current) => current.status === status && current.search === term
        ? current
        : { status, search: term, skip: 0 });
    },
    pagination: {
      skip: params.skip,
      nextSkip,
      isLoading: query.isLoading,
      previous: () => setParams((current) => ({ ...current, skip: Math.max(0, current.skip - pageSize) })),
      next: () => {
        if (nextSkip != null) setParams((current) => ({ ...current, skip: nextSkip }));
      },
    },
  };
}
