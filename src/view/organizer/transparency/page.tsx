"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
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
  XCircle, Clock, Eye, AlertCircle, Loader2, Filter, History 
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
  const { user, activeOrganization, isOrganizer } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate, formatDateTime } = useTranslation();

  const [activeTab, setActiveTab] = useState<"EVIDENCE" | "LOGS">("EVIDENCE");
  const [filterStatus, setFilterStatus] = useState<"ALL" | keyof typeof reviewStatuses>("ALL");
  const [previewPhoto, setPreviewPhoto] = useState<EnrichedEvidence | null>(null);
  const organizationId = activeOrganization?.id;
  const organizationKey = user?.id && organizationId ? `${user.id}:${organizationId}` : null;
  const [selection, setSelection] = useState({ organizationKey: null as string | null, eventId: "" });
  const selectedEventId = selection.organizationKey === organizationKey ? selection.eventId : "";

  const eventOptions = useOrganizerEventOptions(user?.id, organizationId);
  const events = eventOptions.data ?? [];
  const evidenceList = useOrganizerList(
    user?.id,
    organizationId,
    organizerService.evidence,
    selectedEventId,
    filterStatus === "ALL" ? undefined : reviewStatuses[filterStatus],
    !!selectedEventId && activeTab === "EVIDENCE",
  );
  const filteredEvidences = evidenceList.data?.items ?? [];
  const counts = evidenceList.data?.counts;

  const loadLogs = useCallback(
    (signal: AbortSignal) => organizerService.getEventLogs(selectedEventId, signal),
    [selectedEventId],
  );
  const logsQuery = useOrganizerQuery(
    organizationKey && selectedEventId && activeTab === "LOGS" ? `${organizationKey}:${selectedEventId}` : null,
    loadLogs,
  );
  const logs = logsQuery.data ?? [];

  const handleReviewEvidence = async (evidenceId: string, approvePublic: boolean) => {
    if (!user) return;
    try {
      await transparencyService.reviewEvidence(
        evidenceId,
        approvePublic,
        user
      );
      showToast(
        approvePublic ? t("common.saveSuccess") : t("common.updateSuccess"),
        approvePublic ? "success" : "info"
      );
      evidenceList.refresh();
    } catch (err: any) {
      showToast(err.message || t("common.networkError"), "error");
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
        <button
          onClick={() => { window.location.href = "/login"; }}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
        >
          {t("auth.demoOrganizer")}
        </button>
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
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Chọn chiến dịch"
            value={selectedEventId}
            onChange={(event) => {
              evidenceList.first();
              setSelection({ organizationKey, eventId: event.target.value });
              setPreviewPhoto(null);
            }}
            aria-busy={eventOptions.isLoading}
            className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Chọn chiến dịch</option>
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
      {selectedEventId && (activeTab === "EVIDENCE" ? (
        <div className="space-y-6">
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
          <OrganizerLoadError error={evidenceList.error} retry={evidenceList.refresh} />
          {evidenceList.isLoading ? (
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
                    <div 
                      onClick={() => setPreviewPhoto(ev)}
                      className="relative aspect-video bg-slate-100 cursor-pointer overflow-hidden group"
                    >
                      <img
                        loading="lazy"
                        decoding="async"
                        src={ev.imageUrl}
                        alt={ev.caption}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1.5">
                        <Eye className="w-4 h-4" />
                        {t("organizer.transparency.viewFullPhoto")}
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={ev.status} />
                        <span className="text-[11px] text-slate-400">{formatDate(ev.uploadedAt)}</span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2">{ev.caption}</h4>

                      <div className="space-y-1 text-xs text-slate-500">
                        <div>{t("organizer.transparency.pointLabel")} <strong className="text-slate-700">{ev.distributionPoint?.name || "Điểm phát"}</strong></div>
                        <div>{t("organizer.transparency.tripLabel")} <strong className="text-sky-700 font-mono">{ev.trip?.tripCode}</strong></div>
                        <div>{t("organizer.transparency.uploadedByLabel")} <span className="text-slate-800 font-medium">{ev.uploadedByName}</span></div>
                      </div>

                      {ev.privacyConfirmed && (
                        <div className="inline-flex items-center gap-1 text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {t("organizer.transparency.privacyCommittedBadge")}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                    {ev.status === "PENDING_REVIEW" ? (
                      <>
                        <button
                          onClick={() => handleReviewEvidence(ev.id, true)}
                          className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t("organizer.transparency.approvePublicBtn")}
                        </button>
                        <button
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
                          {t("organizer.transparency.shownOnTrackingBadge")}
                        </span>
                        <button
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
          ) : evidenceList.error ? null : (
            <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200">
              <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-700">{t("organizer.transparency.noEvidences")}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {t("organizer.transparency.noEvidencesDesc")}
              </p>
            </div>
          )}
          <OrganizerPagination skip={evidenceList.skip} nextSkip={evidenceList.data?.nextSkip} previous={evidenceList.previous} next={evidenceList.next} isLoading={evidenceList.isLoading} />
        </div>
      ) : (
        <>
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
      ))}

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl animate-scaleUp">
            <div className="relative aspect-video bg-black">
              <img
                src={previewPhoto.imageUrl}
                alt={previewPhoto.caption}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-4 sm:p-6 bg-white flex items-start justify-between gap-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">{previewPhoto.caption}</h4>
                <p className="text-xs text-slate-500 mt-1">
                  {formatDateTime(previewPhoto.uploadedAt)} • {previewPhoto.uploadedByName}
                </p>
              </div>
              <button
                onClick={() => setPreviewPhoto(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-700"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
