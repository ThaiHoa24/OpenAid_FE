"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  HeartHandshake,
  MapPin,
  Users,
} from "lucide-react";
import type { CampaignRecommendation } from "@/types/chatbot";
import { getCategoryLabel } from "@/lib/constants";

interface CampaignRecommendationCardProps {
  campaign: CampaignRecommendation;
  index?: number;
}

export function CampaignRecommendationCard({
  campaign,
  index,
}: CampaignRecommendationCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const bannerStyle = {
    forest: "from-forest-700 via-forest-600 to-forest-500",
    amber: "from-forest-800 via-forest-700 to-amber-600",
    mint: "from-forest-600 via-forest-400 to-mint-200",
  }[campaign.accentVariant ?? "forest"];

  const statusStyle =
    campaign.status === "Cần hỗ trợ gấp"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : campaign.status === "Đang diễn ra"
      ? "bg-mint-50 text-forest-700 border-mint-200"
      : "bg-brand-cream text-brand-muted border-brand-border";

  const showImage = Boolean(campaign.imageUrl && !imgFailed);
  const openRoles = (campaign.volunteerRoles ?? []).filter(
    (r) => r.remainingSlots > 0
  );
  const totalOpenSlots = openRoles.reduce(
    (sum, r) => sum + r.remainingSlots,
    0
  );
  const applyHref = campaign.volunteerHref || `/volunteer/apply/${campaign.id}`;

  return (
    <article className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-white border border-brand-border shadow-subtle hover:shadow-card hover:border-forest-300 transition-all duration-200">
      {/* Left Campaign Image Thumbnail (Option A) */}
      <div
        className={`relative w-full sm:w-40 md:w-44 h-36 sm:h-auto shrink-0 overflow-hidden bg-gradient-to-br ${bannerStyle}`}
      >
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={campaign.imageUrl}
            alt={campaign.title}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            aria-hidden="true"
          >
            <HeartHandshake className="w-12 h-12 text-white/80" />
          </div>
        )}

        {/* Dark subtle scrim for readability */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/25 pointer-events-none"
          aria-hidden="true"
        />

        {/* Top badges on thumbnail */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
          {typeof index === "number" && (
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-forest-950/75 text-white backdrop-blur-xs">
              #{index}
            </span>
          )}
          {campaign.isSampleData && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-forest-950/60 text-white/95 backdrop-blur-xs">
              Dữ liệu minh họa
            </span>
          )}
        </div>

        {/* Bottom category badge */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/92 text-forest-800 shadow-xs max-w-full truncate">
            {getCategoryLabel(campaign.category)}
          </span>
        </div>
      </div>

      {/* Right Content Block */}
      <div className="flex flex-1 min-w-0 flex-col p-3.5 sm:p-4 gap-2">
        {/* Header: Number + Large Bold Title + Status */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {typeof index === "number" && (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-forest-700 text-white text-xs font-bold shrink-0 mt-0.5">
                {index}
              </span>
            )}
            <Link
              href={campaign.href}
              className="font-heading text-[15px] sm:text-base font-bold text-brand-dark leading-snug group-hover:text-forest-700 transition-colors line-clamp-2"
            >
              {campaign.title}
            </Link>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${statusStyle}`}
          >
            {campaign.status}
          </span>
        </div>

        {/* Location, Date & Total Slots Meta */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-forest-500 shrink-0" />
            <span className="truncate">{campaign.location}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <Calendar className="w-3.5 h-3.5 text-forest-500 shrink-0" />
            <span>{campaign.dateRange}</span>
          </span>
          {totalOpenSlots > 0 && (
            <span className="inline-flex items-center gap-1.5 shrink-0 text-forest-700 font-medium">
              <Users className="w-3.5 h-3.5 text-forest-600 shrink-0" />
              <span>Còn trống {totalOpenSlots} slot TNV</span>
            </span>
          )}
        </div>

        {/* Volunteer roles list (if available) or summary */}
        {openRoles.length > 0 ? (
          <div className="space-y-1.5 pt-0.5">
            {openRoles.slice(0, 3).map((role, rIdx) => (
              <div
                key={`${role.name}-${rIdx}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-main-bg/90 border border-brand-border/70 px-3 py-1.5 text-xs"
              >
                <div className="min-w-0 text-brand-dark/90">
                  <span className="font-semibold text-brand-dark">
                    {role.name}
                  </span>
                  <span className="text-brand-muted">
                    {" "}
                    — còn{" "}
                    <strong className="text-forest-700">
                      {role.remainingSlots} slot
                    </strong>
                  </span>
                </div>
                <Link
                  href={applyHref}
                  className="shrink-0 inline-flex items-center gap-0.5 font-semibold text-forest-700 hover:text-amber-600 transition-colors"
                >
                  <span>Đăng ký</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs sm:text-[13px] text-brand-muted leading-relaxed line-clamp-2">
            {campaign.summary}
          </p>
        )}

        {/* Footer Actions */}
        <div className="mt-auto pt-2 border-t border-brand-border/60 flex flex-wrap items-center justify-end gap-3">
          {campaign.donateHref && (
            <Link
              href={campaign.donateHref}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-600 transition-colors"
            >
              <span>Quyên góp hiện vật</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
          <Link
            href={campaign.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:text-amber-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 rounded-md"
          >
            <span>Xem chi tiết chiến dịch</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
