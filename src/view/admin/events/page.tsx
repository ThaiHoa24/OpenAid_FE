"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { useAdminList } from "@/hooks/useAdminList";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { ListLoadError, ListPagination } from "@/components/ui/ListLoadState";
import { adminService } from "@/services/adminService";
import { dashboardService } from "@/services/dashboardService";
import type { EventStatus } from "@/types";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  Calendar,
  Search,
  CheckCircle2,
  Ban,
  MapPin,
  Users,
  Package,
  ArrowUpRight,
  Loader2,
  AlertCircle,
  Download,
  FileSpreadsheet,
  X,
  Building2,
  UserCheck,
  Phone,
  Mail,
  Clock,
  AlertTriangle,
  ShieldCheck,
  XCircle,
} from "lucide-react";

type ConfirmAction = {
  type: "APPROVE" | "REJECT";
  event: { id: string; title: string };
} | null;

export default function AdminEventsPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate } = useTranslation();

  const adminId = isAdmin ? user?.id : undefined;
  const list = useAdminList(adminId, adminService.getEventsPage);
  const { search, setSearch, status: filterStatus, setStatus: setFilterStatus, isLoading } = list;
  const events = list.data?.items ?? [];
  const counts = list.data?.counts;
  const countLabel = (status: string) => counts ? counts[status] ?? 0 : "—";
  const formatCategory = (category: string | null) => {
    const value = category || "disaster_relief";
    const key = `categories.${value}`;
    const label = t(key);
    return label === key ? value : label;
  };

  // Detail modal & confirmation dialog state
  const [selection, setSelection] = useState<{ id: string; revision: number } | null>(null);
  const detailRevision = useRef(0);
  const selectedEventId = selection?.id;
  const openEventDetail = (id: string) => {
    setSelection({ id, revision: ++detailRevision.current });
  };
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const loadDetail = useCallback(
    (signal: AbortSignal) => adminService.getEventDetail(selectedEventId!, signal),
    [selectedEventId],
  );
  const detail = useResourceQuery(
    adminId && selection ? `${adminId}:${selection.id}:${selection.revision}` : null,
    loadDetail,
  );
  const selectedEvent = detail.data;

  useEffect(() => {
    if (!selectedEventId && !confirmAction) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedEventId, confirmAction]);

  const handleStatusChange = async (
    eventId: string,
    newStatus: EventStatus | "SUSPENDED",
    reason?: string
  ) => {
    if (!user) return;
    setIsSubmittingAction(true);
    try {
      await adminService.moderateEventStatus(eventId, newStatus, reason);
      if (newStatus === "PUBLISHED") {
        showToast("Đã phê duyệt và công khai chiến dịch thành công!", "success");
      } else if (newStatus === "REJECTED") {
        showToast("Đã từ chối chiến dịch và gửi lý do cho Ban Tổ Chức.", "info");
      } else {
        showToast(t("common.saveSuccess"), "success");
      }
      setConfirmAction((current) => current?.event.id === eventId ? null : current);
      setSelection((current) => current?.id === eventId ? null : current);
      setRejectionReason("");
      list.refresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t("common.networkError"), "error");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!confirmAction) return;
    if (confirmAction.type === "APPROVE") {
      await handleStatusChange(confirmAction.event.id, "PUBLISHED");
    } else if (confirmAction.type === "REJECT") {
      if (!rejectionReason.trim()) {
        showToast("Vui lòng nhập lý do từ chối chiến dịch.", "error");
        return;
      }
      await handleStatusChange(
        confirmAction.event.id,
        "REJECTED",
        rejectionReason.trim()
      );
    }
  };

  const handleExportReport = async (
    eventId: string,
    format: "csv" | "excel" | "pdf"
  ) => {
    try {
      await dashboardService.exportEventReport(eventId, format);
      showToast("Đã xuất báo cáo tổng kết nghiệm thu thành công!", "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Không thể xuất báo cáo nghiệm thu", "error");
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">
          {t("admin.dashboard.accessDenied")}
        </h2>
        <p className="text-xs text-slate-500 mt-1 mb-6">
          {t("admin.dashboard.accessDeniedDesc")}
        </p>
        <button
          onClick={() => { window.location.href = "/login"; }}
          className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          {t("admin.dashboard.loginAsAdminBtn")}
        </button>
      </div>
    );
  }

  const pendingCount = counts?.PENDING_APPROVAL ?? 0;

  return (
    <div className="w-full space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Calendar className="w-7 h-7 text-emerald-600" />
            {t("admin.events.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t("admin.events.subtitle")}
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.events.searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs">
        {[
          { key: "ALL", label: `${t("admin.events.tabs.all")} (${countLabel("ALL")})` },
          {
            key: "PENDING_APPROVAL",
            label: `Đang chờ duyệt (${countLabel("PENDING_APPROVAL")})`,
            highlight: pendingCount > 0,
          },
          {
            key: "PUBLISHED",
            label: `${t("admin.events.tabs.published")} (${countLabel("PUBLISHED")})`,
          },
          {
            key: "DRAFT",
            label: `${t("admin.events.tabs.draft")} (${countLabel("DRAFT")})`,
          },
          {
            key: "REJECTED",
            label: `Bị từ chối (${countLabel("REJECTED")})`,
          },
          {
            key: "CLOSED",
            label: `${t("admin.events.tabs.closed")} (${countLabel("CLOSED")})`,
          },
          {
            key: "CANCELLED",
            label: `${t("admin.events.tabs.cancelled")} (${countLabel("CANCELLED")})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              filterStatus === tab.key
                ? tab.key === "PENDING_APPROVAL"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "bg-emerald-600 text-white shadow-sm"
                : tab.highlight
                  ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.highlight && filterStatus !== tab.key && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            )}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Events List */}
      <ListLoadError error={list.error} retry={list.refresh} />
      {isLoading ? (
        <div className="py-16 flex justify-center items-center text-slate-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span className="text-xs">{t("common.loading")}</span>
        </div>
      ) : events.length > 0 ? (
        <div className="grid grid-cols-1 gap-4">
          {events.map((ev) => (
            <div
              key={ev.id}
              role="button"
              tabIndex={0}
              onClick={() => openEventDetail(ev.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openEventDetail(ev.id);
                }
              }}
              className={`group bg-white rounded-3xl p-6 border shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-6 ${
                ev.status === "PENDING_APPROVAL"
                  ? "border-amber-300/90 ring-1 ring-amber-100 hover:border-amber-400"
                  : "border-slate-200/80 hover:border-emerald-300"
              }`}
            >
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={ev.status} />
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {formatCategory(ev.category)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {t("admin.events.areaLabel", { area: ev.location })}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {ev.title}
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t("admin.events.organizationLabel", {
                      name: ev.organization?.name || "Tổ chức từ thiện",
                    })}
                    {ev.createdBy?.fullName && (
                      <span className="ml-2 text-slate-400">
                        • Người phát động:{" "}
                        <strong className="text-slate-600">
                          {ev.createdBy.fullName}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-y-1 gap-x-5 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {ev.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatDate(ev.startDate)} - {formatDate(ev.endDate ?? ev.startDate)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {t("admin.events.volunteersCount", {
                      approved: ev.totalApprovedVolunteers,
                      required: ev.totalRequiredVolunteers,
                    })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-slate-400" />
                    {t("admin.events.donationsCount", {
                      count: ev.donationsCount,
                    })}
                  </span>
                </div>

                {ev.status === "REJECTED" && ev.rejectionReason && (
                  <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Lý do từ chối: {ev.rejectionReason}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                className="md:border-l md:pl-6 border-slate-100 flex flex-wrap md:flex-col items-center md:items-end justify-center gap-2 shrink-0 cursor-default"
              >
                {ev.status === "PENDING_APPROVAL" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({ type: "APPROVE", event: ev })
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Chấp thuận</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectionReason("");
                        setConfirmAction({ type: "REJECT", event: ev });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Từ chối</span>
                    </button>
                  </div>
                )}

                {(ev.status === "PUBLISHED" || ev.status === "CLOSED") && (
                  <Link
                    href={`/events/${ev.id}`}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1"
                  >
                    {t("admin.events.viewPublicBtn")}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}

                {ev.status === "PUBLISHED" && (
                  <>
                    <button
                      onClick={() =>
                        handleStatusChange(
                          ev.id,
                          "SUSPENDED",
                          "Admin tạm đình chỉ sự kiện để kiểm tra minh bạch"
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {t("admin.events.pauseCampaignBtn")}
                    </button>
                    <button
                      onClick={() =>
                        handleStatusChange(
                          ev.id,
                          "CANCELLED",
                          "Admin cưỡng chế hủy sự kiện do vi phạm quy chuẩn"
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Hủy cưỡng chế
                    </button>
                  </>
                )}

                {ev.status === "CLOSED" && (
                  <button
                    onClick={() => handleStatusChange(ev.id, "PUBLISHED")}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t("admin.events.reopenCampaignBtn")}
                  </button>
                )}

                {ev.status !== "PENDING_APPROVAL" && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      onClick={() => handleExportReport(ev.id, "csv")}
                      className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      title="Xuất báo cáo nghiệm thu CSV"
                    >
                      <Download className="w-3 h-3" />
                      CSV
                    </button>
                    <button
                      onClick={() => handleExportReport(ev.id, "excel")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      title="Xuất báo cáo nghiệm thu Excel"
                    >
                      <FileSpreadsheet className="w-3 h-3" />
                      Excel
                    </button>
                    <button
                      onClick={() => handleExportReport(ev.id, "pdf")}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      title="In / Lưu PDF báo cáo nghiệm thu"
                    >
                      PDF
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : !list.error ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200">
          <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-700">
            {t("admin.events.noEventsFound")}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {t("admin.events.noEventsDesc")}
          </p>
        </div>
      ) : null}
      <ListPagination {...list.pagination} />

      {/* Campaign Detail & Review Modal */}
      {selectedEventId && !selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết chiến dịch"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelection(null)}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Chi tiết chiến dịch</h2>
              <button type="button" aria-label="Đóng" onClick={() => setSelection(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            {detail.isLoading && (
              <div role="status" className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t("common.loading")}
              </div>
            )}
            <ListLoadError error={detail.error} retry={detail.refresh} />
          </div>
        </div>
      )}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết chiến dịch"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
          onClick={() => setSelection(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-100 px-6 sm:px-8 pt-6 pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={selectedEvent.status} />
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {formatCategory(selectedEvent.category)}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedEvent.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Hồ sơ chi tiết chiến dịch cứu trợ để Quản trị viên thẩm định trước khi công khai
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setSelection(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-5 space-y-6 text-xs">
              {/* Basic Info */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  1. Thông tin cơ bản chiến dịch
                </h3>
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1">
                      Mô tả chi tiết
                    </div>
                    <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                      {selectedEvent.description || "Không có mô tả"}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70">
                    <div>
                      <span className="text-slate-500">Địa điểm cứu trợ:</span>
                      <div className="font-semibold text-slate-900 mt-0.5 flex items-start gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{selectedEvent.location}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Thời gian diễn ra:</span>
                      <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          {formatDate(selectedEvent.startDate)} –{" "}
                          {formatDate(selectedEvent.endDate)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Organization & Initiator Info */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  2. Tổ chức & Người phát động
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                        Tổ chức chủ quản
                      </span>
                      {selectedEvent.organization?.status && (
                        <StatusBadge status={selectedEvent.organization.status} />
                      )}
                    </div>
                    <div className="font-bold text-slate-900 text-sm">
                      {selectedEvent.organization?.name || "—"}
                    </div>
                    {selectedEvent.organization?.code && (
                      <div className="text-slate-600">
                        Mã tổ chức:{" "}
                        <span className="font-mono font-semibold">
                          {selectedEvent.organization.code}
                        </span>
                      </div>
                    )}
                    {selectedEvent.organization?.email && (
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{selectedEvent.organization.email}</span>
                      </div>
                    )}
                    {selectedEvent.organization?.phoneNumber && (
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{selectedEvent.organization.phoneNumber}</span>
                      </div>
                    )}
                    {selectedEvent.organization?.address && (
                      <div className="flex items-start gap-1.5 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{selectedEvent.organization.address}</span>
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Người phát động & Liên hệ hiện trường
                    </div>
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span>
                        {selectedEvent.createdBy?.fullName ||
                          selectedEvent.contactName ||
                          "—"}
                      </span>
                    </div>
                    {selectedEvent.createdBy?.email && (
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{selectedEvent.createdBy.email}</span>
                      </div>
                    )}
                    <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
                      <div className="text-slate-600">
                        Đầu mối liên hệ:{" "}
                        <strong className="text-slate-900">
                          {selectedEvent.contactName ||
                            selectedEvent.contactPerson ||
                            "—"}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {selectedEvent.contactPhone ||
                            selectedEvent.createdBy?.phoneNumber ||
                            "Chưa cập nhật"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Donation Needs */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-600" />
                  3. Nhu cầu hiện vật kêu gọi ({selectedEvent.donationNeeds.length})
                </h3>
                {selectedEvent.donationNeeds.length > 0 ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Mặt hàng</th>
                          <th className="py-2.5 px-4 font-semibold">Số lượng mục tiêu</th>
                          <th className="py-2.5 px-4 font-semibold">Đơn vị</th>
                          <th className="py-2.5 px-4 font-semibold">Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedEvent.donationNeeds.map((need) => (
                          <tr key={need.id} className="bg-white">
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {need.itemType}
                            </td>
                            <td className="py-2.5 px-4 font-bold text-emerald-700">
                              {Number(need.targetQuantity).toLocaleString("vi-VN")}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {need.unit}
                            </td>
                            <td className="py-2.5 px-4 text-slate-500">
                              {need.notes || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">
                    Chiến dịch chưa khai báo nhu cầu hiện vật.
                  </p>
                )}
              </section>

              {/* Volunteer Roles */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-teal-600" />
                  4. Vị trí tuyển Tình nguyện viên ({selectedEvent.volunteerRoles.length})
                </h3>
                {selectedEvent.volunteerRoles.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedEvent.volunteerRoles.map((role) => (
                      <div
                        key={role.id}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {role.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 font-semibold text-[11px]">
                            Cần {role.requiredQuantity} TNV
                          </span>
                        </div>
                        {role.description && (
                          <p className="text-slate-600">{role.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">
                    Chiến dịch chưa khai báo vị trí tình nguyện viên.
                  </p>
                )}
              </section>

              {/* Previous rejection note if any */}
              {selectedEvent.rejectionReason && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <div className="font-bold">Lý do từ chối / kiểm duyệt gần nhất:</div>
                    <p className="mt-0.5">{selectedEvent.rejectionReason}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 sm:px-8 py-4 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold transition cursor-pointer"
              >
                Đóng
              </button>

              {selectedEvent.status === "PENDING_APPROVAL" && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectionReason("");
                      setConfirmAction({ type: "REJECT", event: selectedEvent });
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Từ chối chiến dịch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({ type: "APPROVE", event: selectedEvent })
                    }
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Chấp thuận & Công khai</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Warning Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSubmittingAction && setConfirmAction(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-2xl shrink-0 ${
                  confirmAction.type === "APPROVE"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {confirmAction.type === "APPROVE" ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <AlertTriangle className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  {confirmAction.type === "APPROVE"
                    ? "Xác nhận công khai chiến dịch?"
                    : "Xác nhận từ chối chiến dịch?"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {confirmAction.type === "APPROVE" ? (
                    <>
                      Chiến dịch{" "}
                      <strong className="text-slate-900">
                        &ldquo;{confirmAction.event.title}&rdquo;
                      </strong>{" "}
                      sẽ được <strong>công khai (PUBLISHED)</strong> ngay lập tức
                      trên toàn nền tảng. Người dùng có thể quyên góp, đăng ký
                      tình nguyện viên và Ban Tổ Chức sẽ được mở khóa toàn bộ
                      chức năng điều phối.
                    </>
                  ) : (
                    <>
                      Chiến dịch{" "}
                      <strong className="text-slate-900">
                        &ldquo;{confirmAction.event.title}&rdquo;
                      </strong>{" "}
                      sẽ chuyển sang trạng thái <strong>Bị từ chối (REJECTED)</strong>{" "}
                      và không được công khai. Vui lòng ghi rõ lý do để Ban Tổ
                      Chức chỉnh sửa.
                    </>
                  )}
                </p>
              </div>
            </div>

            {confirmAction.type === "REJECT" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Lý do từ chối <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ví dụ: Thông tin địa điểm cứu trợ chưa rõ ràng, thiếu thông tin liên hệ hiện trường..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={handleConfirmSubmit}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  confirmAction.type === "APPROVE"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {isSubmittingAction && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>
                  {confirmAction.type === "APPROVE"
                    ? "Xác nhận Công khai"
                    : "Xác nhận Từ chối"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
