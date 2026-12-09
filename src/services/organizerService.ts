import apiClient from "@/lib/api/axiosClient";
import type { OrganizerEventOption } from "@/lib/api/organizerEventOptionsCache";
import type { BatchStatus, TransparencyLog, TripStatus } from "@/types";
import { mapBeBatchToEnriched } from "./batchService";
import { mapBeDonationToEnriched } from "./donationService";
import { mapBeEventToEnriched, type EnrichedEvent } from "./eventService";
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

interface TripCardRow {
  id: string;
  tripCode: string;
  departureDate: string;
  departurePoint: string;
  vehicle: string | null;
  status: TripStatus;
  volunteers: { application: { user: { fullName: string } } }[];
  points: { id: string }[];
  _count: { volunteers: number; points: number; batches: number };
}

function endpoint(organizationId: string, resource: string) {
  return `/dashboard/organizations/${organizationId}/${resource}`;
}

function eventEndpoint(eventId: string, resource: string) {
  return `/dashboard/events/${eventId}/${resource}`;
}

function paged<T>(resource: string, mapItem: (row: any) => T, path = endpoint) {
  return async (organizationId: string, params: OrganizerListParams, signal: AbortSignal) => {
    const page = await apiClient.get<unknown, OrganizerPage<unknown>>(path(organizationId, resource), {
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

  async getEventWorkspace(eventId: string, signal: AbortSignal) {
    const data = await apiClient.get<unknown, {
      event: unknown;
      volunteerCounts: Record<string, number>;
      totalRequiredVolunteers: number;
      donationCount: number;
      needCount: number;
    }>(eventEndpoint(eventId, "workspace"), { signal });
    return { ...data, event: mapBeEventToEnriched(data.event) };
  },

  async getEventRequirements(eventId: string, signal: AbortSignal): Promise<Pick<EnrichedEvent, "donationNeeds" | "volunteerRoles">> {
    const data = await apiClient.get<unknown, unknown>(eventEndpoint(eventId, "requirements"), { signal });
    const { donationNeeds, volunteerRoles } = mapBeEventToEnriched(data);
    return { donationNeeds, volunteerRoles };
  },

  eventVolunteers: paged("volunteers", mapBeVolunteerToEnriched, eventEndpoint),
  eventDonations: paged("donations", mapBeDonationToEnriched, eventEndpoint),

  events: paged("events", (row) => ({
    ...mapBeEventToEnriched(row),
    totalRequiredVolunteers: row.totalRequiredVolunteers ?? 0,
    totalApprovedVolunteers: row.totalApprovedVolunteers ?? 0,
  })),
  volunteers: paged("volunteers", mapBeVolunteerToEnriched),
  donations: paged("donations", mapBeDonationToEnriched),
  batches: paged("batches", mapBeBatchToEnriched),
  trips: paged("trips", mapBeTripToEnriched),
  tripCards: paged("trip-cards", (row: TripCardRow) => ({
    id: row.id,
    tripCode: row.tripCode,
    scheduledDate: row.departureDate,
    departurePoint: row.departurePoint,
    status: row.status,
    name: row.vehicle ? `Chuyến ${row.tripCode} - ${row.vehicle}` : `Chuyến cứu trợ ${row.tripCode}`,
    leaderName: row.volunteers[0]?.application.user.fullName,
    volunteerCount: row._count.volunteers,
    pointCount: row._count.points,
    batchCount: row._count.batches,
    hasDistributedPoint: row.points.length > 0,
  })),

  async getTripDetails(organizationId: string, tripId: string, signal: AbortSignal) {
    const response = await apiClient.get<unknown, unknown>(endpoint(organizationId, `trips/${tripId}`), { signal });
    const trip = mapBeTripToEnriched(response);
    const distributedByBatch = new Map<string, number>();
    for (const record of trip.records) {
      const previous = distributedByBatch.get(record.batchId) ?? 0;
      distributedByBatch.set(record.batchId, previous + record.distributedQuantity);
    }
    return {
      ...trip,
      batches: trip.batches.map((batch) => {
        const distributedQuantity = Math.max(batch.distributedQuantity ?? 0, distributedByBatch.get(batch.id) ?? 0);
        const remainingQuantity = Math.max(0, batch.totalQuantity - distributedQuantity - (batch.returnedQuantity ?? 0) - (batch.lostQuantity ?? 0));
        return { ...batch, distributedQuantity, remainingQuantity };
      }),
    };
  },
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
