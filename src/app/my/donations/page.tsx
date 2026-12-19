"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { donationService } from "@/services/donationService";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  Package,
  Check,
  Copy,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  ArrowRight,
  RotateCcw,
} from "lucide-react";

export default function MyDonationsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate } = useTranslation();

  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const userId = user?.id;
  const query = useResourceQuery(
    userId ?? null,
    useCallback(
      (signal: AbortSignal) => donationService.getByUser(userId!, signal),
      [userId],
    ),
  );
  const { data: donations = [], isLoading, error } = query;
  useEffect(() => {
    if (error) showToast(error, "error");
  }, [error, showToast]);

  const handleCopy = (trackingId: string) => {
    navigator.clipboard.writeText(trackingId);
    setCopiedId(trackingId);
    showToast(`${t("common.copied")}: ${trackingId}`, "success");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCancel = async (donationId: string) => {
    if (!user) return;
    if (!confirm(t("myDonations.confirmCancelAlert"))) return;
    setCancellingId(donationId);
    try {
      await donationService.cancelMyDonation(donationId, user);
      showToast(t("myDonations.cancelSuccess"), "success");
      query.refresh();
    } catch (err: any) {
      showToast(err.message || t("common.error"), "error");
    } finally {
      setCancellingId(null);
    }
  };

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
        <div className="w-14 h-14 rounded-2xl bg-[#FFF9ED] border border-[#FFDEA8] text-[#D9740F] flex items-center justify-center mx-auto">
          <Package className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#1C2B24]">{t("common.loginRequired")}</h2>
        <p className="text-sm text-[#5F6F66] leading-relaxed">
          {t("myDonations.mustLoginPrompt")}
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

  const filteredDonations = donations.filter((d) => {
    if (filterStatus === "ALL") return true;
    return d.status === filterStatus;
  });

  const statusCounts = {
    ALL: donations.length,
    PENDING: donations.filter((d) => d.status === "PENDING").length,
    RECEIVED: donations.filter((d) => d.status === "RECEIVED").length,
    IN_BATCH: donations.filter((d) => d.status === "IN_BATCH").length,
    DISTRIBUTED: donations.filter((d) => d.status === "DISTRIBUTED").length,
    CANCELLED: donations.filter((d) => d.status === "CANCELLED").length,
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF9ED] border border-[#FFDEA8] text-[#D9740F] flex items-center justify-center shrink-0 mt-0.5">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B24]">
              {t("myDonations.title")}
            </h1>
            <p className="text-sm text-[#5F6F66] mt-0.5">
              {t("myDonations.subtitle")}
            </p>
          </div>
        </div>

        <Link
          href="/events"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F4D36] hover:bg-[#183E2C] text-white text-xs font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <span>{t("myDonations.donateMore")}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7E0] pb-3 overflow-x-auto">
        {[
          { key: "ALL", label: t("myDonations.tabs.all") },
          { key: "PENDING", label: t("myDonations.tabs.pledged") },
          { key: "RECEIVED", label: t("myDonations.tabs.received") },
          { key: "IN_BATCH", label: t("myDonations.tabs.inBatch") },
          { key: "DISTRIBUTED", label: t("myDonations.tabs.distributed") },
          { key: "CANCELLED", label: t("myDonations.tabs.cancelled") },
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

      {/* Donations List */}
      {isLoading ? (
        <div className="py-20 flex flex-col justify-center items-center text-[#5F6F66] gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#1F4D36]" />
          <span className="text-xs font-medium">{t("common.loading")}</span>
        </div>
      ) : filteredDonations.length > 0 ? (
        <div className="space-y-4">
          {filteredDonations.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] hover:shadow-[0_12px_28px_-8px_rgba(31,77,54,0.12)] hover:border-[#B0D9BD] transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-3 flex-1 min-w-0">
                {/* Tracking Code & Status */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FAF9F6] border border-[#E5E7E0] text-[#1C2B24] text-xs font-mono font-bold">
                    <span>{d.trackingId}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(d.trackingId)}
                      className="text-[#5F6F66] hover:text-[#1F4D36] transition-colors cursor-pointer"
                      title={t("myDonations.copyTrackingCode")}
                      aria-label={t("myDonations.copyTrackingCode")}
                    >
                      {copiedId === d.trackingId ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#276C42]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <StatusBadge status={d.status} />
                </div>

                {/* Item Title & Campaign */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1C2B24] leading-snug">
                    {d.quantity} {d.unit} {d.itemType}
                  </h3>
                  <div className="text-xs text-[#5F6F66] mt-1 flex flex-wrap items-center gap-1">
                    <span>{t("myDonations.campaignLabel")}</span>
                    <Link
                      href={`/events/${d.eventId}`}
                      className="font-semibold text-[#1F4D36] hover:text-[#276C42] hover:underline transition-colors"
                    >
                      {d.event?.title || "Chiến dịch"}
                    </Link>
                  </div>
                </div>

                {/* Timestamps */}
                <div className="flex flex-wrap items-center gap-y-1.5 gap-x-5 text-xs text-[#5F6F66]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                    <span>
                      {t("myDonations.registeredAt")}{" "}
                      <strong className="font-medium text-[#1C2B24]">{formatDate(d.createdAt)}</strong>
                    </span>
                  </span>
                  {d.receivedAt && (
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#276C42] shrink-0" />
                      <span>
                        {t("myDonations.receivedAt")}{" "}
                        <strong className="font-medium text-[#1C2B24]">{formatDate(d.receivedAt)}</strong>
                      </span>
                    </span>
                  )}
                </div>

                {/* Donor Note */}
                {d.note && (
                  <div className="text-xs bg-[#FAF9F6] px-3.5 py-2.5 rounded-xl border border-[#E5E7E0]/80 text-[#4A5850] leading-relaxed">
                    <strong className="text-[#1C2B24] font-semibold">{t("myDonations.donorNote")}</strong>{" "}
                    <span>{d.note}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons & Status */}
              <div className="pt-4 md:pt-0 border-t md:border-t-0 md:border-l md:pl-6 border-[#E5E7E0] flex flex-wrap md:flex-col items-center md:items-end justify-between md:justify-center gap-2.5 shrink-0 md:min-w-[200px]">
                <Link
                  href={`/track/${d.trackingId}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EDF6F0] hover:bg-[#D6ECDC] text-[#1F4D36] border border-[#B0D9BD] text-xs font-semibold transition-colors"
                >
                  <span>{t("myDonations.trackJourneyBtn")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                {d.status === "PENDING" && (
                  <button
                    type="button"
                    onClick={() => handleCancel(d.id)}
                    disabled={cancellingId === d.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {cancellingId === d.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {t("myDonations.cancelPledgeBtn")}
                  </button>
                )}

                {d.status === "RECEIVED" && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D36] bg-[#EDF6F0] px-3 py-1 rounded-full border border-[#B0D9BD]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#276C42]" />
                    {t("myDonations.receivedBadge")}
                  </span>
                )}

                {d.status === "IN_BATCH" && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                    <Package className="w-3.5 h-3.5 shrink-0" />
                    {t("myDonations.inBatchBadge")}
                  </span>
                )}

                {d.status === "DISTRIBUTED" && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D36] bg-[#EDF6F0] px-3 py-1 rounded-full border border-[#B0D9BD]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#276C42]" />
                    {t("myDonations.distributedBadge")}
                  </span>
                )}

                {d.status === "CANCELLED" && (
                  <span className="inline-flex items-center text-xs font-medium text-[#5F6F66] bg-[#FAF9F6] px-3 py-1 rounded-full border border-[#E5E7E0]">
                    {t("myDonations.cancelledBadge")}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-[#D6DCD3] space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6 text-[#5F6F66]" />
          </div>
          <h3 className="text-base font-bold text-[#1C2B24]">
            {filterStatus === "ALL"
              ? t("myDonations.noDonationsTitle")
              : t("myDonations.noDonationsFiltered")}
          </h3>
          <p className="text-xs text-[#5F6F66] max-w-md mx-auto leading-relaxed">
            {filterStatus === "ALL"
              ? t("myDonations.noDonationsDesc")
              : t("myDonations.noDonationsFilteredDesc")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {filterStatus !== "ALL" && (
              <button
                type="button"
                onClick={() => setFilterStatus("ALL")}
                className="px-4 py-2 rounded-xl border border-[#E5E7E0] bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#1F4D36] transition-colors cursor-pointer"
              >
                {t("myDonations.showAllTabs")}
              </button>
            )}
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F4D36] hover:bg-[#183E2C] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <span>{t("myDonations.viewCampaigns")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
