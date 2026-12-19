import apiClient from "./axiosClient";

export function organizationEndpoint(organizationId: string, resource: string) {
  return `/dashboard/organizations/${organizationId}/${resource}`;
}

// Compatibility for callers that need the complete list. The dashboard itself
// uses a single page at a time. Never enumerate events and fan out per event.
export async function organizationRows<T>(
  organizationId: string,
  resource: "batches" | "volunteers" | "donations" | "trips" | "evidence",
  mapItem: (row: unknown) => T,
  eventId?: string,
) {
  const rows: T[] = [];
  let skip = 0;
  for (;;) {
    const page = await apiClient.get<unknown, { items: unknown[]; nextSkip: number | null }>(
      organizationEndpoint(organizationId, resource),
      { params: { skip, take: 100, eventId } },
    );
    rows.push(...page.items.map(mapItem));
    if (page.nextSkip == null || page.nextSkip <= skip) return rows;
    skip = page.nextSkip;
  }
}
