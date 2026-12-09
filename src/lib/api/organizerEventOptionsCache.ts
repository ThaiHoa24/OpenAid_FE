import type { Event } from "@/types";

export type OrganizerEventOption = Pick<Event, "id" | "title" | "status" | "organizationId">;

const entries = new Map<string, {
  request: Promise<OrganizerEventOption[]>;
  expiresAt: number;
}>();
const cacheLifetimeMs = 60_000;

export function getCachedOrganizerEventOptions(
  key: string,
  load: () => Promise<OrganizerEventOption[]>,
) {
  const cached = entries.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.request;

  const entry = {
    expiresAt: Infinity,
    request: load().then(
      (options) => {
        if (entries.get(key) === entry) entry.expiresAt = Date.now() + cacheLifetimeMs;
        return options;
      },
      (error: unknown) => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      },
    ),
  };
  entries.set(key, entry);
  return entry.request;
}

export function invalidateOrganizerEventOptions(organizationId?: string) {
  if (!organizationId) {
    entries.clear();
    return;
  }
  for (const key of entries.keys()) {
    if (key.endsWith(`:${organizationId}`)) entries.delete(key);
  }
}
