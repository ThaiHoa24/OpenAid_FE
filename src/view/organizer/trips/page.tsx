"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { tripService, type EnrichedDistributionPoint, type EnrichedTrip } from "@/services/tripService";
import { batchService, type EnrichedBatch } from "@/services/batchService";
import { volunteerService, type EnrichedVolunteerApplication } from "@/services/volunteerService";
import { useOrganizerEventOptions, useOrganizerList, useOrganizerQuery } from "@/hooks/useOrganizerQuery";
import { organizerService } from "@/services/organizerService";
import { OrganizerLoadError, OrganizerPagination } from "@/components/ui/OrganizerLoadState";
import type { DistributionPointStatus, TripStatus } from "@/types";
import { useTripEvidence } from "@/hooks/useTripEvidence";
import { evidenceReviewHref } from "@/lib/evidence";
import { transparencyService } from "@/services/transparencyService";
import { EvidenceImage, EvidencePreview } from "@/components/ui/EvidencePhoto";
import { useEvidenceDraft } from "./useEvidenceDraft";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  Truck, Plus, MapPin, Package,
  CheckCircle2, X,
  Loader2, ArrowRight, Play, Camera, ShieldCheck, Ban, UploadCloud
} from "lucide-react";

export default function OrganizerTripsPage() {
  const { user, activeOrganization, isOrganizer } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate, formatDateTime } = useTranslation();

  const searchParams = useSearchParams();
  const initialEventId = searchParams.get("eventId") || "ALL";
  const [filter, setFilter] = useState({ initialEventId, eventId: initialEventId });
  const selectedEventId = filter.initialEventId === initialEventId ? filter.eventId : initialEventId;

  // Create Trip Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createEventId, setCreateEventId] = useState<string>("");
  const [tripName, setTripName] = useState<string>("");
  const [departurePoint, setDeparturePoint] = useState<string>("Kho Tổng OpenAid, 254 Nguyễn Văn Linh, Đà Nẵng");
  const [scheduledDate, setScheduledDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [readyBatches, setReadyBatches] = useState<EnrichedBatch[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [approvedVolunteers, setApprovedVolunteers] = useState<EnrichedVolunteerApplication[]>([]);
  const [leaderUserId, setLeaderUserId] = useState<string>("");
  const [distributionPoints, setDistributionPoints] = useState<{ name: string; address: string; plannedHouseholds: number }[]>([
    { name: "Thôn Thạch Bồ", address: "Xã Hòa Phong, Huyện Hòa Vang", plannedHouseholds: 80 },
    { name: "Thôn Cẩm Toại", address: "Xã Hòa Phong, Huyện Hòa Vang", plannedHouseholds: 60 },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingDeps, setIsLoadingDeps] = useState(false);
  const [dependenciesError, setDependenciesError] = useState<string>();
  const dependenciesRequest = useRef<AbortController | null>(null);
  const handledQueryRef = useRef(false);

  useEffect(() => {
    if (!showCreateModal) return;
    return () => dependenciesRequest.current?.abort();
  }, [showCreateModal]);

  // Record Distribution Modal State
  const [recordingPoint, setRecordingPoint] = useState<{ trip: EnrichedTrip; point: EnrichedDistributionPoint } | null>(null);
  const [batchDistributions, setBatchDistributions] = useState<
    Record<string, { selected: boolean; quantity: number }>
  >({});
  const [distNote, setDistNote] = useState<string>("");
  const draft = useEvidenceDraft();
  const addingPhoto = recordingPoint?.point.status === "DISTRIBUTED";
  const [previewId, setPreviewId] = useState<string>();
  function closeRecording() {
    setRecordingPoint(null);
    setDistNote("");
    draft.reset();
  }

  const handleEvidenceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      draft.chooseFile(file);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không thể chọn tệp ảnh.", "error");
    }
  };

  const userId = user?.id;
  const organizationId = activeOrganization?.id;
  const eventOptions = useOrganizerEventOptions(user?.id, organizationId);
  const events = React.useMemo(() => eventOptions.data ?? [], [eventOptions.data]);
  const list = useOrganizerList(user?.id, organizationId, organizerService.tripCards, selectedEventId);
  const { isLoading, refresh: loadData } = list;
  const filteredTrips = list.data?.items ?? [];

  const [openTripId, setOpenTripId] = useState<string>();
  const selectedTrip = filteredTrips.find((trip) => trip.id === openTripId);
  const selectedTripId = selectedTrip?.id;
  const tripPhotos = useTripEvidence(user?.id, organizationId, selectedTrip?.eventId,
    selectedTrip?.hasDistributedPoint ? selectedTripId : undefined);
  const preview = tripPhotos.data?.find((photo) => photo.id === previewId);
  const loadTrip = useCallback(
    (signal: AbortSignal) => organizerService.getTripDetails(organizationId!, selectedTripId!, signal),
    [organizationId, selectedTripId],
  );
  const tripDetails = useOrganizerQuery(
    user?.id && organizationId && selectedTripId ? `${user.id}:${organizationId}:${selectedTripId}` : null,
    loadTrip,
  );
  const detail = tripDetails.data;

  function updateDisplayedTripStatus(tripId: string, status: TripStatus) {
    list.updateData((page) => ({
      ...page,
      items: page.items.map((trip) => trip.id === tripId ? { ...trip, status } : trip),
    }));
    tripDetails.updateData((trip) => trip.id === tripId ? { ...trip, status } : trip);
  }

  const fetchTripDependencies = useCallback(
    async (evId: string) => {
      if (!evId) return;
      dependenciesRequest.current?.abort();
      const request = new AbortController();
      dependenciesRequest.current = request;
      setIsLoadingDeps(true);
      setDependenciesError(undefined);
      setReadyBatches([]);
      setSelectedBatchIds([]);
      setApprovedVolunteers([]);
      setLeaderUserId("");
      try {
        const [batches, vols] = await Promise.all([
          batchService.getReadyBatchesForEvent(evId, request.signal),
          volunteerService.getApprovedVolunteersForEvent(evId, request.signal),
        ]);
        if (request.signal.aborted) return;
        setReadyBatches(batches);
        setSelectedBatchIds(batches.map((b) => b.id));
        setApprovedVolunteers(vols);

        setLeaderUserId(vols[0]?.userId || userId || "");

        setTripName(
          `CHUYẾN_XE_CỨU_TRỢ_${new Date()
            .toLocaleDateString("vi-VN")
            .replace(/\//g, "")}`
        );
      } catch (error) {
        if (!request.signal.aborted) {
          setDependenciesError(error instanceof Error ? error.message : "Không thể tải dữ liệu lập chuyến.");
        }
      } finally {
        if (!request.signal.aborted) setIsLoadingDeps(false);
      }
    },
    [userId]
  );

  // When opening create modal, pick the active/published campaign and load its batches & volunteers
  const handleOpenCreateModal = useCallback(
    async (overrideEventId?: string) => {
      const publishedEvents = events.filter((ev) => ev.status === "PUBLISHED");
      const candidateList = publishedEvents.length > 0 ? publishedEvents : events;

      if (candidateList.length === 0) {
        showToast("Chưa có chiến dịch cứu trợ nào đang phát động để lập chuyến xe.", "warning");
        return;
      }

      const targetEvId =
        overrideEventId ||
        (selectedEventId !== "ALL" && events.some((ev) => ev.id === selectedEventId)
          ? selectedEventId
          : candidateList[0].id);

      setCreateEventId(targetEvId);
      setShowCreateModal(true);
      await fetchTripDependencies(targetEvId);
    },
    [events, fetchTripDependencies, selectedEventId, showToast]
  );

  // Auto-open create modal when arriving via /organizer/trips?eventId=...&create=true
  useEffect(() => {
    if (handledQueryRef.current || events.length === 0 || typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const qEventId = params.get("eventId");
    const shouldCreate = params.get("create") === "true";
    if (shouldCreate && qEventId && events.some((ev) => ev.id === qEventId)) {
      queueMicrotask(() => {
        if (handledQueryRef.current) return;
        handledQueryRef.current = true;
        void handleOpenCreateModal(qEventId);
      });
    }
  }, [events, handleOpenCreateModal]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeOrganization || isLoadingDeps) return;
    if (selectedBatchIds.length === 0) {
      showToast(t("organizer.trips.selectReadyBatchesTitle", { count: 0 }), "error");
      return;
    }
    if (distributionPoints.length === 0) {
      showToast(t("organizer.trips.scheduleDestinationsTitle", { count: 0 }), "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const leaderApp = approvedVolunteers.find((v) => v.userId === leaderUserId);
      await tripService.create({
        name: tripName.trim() || "Chuyến xe cứu trợ",
        eventId: createEventId,
        departurePoint,
        scheduledDate,
        batchIds: selectedBatchIds,
        leaderUserId: leaderUserId || user.id,
        leaderApplicationId: leaderApp?.id || approvedVolunteers[0]?.id,
        volunteerApplicationIds: approvedVolunteers.map((v) => v.id),
        distributionPoints: distributionPoints.map((pt) => ({
          name: pt.name,
          address: pt.address,
          plannedHouseholds: pt.plannedHouseholds,
        })),
      }, user);

      showToast(t("common.saveSuccess"), "success");
      setShowCreateModal(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update Trip Status (e.g. PREPARING -> IN_TRANSIT -> COMPLETED)
  const handleUpdateTripStatus = async (tripId: string, nextStatus: TripStatus) => {
    if (!user) return;
    try {
      const updated = await tripService.updateTripStatus(tripId, nextStatus, user);
      updateDisplayedTripStatus(tripId, updated.status);
      showToast(t("common.saveSuccess"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    }
  };

  // Update Point Status
  const handleUpdatePointStatus = async (pointId: string, nextStatus: DistributionPointStatus) => {
    if (!user) return;
    try {
      const updated = await tripService.updatePointStatus(pointId, nextStatus);
      tripDetails.updateData((trip) => {
        if (trip.id !== updated.tripId) return trip;
        const points = trip.points.map((point) => point.id === updated.id ? { ...point, ...updated } : point);
        return { ...trip, points, distributionPoints: points };
      });
      showToast(t("common.saveSuccess"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    }
  };

  // Cancel Trip
  const handleCancelTrip = async (tripId: string) => {
    if (!user) return;
    const reason = prompt(
      t("organizer.trips.promptCancelReason"),
      t("organizer.trips.defaultCancelReason")
    );
    if (reason === null) return;
    try {
      const updated = await tripService.updateTripStatus(tripId, "CANCELLED", user, { cancelReason: reason });
      updateDisplayedTripStatus(tripId, updated.status);
      showToast(t("common.deleteSuccess"), "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    }
  };

  // Submit Distribution Record (Supports multiple batches / item types per point)
  const handleRecordDistributionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !recordingPoint || isSubmitting || !draft.ready) return;
    const { trip, point } = recordingPoint;
    if (addingPhoto) {
      setIsSubmitting(true);
      try {
        const photo = await draft.prepare();
        await transparencyService.uploadEvidence({
          ...photo,
          tripId: trip.id,
          distributionPointId: point.id,
          // A shared photo for several batches belongs to the point as a whole.
          distributionRecordId: point.records.length === 1 ? point.records[0].id : undefined,
        }, user);
        tripPhotos.refresh();
        closeRecording();
        showToast(`Đã bổ sung ảnh tại ${point.name}. Ảnh đang chờ duyệt.`, "success");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Không thể lưu ảnh minh chứng.", "error");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    const selectedItems = trip.batches
      .map((batch) => {
        const entry = batchDistributions[batch.id];
        const remaining =
          batch.remainingQuantity ??
          Math.max(0, batch.totalQuantity - (batch.distributedQuantity || 0));
        return {
          batch,
          selected: Boolean(entry?.selected),
          quantity: Number(entry?.quantity ?? 0),
          remaining,
        };
      })
      .filter((item) => item.selected);

    if (selectedItems.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 lô hàng để phân phát tại điểm này.", "error");
      return;
    }

    for (const item of selectedItems) {
      if (item.quantity <= 0) {
        showToast(
          `Số lượng phát của lô ${item.batch.batchCode} (${item.batch.itemType}) phải lớn hơn 0.`,
          "error"
        );
        return;
      }
      if (item.quantity > item.remaining) {
        showToast(
          `${item.batch.batchCode} (${item.batch.itemType}): ${t("organizer.trips.overBatchLimitWarning")}`,
          "error"
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const { imageUrl, caption, privacyConfirmed } = await draft.prepare();
      await tripService.recordDistributions({
        distributionPointId: point.id,
        items: selectedItems.map((item) => ({
          tripBatchId: item.batch.tripBatchId,
          distributedQuantity: item.quantity,
          notes: distNote,
        })),
        evidence: { imageUrl, caption, privacyConfirmed },
      });
      list.updateData((page) => ({
        ...page,
        items: page.items.map((row) => row.id === trip.id ? { ...row, hasDistributedPoint: true } : row),
      }));
      tripDetails.updateData((current) => {
        if (current.id !== trip.id) return current;
        const points = current.points.map((entry) => entry.id === point.id
          ? { ...entry, status: "DISTRIBUTED" as const }
          : entry);
        return { ...current, points, distributionPoints: points };
      });
      tripDetails.refresh();
      tripPhotos.refresh();
      showToast(`Đã lưu bàn giao tại ${point.name}. Ảnh minh chứng đang chờ duyệt.`, "success");
      closeRecording();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user || (!isOrganizer && user.systemRole !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <Truck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">{t("common.accessDenied")}</h2>
        <p className="text-xs text-slate-500 mt-1 mb-6">
          {t("common.organizerOnly")}
        </p>
        <Link href="/login"
          className="block w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
        >
          {t("auth.demoOrganizer")}
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Truck className="w-7 h-7 text-sky-600" />
            {t("organizer.trips.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t("organizer.trips.subtitle", { org: activeOrganization?.name || "" })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedEventId}
            onChange={(e) => { list.first(); setFilter({ initialEventId, eventId: e.target.value }); }}
            className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
          >
            <option value="ALL">{t("organizer.inventory.filterAllEvents")} ({events.length})</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>

          <button
            onClick={() => handleOpenCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("organizer.trips.scheduleNewTripBtn")}
          </button>
        </div>
      </div>

      <OrganizerLoadError error={eventOptions.error} retry={eventOptions.refresh} label="Không thể tải danh sách chiến dịch" />
      <OrganizerLoadError error={list.error} retry={loadData} />
      {/* Trips List */}
      {isLoading ? (
        <div className="py-16 flex justify-center items-center text-slate-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span className="text-xs">{t("common.loading")}</span>
        </div>
      ) : filteredTrips.length > 0 ? (
        <div className="space-y-6">
          {filteredTrips.map((tItem) => (
            <div
              key={tItem.id}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow space-y-6"
            >
              {/* Trip Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-bold text-xs bg-sky-100 text-sky-900 px-3 py-1 rounded-lg border border-sky-200">
                      {tItem.tripCode}
                    </span>
                    <StatusBadge status={tItem.status} />
                    <span className="text-xs text-slate-500">
                      {t("organizer.trips.scheduledDate")} <strong>{formatDate(tItem.scheduledDate)}</strong>
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{tItem.name}</h3>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-x-4">
                    <span>{t("organizer.trips.departureLabel")} <strong>{tItem.departurePoint}</strong></span>
                    <span>{t("organizer.trips.leaderLabel")} <strong className="text-slate-800">{tItem.leaderName || "TNV"}</strong></span>
                    <span>{t("organizer.trips.volunteersCountLabel", { count: tItem.volunteerCount })}</span>
                  </div>
                </div>

                {/* Main Trip Status Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {tItem.status === "SCHEDULED" && (
                    <button
                      onClick={() => handleUpdateTripStatus(tItem.id, "PREPARING")}
                      className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {t("organizer.trips.startPreparingBtn")}
                    </button>
                  )}

                  {tItem.status === "PREPARING" && (
                    <button
                      onClick={() => handleUpdateTripStatus(tItem.id, "IN_TRANSIT")}
                      className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {t("organizer.trips.startTransitBtn")}
                    </button>
                  )}

                  {tItem.status === "IN_TRANSIT" && (
                    <button
                      onClick={() => handleUpdateTripStatus(tItem.id, "COMPLETED")}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t("organizer.trips.completeTripBtn")}
                    </button>
                  )}

                  {tItem.status !== "COMPLETED" && tItem.status !== "CANCELLED" && !tItem.hasDistributedPoint && (
                    <button
                      onClick={() => handleCancelTrip(tItem.id)}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {t("organizer.trips.cancelTripBtn")}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>{tItem.batchCount} lô hàng · {tItem.pointCount} điểm phát</span>
                  {tItem.hasDistributedPoint && (
                    <Link href={evidenceReviewHref(tItem.eventId, tItem.id)}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline">
                      <Camera className="size-4" /> Xem minh chứng chuyến xe
                    </Link>
                  )}
                </div>
                <button type="button" aria-expanded={selectedTripId === tItem.id}
                  onClick={() => setOpenTripId(selectedTripId === tItem.id ? undefined : tItem.id)}
                  className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 font-semibold text-sky-800">
                  {selectedTripId === tItem.id ? "Thu gọn" : "Xem lô hàng và điểm phát"}
                </button>
              </div>
              {selectedTripId === tItem.id && (
                <OrganizerLoadError error={tripDetails.error} retry={tripDetails.refresh} />
              )}
              {selectedTripId === tItem.id && tripDetails.isLoading && (
                <p role="status" className="text-xs text-slate-600">Đang tải chi tiết chuyến xe...</p>
              )}
              {detail?.id === tItem.id && (
                <>

              {/* Batches Carried */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-purple-600" />
                  {t("organizer.trips.carriedBatchesTitle")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {detail.batches.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs flex items-center gap-3">
                      <div>
                        <div className="font-mono font-bold text-purple-900">{b.batchCode}</div>
                        <div className="text-[11px] text-purple-700">{b.itemType}: {b.totalQuantity} {b.unit}</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              </div>

              <OrganizerLoadError error={tripPhotos.error} retry={tripPhotos.refresh} label="Không tải được ảnh minh chứng" />

              {/* Distribution Points Progression */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-rose-600" />
                  {t("organizer.trips.pointsProgressTitle")}
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {detail.points.map((pt) => (
                    <div key={pt.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-xs sm:text-sm">
                            {pt.order}. {pt.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{pt.address}</div>
                        </div>
                        <StatusBadge status={pt.status} />
                      </div>

                      {pt.records && pt.records.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {pt.records.map((rec) => (
                            <span
                              key={rec.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800"
                            >
                              <Package className="w-3 h-3 text-emerald-600" />
                              {rec.itemType || rec.batchCode}: <strong>{rec.distributedQuantity} {rec.unit}</strong>
                            </span>
                          ))}
                        </div>
                      )}

                      {pt.status === "DISTRIBUTED" && (
                        <div className="space-y-2 border-t border-slate-200/60 pt-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link href={evidenceReviewHref(detail.eventId, detail.id, pt.id)}
                              className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline">
                              <ShieldCheck className="size-4" /> Xem và duyệt minh chứng
                            </Link>
                            <button type="button" onClick={() => setRecordingPoint({ trip: detail, point: pt })}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100">
                              <Camera className="size-3.5" /> Thêm ảnh
                            </button>
                          </div>
                          {tripPhotos.isLoading && <p role="status" className="text-slate-500">Đang tải ảnh…</p>}
                          {tripPhotos.data && !tripPhotos.data.some((photo) => photo.distributionPointId === pt.id) && (
                            <p className="text-slate-500">Chưa có ảnh minh chứng tại điểm này.</p>
                          )}
                          {tripPhotos.data?.filter((photo) => photo.distributionPointId === pt.id).map((photo) => (
                            <button type="button" key={photo.id} onClick={() => setPreviewId(photo.id)}
                              aria-label={`Xem ảnh tại ${pt.name} · ${photo.caption}`}
                              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 text-left hover:border-indigo-300">
                              <span className="block h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                                <EvidenceImage src={photo.imageUrl} alt={photo.caption || pt.name} className="size-full object-cover" />
                              </span>
                              <span className="min-w-0 space-y-1">
                                <StatusBadge status={photo.status} />
                                <span className="block truncate font-medium text-slate-800">{photo.caption || "Ảnh bàn giao"}</span>
                                <span className="block text-[11px] text-slate-500">{formatDateTime(photo.uploadedAt)} · Xem ảnh lớn</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                        <span>{t("organizer.trips.plannedHouseholdsLabel", { count: pt.plannedHouseholds || 50 })}</span>
                        <div className="flex items-center gap-2">
                          {pt.status === "PENDING" && (
                            <button
                              onClick={() => handleUpdatePointStatus(pt.id, "ARRIVED")}
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-[11px] font-semibold transition-colors"
                            >
                              {t("organizer.trips.arrivedAtPointBtn")}
                            </button>
                          )}

                          {(pt.status === "ARRIVED" || pt.status === "PENDING") && (
                            <>
                              <button
                                onClick={() => {
                                  const initialDist: Record<string, { selected: boolean; quantity: number }> = {};
                                  detail.batches.forEach((b) => {
                                    const rem =
                                      b.remainingQuantity ??
                                      Math.max(0, b.totalQuantity - (b.distributedQuantity || 0));
                                    initialDist[b.id] = {
                                      selected: rem > 0,
                                      quantity: rem > 0 ? Math.min(pt.plannedHouseholds || 50, rem) : 0,
                                    };
                                  });
                                  setBatchDistributions(initialDist);
                                  setRecordingPoint({ trip: detail, point: pt });
                                }}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                {t("organizer.trips.distributeAndPhotoBtn")}
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm(t("organizer.trips.confirmSkipPointPrompt", { name: pt.name }))) {
                                    handleUpdatePointStatus(pt.id, "SKIPPED");
                                  }
                                }}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[11px] font-semibold transition-colors"
                              >
                                {t("organizer.trips.skipPointBtn")}
                              </button>
                            </>
                          )}

                          {pt.status === "DISTRIBUTED" && (
                            <span className="text-emerald-700 font-bold flex items-center gap-1 text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t("organizer.trips.pointCompletedBadge")}
                            </span>
                          )}

                          {pt.status === "SKIPPED" && (
                            <span className="text-slate-400 font-semibold flex items-center gap-1 text-[11px]">
                              {t("organizer.trips.pointSkippedBadge")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
                </>
              )}

              {/* Completed Trip Batch Reconciliation Banner */}
              {tItem.status === "COMPLETED" && (
                <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-900">
                        Chuyến xe đã hoàn thành toàn bộ lộ trình trao quà!
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Hãy đối soát số lượng phân phối thực tế của các Lô hàng để tự động cân bằng số lượng trong kho và chốt báo cáo minh bạch.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/organizer/batches"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition shadow-xs whitespace-nowrap"
                  >
                    <span>Đối soát Lô hàng</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : list.error ? null : (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200">
          <Truck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-700">{t("organizer.trips.noTrips")}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {t("organizer.trips.noTripsDesc")}
          </p>
        </div>
      )}
      <OrganizerPagination skip={list.skip} nextSkip={list.data?.nextSkip} previous={list.previous} next={list.next} isLoading={isLoading} />

      {preview && <EvidencePreview photo={preview} onClose={() => setPreviewId(undefined)} />}

      {/* Record Distribution & Upload Evidence Modal */}
      {recordingPoint && (
        <div
          onClick={isSubmitting ? undefined : closeRecording}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">{addingPhoto ? "Bổ sung ảnh minh chứng" : t("organizer.trips.modalRecordTitle")}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{recordingPoint.point.name}</p>
              </div>
              <button
                type="button"
                onClick={isSubmitting ? undefined : closeRecording}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordDistributionSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <fieldset disabled={isSubmitting} className="min-w-0 space-y-4">
              {addingPhoto ? (
                <p className="rounded-xl bg-sky-50 p-3 text-sky-900">Ảnh mới sẽ được gửi để kiểm duyệt. Số lượng đã bàn giao tại điểm này được giữ nguyên.</p>
              ) : (
              <>
              {/* Multi-Batch Selector & Per-Item Quantities */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block font-semibold text-slate-700">
                    Chọn các Lô hàng &amp; số lượng phân phát tại điểm này *
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Đã chọn{" "}
                    {
                      recordingPoint.trip.batches.filter(
                        (b) => batchDistributions[b.id]?.selected
                      ).length
                    }
                    /{recordingPoint.trip.batches.length} lô
                  </span>
                </div>

                {recordingPoint.trip.batches.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    Chuyến xe chưa có lô hàng nào được gán.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recordingPoint.trip.batches.map((b) => {
                      const rem =
                        b.remainingQuantity ??
                        Math.max(0, b.totalQuantity - (b.distributedQuantity || 0));
                      const entry = batchDistributions[b.id] || {
                        selected: false,
                        quantity: 0,
                      };
                      const isOver = entry.selected && entry.quantity > rem;
                      const isInvalid = entry.selected && entry.quantity <= 0;
                      const isDepleted = rem <= 0;

                      return (
                        <div
                          key={b.id}
                          className={`p-3 rounded-xl border transition-all ${
                            isDepleted
                              ? "bg-slate-50 border-slate-200 opacity-60"
                              : entry.selected
                              ? isOver || isInvalid
                                ? "bg-rose-50/50 border-rose-300"
                                : "bg-emerald-50/40 border-emerald-300"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <label
                              className={`flex items-start gap-2.5 flex-1 min-w-0 ${
                                isDepleted ? "cursor-not-allowed" : "cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isDepleted}
                                checked={entry.selected}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setBatchDistributions((prev) => ({
                                    ...prev,
                                    [b.id]: {
                                      selected: checked,
                                      quantity: checked
                                        ? prev[b.id]?.quantity > 0
                                          ? Math.min(prev[b.id].quantity, rem)
                                          : Math.min(recordingPoint.point.plannedHouseholds || 50, rem)
                                        : prev[b.id]?.quantity || 0,
                                    },
                                  }));
                                }}
                                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono font-bold text-slate-900">
                                    {b.batchCode}
                                  </span>
                                  <span className="text-slate-700 font-semibold truncate">
                                    — {b.itemType}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {isDepleted ? (
                                    <span className="text-rose-500 font-semibold">Đã phát hết</span>
                                  ) : (
                                    t("organizer.trips.remainingInBatchLabel", {
                                      rem,
                                      unit: b.unit,
                                    })
                                  )}
                                </div>
                              </div>
                            </label>

                            {entry.selected && !isDepleted && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <input
                                  type="number"
                                  min={1}
                                  max={rem}
                                  required
                                  value={entry.quantity}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setBatchDistributions((prev) => ({
                                      ...prev,
                                      [b.id]: {
                                        selected: true,
                                        quantity: Number.isNaN(val) ? 0 : val,
                                      },
                                    }));
                                  }}
                                  className={`w-20 px-2.5 py-1.5 border rounded-lg text-right font-bold text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                                    isOver || isInvalid
                                      ? "border-rose-400 focus:ring-rose-400"
                                      : "border-slate-300 focus:ring-emerald-500"
                                  }`}
                                />
                                <span className="text-[11px] font-medium text-slate-600 min-w-[42px]">
                                  {b.unit}
                                </span>
                              </div>
                            )}
                          </div>

                          {isOver && (
                            <p className="text-[11px] font-semibold text-rose-600 mt-1.5 pl-6">
                              {t("organizer.trips.overBatchLimitWarning")} (Tối đa: {rem} {b.unit})
                            </p>
                          )}
                          {isInvalid && (
                            <p className="text-[11px] font-semibold text-rose-600 mt-1.5 pl-6">
                              Số lượng phân phát phải lớn hơn 0.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {t("organizer.trips.siteNotesLabel")}
                </label>
                <input
                  type="text"
                  value={distNote}
                  onChange={(e) => setDistNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                />
              </div>

              </>
              )}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-indigo-600" />
                  {t("organizer.trips.evidencePhotoSection")}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-indigo-800 hover:bg-indigo-100 focus-within:ring-2">
                      <UploadCloud className="size-4" /> {draft.file ? "Đổi ảnh" : "Chụp hoặc chọn ảnh"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleEvidenceFileChange} className="sr-only" />
                    </label>
                    {draft.file ? (
                      <button type="button" className="text-rose-700 hover:underline" onClick={() => draft.chooseFile()}>Bỏ ảnh</button>
                    ) : (
                      <input type="url" aria-label="Đường dẫn ảnh" value={draft.url}
                        onChange={(e) => draft.changeUrl(e.target.value)}
                        placeholder="Hoặc dán đường dẫn ảnh https://…"
                        className="min-w-0 flex-1 basis-48 rounded-xl border border-slate-300 px-3 py-2" />
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-600">JPG, PNG hoặc WebP, tối đa 5 MB. Ảnh chỉ hiện trên trang tra cứu sau khi được duyệt công khai.</p>
                  {draft.preview && (
                    <div className="mt-2 space-y-1.5">
                      <EvidenceImage src={draft.preview} alt="Xem trước ảnh minh chứng" className="h-36 w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" />
                      <p className="font-medium text-amber-800">Ảnh xem trước · Chưa lưu vào điểm phát</p>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="evidence-caption" className="block font-semibold text-slate-700 mb-1">{t("organizer.trips.photoCaptionLabel")}</label>
                  <input id="evidence-caption" type="text" required value={draft.caption}
                    onChange={(e) => draft.setCaption(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>

                {/* Mandatory Privacy Checkbox */}
                <div className="p-3 bg-purple-50 rounded-xl border border-purple-200">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={draft.confirmed}
                      onChange={(e) => draft.setConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-purple-300 text-purple-600 focus:ring-purple-500"
                    />
                    <div className="text-[11px] text-purple-900 leading-relaxed">
                      {t("organizer.trips.privacyConsentText")}
                    </div>
                  </label>
                </div>
              </div>
              </fieldset>
              </div>

              <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={isSubmitting ? undefined : closeRecording}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  {t("common.cancel")}
                </button>
                {(() => {
                  const selectedBatches = recordingPoint.trip.batches.filter(
                    (b) => batchDistributions[b.id]?.selected
                  );
                  const hasInvalidQty = selectedBatches.some((b) => {
                    const rem =
                      b.remainingQuantity ??
                      Math.max(0, b.totalQuantity - (b.distributedQuantity || 0));
                    const qty = Number(batchDistributions[b.id]?.quantity ?? 0);
                    return qty <= 0 || qty > rem;
                  });
                  const isDisabled =
                    isSubmitting || !draft.ready || (!addingPhoto && (selectedBatches.length === 0 || hasInvalidQty));
                  return (
                    <button
                      type="submit"
                      disabled={isDisabled}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      {draft.uploading ? "Đang tải ảnh…" : isSubmitting ? "Đang lưu…" : addingPhoto ? "Gửi ảnh để duyệt" : t("organizer.trips.saveAndCompletePointBtn")}
                    </button>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Trip Modal */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">{t("organizer.trips.modalCreateTitle")}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{t("organizer.trips.modalCreateSubtitle")}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                <OrganizerLoadError error={dependenciesError} retry={() => void fetchTripDependencies(createEventId)} />
                {/* Campaign / Event Selector */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Chiến dịch cứu trợ đang phát động *
                  </label>
                  <select
                    required
                    value={createEventId}
                    onChange={(e) => {
                      const nextEvId = e.target.value;
                      setCreateEventId(nextEvId);
                      fetchTripDependencies(nextEvId);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {events
                      .filter((ev) => ev.status === "PUBLISHED" || ev.id === createEventId)
                      .map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title} {ev.status !== "PUBLISHED" ? `(${ev.status})` : ""}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{t("organizer.trips.tripNameLabel")}</label>
                  <input
                    type="text"
                    required
                    value={tripName}
                    onChange={(e) => setTripName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 font-bold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{t("organizer.trips.departurePointLabel")}</label>
                    <input
                      type="text"
                      required
                      value={departurePoint}
                      onChange={(e) => setDeparturePoint(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{t("organizer.trips.scheduledDateLabel")}</label>
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                    />
                  </div>
                </div>

                {/* Ready Batches Selection */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {t("organizer.trips.selectReadyBatchesTitle", { count: readyBatches.length })}
                    </span>
                    {isLoadingDeps && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-sky-600">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Đang tải...
                      </span>
                    )}
                  </div>
                  {readyBatches.length > 0 ? (
                    <div className="space-y-2 max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                      {readyBatches.map((b) => (
                        <label key={b.id} className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 cursor-pointer">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedBatchIds.includes(b.id)}
                              onChange={() => {
                                if (selectedBatchIds.includes(b.id)) {
                                  setSelectedBatchIds(selectedBatchIds.filter(id => id !== b.id));
                                } else {
                                  setSelectedBatchIds([...selectedBatchIds, b.id]);
                                }
                              }}
                              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                            />
                            <div>
                              <span className="font-mono font-bold text-slate-800">{b.batchCode}</span>
                              <span className="text-slate-500 ml-2">({b.itemType})</span>
                            </div>
                          </div>
                          <span className="font-bold text-slate-900">{b.totalQuantity} {b.unit}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-50 rounded-xl text-amber-900 border border-amber-200 text-xs">
                      {t("organizer.trips.noReadyBatchesAlert")}
                    </div>
                  )}
                </div>

                {/* Volunteer Assignment */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <span className="font-semibold text-slate-800">
                    {t("organizer.trips.assignLeaderAndVolunteersTitle", { count: approvedVolunteers.length })}
                  </span>
                  {approvedVolunteers.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                      {approvedVolunteers.map((v) => (
                        <div key={v.id} className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between">
                          <div>
                            <div className="font-bold text-slate-900">{v.user?.name}</div>
                            <div className="text-[10px] text-slate-400">{v.role?.name}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setLeaderUserId(v.userId)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                              leaderUserId === v.userId ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {leaderUserId === v.userId ? t("organizer.trips.leaderBadge") : t("organizer.trips.makeLeaderBtn")}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-500 text-xs italic">
                      {t("organizer.trips.noVolunteersAlert")}
                    </div>
                  )}
                </div>

                {/* Distribution Points */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {t("organizer.trips.scheduleDestinationsTitle", { count: distributionPoints.length })}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDistributionPoints([
                          ...distributionPoints,
                          { name: "", address: "", plannedHouseholds: 50 },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold text-[11px] border border-sky-200 transition cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Thêm điểm dừng
                    </button>
                  </div>
                  <div className="space-y-2">
                    {distributionPoints.map((pt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="font-bold text-slate-400 w-4 text-center">{idx + 1}.</span>
                        <input
                          type="text"
                          required
                          value={pt.name}
                          onChange={(e) => {
                            const updated = [...distributionPoints];
                            updated[idx] = { ...updated[idx], name: e.target.value };
                            setDistributionPoints(updated);
                          }}
                          placeholder={t("organizer.trips.pointNamePlaceholder")}
                          className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-900"
                        />
                        <input
                          type="text"
                          required
                          value={pt.address}
                          onChange={(e) => {
                            const updated = [...distributionPoints];
                            updated[idx] = { ...updated[idx], address: e.target.value };
                            setDistributionPoints(updated);
                          }}
                          placeholder={t("organizer.trips.pointAddressPlaceholder")}
                          className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-900"
                        />
                        {distributionPoints.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDistributionPoints(distributionPoints.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Xóa điểm dừng"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isLoadingDeps || !createEventId || selectedBatchIds.length === 0}
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-semibold shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                  {t("organizer.trips.submitCreateTripBtn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
