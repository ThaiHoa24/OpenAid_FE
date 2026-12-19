"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  MapPin,
  Phone,
  Mail,
  User as UserIcon,
  Users,
  Package,
  Layers,
  CheckCircle2,
  AlertCircle,
  Copy,
  Clock,
  ArrowRight,
  Sparkles,
  Info,
  ShieldCheck,
  Share2,
  UserCheck,
  X,
  Truck,
  Camera,
} from "lucide-react";
import {
  eventService,
  volunteerService,
  donationService,
  transparencyService,
  tripService,
} from "@/services";
import { DEFAULT_EVENT_IMAGE } from "@/services/eventService";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  formatQuantity,
  calculatePercentage,
} from "@/utils";
import type { DonationNeed, VolunteerRole } from "@/types";

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const eventId = resolvedParams.id;

  const router = useRouter();
  const { user, isOrganizer, isAdmin, activeOrganization, isLoading: checkingSession } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate, formatDateTime } = useTranslation();

  // Role resolution
  let userRole: "admin" | "organizer" | "user" | "guest" = "guest";
  if (isAdmin) userRole = "admin";
  else if (isOrganizer) userRole = "organizer";
  else if (user) userRole = "user";

  // Show the campaign as soon as it resolves. The other tabs load independently.
  const campaign = useResourceQuery(eventId, useCallback(
    (signal: AbortSignal) => eventService.getById(eventId, signal), [eventId],
  ));
  const { data: event, isLoading: loading } = campaign;
  const scope = checkingSession ? null : `${eventId}:${user?.id ?? "guest"}`;
  const timeline = useResourceQuery(scope, useCallback(
    (signal: AbortSignal) => transparencyService.getLogs({ eventId }, signal, !isAdmin),
    [eventId, isAdmin],
  ));
  const transport = useResourceQuery(scope, useCallback(
    (signal: AbortSignal) => tripService.getByEvent(eventId, signal, !isAdmin && !isOrganizer),
    [eventId, isAdmin, isOrganizer],
  ));
  const logs = timeline.data ?? [];
  const trips = transport.data ?? [];
  const applicantId = !isOrganizer && !isAdmin ? user?.id : undefined;
  const application = useResourceQuery(applicantId ? scope : null, useCallback(
    async (signal: AbortSignal) => {
      const rows = await volunteerService.getByUser(applicantId!, eventId, signal);
      return rows.find((row) => row.eventId === eventId) ?? null;
    }, [applicantId, eventId],
  ));
  const myApplication = application.data;
  const [activeTab, setActiveTab] = useState<"overview" | "volunteer" | "donations" | "transparency" | "trips">("overview");

  // Volunteer Modal State
  const [volunteerModalOpen, setVolunteerModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<VolunteerRole | null>(null);
  const [volunteerNote, setVolunteerNote] = useState("");
  const [submittingVolunteer, setSubmittingVolunteer] = useState(false);

  // Donation Modal State
  const [donationModalOpen, setDonationModalOpen] = useState(false);
  const [selectedNeed, setSelectedNeed] = useState<DonationNeed | null>(null);
  const [donationQuantity, setDonationQuantity] = useState<number | "">("");
  const [donationNote, setDonationNote] = useState("");
  const [donationPhotoUrl, setDonationPhotoUrl] = useState("");
  const [submittingDonation, setSubmittingDonation] = useState(false);
  const [createdTrackingId, setCreatedTrackingId] = useState<string | null>(null);

  // Close donation modal on Escape key
  useEffect(() => {
    if (!donationModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDonationModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [donationModalOpen]);

  // Handle Volunteer Apply
  const handleOpenVolunteerModal = (role: VolunteerRole) => {
    if (!user) {
      showToast(t("myActivities.mustLoginPrompt"), "info");
      router.push("/login");
      return;
    }
    if (isOrganizer) {
      showToast("Tài khoản Ban tổ chức không nộp đơn tình nguyện viên. Bạn có thể duyệt ứng viên tại Bàn Quản Lý.", "info");
      return;
    }
    if (isAdmin) {
      showToast("Tài khoản Quản trị viên chỉ có quyền kiểm toán, không thể ứng tuyển tình nguyện viên.", "info");
      return;
    }
    setSelectedRole(role);
    setVolunteerNote("");
    setVolunteerModalOpen(true);
  };

  const handleSubmitVolunteerApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole || !user || !event) return;

    setSubmittingVolunteer(true);
    try {
      const created = await volunteerService.apply(
        {
          eventId: event.id,
          volunteerRoleId: selectedRole.id,
          note: volunteerNote,
        },
        user
      );
      application.updateData(() => created);
      setVolunteerModalOpen(false);
      showToast(
        `${t("common.success")}: ${selectedRole.name}`,
        "success",
        t("common.info")
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.error"), "error");
    } finally {
      setSubmittingVolunteer(false);
    }
  };

  // Handle Donation Pledge
  const handleOpenDonationModal = (need: DonationNeed) => {
    if (!user) {
      showToast(t("myDonations.mustLoginPrompt"), "info");
      router.push("/login");
      return;
    }
    if (isOrganizer) {
      showToast("Tài khoản Ban tổ chức tiếp nhận và đối soát hiện vật tại kho, không gửi cam kết đóng góp cá nhân.", "info");
      return;
    }
    if (isAdmin) {
      showToast("Tài khoản Quản trị viên chỉ có quyền kiểm toán, không thể cam kết đóng góp hiện vật.", "info");
      return;
    }
    setSelectedNeed(need);
    setDonationQuantity("");
    setDonationNote("");
    setDonationPhotoUrl("");
    setCreatedTrackingId(null);
    setDonationModalOpen(true);
  };

  const handleSubmitDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNeed || !user || !event) return;

    const qty = Number(donationQuantity);
    if (!qty || qty <= 0) {
      showToast(t("auth.fillRequired"), "error");
      return;
    }

    setSubmittingDonation(true);
    try {
      const don = await donationService.create(
        {
          eventId: event.id,
          donationNeedId: selectedNeed.id,
          quantity: qty,
          note: donationNote,
          photoUrl: donationPhotoUrl,
        },
        user
      );
      setCreatedTrackingId(don.trackingId);
      campaign.refresh();
      showToast(
        `${t("eventDetail.donateSuccessTitle")}: ${don.trackingId}`,
        "success",
        t("common.info")
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("common.error"), "error");
    } finally {
      setSubmittingDonation(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8 animate-pulse">
        <div className="h-64 rounded-3xl bg-slate-200" />
        <div className="h-8 w-1/3 bg-slate-200 rounded-lg" />
        <div className="h-32 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  if (!event && campaign.error) {
    return (
      <div role="alert" className="mx-auto py-20 text-center">
        <p>Không thể tải chiến dịch.</p>
        <button type="button" className="mt-3 font-bold text-teal-700" onClick={campaign.refresh}>Thử lại</button>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-800">{t("events.noEventsFound")}</h2>
        <p className="text-slate-500 text-sm">
          {t("events.noEventsDesc")}
        </p>
        <Link
          href="/events"
          className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-xl font-semibold text-sm"
        >
          {t("events.title")}
        </Link>
      </div>
    );
  }

  // Target warning calculation (Section 11)
  const currentQtyNum = Number(donationQuantity || 0);
  const exceedsTarget =
    selectedNeed &&
    currentQtyNum > 0 &&
    selectedNeed.pledgedQuantity + currentQtyNum > selectedNeed.targetQuantity;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-teal-600">
          {t("nav.home")}
        </Link>
        <span>/</span>
        <Link href="/events" className="hover:text-teal-600">
          {t("nav.events")}
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800 truncate">{event.title}</span>
      </nav>

      {/* Hero Banner Header */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 text-white shadow-xl">
        <div className="h-72 sm:h-80 w-full relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            fetchPriority="high"
            src={event.imageUrl || DEFAULT_EVENT_IMAGE}
            alt={event.title}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.src !== DEFAULT_EVENT_IMAGE) {
                img.src = DEFAULT_EVENT_IMAGE;
              }
            }}
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={event.status} />
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-xs text-white">
              {t(`categories.${event.category}`) !== `categories.${event.category}`
                ? t(`categories.${event.category}`)
                : event.category}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/30">
              {event.organization?.name || "Verified Organization"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {event.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300 pt-1">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-teal-400" />
              {formatDate(event.startDate)} — {formatDate(event.endDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-teal-400" />
              <span>{event.location}</span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-teal-300 hover:text-white underline ml-1"
              >
                Open map link ↗
              </a>
            </span>
            <span className="flex items-center gap-1.5">
              <UserIcon className="w-4 h-4 text-teal-400" />
              {t("eventDetail.contact")}: {event.contactPerson} ({event.contactPhone})
            </span>
          </div>
        </div>
      </div>

      {/* Role-Aware Notice Banner */}
      {isOrganizer && (
        <div className="bg-emerald-900/90 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-emerald-500/40 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700/80 text-emerald-200 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-800/80 px-2 py-0.5 rounded-full border border-emerald-600/40">
                  Vai trò Ban Tổ Chức
                </span>
                <span className="text-xs text-emerald-200">
                  ({activeOrganization?.name || "Tổ chức cứu trợ"})
                </span>
              </div>
              <p className="text-xs text-emerald-100 mt-1">
                Chiến dịch thuộc thẩm quyền điều phối. Bạn có thể duyệt ứng viên, kiểm kho và cập nhật nhật ký thực địa.
              </p>
            </div>
          </div>

          <Link
            href={`/organizer/events/${event.id}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-extrabold shadow-sm transition shrink-0"
          >
            <span>Vào Bàn Quản Lý & Duyệt Đơn</span>
            <ArrowRight className="w-4 h-4 text-emerald-700" />
          </Link>
        </div>
      )}

      {isAdmin && (
        <div className="bg-purple-900/90 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-purple-500/40 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-700/80 text-purple-200 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-300 bg-purple-800/80 px-2 py-0.5 rounded-full border border-purple-600/40">
                  Chế Độ Quản Trị Viên (Platform Admin)
                </span>
              </div>
              <p className="text-xs text-purple-100 mt-1">
                Bạn đang xem chiến dịch này với quyền hạn kiểm toán và giám sát toàn hệ thống OpenAid.
              </p>
            </div>
          </div>

          <Link
            href="/admin/events"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-purple-50 text-purple-900 text-xs font-extrabold shadow-sm transition shrink-0"
          >
            <span>Bàn Kiểm Toán Chiến Dịch</span>
            <ArrowRight className="w-4 h-4 text-purple-700" />
          </Link>
        </div>
      )}

      {userRole === "user" && (
        <div className="bg-teal-50 text-teal-900 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 border border-teal-200">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
            <span>
              Xin chào <strong>{user?.name}</strong>. Bạn có thể đăng ký <strong>Tình nguyện viên</strong> hoặc <strong>Quyên góp hiện vật</strong> cho chiến dịch này.
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0 text-xs font-bold">
            <Link
              href="/my/activities"
              className="text-teal-700 hover:underline"
            >
              Hoạt động TNV →
            </Link>
            <Link
              href="/my/donations"
              className="text-amber-800 hover:underline"
            >
              Quyên góp →
            </Link>
          </div>
        </div>
      )}

      {/* Tabs Bar */}
      <div className="border-b border-slate-200 flex gap-4 overflow-x-auto text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`pb-3 border-b-2 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === "overview"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Info className="w-4 h-4" />
          <span>{t("eventDetail.tabs.overview")}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("volunteer")}
          className={`pb-3 border-b-2 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === "volunteer"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t("eventDetail.tabs.volunteer")} ({event.volunteerRoles.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("donations")}
          className={`pb-3 border-b-2 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === "donations"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{t("eventDetail.tabs.donations")} ({event.donationNeeds.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transparency")}
          className={`pb-3 border-b-2 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === "transparency"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>{t("eventDetail.tabs.transparency")} ({timeline.isLoading ? "…" : timeline.error ? "–" : logs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("trips")}
          className={`pb-3 border-b-2 transition cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === "trips"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Chuyến Xe Cứu Trợ ({transport.isLoading ? "…" : transport.error ? "–" : trips.length})</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
              <h2 className="text-lg font-bold text-slate-900">{t("eventDetail.overviewTitle")}</h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {event.description}
              </p>
            </div>

            {/* Quick summary cards of open volunteer & donation needs */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">{t("eventDetail.needsSectionTitle")}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("donations")}
                  className="text-xs font-bold text-teal-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>{t("eventDetail.donateBtn")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.donationNeeds.map((need) => {
                  const pct = calculatePercentage(need.receivedQuantity, need.targetQuantity);
                  return (
                    <div
                      key={need.id}
                      className="p-4 rounded-xl border border-slate-100 bg-slate-50 space-y-2"
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-bold text-slate-900 text-sm">{need.itemType}</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-100 text-teal-800">
                          {pct}%
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 space-y-1">
                        <div className="flex justify-between">
                          <span>{t("eventDetail.targetQty")}:</span>
                          <span className="font-semibold text-slate-700">
                            {formatQuantity(need.targetQuantity, need.unit)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t("eventDetail.receivedQty")}:</span>
                          <span className="font-semibold text-teal-700">
                            {formatQuantity(need.receivedQuantity, need.unit)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t("eventDetail.distributedQty")}:</span>
                          <span className="font-semibold text-emerald-700">
                            {formatQuantity(need.distributedQuantity, need.unit)}
                          </span>
                        </div>
                      </div>
                      <ProgressBar
                        value={Math.min(pct, 100)}
                        className="h-1.5 bg-slate-200 rounded-full overflow-hidden"
                        fillClassName="h-full bg-teal-500 rounded-full"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Trips Quick Box */}
            {trips.length > 0 && (
              <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-teal-600" />
                    <h2 className="text-lg font-bold text-slate-900">
                      Đoàn Xe Phân Phối Thực Địa ({trips.length} Chuyến)
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("trips")}
                    className="text-xs font-bold text-teal-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Xem toàn bộ lộ trình</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {trips.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setActiveTab("trips")}
                      className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:border-teal-200 transition cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                          {t.tripCode}
                        </span>
                        <StatusBadge status={t.status} />
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 line-clamp-1">{t.name}</h4>
                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <p>Khởi hành: <strong>{new Date(t.scheduledDate).toLocaleDateString("vi-VN")}</strong></p>
                        <p>Trưởng đoàn: <strong>{t.leader?.name || "TNV"}</strong></p>
                        <p className="text-teal-700 font-semibold">{t.points?.length || 0} điểm trao quà thực địa</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6">
            {/* Organization card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
                {t("eventDetail.organizer")}
              </span>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 font-bold">
                  {event.organization?.name.charAt(0) || "O"}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {event.organization?.name || "Verified Organization"}
                  </h3>
                  <div className="mt-1">
                    <StatusBadge status={event.organization?.status || "APPROVED"} />
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {event.organization?.description}
              </p>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{event.organization?.address || "Da Nang"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{event.organization?.contactPhone || event.contactPhone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{event.organization?.contactEmail || event.contactEmail}</span>
                </div>
              </div>
            </div>

            {/* Quick Action Box */}
            <div className="bg-teal-50 border border-teal-200 rounded-2xl p-6 space-y-3">
              {isOrganizer ? (
                <>
                  <h3 className="text-sm font-bold text-teal-900">Thao Tác Ban Tổ Chức</h3>
                  <p className="text-xs text-teal-700 leading-relaxed">
                    Bạn là đơn vị tổ chức chiến dịch này. Quản lý danh sách ứng viên, duyệt tình nguyện viên và sổ cái hiện vật.
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <Link
                      href={`/organizer/events/${event.id}`}
                      className="w-full py-2.5 rounded-xl bg-[#1F4D36] hover:bg-[#153a28] text-white font-bold text-xs text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <UserCheck className="w-4 h-4 text-[#F28C1B]" />
                      <span>Quản lý & Duyệt ứng viên</span>
                    </Link>
                    <Link
                      href="/organizer/events"
                      className="w-full py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-teal-300 font-semibold text-xs text-center transition"
                    >
                      Danh sách chiến dịch của tôi
                    </Link>
                  </div>
                </>
              ) : isAdmin ? (
                <>
                  <h3 className="text-sm font-bold text-purple-900">Bàn Quản Trị Hệ Thống</h3>
                  <p className="text-xs text-purple-700 leading-relaxed">
                    Tài khoản Quản trị viên chỉ có quyền kiểm toán, giám sát minh bạch dòng hàng và pháp lý tổ chức.
                  </p>
                  <div className="pt-1">
                    <Link
                      href="/admin/events"
                      className="w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <ShieldCheck className="w-4 h-4 text-purple-200" />
                      <span>Kiểm toán chiến dịch này</span>
                    </Link>
                  </div>
                </>
              ) : userRole === "user" ? (
                <>
                  <h3 className="text-sm font-bold text-teal-900">{t("home.readyToHelp")}</h3>
                  <p className="text-xs text-teal-700 leading-relaxed">
                    Bạn có thể đăng ký tham gia tình nguyện thực địa hoặc cam kết quyên góp nhu yếu phẩm cho bà con.
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab("volunteer")}
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Users className="w-4 h-4" />
                      <span>{t("eventDetail.tabs.volunteer")} ({event.volunteerRoles.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("donations")}
                      className="w-full py-2.5 rounded-xl bg-[#F28C1B] hover:bg-[#e07d10] text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Package className="w-4 h-4" />
                      <span>{t("eventDetail.tabs.donations")} ({event.donationNeeds.length})</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-bold text-teal-900">{t("home.readyToHelp")}</h3>
                  <p className="text-xs text-teal-700 leading-relaxed">
                    {t("home.featuredSubtitle")}
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab("volunteer")}
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer"
                    >
                      {t("eventDetail.tabs.volunteer")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("donations")}
                      className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-teal-300 font-bold text-xs transition cursor-pointer"
                    >
                      {t("eventDetail.tabs.donations")}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VOLUNTEER ROLES */}
      {activeTab === "volunteer" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t("eventDetail.volunteerSectionTitle")}</h2>
              <p className="text-sm text-slate-600">
                {t("eventDetail.volunteerSectionDesc")}
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 w-fit">
              {t("eventDetail.roleSlots", { approved: event.totalApprovedVolunteers, required: event.totalRequiredVolunteers })}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {event.volunteerRoles.map((role) => {
              const remaining = Math.max(0, role.requiredQuantity - role.approvedQuantity);
              const isFull = remaining === 0;

              return (
                <div
                  key={role.id}
                  className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base text-slate-900">{role.name}</h3>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isFull
                            ? "bg-slate-100 text-slate-600"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {isFull ? t("eventDetail.roleFull") : `${remaining} ${t("common.quantity").toLowerCase()}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{role.description}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-xs text-slate-500">
                      <span>{t("common.status")}: </span>
                      <strong className="text-slate-800">
                        {role.approvedQuantity} / {role.requiredQuantity}
                      </strong>
                    </div>

                    {isOrganizer ? (
                      <Link
                        href={`/organizer/events/${event.id}`}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs transition"
                      >
                        Duyệt ứng viên →
                      </Link>
                    ) : isAdmin ? (
                      <span className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold">
                        Chế độ kiểm toán
                      </span>
                    ) : application.isLoading || checkingSession ? (
                      <span role="status" className="text-xs text-slate-500">Đang kiểm tra đơn…</span>
                    ) : application.error ? (
                      <button type="button" onClick={application.refresh} className="text-xs text-teal-700">Tải lại trạng thái đơn</button>
                    ) : myApplication ? (
                      <Link
                        href="/my/activities"
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs transition"
                      >
                        {myApplication.volunteerRoleId === role.id
                          ? myApplication.status === "APPROVED"
                            ? "Đã được duyệt ✓"
                            : myApplication.status === "REJECTED"
                            ? "Đơn đã bị từ chối"
                            : "Đã nộp đơn (Chờ duyệt)"
                          : "Đã ứng tuyển vị trí khác"}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={event.status !== "PUBLISHED"}
                        onClick={() => handleOpenVolunteerModal(role)}
                        className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs transition cursor-pointer"
                      >
                        {t("eventDetail.applyBtn")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: DONATION NEEDS */}
      {activeTab === "donations" && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t("eventDetail.needsSectionTitle")}</h2>
            <p className="text-sm text-slate-600">
              {t("eventDetail.needsSectionDesc")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {event.donationNeeds.map((need) => {
              const pct = calculatePercentage(need.receivedQuantity, need.targetQuantity);
              return (
                <div
                  key={need.id}
                  className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base text-slate-900">{need.itemType}</h3>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                        {t("common.unit")}: {need.unit}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div className="flex justify-between">
                        <span>{t("eventDetail.targetQty")}:</span>
                        <strong className="text-slate-800">
                          {formatQuantity(need.targetQuantity, need.unit)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>{t("eventDetail.pledgedQty")}:</span>
                        <span className="text-blue-700 font-semibold">
                          {formatQuantity(need.pledgedQuantity, need.unit)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t("eventDetail.receivedQty")}:</span>
                        <span className="text-teal-700 font-semibold">
                          {formatQuantity(need.receivedQuantity, need.unit)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t("eventDetail.distributedQty")}:</span>
                        <span className="text-emerald-700 font-semibold">
                          {formatQuantity(need.distributedQuantity, need.unit)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                        <span>{t("eventDetail.receivedQty")}</span>
                        <span>{pct}%</span>
                      </div>
                      <ProgressBar
                        value={Math.min(pct, 100)}
                        className="h-2 rounded-full bg-slate-100 overflow-hidden"
                        fillClassName="h-full bg-teal-500 rounded-full"
                      />
                    </div>
                  </div>

                  {isOrganizer ? (
                    <Link
                      href={`/organizer/events/${event.id}`}
                      className="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs transition text-center block"
                    >
                      Sổ tiếp nhận hiện vật →
                    </Link>
                  ) : isAdmin ? (
                    <span className="w-full py-2 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold text-center block">
                      Chế độ kiểm toán
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={event.status !== "PUBLISHED"}
                      onClick={() => handleOpenDonationModal(need)}
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs transition cursor-pointer"
                    >
                      {t("eventDetail.donateBtn")} ({need.itemType})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: TRANSPARENCY TIMELINE */}
      {activeTab === "transparency" && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">{t("eventDetail.transparencyLogsTitle")}</h2>
            <p className="text-sm text-slate-600">
              {t("eventDetail.needsSectionDesc")}
            </p>
          </div>

          {timeline.isLoading ? (
            <p role="status">Đang tải nhật ký…</p>
          ) : timeline.error ? (
            <button type="button" onClick={timeline.refresh}>Tải lại nhật ký</button>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              {t("eventDetail.noLogsYet")}
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-2 sm:before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {logs.map((log) => (
                <div key={log.id} className="relative space-y-1">
                  <div className="absolute -left-6 sm:-left-8 top-1 w-4 h-4 rounded-full bg-teal-600 border-2 border-white ring-2 ring-teal-200" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">{log.action}</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatDateTime(log.timestamp)}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {log.actorName} ({log.actorRole})
                    </span>
                    {log.newStatus && <StatusBadge status={log.newStatus} />}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{log.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: TRIPS */}
      {activeTab === "trips" && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Các Chuyến Xe Điều Phối Cứu Trợ Thực Địa ({trips.length})
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Theo dõi tiến độ di chuyển, các điểm phát quà và lô hàng cứu trợ được vận chuyển cho chiến dịch
              </p>
            </div>
            {isOrganizer && (
              <Link
                href="/organizer/trips"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center gap-1.5 shrink-0"
              >
                <Truck className="w-4 h-4" />
                <span>Bàn Điều Phối Chuyến Xe →</span>
              </Link>
            )}
          </div>

          {transport.isLoading ? (
            <p role="status">Đang tải chuyến xe…</p>
          ) : transport.error ? (
            <button type="button" onClick={transport.refresh}>Tải lại chuyến xe</button>
          ) : trips.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 space-y-3">
              <Truck className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">
                Chưa có chuyến xe nào xuất phát cho chiến dịch này
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ban tổ chức đang trong quá trình tiếp nhận hiện vật tại kho và sắp xếp đội ngũ tình nguyện viên. Các chuyến xe phân phối sẽ được cập nhật tại đây ngay khi có lệnh điều động.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {trips.map((tItem) => {
                const isUserInTrip = user && (tItem.leaderId === user.id || tItem.volunteers?.some((v) => v.userId === user.id));
                return (
                  <div
                    key={tItem.id}
                    className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 hover:border-teal-300 transition-all space-y-5 bg-slate-50/40"
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/60 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded border border-sky-300">
                            {tItem.tripCode}
                          </span>
                          <StatusBadge status={tItem.status} />
                          {isUserInTrip && (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                              ✓ Bạn tham gia chuyến này
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{tItem.name}</h3>
                      </div>

                      <div className="text-xs text-slate-500 space-y-0.5 sm:text-right">
                        <div>Ngày khởi hành: <strong>{new Date(tItem.scheduledDate).toLocaleDateString("vi-VN")}</strong></div>
                        <div>Tập kết: <strong>{tItem.departurePoint}</strong></div>
                      </div>
                    </div>

                    {/* Leader & Crew summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-slate-400 font-medium text-[10px] uppercase block">Trưởng đoàn xe</span>
                        <strong className="text-slate-900 mt-0.5 block">{tItem.leader?.name || "TNV Trưởng đoàn"}</strong>
                        {tItem.leader?.phone && <span className="text-slate-500 text-[11px]">📞 {tItem.leader.phone}</span>}
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-slate-400 font-medium text-[10px] uppercase block">Lực lượng TNV</span>
                        <strong className="text-slate-900 mt-0.5 block">{tItem.volunteers?.length || 0} tình nguyện viên</strong>
                        <span className="text-slate-500 text-[11px]">Đã phân công xe</span>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-slate-400 font-medium text-[10px] uppercase block">Hàng hóa chuyên chở</span>
                        <strong className="text-slate-900 mt-0.5 block">{tItem.batches?.length || 0} Lô cứu trợ</strong>
                        <span className="text-slate-500 text-[11px] truncate block">
                          {tItem.batches?.map((b) => `${b.totalQuantity} ${b.unit} ${b.itemType}`).join(", ") || "Đang đóng gói"}
                        </span>
                      </div>
                    </div>

                    {/* Delivery stops */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        Lộ Trình Các Điểm Cứu Trợ ({tItem.points?.length || 0} điểm)
                      </span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {tItem.points?.map((pt) => (
                          <div key={pt.id} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-xs text-slate-900">{pt.order}. {pt.name}</h4>
                                <p className="text-[11px] text-slate-500 mt-0.5">{pt.address}</p>
                              </div>
                              <StatusBadge status={pt.status} />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                              <span>Hộ thụ hưởng: <strong>{pt.plannedHouseholds || 50} hộ</strong></span>
                              {pt.contactPerson && <span className="truncate max-w-[140px]">{pt.contactPerson}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {isUserInTrip && (
                      <div className="pt-2 flex justify-end">
                        <Link
                          href="/my/activities"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline"
                        >
                          <span>Xem chi tiết lệnh điều động & điểm danh tại Sổ Hoạt Động Của Tôi →</span>
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VOLUNTEER APPLICATION MODAL */}
      {volunteerModalOpen && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
                  {t("eventDetail.applyModalTitle")}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">
                  {selectedRole.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVolunteerModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitVolunteerApplication} className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-1 text-xs text-slate-600">
                <p>
                  <strong>{t("events.title")}:</strong> {event.title}
                </p>
                <p>
                  <strong>{t("common.details")}:</strong> {selectedRole.description}
                </p>
                <p>
                  <strong>{t("eventDetail.applicantName")}:</strong> {user?.name} ({user?.email})
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  {t("eventDetail.volunteerNoteLabel")}
                </label>
                <textarea
                  rows={3}
                  value={volunteerNote}
                  onChange={(e) => setVolunteerNote(e.target.value)}
                  placeholder={t("eventDetail.volunteerNotePlaceholder")}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVolunteerModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingVolunteer}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {submittingVolunteer ? t("common.loading") : t("eventDetail.submitApplyBtn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DONATION PLEDGE MODAL */}
      {donationModalOpen && selectedNeed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setDonationModalOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {createdTrackingId ? (
              /* Success State with Tracking ID */
              <div className="text-center space-y-5 py-4">
                <button
                  type="button"
                  onClick={() => setDonationModalOpen(false)}
                  aria-label="Đóng thông báo"
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-bold text-slate-900">{t("eventDetail.donateSuccessTitle")}</h3>
                  <p className="text-xs text-slate-600">
                    {t("eventDetail.donateSuccessDesc")}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {t("eventDetail.copyTrackingId")}
                  </span>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-xl font-extrabold font-mono text-teal-700">
                      {createdTrackingId}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(createdTrackingId);
                        showToast(`${t("common.copied")}: ${createdTrackingId}`, "success");
                      }}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      title={t("eventDetail.copyTrackingId")}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Link
                    href={`/track/${createdTrackingId}`}
                    className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <span>{t("eventDetail.viewTrackingTimeline")}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/my/donations"
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center"
                  >
                    {t("nav.myDonations")}
                  </Link>
                </div>
              </div>
            ) : (
              /* Pledge Form */
              <>
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
                      {t("eventDetail.donateModalTitle")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <h3 className="text-lg font-bold text-slate-900">
                        {selectedNeed.itemType}
                      </h3>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                        {t("common.unit")}: {selectedNeed.unit}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDonationModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmitDonation} className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs space-y-1">
                    <p className="text-slate-700">
                      <strong>{t("eventDetail.targetQty")}:</strong>{" "}
                      {formatQuantity(selectedNeed.targetQuantity, selectedNeed.unit)}
                    </p>
                    <p className="text-slate-700">
                      <strong>{t("eventDetail.pledgedQty")}:</strong>{" "}
                      {formatQuantity(selectedNeed.pledgedQuantity, selectedNeed.unit)}
                    </p>
                    <p className="text-slate-700">
                      <strong>{t("eventDetail.receivedQty")}:</strong>{" "}
                      {formatQuantity(selectedNeed.receivedQuantity, selectedNeed.unit)}
                    </p>
                  </div>

                  {/* Quantity input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      {t("eventDetail.pledgeQtyLabel", { unit: selectedNeed.unit })}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        required
                        value={donationQuantity}
                        onChange={(e) =>
                          setDonationQuantity(
                            e.target.value === "" ? "" : Number(e.target.value)
                          )
                        }
                        placeholder={`e.g. 50`}
                        className="flex-1 p-3 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-teal-500"
                      />
                      <span className="px-3 py-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
                        {selectedNeed.unit}
                      </span>
                    </div>
                  </div>

                  {/* Target Exceeded Non-Blocking Warning */}
                  {exceedsTarget && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2 animate-in fade-in">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        {t("eventDetail.targetWarning", {
                          qty: currentQtyNum,
                          unit: selectedNeed.unit,
                          current: selectedNeed.pledgedQuantity,
                          target: selectedNeed.targetQuantity,
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      {t("eventDetail.donorNotesLabel")}
                    </label>
                    <textarea
                      rows={2}
                      value={donationNote}
                      onChange={(e) => setDonationNote(e.target.value)}
                      placeholder={t("eventDetail.donorNotesPlaceholder")}
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      {t("trips.photoUrlLabel")}
                    </label>
                    <input
                      type="url"
                      value={donationPhotoUrl}
                      onChange={(e) => setDonationPhotoUrl(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setDonationModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingDonation}
                      className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {submittingDonation ? t("common.loading") : t("eventDetail.submitDonateBtn")}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
