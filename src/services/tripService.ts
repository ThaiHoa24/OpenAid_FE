import apiClient from "@/lib/api/axiosClient";
import { eventService } from "./eventService";
import type {
  DistributionPoint,
  DistributionPointStatus,
  DistributionRecord,
  DistributionTrip,
  DonationBatch,
  Event,
  Evidence,
  Organization,
  TripStatus,
  TripVolunteer,
  User,
} from "@/types";

export interface EnrichedTripVolunteer extends TripVolunteer {
  user?: User;
  roleName?: string;
}

export interface EnrichedDistributionPoint extends DistributionPoint {
  records: DistributionRecord[];
  evidences: Evidence[];
}

export interface EnrichedTrip extends DistributionTrip {
  event?: Event;
  organization?: Organization;
  destination?: string;
  volunteerIds?: string[];
  distributionPoints?: EnrichedDistributionPoint[];
  batches: DonationBatch[];
  enrichedVolunteers: EnrichedTripVolunteer[];
  leader?: User;
  points: EnrichedDistributionPoint[];
  records: DistributionRecord[];
  evidences: Evidence[];
}

function mapBeTripToEnriched(t: any): EnrichedTrip {
  const batches = Array.isArray(t.batches)
    ? t.batches.map((tb: any) => {
        const b = tb.batch || tb;
        const rawTotal = b.quantity ?? b.totalQuantity ?? 0;
        const total =
          typeof rawTotal === "object"
            ? rawTotal?.toNumber?.() ?? Number(rawTotal)
            : Number(rawTotal);
        const ret =
          typeof b.returnedQuantity === "object"
            ? b.returnedQuantity?.toNumber?.() ?? Number(b.returnedQuantity)
            : Number(b.returnedQuantity ?? 0);
        const lost =
          typeof b.lostQuantity === "object"
            ? b.lostQuantity?.toNumber?.() ?? Number(b.lostQuantity)
            : Number(b.lostQuantity ?? 0);
        const dist =
          b.distributedQuantity !== undefined
            ? typeof b.distributedQuantity === "object"
              ? b.distributedQuantity?.toNumber?.() ?? Number(b.distributedQuantity)
              : Number(b.distributedQuantity)
            : b.status === "DISTRIBUTED"
            ? Math.max(0, total - ret - lost)
            : 0;

        return {
          id: b.id || tb.batchId,
          tripBatchId: tb.id,
          batchCode: b.batchCode || "",
          name: b.name || `Lô ${b.batchCode || ""}`,
          eventId: b.eventId || t.eventId,
          organizationId:
            b.organizationId || t.organizationId || t.event?.organizationId || "",
          itemType:
            b.itemType?.name ||
            (typeof b.itemType === "string" ? b.itemType : "") ||
            "Hàng cứu trợ",
          unit:
            b.unit?.name || (typeof b.unit === "string" ? b.unit : "") || "Phần",
          totalQuantity: total,
          distributedQuantity: dist,
          returnedQuantity: ret,
          remainingQuantity: Math.max(0, total - dist - ret - lost),
          lostQuantity: lost,
          status: b.status || "READY",
          donationIds: Array.isArray(b.donations)
            ? b.donations.map((d: any) => d.id)
            : [],
          createdAt: b.createdAt || t.createdAt,
          updatedAt: b.updatedAt || t.updatedAt,
        };
      })
    : [];

  const batchIds = batches.map((b: any) => b.id);

  let leaderId = t.leaderId || "";
  let leaderUser: any = undefined;

  const enrichedVolunteers: EnrichedTripVolunteer[] = Array.isArray(t.volunteers)
    ? t.volunteers.map((tv: any) => {
        const u = tv.application?.user || tv.user;
        const roleName =
          tv.application?.volunteerRole?.name || tv.roleName || "";
        const userId = u?.id || tv.userId || "";
        if (tv.role === "LEADER") {
          leaderId = userId;
          leaderUser = u
            ? {
                ...u,
                name: u.fullName || u.name,
                phone: u.phoneNumber || u.phone,
              }
            : undefined;
        }
        return {
          id: tv.id,
          tripId: tv.tripId || t.id,
          userId,
          applicationId: tv.applicationId || "",
          role: tv.role,
          user: u
            ? {
                id: u.id,
                name: u.fullName || u.name,
                phone: u.phoneNumber || u.phone,
                email: u.email || "",
                systemRole: "USER",
                isActive: true,
                status: "ACTIVE",
                createdAt: u.createdAt || new Date().toISOString(),
              }
            : undefined,
          roleName,
        };
      })
    : [];

  const points: EnrichedDistributionPoint[] = Array.isArray(t.points)
    ? t.points.map((p: any) => {
        const pRecords: DistributionRecord[] = Array.isArray(p.records)
          ? p.records.map((r: any) => ({
              id: r.id,
              tripId: t.id,
              distributionPointId: p.id,
              batchId: r.tripBatch?.batchId || r.batchId || "",
              batchCode: r.tripBatch?.batch?.batchCode || "",
              itemType: r.tripBatch?.batch?.itemType?.name || "",
              unit: r.tripBatch?.batch?.unit?.name || "",
              distributedQuantity: Number(r.distributedQuantity ?? 0),
              beneficiaryCount: Number(r.beneficiaryCount ?? 0),
              distributedAt: r.createdAt || r.distributedAt,
              confirmedBy: r.confirmedById || r.confirmedBy || "",
              note: r.notes || r.note,
            }))
          : [];

        const pEvidences: Evidence[] = Array.isArray(p.evidence)
          ? p.evidence.map((ev: any) => ({
              ...ev,
              imageUrl: ev.imageUrl || ev.photoUrl,
              photoUrl: ev.imageUrl || ev.photoUrl,
            }))
          : Array.isArray(p.records)
          ? p.records.flatMap((r: any) =>
              Array.isArray(r.evidence)
                ? r.evidence.map((ev: any) => ({
                    ...ev,
                    imageUrl: ev.imageUrl || ev.photoUrl,
                    photoUrl: ev.imageUrl || ev.photoUrl,
                  }))
                : []
            )
          : [];

        return {
          id: p.id,
          tripId: t.id,
          order: p.position ?? p.order ?? 1,
          name: p.name,
          address: p.location || p.address || "",
          contactPerson: p.contactPerson || "Trưởng thôn / Đại diện chính quyền",
          contactPhone: p.contactPhone || "",
          plannedHouseholds: Number(p.plannedHouseholds ?? 0),
          status: p.status as DistributionPointStatus,
          arrivedAt: p.arrivedAt,
          distributedAt: p.distributedAt,
          skippedReason: p.skippedReason,
          records: pRecords,
          evidences: pEvidences,
        };
      })
    : [];

  const allRecords: DistributionRecord[] = points.flatMap((p) => p.records);
  const allEvidences: Evidence[] = points.flatMap((p) => p.evidences);

  return {
    id: t.id,
    tripCode: t.tripCode,
    name: t.vehicle ? `Chuyến ${t.tripCode} - ${t.vehicle}` : `Chuyến cứu trợ ${t.tripCode}`,
    eventId: t.eventId,
    organizationId: t.organizationId || t.event?.organizationId || "",
    leaderId,
    leader: leaderUser,
    departurePoint: t.departurePoint,
    destination: t.destination || points[0]?.address || "Địa bàn cứu trợ",
    scheduledDate: t.departureDate || t.scheduledDate || new Date().toISOString(),
    status: t.status as TripStatus,
    batchIds,
    batches,
    volunteerIds: enrichedVolunteers.map((v) => v.userId),
    volunteers: enrichedVolunteers,
    enrichedVolunteers,
    distributionPoints: points,
    points,
    records: allRecords,
    evidences: allEvidences,
    notes: t.notes,
    cancelReason: t.cancelReason,
    createdAt: t.createdAt || new Date().toISOString(),
    updatedAt: t.updatedAt || new Date().toISOString(),
    event: t.event,
  };
}

export const tripService = {
  async getByOrganization(
    organizationId?: string,
    eventId?: string
  ): Promise<EnrichedTrip[]> {
    if (eventId && eventId !== "ALL") {
      const res = await apiClient.get<any, any>(`/trips/event/${eventId}`);
      const items = Array.isArray(res) ? res : res?.items || [];
      return items.map(mapBeTripToEnriched);
    }
    if (organizationId) {
      const events = await eventService.getAll({ organizationId, includeDrafts: true });
      if (events.length === 0) return [];
      const results = await Promise.all(
        events.map((e) =>
          apiClient
            .get<any, any>(`/trips/event/${e.id}`)
            .then((res) => {
              const items = Array.isArray(res) ? res : res?.items || [];
              return items.map((t: any) => (t.event ? t : { ...t, event: e }));
            })
            .catch(() => [])
        )
      );
      return results.flat().map(mapBeTripToEnriched);
    }
    return [];
  },

  async getById(tripId: string): Promise<EnrichedTrip | null> {
    try {
      const res = await apiClient.get<any, any>(`/trips/${tripId}`);
      if (res && res.id) {
        return mapBeTripToEnriched(res);
      }
      return null;
    } catch (err: any) {
      if (err.message?.includes("404") || err.message?.includes("not found")) {
        return null;
      }
      throw err;
    }
  },

  /**
   * Lập chuyến xe cứu trợ qua BE (POST /api/trips)
   */
  async create(
    payload: {
      eventId: string;
      name: string;
      tripCode?: string;
      departurePoint: string;
      scheduledDate: string;
      batchIds: string[];
      volunteerApplicationIds: string[];
      leaderUserId: string;
      leaderApplicationId?: string;
      distributionPoints: {
        name: string;
        address: string;
        contactPerson?: string;
        plannedHouseholds?: number;
      }[];
      notes?: string;
    },
    actor: User
  ): Promise<EnrichedTrip> {
    const resolvedLeaderAppId =
      payload.leaderApplicationId ||
      (payload.volunteerApplicationIds.includes(payload.leaderUserId)
        ? payload.leaderUserId
        : payload.volunteerApplicationIds[0]);

    const volunteers = payload.volunteerApplicationIds.map((appId) => {
      const isLeader = appId === resolvedLeaderAppId;
      return {
        applicationId: appId,
        role: isLeader ? "LEADER" : "MEMBER",
      };
    });

    const points = payload.distributionPoints.map((p, idx) => ({
      position: idx + 1,
      name: p.name.trim(),
      location: p.address.trim(),
    }));

    const res = await apiClient.post<any, any>("/trips", {
      eventId: payload.eventId,
      departurePoint: payload.departurePoint.trim(),
      departureDate: new Date(payload.scheduledDate).toISOString(),
      vehicle: payload.name.trim() || "Xe cứu trợ",
      batchIds: payload.batchIds,
      volunteers,
      points,
    });

    return mapBeTripToEnriched(res);
  },

  /**
   * Thay đổi trạng thái chuyến xe (PLANNED -> IN_PROGRESS -> COMPLETED) qua BE (PATCH /api/trips/:id/status)
   */
  async updateTripStatus(
    tripId: string,
    nextStatus: TripStatus,
    actor: User,
    options?: {
      cancelReason?: string;
    }
  ): Promise<EnrichedTrip> {
    const res = await apiClient.patch<any, any>(`/trips/${tripId}/status`, {
      status: nextStatus,
    });

    return mapBeTripToEnriched(res);
  },

  /**
   * Cập nhật trạng thái điểm phân phối qua BE (PATCH /api/distribution/points/:id/status)
   */
  async updatePointStatus(
    pointId: string,
    nextStatus: DistributionPointStatus,
    actor: User,
    note?: string
  ): Promise<EnrichedTrip> {
    const payload: Record<string, any> = {
      status: nextStatus,
    };
    if (nextStatus === "SKIPPED") {
      payload.skippedReason =
        note?.trim() || "Tạm hoãn điểm dừng theo điều kiện thực địa";
    } else if (note?.trim()) {
      payload.skippedReason = note.trim();
    }

    const res = await apiClient.patch<any, any>(
      `/distribution/points/${pointId}/status`,
      payload
    );

    if (res?.tripId) {
      const refreshedTrip = await this.getById(res.tripId);
      if (refreshedTrip) {
        return refreshedTrip;
      }
    }

    return mapBeTripToEnriched(res);
  },

  /**
   * Ghi nhận kết quả phân phối quà tại điểm cứu trợ qua BE (POST /api/distribution/records)
   * Yêu cầu tripBatchId trực tiếp để tránh race condition khi lookup batchId
   */
  async recordDistribution(
    payload: {
      tripId: string;
      distributionPointId: string;
      tripBatchId: string; // TripBatch ID (trip.batches[].id) - truyền trực tiếp từ UI
      distributedQuantity: number;
      beneficiaryCount?: number;
      note?: string;
      markPointDistributed?: boolean;
    },
    actor: User
  ): Promise<EnrichedTrip> {
    // 1. Post record to BE directly with tripBatchId
    await apiClient.post<any, any>("/distribution/records", {
      tripBatchId: payload.tripBatchId,
      distributionPointId: payload.distributionPointId,
      distributedQuantity: Number(payload.distributedQuantity),
      beneficiaryCount: Number(payload.beneficiaryCount || 0),
      notes: payload.note?.trim(),
    });

    // 2. Return fresh trip details
    const updatedTrip = await this.getById(payload.tripId);
    if (!updatedTrip) {
      throw new Error("Không thể tải lại dữ liệu chuyến đi sau khi phân phối.");
    }
    return updatedTrip;
  },

  /**
   * Atomic: Ghi nhận phân phối + tải lên minh chứng trong 1 request (POST /api/trips/:id/distribute-with-evidence)
   * Kết hợp tạo biên bản cấp phát và tải lên ảnh minh chứng trong 1 transaction.
   * Nếu một trong hai thất bại, cả hai rollback.
   */
  async recordDistributionWithEvidence(
    payload: {
      tripId: string;
      tripBatchId: string; // TripBatch ID (trip.batches[].id)
      distributionPointId: string;
      distributedQuantity: number;
      beneficiaryCount?: number;
      notes?: string;
      imageUrl: string;
      caption: string;
      privacyConfirmed: boolean;
    },
    actor: User
  ): Promise<EnrichedTrip> {
    const res = await apiClient.post<any, any>(
      `/trips/${payload.tripId}/distribute-with-evidence`,
      {
        tripBatchId: payload.tripBatchId,
        distributionPointId: payload.distributionPointId,
        distributedQuantity: payload.distributedQuantity.toString(),
        beneficiaryCount: payload.beneficiaryCount || 0,
        notes: payload.notes?.trim(),
        imageUrl: payload.imageUrl.trim(),
        caption: payload.caption.trim(),
        privacyConfirmed: payload.privacyConfirmed,
      }
    );

    // Return fresh trip details
    const updatedTrip = await this.getById(payload.tripId);
    if (!updatedTrip) {
      throw new Error("Không thể tải lại dữ liệu chuyến đi sau khi phân phối.");
    }
    return updatedTrip;
  },
};
