"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff, X } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { EnrichedEvidence } from "@/services/transparencyService";

export function EvidenceImage({ src, alt, className }: {
  src: string;
  alt: string;
  className: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!src || failedUrl === src) {
    return (
      <span role="img" aria-label="Không tải được ảnh" className="flex h-full min-h-16 flex-col items-center justify-center gap-1 bg-slate-100 px-2 text-center text-[11px] text-slate-600">
        <ImageOff className="h-4 w-4" />
        Không tải được ảnh
      </span>
    );
  }
  return (
    // Uploads and external photos can be hosted on different domains.
    // eslint-disable-next-line @next/next/no-img-element
    <img loading="lazy" decoding="async" referrerPolicy="no-referrer"
      src={src} alt={alt} className={className} onError={() => setFailedUrl(src)} />
  );
}

export function EvidencePreview({ photo, onClose }: {
  photo: Pick<EnrichedEvidence, "imageUrl" | "caption" | "status" | "uploadedAt" | "trip" | "distributionPoint">
    & Partial<Pick<EnrichedEvidence, "uploadedByName">>;
  onClose: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const { formatDateTime } = useTranslation();
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={modal} aria-label="Ảnh minh chứng" onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[90dvh] w-[94vw] max-w-2xl overflow-auto rounded-2xl bg-white shadow-xl backdrop:bg-black/70">
      <div className="flex items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{photo.distributionPoint?.name || "Ảnh minh chứng"}</h3>
          <p className="mt-1 text-xs text-slate-600">{photo.trip?.tripCode} · {formatDateTime(photo.uploadedAt)}</p>
        </div>
        <button type="button" aria-label="Đóng ảnh" onClick={onClose} className="rounded-full bg-slate-100 p-2 text-slate-700">
          <X className="size-5" />
        </button>
      </div>
      <div className="bg-slate-950">
        <EvidenceImage src={photo.imageUrl} alt={photo.caption || "Minh chứng bàn giao"} className="max-h-[58dvh] w-full object-contain" />
      </div>
      <div className="space-y-2 p-4 text-sm text-slate-900">
        <StatusBadge status={photo.status} />
        {photo.caption && <p className="wrap-anywhere">{photo.caption}</p>}
        {photo.uploadedByName && <p className="text-xs text-slate-600">Người gửi · {photo.uploadedByName}</p>}
      </div>
    </dialog>
  );
}
