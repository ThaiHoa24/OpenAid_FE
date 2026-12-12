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

interface CampaignRecommendationCardProps {
  campaign: CampaignRecommendation;
  index?: number;
}

export function CampaignRecommendationCard({
  campaign,
  index,
}: CampaignRecommendationCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const statusStyle =
    campaign.status === "Cần hỗ trợ gấp"
      ? "bg-amber-50 text-amber-700 border-amber-200/80"
      : campaign.status === "Đang diễn ra"
      ? "bg-mint-50 text-forest-700 border-mint-200/80"
      : "bg-gray-50 text-brand-muted border-[#E5E7EB]";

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
    <article className="group flex flex-col sm:flex-row gap-3.5 rounded-2xl bg-white border border-[#E5E7EB] p-3.5 hover:border-forest-300 transition-colors">
      {/* Compact Desktop Thumbnail (112px) */}
      <div className="relative w-full sm:w-28 h-32 sm:h-28 shrink-0 overflow-hidden rounded-xl bg-forest-50 border border-[#E5E7EB]/70">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={campaign.imageUrl}
            alt={campaign.title}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-forest-700/60"
            aria-hidden="true"
          >
            <HeartHandshake className="w-9 h-9" />
          </div>
        )}

        {typeof index === "number" && (
          <span className="absolute top-2 left-2 inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-md text-[11px] font-semibold bg-[#1C4D38]/90 text-white">
            {index}
          </span>
        )}
      </div>

      {/* Structured Content */}
      <div className="flex flex-1 min-w-0 flex-col gap-2">
        {/* Title & Status */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <Link
              href={campaign.href}
              className="font-heading text-[15.5px] sm:text-base font-semibold text-[#111827] leading-snug hover:text-forest-700 transition-colors line-clamp-2"
            >
              {campaign.title}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-brand-muted">
              <span className="inline-flex items-center gap-1 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-forest-600 shrink-0" />
                <span className="truncate">{campaign.location}</span>
              </span>
              <span className="inline-flex items-center gap-1 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-forest-600 shrink-0" />
                <span>{campaign.dateRange}</span>
              </span>
              {totalOpenSlots > 0 && (
                <span className="inline-flex items-center gap-1 shrink-0 text-forest-700 font-medium">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Còn {totalOpenSlots} slot</span>
                </span>
              )}
            </div>
          </div>

          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${statusStyle}`}
          >
            {campaign.status}
          </span>
        </div>

        {/* Volunteer Roles or Summary */}
        {openRoles.length > 0 ? (
          <div className="space-y-1.5">
            {openRoles.slice(0, 3).map((role, rIdx) => (
              <div
                key={`${role.name}-${rIdx}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAF9] border border-[#E5E7EB]/80 px-2.5 py-1.5 text-xs"
              >
                <span className="min-w-0 text-[#1F2937] truncate">
                  <strong className="font-medium">{role.name}</strong>
                  <span className="text-brand-muted">
                    {" "}
                    · còn {role.remainingSlots} slot
                  </span>
                </span>
                <Link
                  href={applyHref}
                  className="shrink-0 inline-flex items-center gap-0.5 font-medium text-forest-700 hover:text-forest-900 transition-colors"
                >
                  <span>Đăng ký</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13.5px] text-brand-muted leading-relaxed line-clamp-2">
            {campaign.summary}
          </p>
        )}

        {/* Footer Links */}
        <div className="mt-auto pt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-brand-muted/90">{campaign.category}</span>
          <div className="flex items-center gap-3.5">
            {campaign.donateHref && (
              <Link
                href={campaign.donateHref}
                className="inline-flex items-center gap-0.5 font-medium text-amber-700 hover:text-amber-800 transition-colors"
              >
                <span>Quyên góp</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href={campaign.href}
              className="inline-flex items-center gap-0.5 font-medium text-forest-700 hover:text-forest-900 transition-colors"
            >
              <span>Xem chi tiết</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
