"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, Calendar, ChevronDown, HeartHandshake, MapPin, Package, Users,
} from "lucide-react";
import { getCategoryLabel } from "@/lib/constants";
import { API_BASE_URL } from "@/lib/api/axiosClient";
import { chatImageUrl } from "@/lib/chatCards";
import type { CampaignRecommendation } from "@/types/chatbot";

export function CampaignRecommendationCard({
  campaign, index,
}: { campaign: CampaignRecommendation; index: number }) {
  const [imgFailed, setImgFailed] = useState(false);
  const image = chatImageUrl(campaign.imageUrl, API_BASE_URL);
  const isClosed = campaign.status === "Đã kết thúc" || campaign.status === "Đã huỷ";
  const roles = isClosed ? [] : (campaign.volunteerRoles ?? []).filter((role) => role.remainingSlots > 0);
  const slots = roles.reduce((total, role) => total + role.remainingSlots, 0);
  const needs = campaign.needs;

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-brand-border bg-white shadow-subtle transition-colors hover:border-forest-300">
      <Link href={campaign.href} prefetch={false} aria-label={campaign.title}
        className="relative block h-36 overflow-hidden bg-forest-50">
        {image && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)} className="size-full object-cover" />
        ) : (
          <HeartHandshake aria-hidden className="mx-auto h-full w-10 text-forest-600/60" />
        )}
        <span className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/30 to-transparent p-3 pb-6">
          <span className="grid size-6 place-items-center rounded-lg bg-forest-800/95 text-xs font-bold text-white">{index}</span>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${campaign.status === "Cần hỗ trợ gấp" ? "bg-amber-50 text-amber-800" : isClosed ? "bg-slate-100 text-slate-700" : "bg-white text-forest-700"}`}>
            {campaign.status}
          </span>
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-forest-600">{getCategoryLabel(campaign.category)}</p>
          <h3 className="mt-1 text-base font-bold leading-snug text-brand-dark">
            <Link href={campaign.href} prefetch={false} className="wrap-anywhere hover:underline">{campaign.title}</Link>
          </h3>
          {campaign.organization && <p className="mt-1 text-xs text-brand-muted">{campaign.organization}</p>}
        </div>
        <div className="space-y-1.5 text-[13px] leading-snug text-slate-700">
          <div className="flex items-start gap-2"><MapPin className="mt-0.5 size-3.5 shrink-0 text-forest-600" />{campaign.location}</div>
          <div className="flex items-start gap-2"><Calendar className="mt-0.5 size-3.5 shrink-0 text-forest-600" />{campaign.dateRange}</div>
          {needs?.length ? (
            <div className="flex items-start gap-2">
              <Package className="mt-0.5 size-3.5 shrink-0 text-forest-600" />
              <span><strong className="font-semibold">{isClosed ? "Nhu cầu" : "Còn cần"}</strong>{" "}
                {needs.map((need) => `${Number(need.remaining.toFixed(3)).toLocaleString("vi-VN")} ${need.unit} ${need.item}`).join(", ")}
              </span>
            </div>
          ) : (
            <p className="line-clamp-2 text-brand-muted">{campaign.summary}</p>
          )}
        </div>
        {slots > 0 && (
          <details className="group/roles rounded-xl bg-forest-50 px-3 text-xs text-forest-700">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 font-semibold">
              <Users className="size-3.5" /> Còn {slots} chỗ tình nguyện
              <ChevronDown className="ml-auto size-4 transition-transform group-open/roles:rotate-180" />
            </summary>
            <ul className="space-y-1.5 border-t border-forest-100 py-2">
              {roles.map((role, i) => (
                <li key={i} className="flex justify-between gap-2"><span>{role.name}</span><span className="shrink-0 font-medium">{role.remainingSlots} chỗ</span></li>
              ))}
            </ul>
          </details>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-brand-border pt-3 text-xs font-semibold">
          {!isClosed && campaign.donateHref && (
            <Link href={campaign.donateHref} prefetch={false} className="rounded-full bg-forest-700 px-3 py-2 text-white hover:bg-forest-800">Quyên góp</Link>
          )}
          {slots > 0 && (
            <Link href={campaign.volunteerHref || `/volunteer/apply/${campaign.id}`} prefetch={false}
              className="rounded-full border border-forest-200 px-3 py-2 text-forest-700 hover:bg-forest-50">Đăng ký</Link>
          )}
          <Link href={campaign.href} prefetch={false} className="ml-auto inline-flex items-center gap-0.5 py-1.5 text-forest-700 hover:underline">
            Chi tiết <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CampaignCards({ campaigns }: { campaigns: CampaignRecommendation[] }) {
  const [limit, setLimit] = useState(4);
  const unique = Array.from(new Map(campaigns.map((card) => [card.id, card])).values());
  return (
    <section className="@container mt-3" aria-label="Chiến dịch phù hợp">
      <div className="grid gap-3 @min-[620px]:grid-cols-2">
        {unique.slice(0, limit).map((card, idx) => (
          <CampaignRecommendationCard key={card.id} campaign={card} index={idx + 1} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-forest-700">
        {limit < unique.length && (
          <button type="button" onClick={() => setLimit(limit + 4)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-forest-200 bg-white px-3 py-2 hover:bg-forest-50">
            Xem thêm {Math.min(4, unique.length - limit)} chiến dịch <ChevronDown className="size-3.5" />
          </button>
        )}
        <Link href="/events" prefetch={false} className="inline-flex items-center gap-1 hover:underline">
          Tất cả chiến dịch <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}
