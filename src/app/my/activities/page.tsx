"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { volunteerService } from "@/services/volunteerService";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  HandHeart,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  AlertCircle,
  Loader2,
  RotateCcw,
  ArrowRight,
  ExternalLink,
  Users,
} from "lucide-react";

export default function MyActivitiesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate, formatDateTime } = useTranslation();

  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  const userId = user?.id;
  const query = useResourceQuery(
    userId ?? null,
    useCallback(
      (signal: AbortSignal) => volunteerService.getByUser(userId!, undefined, signal),
      [userId],
    ),
  );
  const { data: applications = [], isLoading, error } = query;
  useEffect(() => {
    if (error) showToast(error, "error");
  }, [error, showToast]);

  if (authLoading) {
    return (
      <div role="status" className="py-24 flex flex-col items-center justify-center gap-3 text-[#5F6F66]">
        <Loader2 className="w-6 h-6 animate-spin text-[#1F4D36]" />
        <span className="text-sm font-medium">{t("common.loading")}</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-3xl border border-[#E5E7E0] text-center shadow-[0_8px_24px_-4px_rgba(31,77,54,0.08)] space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#EDF6F0] text-[#1F4D36] flex items-center justify-center mx-auto">
          <HandHeart className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#1C2B24]">{t("common.loginRequired")}</h2>
        <p className="text-sm text-[#5F6F66] leading-relaxed">
          {t("myActivities.mustLoginPrompt")}
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center w-full py-2.5 px-4 bg-[#1F4D36] hover:bg-[#183E2C] text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
        >
          {t("common.goToLogin")}
        </Link>
      </div>
    );
  }

  const filteredApplications = applications.filter((app) => {
    if (filterStatus === "ALL") return true;
    return app.status === filterStatus;
  });

  const statusCounts = {
    ALL: applications.length,
    PENDING: applications.filter((a) => a.status === "PENDING").length,
    APPROVED: applications.filter((a) => a.status === "APPROVED").length,
    REJECTED: applications.filter((a) => a.status === "REJECTED").length,
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#EDF6F0] border border-[#D6ECDC] text-[#1F4D36] flex items-center justify-center shrink-0 mt-0.5">
            <HandHeart className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B24]">
              {t("myActivities.title")}
            </h1>
            <p className="text-sm text-[#5F6F66] mt-0.5">
              {t("myActivities.subtitle")}
            </p>
          </div>
        </div>

        <Link
          href="/events"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F4D36] hover:bg-[#183E2C] text-white text-xs font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <span>{t("myActivities.findMoreEvents")}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7E0] pb-3 overflow-x-auto">
        {[
          { key: "ALL", label: t("myActivities.tabs.all") },
          { key: "PENDING", label: t("myActivities.tabs.pending") },
          { key: "APPROVED", label: t("myActivities.tabs.approved") },
          { key: "REJECTED", label: t("myActivities.tabs.rejected") },
        ].map((tab) => {
          const isActive = filterStatus === tab.key;
          const count = statusCounts[tab.key as keyof typeof statusCounts];
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-[#1F4D36] text-white shadow-xs"
                  : "bg-white text-[#5F6F66] border border-[#E5E7E0] hover:bg-[#EDF6F0]/60 hover:text-[#1C2B24]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 text-[11px] font-bold rounded-full tabular-nums ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-[#F4F1EA] text-[#4A5850]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={query.refresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100/60 font-semibold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t("common.retry")}
          </button>
        </div>
      )}

      {/* Applications List */}
      {isLoading ? (
        <div className="py-20 flex flex-col justify-center items-center text-[#5F6F66] gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#1F4D36]" />
          <span className="text-xs font-medium">{t("common.loading")}</span>
        </div>
      ) : filteredApplications.length > 0 ? (
        <div className="space-y-4">
          {filteredApplications.map((app) => {
            const role = app.role;
            const remaining = role ? Math.max(0, role.requiredQuantity - role.approvedQuantity) : 0;
            const contactEmail = app.user?.email || user.email;
            const contactPhone = app.user?.phone || user.phoneNumber || user.phone;

            return (
              <div
                key={app.id}
                className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] hover:shadow-[0_12px_28px_-8px_rgba(31,77,54,0.12)] hover:border-[#B0D9BD] transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-3 flex-1 min-w-0">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={app.status} />
                    <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F4F1EA] text-[#1C2B24] border border-[#E5E7E0]">
                      <span className="text-[#5F6F66]">{t("myActivities.roleLabel")}</span>
                      <strong className="font-semibold">{app.role?.name || "TNV"}</strong>
                    </span>
                    {role && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5F6F66] bg-[#FAF9F6] px-2.5 py-0.5 rounded-full border border-[#E5E7E0]">
                        <Users className="w-3 h-3 text-[#5F6F66]" />
                        {t("myActivities.quotaLabel", {
                          approved: role.approvedQuantity,
                          required: role.requiredQuantity,
                          remaining,
                        })}
                      </span>
                    )}
                  </div>

                  {/* Campaign Title & Link */}
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#1C2B24] leading-snug">
                      {app.event?.title || "Chiến dịch"}
                    </h3>
                    <div className="text-xs text-[#5F6F66] mt-1 flex flex-wrap items-center gap-1">
                      <span>{t("myActivities.campaignLabel")}</span>
                      <Link
                        href={`/events/${app.eventId}`}
                        className="font-semibold text-[#1F4D36] hover:text-[#276C42] hover:underline transition-colors"
                      >
                        {app.event?.title || "Chiến dịch"}
                      </Link>
                    </div>
                  </div>

                  {/* Contact & Date Meta */}
                  <div className="flex flex-wrap items-center gap-y-1.5 gap-x-5 text-xs text-[#5F6F66]">
                    {contactEmail && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                        <span className="truncate max-w-[240px]">{contactEmail}</span>
                      </span>
                    )}
                    {contactPhone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                        <span>{contactPhone}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                      <span>
                        {t("myActivities.appliedAt")} <strong className="font-medium text-[#1C2B24]">{formatDate(app.createdAt)}</strong>
                      </span>
                    </span>
                  </div>

                  {/* Volunteer Note */}
                  {app.note && (
                    <div className="text-xs bg-[#FAF9F6] px-3.5 py-2.5 rounded-xl border border-[#E5E7E0]/80 text-[#4A5850] leading-relaxed">
                      <strong className="text-[#1C2B24] font-semibold">{t("myActivities.skillsAndNotes")}</strong>{" "}
                      <span>{app.note}</span>
                    </div>
                  )}

                  {/* Attendance Timestamps */}
                  {app.checkedInAt && (
                    <div className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-[#1F4D36] bg-[#EDF6F0] px-3 py-1.5 rounded-xl border border-[#D6ECDC]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t("myActivities.checkedInTime", { time: formatDateTime(app.checkedInAt) })}</span>
                      {app.checkedOutAt && (
                        <>
                          <span className="text-[#81C098]">•</span>
                          <span>{t("myActivities.checkedOutTime", { time: formatDateTime(app.checkedOutAt) })}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Status & Action Column */}
                <div className="pt-4 md:pt-0 border-t md:border-t-0 md:border-l md:pl-6 border-[#E5E7E0] flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-2.5 shrink-0 md:min-w-[210px]">
                  {app.status === "PENDING" ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200/80">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      {t("myActivities.pendingReviewNotice")}
                    </span>
                  ) : app.status === "APPROVED" ? (
                    <div className="flex flex-col items-start md:items-end gap-2 w-full md:w-auto">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D36] bg-[#EDF6F0] px-3.5 py-1.5 rounded-full border border-[#B0D9BD]">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#276C42]" />
                        {t("myActivities.officiallyApprovedBadge")}
                      </span>
                      <Link
                        href={`/events/${app.eventId}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#1F4D36] bg-[#FAF9F6] hover:bg-[#EDF6F0] border border-[#E5E7E0] hover:border-[#B0D9BD] transition-colors"
                      >
                        <span>{t("myActivities.viewEventDetails")}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <span className="inline-flex items-center text-xs font-medium text-[#5F6F66] bg-[#FAF9F6] px-3.5 py-1.5 rounded-full border border-[#E5E7E0]">
                      {t("myActivities.rejectedBadge")}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-[#D6DCD3] space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6 text-[#5F6F66]" />
          </div>
          <h3 className="text-base font-bold text-[#1C2B24]">
            {filterStatus === "ALL"
              ? t("myActivities.noActivitiesTitle")
              : t("myActivities.noActivitiesFiltered")}
          </h3>
          <p className="text-xs text-[#5F6F66] max-w-md mx-auto leading-relaxed">
            {filterStatus === "ALL"
              ? t("myActivities.noActivitiesDesc")
              : t("myActivities.noActivitiesFilteredDesc")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {filterStatus !== "ALL" && (
              <button
                type="button"
                onClick={() => setFilterStatus("ALL")}
                className="px-4 py-2 rounded-xl border border-[#E5E7E0] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#1F4D36] transition-colors cursor-pointer"
              >
                {t("myActivities.showAllTabs")}
              </button>
            )}
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F4D36] hover:bg-[#183E2C] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <span>{t("myActivities.exploreBtn")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
