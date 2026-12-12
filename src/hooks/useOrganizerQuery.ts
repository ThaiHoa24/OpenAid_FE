"use client";

import { useCallback, useState } from "react";
import { useResourceQuery as useOrganizerQuery } from "@/hooks/useResourceQuery";
import {
  getCachedOrganizerEventOptions,
  invalidateOrganizerEventOptions,
} from "@/lib/api/organizerEventOptionsCache";
import { organizerService, type OrganizerListParams, type OrganizerPage } from "@/services/organizerService";

export { useOrganizerQuery };

export function useOrganizerEventOptions(userId?: string, organizationId?: string) {
  const key = userId && organizationId ? `${userId}:${organizationId}` : null;
  const load = useCallback(
    () => getCachedOrganizerEventOptions(key!, () => organizerService.getEventOptions(organizationId!)),
    [key, organizationId],
  );
  const query = useOrganizerQuery(key, load);
  const { refresh } = query;
  const reload = useCallback(() => {
    if (!organizationId) return;
    invalidateOrganizerEventOptions(organizationId);
    refresh();
  }, [organizationId, refresh]);
  return { ...query, refresh: reload };
}

const pageSize = 20;
type ReadPage<T> = (organizationId: string, params: OrganizerListParams, signal: AbortSignal) => Promise<OrganizerPage<T>>;

export function useOrganizerList<T>(
  userId: string | undefined,
  organizationId: string | undefined,
  readPage: ReadPage<T>,
  eventId?: string,
  status?: string,
  enabled = true,
) {
  const eventFilter = eventId && eventId !== "ALL" ? eventId : undefined;
  const statusFilter = status && status !== "ALL" ? status : undefined;
  const scope = `${userId}:${organizationId}:${eventFilter ?? ""}:${statusFilter ?? ""}`;
  const [cursor, setCursor] = useState({ scope, skip: 0 });
  const skip = cursor.scope === scope ? cursor.skip : 0;
  const key = userId && organizationId && enabled ? `${scope}:${skip}` : null;
  const load = useCallback(
    (signal: AbortSignal) => readPage(organizationId!, {
      eventId: eventFilter, status: statusFilter, skip, take: pageSize,
    }, signal),
    [readPage, organizationId, eventFilter, statusFilter, skip],
  );
  const query = useOrganizerQuery(key, load);
  return {
    ...query,
    skip,
    first: () => setCursor({ scope, skip: 0 }),
    previous: () => setCursor({ scope, skip: Math.max(0, skip - pageSize) }),
    next: () => {
      if (query.data?.nextSkip != null) setCursor({ scope, skip: query.data.nextSkip });
    },
  };
}
