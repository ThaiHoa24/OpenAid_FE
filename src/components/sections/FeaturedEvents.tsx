"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { eventService } from "@/services/eventService";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { HomeCampaign } from "@/lib/api/homeCampaigns";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?w=800&auto=format&fit=crop&q=80";

const TRANSITION_DURATION_MS = 650;
const SWIPE_THRESHOLD_PX = 55;

interface FeaturedEventsProps {
  campaigns: HomeCampaign[];
  isLoading?: boolean;
  hasError?: boolean;
}

function getLayoutConfig(width: number): { visibleCount: number; peekRatio: number } {
  if (width >= 1024) {
    return { visibleCount: 3, peekRatio: 1 / 3 };
  }
  if (width >= 768) {
    return { visibleCount: 2, peekRatio: 1 / 3 };
  }
  return { visibleCount: 1, peekRatio: 0.22 };
}

function CampaignCard({ evt }: { evt: HomeCampaign }) {
  return (
    <div className="h-full bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E5E7E0] shadow-sm hover:shadow-card hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group">
      <div>
        {/* Ảnh chiến dịch tỉ lệ nhất quán */}
        <div className="h-52 w-full relative overflow-hidden bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={evt.imageUrl || FALLBACK_IMAGE}
            alt={evt.title}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 select-none"
            onError={({ currentTarget }) => {
              if (currentTarget.getAttribute("src") !== FALLBACK_IMAGE) {
                currentTarget.src = FALLBACK_IMAGE;
              }
            }}
          />
        </div>

        {/* Nội dung chiến dịch */}
        <div className="p-5 sm:p-6 space-y-2.5">
          {evt.location && (
            <div className="flex items-center gap-1.5 text-xs text-[#5F6F66]">
              <MapPin className="w-3.5 h-3.5 text-[#1F4D36] shrink-0" />
              <span className="truncate">{evt.location}</span>
            </div>
          )}

          <h3 className="text-base sm:text-lg font-bold text-[#1C2B24] line-clamp-2 leading-snug group-hover:text-[#1F4D36] transition-colors">
            {evt.title}
          </h3>

          {evt.description && (
            <p className="text-xs sm:text-sm text-[#5F6F66] line-clamp-2 leading-relaxed">
              {evt.description}
            </p>
          )}
        </div>
      </div>

      {/* Nút Xem chi tiết */}
      <div className="p-5 sm:p-6 pt-0">
        <Link
          href={`/events/${evt.id}`}
          onPointerDown={() => { void eventService.getById(evt.id).catch(() => {}); }}
          onFocus={() => { void eventService.getById(evt.id).catch(() => {}); }}
          draggable={false}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#EDF8EF] hover:bg-[#1F4D36] text-[#1F4D36] hover:text-white font-bold text-xs border border-[#1F4D36]/20 hover:border-[#1F4D36] transition-all group/btn"
        >
          <span>Xem chi tiết</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
        </Link>
      </div>
    </div>
  );
}

interface CampaignCarouselProps {
  events: HomeCampaign[];
  visibleCount: number;
  peekRatio: number;
}

function CampaignCarousel({
  events,
  visibleCount,
  peekRatio,
}: CampaignCarouselProps) {
  const step = visibleCount;
  const total = events.length;

  // Buffer enough clones on both sides so jumping by `step` + 1/3 peek never exposes empty space
  const bufferCount = visibleCount * 2 + 1;

  const [trackIndex, setTrackIndex] = useState(bufferCount);
  const [isTransitionEnabled, setIsTransitionEnabled] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const isAnimatingRef = useRef(false);
  const didDragRef = useRef(false);
  const snapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = useRef<{
    x: number;
    y: number;
    active: boolean;
    horizontal: boolean | null;
  }>({
    x: 0,
    y: 0,
    active: false,
    horizontal: null,
  });

  // Enable CSS transitions after initial mount paint so first position doesn't animate from 0
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setIsTransitionEnabled(true);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (snapTimeoutRef.current) {
        clearTimeout(snapTimeoutRef.current);
      }
    };
  }, []);

  // Build infinite extended slide list: [left clones..., real items..., right clones...]
  const extendedSlides = useMemo(() => {
    const slides: { event: HomeCampaign; key: string }[] = [];
    for (let i = -bufferCount; i < total + bufferCount; i++) {
      const realIndex = ((i % total) + total) % total;
      slides.push({
        event: events[realIndex],
        key: `${events[realIndex].id}-${i}`,
      });
    }
    return slides;
  }, [events, total, bufferCount]);

  const normalizeIfNeeded = useCallback(
    (currentIdx: number) => {
      let targetIdx = currentIdx;
      if (currentIdx >= bufferCount + total || currentIdx < bufferCount) {
        targetIdx =
          bufferCount + ((((currentIdx - bufferCount) % total) + total) % total);
      }

      if (targetIdx !== currentIdx) {
        setIsTransitionEnabled(false);
        setTrackIndex(targetIdx);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setIsTransitionEnabled(true);
            isAnimatingRef.current = false;
          });
        });
      } else {
        isAnimatingRef.current = false;
      }
    },
    [bufferCount, total]
  );

  const slideBy = useCallback(
    (delta: number) => {
      if (isAnimatingRef.current) return;

      isAnimatingRef.current = true;
      setIsTransitionEnabled(true);

      setTrackIndex((prev) => {
        const next = prev + delta;

        if (snapTimeoutRef.current) {
          clearTimeout(snapTimeoutRef.current);
        }
        snapTimeoutRef.current = setTimeout(() => {
          snapTimeoutRef.current = null;
          normalizeIfNeeded(next);
        }, TRANSITION_DURATION_MS + 60);

        return next;
      });
    },
    [normalizeIfNeeded]
  );

  const handlePrev = useCallback(() => slideBy(-step), [slideBy, step]);
  const handleNext = useCallback(() => slideBy(step), [slideBy, step]);

  const handleTransitionEnd = (e: React.TransitionEvent<HTMLDivElement>) => {
    if (e.target !== trackRef.current || e.propertyName !== "transform") return;
    if (snapTimeoutRef.current) {
      clearTimeout(snapTimeoutRef.current);
      snapTimeoutRef.current = null;
    }
    normalizeIfNeeded(trackIndex);
  };

  // Pointer / touch swipe handlers for smooth dragging
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isAnimatingRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    didDragRef.current = false;
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
      horizontal: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start.active) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.horizontal === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      start.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!start.horizontal) {
        start.active = false;
        return;
      }
      didDragRef.current = true;
      setIsDragging(true);
    }

    if (start.horizontal) {
      setDragOffsetPx(dx);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didDragRef.current) {
      e.preventDefault();
      e.stopPropagation();
      didDragRef.current = false;
    }
  };

  const finishDrag = () => {
    const start = pointerStartRef.current;
    if (!start.active) return;
    start.active = false;

    if (start.horizontal) {
      const offset = dragOffsetPx;
      setIsDragging(false);
      setDragOffsetPx(0);

      if (offset <= -SWIPE_THRESHOLD_PX) {
        handleNext();
      } else if (offset >= SWIPE_THRESHOLD_PX) {
        handlePrev();
      }
    }
  };

  // Exact percentage math:
  // Viewport holds `visibleCount` full cards + `peekRatio` on left + `peekRatio` on right
  const slideWidthPercent = 100 / (visibleCount + 2 * peekRatio);
  const translatePercent = (trackIndex - peekRatio) * slideWidthPercent;

  // Normalized current page dot for indicator
  const totalPages = Math.ceil(total / step);
  const activeRealIndex = (((trackIndex - bufferCount) % total) + total) % total;
  const activePage = Math.floor(activeRealIndex / step) % totalPages;

  const handleDotClick = (pageIndex: number) => {
    if (isAnimatingRef.current) return;
    const targetRealIndex = (pageIndex * step) % total;
    const targetTrackIndex = bufferCount + targetRealIndex;
    if (targetTrackIndex === trackIndex) return;

    isAnimatingRef.current = true;
    setIsTransitionEnabled(true);
    setTrackIndex(targetTrackIndex);

    if (snapTimeoutRef.current) {
      clearTimeout(snapTimeoutRef.current);
    }
    snapTimeoutRef.current = setTimeout(() => {
      snapTimeoutRef.current = null;
      normalizeIfNeeded(targetTrackIndex);
    }, TRANSITION_DURATION_MS + 60);
  };

  return (
    <div
      className="relative max-w-[1480px] mx-auto"
      role="region"
      aria-roledescription="carousel"
      aria-label="Chiến dịch đang diễn ra"
    >
      {/* Nút mũi tên trái */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Xem các chiến dịch trước"
        className="absolute left-2 sm:left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/95 backdrop-blur-sm border border-[#E5E7E0] text-[#1F4D36] shadow-lg hover:bg-[#1F4D36] hover:text-white hover:border-[#1F4D36] hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>

      {/* Nút mũi tên phải */}
      <button
        type="button"
        onClick={handleNext}
        aria-label="Xem các chiến dịch tiếp theo"
        className="absolute right-2 sm:right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/95 backdrop-blur-sm border border-[#E5E7E0] text-[#1F4D36] shadow-lg hover:bg-[#1F4D36] hover:text-white hover:border-[#1F4D36] hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center cursor-pointer"
      >
        <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>

      {/* Hiệu ứng mờ nhẹ ở 2 mép ngoài để làm nổi bật phần 1/3 chiến dịch kế tiếp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-8 sm:w-14 lg:w-20 z-10 bg-gradient-to-r from-[#F8FBF8] via-[#F8FBF8]/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-14 lg:w-20 z-10 bg-gradient-to-l from-[#F8FBF8] via-[#F8FBF8]/55 to-transparent"
      />

      {/* Khung viewport 1 hàng ngang */}
      <div
        className="overflow-hidden py-2 touch-pan-y select-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={finishDrag}
        onClickCapture={handleClickCapture}
      >
        <div
          ref={trackRef}
          onTransitionEnd={handleTransitionEnd}
          className={`flex will-change-transform ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={{
            transform: `translate3d(calc(-${translatePercent}% + ${dragOffsetPx}px), 0, 0)`,
            transition:
              isTransitionEnabled && !isDragging
                ? `transform ${TRANSITION_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
                : "none",
          }}
        >
          {extendedSlides.map(({ event, key }) => (
            <div
              key={key}
              className="shrink-0 px-2.5 sm:px-3 lg:px-3.5"
              style={{ width: `${slideWidthPercent}%` }}
            >
              <CampaignCard evt={event} />
            </div>
          ))}
        </div>
      </div>

      {/* Chấm chỉ báo vị trí slide */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          {Array.from({ length: totalPages }).map((_, idx) => {
            const isActive = idx === activePage;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleDotClick(idx)}
                aria-label={`Chuyển đến nhóm chiến dịch ${idx + 1}`}
                aria-current={isActive ? "true" : undefined}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  isActive
                    ? "w-7 bg-[#1F4D36]"
                    : "w-2 bg-[#1F4D36]/25 hover:bg-[#1F4D36]/50"
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FeaturedEvents({
  campaigns: events,
  isLoading = false,
  hasError = false,
}: FeaturedEventsProps) {
  const [layout, setLayout] = useState<{ visibleCount: number; peekRatio: number }>({
    visibleCount: 3,
    peekRatio: 1 / 3,
  });

  useEffect(() => {
    const updateLayout = () => {
      setLayout(getLayoutConfig(window.innerWidth));
    };
    updateLayout();
    window.addEventListener("resize", updateLayout);
    return () => window.removeEventListener("resize", updateLayout);
  }, []);

  const { visibleCount, peekRatio } = layout;
  const total = events.length;
  const shouldUseCarousel = total > visibleCount;

  return (
    <section className="pt-12 sm:pt-16 lg:pt-20 pb-0 bg-[#F8FBF8]">
      {/* Header aligned to main content container */}
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1F4D36]/10 text-[#1F4D36] text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-[#F28C1B]" />
              <span>Cộng đồng chung tay</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1C2B24] tracking-tight">
              Chiến dịch đang diễn ra
            </h2>
            <p className="text-sm sm:text-base text-[#5F6F66] max-w-xl">
              Các hoạt động thiện nguyện đang mở tiếp nhận đóng góp hiện vật và tình nguyện viên.
            </p>
          </div>

          <Link
            href="/events"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1F4D36] hover:text-[#F28C1B] transition-colors self-start sm:self-auto group py-1"
          >
            <span>Xem tất cả chiến dịch</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* Danh sách chiến dịch */}
      {isLoading ? (
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8"
            aria-busy="true"
            aria-label="Đang tải chiến dịch"
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-3xl overflow-hidden border border-[#E5E7E0] p-4 space-y-4 animate-pulse"
              >
                <div className="h-48 rounded-2xl bg-slate-100" />
                <div className="h-4 bg-slate-100 rounded w-1/3" />
                <div className="h-6 bg-slate-100 rounded w-4/5" />
                <div className="h-4 bg-slate-100 rounded w-full" />
                <div className="h-10 bg-slate-100 rounded-xl mt-4" />
              </div>
            ))}
          </div>
        </div>
      ) : total === 0 ? (
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl p-10 sm:p-14 text-center border border-[#E5E7E0] shadow-subtle space-y-3.5 max-w-xl mx-auto">
            <div className="w-13 h-13 rounded-2xl bg-[#EDF8EF] text-[#1F4D36] flex items-center justify-center mx-auto shadow-2xs">
              <Heart className="w-6 h-6 text-[#1F4D36]" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#1C2B24]">
              {hasError ? "Chưa thể tải chiến dịch" : "Hiện chưa có chiến dịch nào đang mở tiếp nhận"}
            </h3>
            <p className="text-xs sm:text-sm text-[#5F6F66] max-w-md mx-auto leading-relaxed">
              {hasError
                ? "Vui lòng tải lại trang hoặc mở danh sách chiến dịch."
                : "Các chiến dịch mới sẽ được cập nhật liên tục. Mời bạn quay lại sau hoặc theo dõi thông tin từ ban tổ chức."}
            </p>
            <div className="pt-2">
              <Link
                href="/events"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#1F4D36] text-white text-xs font-bold hover:bg-[#163B29] transition-all shadow-sm hover:shadow-md"
              >
                <span>Khám phá kho chiến dịch</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      ) : !shouldUseCarousel ? (
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`grid gap-6 lg:gap-8 ${
              total === 1
                ? "max-w-md mx-auto grid-cols-1"
                : total === 2
                  ? "max-w-3xl mx-auto grid-cols-1 md:grid-cols-2"
                  : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {events.map((evt) => (
              <CampaignCard key={evt.id} evt={evt} />
            ))}
          </div>
        </div>
      ) : (
        <CampaignCarousel
          key={`${visibleCount}-${total}`}
          events={events}
          visibleCount={visibleCount}
          peekRatio={peekRatio}
        />
      )}

      {/* Đường lượn sóng nhẹ chuyển tiếp sang Section 4 (#EDF8EF) */}
      <div className="w-full overflow-hidden leading-none -mb-px pt-12 sm:pt-16">
        <svg
          viewBox="0 0 1440 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-7 sm:h-11 lg:h-14 block"
          preserveAspectRatio="none"
        >
          <path
            d="M0,24 C360,48 720,0 1080,24 C1260,36 1380,18 1440,22 L1440,60 L0,60 Z"
            fill="#EDF8EF"
          />
        </svg>
      </div>
    </section>
  );
}
