"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Camera, Expand, MapPin, RefreshCw } from "lucide-react";
import { EvidenceImage, EvidencePreview } from "@/components/ui/EvidencePhoto";
import { useAuth } from "@/hooks/useAuth";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { API_BASE_URL } from "@/lib/api/axiosClient";
import { chatImageUrl } from "@/lib/chatCards";
import { aiService } from "@/services/aiService";
import type { ChatEvidencePhoto, DonationEvidenceRequest } from "@/types/chatbot";

const PAGE_SIZE = 4;

export function DonationEvidenceGallery({ request }: { request: DonationEvidenceRequest }) {
  const { user } = useAuth();
  const [skip, setSkip] = useState(0);
  const [selected, setSelected] = useState<ChatEvidencePhoto | null>(null);
  const userId = user?.id;
  const { trackingId } = request;
  const load = useCallback((signal: AbortSignal) =>
    aiService.getDonationEvidence(userId!, { trackingId }, skip, PAGE_SIZE, signal),
  [userId, trackingId, skip]);
  const { data, isLoading, error, refresh } = useResourceQuery(
    userId ? JSON.stringify([userId, trackingId, skip]) : null, load,
  );

  if (!userId) return <Link className="text-forest-700 underline" href="/login">Đăng nhập để xem ảnh</Link>;
  if (isLoading) {
    return (
      <div role="status" className="mt-3 flex h-32 animate-pulse items-center justify-center gap-2 rounded-2xl bg-forest-50 text-sm text-forest-700">
        <Camera className="size-4" /> Đang tải ảnh minh chứng…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div role="alert" className="mt-3 rounded-xl border border-rose-100 bg-white p-4 text-sm text-rose-800">
        Chưa tải được ảnh minh chứng.
        <button type="button" onClick={refresh} className="ml-2 cursor-pointer font-bold underline">Thử lại</button>
      </div>
    );
  }

  return (
    <section aria-label="Ảnh minh chứng quyên góp" className="mt-3 space-y-3">
      {!data.items.length && (
        <div className="rounded-2xl border border-brand-border bg-white p-4 text-sm leading-relaxed text-brand-muted">
          Chưa có ảnh công khai cho {trackingId ? "mã này trong tài khoản của bạn" : "các khoản quyên góp của bạn"}.
          Ảnh sẽ xuất hiện sau khi ban tổ chức xác nhận quyền riêng tư và duyệt công khai.
        </div>
      )}
      {data.items.map((entry) => (
        <article key={entry.trackingId} className="rounded-2xl border border-brand-border bg-white p-3.5 shadow-subtle">
          <h3 className="text-[15px] font-bold leading-snug text-brand-dark">{entry.eventTitle}</h3>
          <p className="mt-1 text-sm font-medium text-forest-700">{entry.item}</p>
          <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,185px),1fr))] gap-3">
            {entry.photos.map((photo) => (
              <button key={photo.id} type="button" onClick={() => setSelected(photo)}
                aria-label={`Xem ảnh tại ${photo.pointName} · ${photo.caption || photo.tripCode}`}
                className="group/photo min-w-0 cursor-zoom-in rounded-xl text-left focus-visible:outline-2 focus-visible:outline-forest-600">
                <span className="relative block h-40 overflow-hidden rounded-xl bg-slate-100 sm:h-48">
                  <EvidenceImage src={chatImageUrl(photo.imageUrl, API_BASE_URL)} alt={photo.caption || photo.pointName}
                    className="size-full object-cover transition-transform group-hover/photo:scale-105" />
                  <span className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5 text-white"><Expand className="size-3.5" /></span>
                </span>
                <span className="mt-2 flex items-start gap-1 text-xs font-bold text-forest-700">
                  <MapPin className="size-3.5 shrink-0" />{photo.pointName}
                </span>
                {photo.caption && <span className="mt-1 line-clamp-2 wrap-anywhere text-xs text-brand-muted">{photo.caption}</span>}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border pt-3 text-xs">
            <span className="wrap-anywhere text-brand-muted">Lô {entry.batchCode}</span>
            <Link href={`/track/${encodeURIComponent(entry.trackingId)}`} prefetch={false} className="inline-flex items-center gap-1 font-semibold text-forest-700 hover:underline">
              {entry.trackingId} <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </article>
      ))}
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-forest-700">
        {skip > 0 && <button type="button" className="cursor-pointer hover:underline" onClick={() => setSkip(skip - PAGE_SIZE)}>Trang trước</button>}
        {data.nextSkip !== null && <button type="button" className="cursor-pointer hover:underline" onClick={() => setSkip(data.nextSkip!)}>Trang sau</button>}
        <Link href="/my/donations" className="hover:underline">Quyên góp của tôi</Link>
        <button type="button" className="ml-auto inline-flex cursor-pointer items-center gap-1 hover:underline" onClick={refresh}>
          <RefreshCw className="size-3" /> Cập nhật ảnh
        </button>
      </div>
      {selected && (
        <EvidencePreview onClose={() => setSelected(null)} photo={{
          imageUrl: chatImageUrl(selected.imageUrl, API_BASE_URL),
          caption: selected.caption || "",
          distributionPoint: { name: selected.pointName },
          trip: { tripCode: selected.tripCode },
          uploadedAt: selected.uploadedAt,
          status: "APPROVED_PUBLIC",
        }} />
      )}
    </section>
  );
}
