"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTripEvidence } from "@/hooks/useTripEvidence";
import { EvidenceImage, EvidencePreview } from "@/components/ui/EvidencePhoto";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { useOrganizerEventOptions, useOrganizerList, useOrganizerQuery } from "@/hooks/useOrganizerQuery";
import { OrganizerLoadError, OrganizerPagination } from "@/components/ui/OrganizerLoadState";
import { organizerService } from "@/services/organizerService";
import { transparencyService, type EnrichedEvidence } from "@/services/transparencyService";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatTransparencyLog, type TimelineTone } from "@/utils/transparencyFormatter";
import { 
  ShieldCheck, Image as ImageIcon, CheckCircle2, 
  Eye, Loader2, History
} from "lucide-react";

const LOG_BADGE_CLASS: Record<TimelineTone, string> = {
  forest: "text-[#1F4D36] bg-[#EDF6F0] border-[#B0D9BD]",
  amber: "text-amber-800 bg-amber-50 border-amber-200",
  sky: "text-sky-800 bg-sky-50 border-sky-200",
  rose: "text-rose-800 bg-rose-50 border-rose-200",
  slate: "text-slate-700 bg-slate-100 border-slate-200",
};

const reviewStatuses = {
  PENDING_REVIEW: "PENDING",
  APPROVED_PUBLIC: "APPROVED",
  REJECTED_PUBLIC: "REJECTED",
} as const;

export default function OrganizerTransparencyPage() {
  const params = useSearchParams();
  const { user, activeOrganization, isLoading } = useAuth();
  if (isLoading) return <p role="status" className="py-12 text-center text-sm">Đang tải minh chứng…</p>;
  return <ReviewWorkspace
    key={`${user?.id}:${activeOrganization?.id}:${params.toString()}`}
    eventId={params.get("eventId") || "ALL"}
    tripId={params.get("tripId") || ""}
    pointId={params.get("pointId") || ""}
    pending={params.get("status") === "PENDING"}
  />;
}

function ReviewWorkspace({ eventId, tripId, pointId, pending }: {
  eventId: string; tripId: string; pointId: string; pending: boolean;
}) {
  const { user, activeOrganization, isOrganizer } = useAuth();
  const { showToast } = useToast();
  const { t, formatDateTime } = useTranslation();

  const [activeTab, setActiveTab] = useState<"EVIDENCE" | "LOGS">("EVIDENCE");
  const [filterStatus, setFilterStatus] = useState<"ALL" | keyof typeof reviewStatuses>(pending ? "PENDING_REVIEW" : "ALL");
  const [previewPhoto, setPreviewPhoto] = useState<EnrichedEvidence | null>(null);
  const [reviewing, setReviewing] = useState<string>();
  const organizationId = isOrganizer || user?.systemRole === "ADMIN" ? activeOrganization?.id : undefined;
  const organizationKey = user?.id && organizationId ? `${user.id}:${organizationId}` : null;
  const [selectedEventId, setSelectedEventId] = useState(eventId);
  const [focusTrip, setFocusTrip] = useState(!!tripId && eventId !== "ALL");

  const eventOptions = useOrganizerEventOptions(user?.id, organizationId);
  const events = eventOptions.data ?? [];
  const campaignNames = new Map(events.map((event) => [event.id, event.title]));
  const allCampaigns = selectedEventId === "ALL";
  const inOrganization = campaignNames.has(selectedEventId);
  const evidenceList = useOrganizerList(
    user?.id,
    organizationId,
    organizerService.evidence,
    selectedEventId,
    filterStatus === "ALL" ? undefined : reviewStatuses[filterStatus],
    !focusTrip && activeTab === "EVIDENCE" && (allCampaigns || inOrganization),
  );
  const tripPhotos = useTripEvidence(
    user?.id, organizationId, selectedEventId,
    focusTrip && inOrganization && activeTab === "EVIDENCE" ? tripId : undefined,
  );
  // Direct links use the authorized trip endpoint. Filtering the first page of
  // campaign photos would hide older deliveries beyond the page boundary.
  const focused = (tripPhotos.data ?? []).filter((photo) => !pointId || photo.distributionPointId === pointId);
  const photos = focusTrip ? tripPhotos : evidenceList;
  const filteredEvidences = focusTrip
    ? focused.filter((photo) => filterStatus === "ALL" || photo.status === filterStatus)
    : evidenceList.data?.items ?? [];
  const counts = focusTrip && tripPhotos.data
    ? focused.reduce<Record<string, number>>((result, photo) => {
        if (photo.reviewStatus) result[photo.reviewStatus] = (result[photo.reviewStatus] ?? 0) + 1;
        return result;
      }, {})
    : evidenceList.data?.counts;
  const changeCampaign = (id: string) => {
    evidenceList.first();
    setSelectedEventId(id);
    setFocusTrip(false);
    setPreviewPhoto(null);
  };

  const loadLogs = useCallback(
    (signal: AbortSignal) => organizerService.getEventLogs(selectedEventId, signal),
    [selectedEventId],
  );
  const logsQuery = useOrganizerQuery(
    organizationKey && inOrganization && activeTab === "LOGS" ? `${organizationKey}:${selectedEventId}` : null,
    loadLogs,
  );
  const logs = logsQuery.data ?? [];

  const handleReviewEvidence = async (evidenceId: string, approvePublic: boolean) => {
    if (!user || reviewing) return;
    setReviewing(evidenceId);
    try {
      await transparencyService.reviewEvidence(
        evidenceId,
        approvePublic,
        user
      );
      showToast(
        approvePublic ? "Đã duyệt công khai ảnh minh chứng." : "Ảnh minh chứng không còn hiển thị công khai.",
        approvePublic ? "success" : "info"
      );
      if (!focusTrip && filteredEvidences.length === 1 && evidenceList.skip && filterStatus !== "ALL") {
        evidenceList.previous();
      } else {
        photos.refresh();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    } finally {
      setReviewing(undefined);
    }
  };

  if (!user || (!isOrganizer && user.systemRole !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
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
            <ShieldCheck className="w-7 h-7 text-indigo-600" />
            {t("organizer.transparency.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t("organizer.transparency.subtitle", { org: activeOrganization?.name || "" })}
          </p>
        </div>

        {/* Tab switch & Event selector */}
        <div className="flex min-w-0 flex-wrap items-center gap-3 sm:max-w-sm">
          <select
            aria-label="Chọn chiến dịch"
            value={selectedEventId}
            onChange={(event) => changeCampaign(event.target.value)}
            aria-busy={eventOptions.isLoading}
            className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả chiến dịch</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            onClick={() => setActiveTab("EVIDENCE")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === "EVIDENCE" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ImageIcon className="w-4 h-4 text-indigo-600" />
            Bằng chứng
          </button>
          <button
            onClick={() => setActiveTab("LOGS")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === "LOGS" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <History className="w-4 h-4 text-emerald-600" />
            Nhật ký
          </button>
          </div>
        </div>
      </div>

      <OrganizerLoadError error={eventOptions.error} retry={eventOptions.refresh} label="Không thể tải danh sách chiến dịch" />
      {!organizationId ? (
        <p role="status" className="text-sm text-slate-600">Vui lòng chọn tổ chức để xem minh chứng.</p>
      ) : !allCampaigns && !inOrganization ? (
        <div role="status" className="text-sm text-slate-600">
          {eventOptions.isLoading ? "Đang tải chiến dịch…" : (
            <>Không tìm thấy chiến dịch trong tổ chức này. <button type="button" onClick={() => changeCampaign("ALL")} className="font-semibold text-indigo-700">Xem tất cả chiến dịch</button></>
          )}
        </div>
      ) : activeTab === "EVIDENCE" ? (
        <div className="space-y-6">
          {focusTrip && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
              <span>Minh chứng chuyến xe <strong>{focused[0]?.trip?.tripCode}</strong>
                {pointId && focused[0]?.distributionPoint?.name && ` · ${focused[0].distributionPoint.name}`}</span>
              <button type="button" onClick={() => changeCampaign(selectedEventId)} className="font-semibold hover:underline">Xem cả chiến dịch</button>
            </div>
          )}
          {/* Status filter tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs">
            {([
              { key: "ALL", label: `${t("organizer.transparency.tabs.all")}` },
              { key: "PENDING_REVIEW", label: `${t("organizer.transparency.tabs.pending")}${counts ? " (" + (counts.PENDING ?? 0) + ")" : ""}` },
              { key: "APPROVED_PUBLIC", label: `${t("organizer.transparency.tabs.approved")}${counts ? " (" + (counts.APPROVED ?? 0) + ")" : ""}` },
              { key: "REJECTED_PUBLIC", label: `${t("organizer.transparency.tabs.rejected")}${counts ? " (" + (counts.REJECTED ?? 0) + ")" : ""}` },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                aria-pressed={filterStatus === tab.key}
                onClick={() => { evidenceList.first(); setFilterStatus(tab.key); }}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  filterStatus === tab.key
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Evidence Grid */}
          <OrganizerLoadError error={photos.error} retry={photos.refresh} />
          {photos.isLoading ? (
            <div className="py-16 flex justify-center items-center text-slate-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              <span className="text-xs">{t("common.loading")}</span>
            </div>
          ) : filteredEvidences.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvidences.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    {/* Thumbnail */}
                    <button
                      type="button"
                      aria-label={`Xem ảnh tại ${ev.distributionPoint?.name || "điểm phát"}`}
                      onClick={() => setPreviewPhoto(ev)}
                      className="block w-full relative aspect-video bg-slate-100 cursor-pointer overflow-hidden group"
                    >
                      <EvidenceImage
                        src={ev.imageUrl}
                        alt={ev.caption || "Ảnh minh chứng"}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1.5">
                        <Eye className="w-4 h-4" />
                        {t("organizer.transparency.viewFullPhoto")}
                      </div>
                    </button>

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={ev.status} />
                        <span className="text-[11px] text-slate-400">{formatDateTime(ev.uploadedAt)}</span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2">{ev.caption || "Ảnh minh chứng bàn giao"}</h4>

                      <div className="space-y-1 text-xs text-slate-500">
                        <div>Chiến dịch <strong className="text-slate-700">{campaignNames.get(ev.eventId) || "Đang cập nhật"}</strong></div>
                        <div>{t("organizer.transparency.pointLabel")} <strong className="text-slate-700">{ev.distributionPoint?.name || "Điểm phát"}</strong></div>
                        <div>{t("organizer.transparency.tripLabel")} <strong className="text-sky-700 font-mono">{ev.trip?.tripCode}</strong></div>
                        <div>{t("organizer.transparency.uploadedByLabel")} <span className="text-slate-800 font-medium">{ev.uploadedByName}</span></div>
                      </div>

                      {!ev.privacyConfirmed && <p className="text-xs text-amber-800">Chưa xác nhận quyền riêng tư. Ảnh không được công khai.</p>}
                      {ev.privacyConfirmed && (
                        <div className="inline-flex items-center gap-1 text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {t("organizer.transparency.privacyCommittedBadge")}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2 [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-50">
                    {ev.status === "PENDING_REVIEW" ? (
                      <>
                        <button
                          disabled={!!reviewing || !ev.privacyConfirmed}
                          onClick={() => handleReviewEvidence(ev.id, true)}
                          className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t("organizer.transparency.approvePublicBtn")}
                        </button>
                        <button
                          disabled={!!reviewing}
                          onClick={() => handleReviewEvidence(ev.id, false)}
                          className="py-1.5 px-3 bg-slate-200 hover:bg-rose-50 text-slate-700 hover:text-rose-700 rounded-xl text-xs font-semibold transition-colors"
                        >
                          {t("organizer.transparency.rejectPublicBtn")}
                        </button>
                      </>
                    ) : ev.status === "APPROVED_PUBLIC" ? (
                      <div className="w-full flex items-center justify-between">
                        <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ev.privacyConfirmed ? t("organizer.transparency.shownOnTrackingBadge") : "Không hiển thị công khai"}
                        </span>
                        <button
                          disabled={!!reviewing}
                          onClick={() => handleReviewEvidence(ev.id, false)}
                          className="text-[11px] text-slate-400 hover:text-rose-600 hover:underline"
                        >
                          {t("organizer.transparency.revokeApprovalBtn")}
                        </button>
                      </div>
                    ) : (
                      <div className="w-full flex items-center justify-between">
                        <span className="text-xs text-slate-400">{t("organizer.transparency.rejectedStatusLabel")}</span>
                        <button
                          disabled={!!reviewing || !ev.privacyConfirmed}
                          onClick={() => handleReviewEvidence(ev.id, true)}
                          className="text-[11px] text-indigo-600 hover:underline font-semibold"
                        >
                          {t("organizer.transparency.reApproveBtn")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : photos.error ? null : (
            <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200">
              <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-700">{t("organizer.transparency.noEvidences")}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {filterStatus === "ALL" ? t("organizer.transparency.noEvidencesDesc") : "Không có ảnh nào khớp với bộ lọc hiện tại."}
              </p>
            </div>
          )}
          {!focusTrip && <OrganizerPagination skip={evidenceList.skip} nextSkip={evidenceList.data?.nextSkip} previous={evidenceList.previous} next={evidenceList.next} isLoading={evidenceList.isLoading} />}
        </div>
      ) : (
        <>
        {allCampaigns && <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Chọn một chiến dịch để xem nhật ký của chiến dịch đó.</p>}
        <OrganizerLoadError error={logsQuery.error} retry={logsQuery.refresh} />
        {logsQuery.isLoading && <p role="status" className="py-8 text-center text-xs text-slate-500">{t("common.loading")}</p>}
        {logsQuery.data && <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">{t("organizer.transparency.tableTime")}</th>
                  <th className="py-3.5 px-4">{t("organizer.transparency.tableActor")}</th>
                  <th className="py-3.5 px-4">{t("organizer.transparency.tableAction")}</th>
                  <th className="py-3.5 px-4">{t("organizer.transparency.tableEntity")}</th>
                  <th className="py-3.5 px-4">{t("organizer.transparency.tableDetails")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {logs.length === 0 && (
                  <tr><td colSpan={5} className="py-8 text-center text-xs text-slate-500">Chưa có nhật ký.</td></tr>
                )}
                {logs.map((l) => {
                  const formatted = formatTransparencyLog(l);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/50">
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                        {formatDateTime(l.timestamp)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{l.actorName}</div>
                        {formatted.actorRoleLabel && (
                          <div className="text-[10px] text-slate-500">{formatted.actorRoleLabel}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center font-semibold px-2.5 py-0.5 rounded-full border ${LOG_BADGE_CLASS[formatted.tone]}`}>
                          {formatted.title}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                        {formatted.entityTypeLabel || l.entityType}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-md">
                        <p className="leading-relaxed">{formatted.description}</p>
                        {formatted.statusLabel && (
                          <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {formatted.statusLabel}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>}
        </>
      )}

      {previewPhoto && <EvidencePreview photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />}
    </div>
  );
}
