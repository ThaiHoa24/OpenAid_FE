import apiClient from "@/lib/api/axiosClient";
import type { OrganizerEventOption } from "@/lib/api/organizerEventOptionsCache";
import type { BatchStatus, TransparencyLog, TripStatus } from "@/types";
import { mapBeBatchToEnriched } from "./batchService";
import { mapBeDonationToEnriched } from "./donationService";
import { mapBeEventToEnriched } from "./eventService";
import { mapBeEvidence } from "./transparencyService";
import { mapBeTripToEnriched } from "./tripService";
import { mapBeVolunteerToEnriched } from "./volunteerService";

export interface OrganizerListParams {
  eventId?: string;
  status?: string;
  skip: number;
  take: number;
}

export interface OrganizerPage<T> {
  items: T[];
  nextSkip: number | null;
  counts?: Record<string, number>;
}

export function organizerCountLabel(counts?: Record<string, number>, status?: string) {
  if (!counts) return "";
  const count = status ? counts[status] ?? 0 : Object.values(counts).reduce((sum, value) => sum + value, 0);
  return ` (${count})`;
}

interface OrganizerSummary {
  eventsCount: number;
  publishedEventsCount: number;
  donationsCount: number;
  pendingDonationsCount: number;
  batchesCount: number;
  readyBatchesCount: number;
  tripsCount: number;
  tripsInTransitCount: number;
  pendingApplicationsCount: number;
  pendingEvidencesCount: number;
  readyBatches: {
    id: string;
    batchCode: string;
    status: BatchStatus;
    quantity: string | number;
    itemType: { name: string };
    unit: { name: string };
    event: OrganizerEventOption;
  }[];
  activeTrips: {
    id: string;
    tripCode: string;
    vehicle: string | null;
    status: TripStatus;
    event: OrganizerEventOption;
    _count: { points: number };
  }[];
}

function endpoint(organizationId: string, resource: string) {
  return `/dashboard/organizations/${organizationId}/${resource}`;
}

function paged<T>(resource: string, mapItem: (row: any) => T) {
  return async (organizationId: string, params: OrganizerListParams, signal: AbortSignal) => {
    const page = await apiClient.get<unknown, OrganizerPage<unknown>>(endpoint(organizationId, resource), {
      params,
      signal,
    });
    return { ...page, items: page.items.map(mapItem) };
  };
}

export const organizerService = {
  getEventOptions(organizationId: string) {
    return apiClient.get<unknown, OrganizerEventOption[]>(endpoint(organizationId, "event-options"));
  },

  getSummary(organizationId: string, signal: AbortSignal) {
    return apiClient.get<unknown, OrganizerSummary>(endpoint(organizationId, "summary"), { signal });
  },

  events: paged("events", (row) => ({
    ...mapBeEventToEnriched(row),
    totalRequiredVolunteers: row.totalRequiredVolunteers ?? 0,
    totalApprovedVolunteers: row.totalApprovedVolunteers ?? 0,
  })),
  volunteers: paged("volunteers", mapBeVolunteerToEnriched),
  donations: paged("donations", mapBeDonationToEnriched),
  batches: paged("batches", mapBeBatchToEnriched),
  trips: paged("trips", mapBeTripToEnriched),
  evidence: paged("evidence", mapBeEvidence),

  async getEventLogs(eventId: string, signal: AbortSignal): Promise<TransparencyLog[]> {
    const rows = await apiClient.get<unknown, any[]>("/transparency/timeline", {
      params: { entityType: "EVENT", entityId: eventId },
      signal,
    });
    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actor?.fullName || "Hệ thống",
      actorRole: row.actor?.systemRole || "USER",
      action: row.action,
      description: typeof row.details === "string" ? row.details : JSON.stringify(row.details ?? ""),
      newStatus: row.newStatus,
      entityType: row.entityType,
      entityId: row.entityId,
      eventId: row.eventId || eventId,
      timestamp: row.createdAt,
    }));
  },
};
