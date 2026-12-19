import apiClient from "@/lib/api/axiosClient";
import { organizationRows } from "@/lib/api/organizationRows";
import type {
  BatchStatus,
  DistributionTrip,
  Donation,
  DonationBatch,
  Event,
  Organization,
  User,
} from "@/types";
import { donationService } from "./donationService";

export interface EnrichedBatch extends DonationBatch {
  donationCount?: number;
  event?: Event;
  organization?: Organization;
  donations: Donation[];
  currentTrip?: DistributionTrip;
}

export function mapBeBatchToEnriched(b: any): EnrichedBatch {
  const donationIds = Array.isArray(b.donations)
    ? b.donations.map((d: any) => d.id)
    : Array.isArray(b.donationIds)
    ? b.donationIds
    : [];

  const itemTypeName =
    b.itemType?.name ||
    (typeof b.itemType === "string" ? b.itemType : "") ||
    "Hàng cứu trợ";
  const unitName =
    b.unit?.name || (typeof b.unit === "string" ? b.unit : "") || "Phần";
  const trip = b.assignments?.[0]?.trip || b.currentTrip;

  const rawTotal = b.quantity ?? b.totalQuantity ?? 0;
  const totalQuantity =
    typeof rawTotal === "object"
      ? rawTotal?.toNumber?.() ?? Number(rawTotal)
      : Number(rawTotal);
  const rawRet = b.returnedQuantity ?? 0;
  const returnedQuantity =
    typeof rawRet === "object"
      ? rawRet?.toNumber?.() ?? Number(rawRet)
      : Number(rawRet);
  const rawLost = b.lostQuantity ?? 0;
  const lostQuantity =
    typeof rawLost === "object"
      ? rawLost?.toNumber?.() ?? Number(rawLost)
      : Number(rawLost);
  const rawDist = b.distributedQuantity;
  const distributedQuantity =
    rawDist !== undefined
      ? typeof rawDist === "object"
        ? rawDist?.toNumber?.() ?? Number(rawDist)
        : Number(rawDist)
      : b.status === "DISTRIBUTED"
      ? Math.max(0, totalQuantity - returnedQuantity - lostQuantity)
      : 0;
  const remainingQuantity = Math.max(
    0,
    totalQuantity - distributedQuantity - returnedQuantity - lostQuantity
  );

  return {
    id: b.id,
    batchCode: b.batchCode,
    name: b.name || `Lô ${b.batchCode} - ${itemTypeName}`,
    eventId: b.eventId,
    organizationId: b.organizationId || b.event?.organizationId || "",
    itemType: itemTypeName,
    itemTypeId: b.itemTypeId,
    unit: unitName,
    unitId: b.unitId,
    totalQuantity,
    distributedQuantity,
    returnedQuantity,
    remainingQuantity,
    lostQuantity,
    status: b.status as BatchStatus,
    donationIds,
    donationCount: b._count?.donations ?? donationIds.length,
    donations: Array.isArray(b.donations) ? b.donations : [],
    currentTripId: trip?.id || b.currentTripId,
    currentTrip: trip,
    reconciliationNote: b.reconciliationNote,
    createdAt: b.createdAt || new Date().toISOString(),
    updatedAt: b.updatedAt || new Date().toISOString(),
    event: b.event,
  };
}

export const batchService = {
  async getByOrganization(
    organizationId?: string,
    eventId?: string,
    preloadedEvents?: Event[]
  ): Promise<EnrichedBatch[]> {
    if (eventId && eventId !== "ALL") {
      return this.getByEvent(eventId);
    }
    if (organizationId) {
      if (!preloadedEvents) return organizationRows(organizationId, "batches", mapBeBatchToEnriched);
      if (!preloadedEvents.length) return [];
      const byId = new Map(preloadedEvents.map((event) => [event.id, event]));
      const rows = await organizationRows(organizationId, "batches", mapBeBatchToEnriched);
      return rows.filter((row) => byId.has(row.eventId))
        .map((row) => ({ ...row, event: byId.get(row.eventId) }));
    }
    return [];
  },

  /**
   * Lấy danh sách lô hàng theo sự kiện từ BE
   */
  async getByEvent(eventId: string, signal?: AbortSignal): Promise<EnrichedBatch[]> {
    const res = await apiClient.get<any, any[]>(`/batches/event/${eventId}`, { signal });
    if (Array.isArray(res)) {
      return res.map(mapBeBatchToEnriched);
    }
    return [];
  },

  /**
   * Lấy danh sách các lô hàng READY sẵn sàng để gán chuyến xe
   */
  async getReadyBatchesForEvent(eventId: string, signal?: AbortSignal): Promise<EnrichedBatch[]> {
    const all = await this.getByEvent(eventId, signal);
    return all.filter((b) => b.status === "READY");
  },

  /**
   * Lấy danh sách hiện vật RECEIVED đủ điều kiện để đóng gói lô hàng
   */
  async getEligibleDonations(
    eventId: string,
    itemType?: string,
    unit?: string,
    signal?: AbortSignal,
  ): Promise<Donation[]> {
    const donations = await donationService.getByEvent(eventId, signal);
    let list = donations.filter((d) => d.status === "RECEIVED" && !d.batchId);

    if (itemType) {
      const targetItem = itemType.trim().toLowerCase();
      list = list.filter(
        (d) =>
          d.itemTypeId === itemType ||
          d.itemType.trim().toLowerCase() === targetItem
      );
    }
    if (unit) {
      const targetUnit = unit.trim().toLowerCase();
      list = list.filter(
        (d) =>
          d.unitId === unit ||
          d.unit.trim().toLowerCase() === targetUnit
      );
    }

    return list;
  },

  /**
   * Gom các khoản quyên góp thành lô hàng mới qua BE (POST /api/batches)
   */
  async create(
    payload: {
      eventId: string;
      name?: string;
      batchCode?: string;
      itemType: string;
      unit: string;
      donationIds: string[];
      initialStatus?: BatchStatus;
    },
    actor: User
  ): Promise<EnrichedBatch> {
    if (!payload.donationIds || payload.donationIds.length === 0) {
      throw new Error("Cần chọn ít nhất một khoản quyên góp để tạo lô hàng.");
    }

    const res = await apiClient.post<any, any>("/batches", {
      eventId: payload.eventId,
      donationIds: payload.donationIds,
    });

    if (payload.initialStatus === "READY" && res?.id) {
      try {
        return await this.markBatchReady(res.id, actor);
      } catch {
        // Fallback to returning created DRAFT batch if markBatchReady fails
      }
    }

    return mapBeBatchToEnriched(res);
  },

  /**
   * Đánh dấu lô hàng sẵn sàng vận chuyển qua BE (PATCH /api/batches/:id/status)
   */
  async markBatchReady(batchId: string, actor: User): Promise<EnrichedBatch> {
    const res = await apiClient.patch<any, any>(`/batches/${batchId}/status`, {
      status: "READY",
    });

    return mapBeBatchToEnriched(res);
  },

  /**
   * Đối soát kết quả phân phối lô hàng qua BE (POST /api/batches/:id/reconcile)
   */
  async reconcileBatch(
    batchId: string,
    payload: {
      returnedQuantity: number;
      lostQuantity: number;
      note?: string;
    },
    actor: User
  ): Promise<EnrichedBatch> {
    const note = payload.note?.trim() || "Đối soát hoàn tất";
    const res = await apiClient.post<any, any>(`/batches/${batchId}/reconcile`, {
      returnedQuantity: Number(payload.returnedQuantity || 0),
      lostQuantity: Number(payload.lostQuantity || 0),
      note,
    });

    return mapBeBatchToEnriched(res);
  },
};
