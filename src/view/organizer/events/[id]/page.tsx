"use client";

import React, { useState, useCallback, use } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { eventService } from "@/services/eventService";
import { organizerService } from "@/services/organizerService";
import { useOrganizerList, useOrganizerQuery } from "@/hooks/useOrganizerQuery";
import { OrganizerLoadError, OrganizerPagination } from "@/components/ui/OrganizerLoadState";
import { uploadService } from "@/services/uploadService";
import { volunteerService } from "@/services/volunteerService";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getCategoryLabel } from "@/lib/constants";
import {
  Calendar,
  MapPin,
  Users,
  Package,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  Mail,
  UserCheck,
  Globe,
  Ban,
  Layers,
  ArrowUpRight,
  Loader2,
  AlertCircle,
  Check,
  X,
  FileText,
  Building2,
  Sparkles,
  Edit,
  Plus,
  Trash2,
  Save,
  UploadCloud,
} from "lucide-react";
import type { EventStatus } from "@/types";

export default function OrganizerEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const eventId = resolvedParams.id;

  const { user, isOrganizer } = useAuth();
  const { showToast } = useToast();
  const { formatDate, formatDateTime } = useTranslation();

  const [activeTab, setActiveTab] = useState<"volunteers" | "donations" | "info">("volunteers");
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState<string>("ALL");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Edit Event Modal State
  const [showEditEventModal, setShowEditEventModal] = useState(false);
  const [isUpdatingEvent, setIsUpdatingEvent] = useState(false);
  const [isUploadingEditImage, setIsUploadingEditImage] = useState(false);
  const [editEventForm, setEditEventForm] = useState({
    title: "",
    description: "",
    location: "",
    contactPerson: "",
    contactPhone: "",
    startDate: "",
    endDate: "",
    imageUrl: "",
  });

  // Add Donation Need Modal State
  const [showAddNeedModal, setShowAddNeedModal] = useState(false);
  const [isAddingNeed, setIsAddingNeed] = useState(false);
  const [newNeedForm, setNewNeedForm] = useState({
    itemTypeId: "",
    unitId: "",
    targetQuantity: 100,
    notes: "",
  });

  const actorId = user && (isOrganizer || user.systemRole === "ADMIN") ? user.id : undefined;
  const scope = actorId ? `${actorId}:${eventId}` : null;
  const loadWorkspace = useCallback(
    (signal: AbortSignal) => organizerService.getEventWorkspace(eventId, signal),
    [eventId],
  );
  const workspace = useOrganizerQuery(scope, loadWorkspace);
  const workspaceData = workspace.data;
  const event = workspaceData?.event;
  const volunteerList = useOrganizerList(
    actorId, eventId, organizerService.eventVolunteers, undefined, volunteerStatusFilter,
    activeTab === "volunteers",
  );
  const donationList = useOrganizerList(
    actorId, eventId, organizerService.eventDonations, undefined, undefined, activeTab === "donations",
  );
  const loadRequirements = useCallback(
    (signal: AbortSignal) => organizerService.getEventRequirements(eventId, signal),
    [eventId],
  );
  const requirements = useOrganizerQuery(activeTab === "info" ? scope : null, loadRequirements);
  const loadCatalogs = useCallback(async () => {
    const [items, units] = await Promise.all([eventService.getItemTypes(), eventService.getUnits()]);
    return { items, units };
  }, []);
  const catalogs = useOrganizerQuery(showAddNeedModal ? actorId ?? null : null, loadCatalogs);
  const itemTypes = catalogs.data?.items ?? [];
  const units = catalogs.data?.units ?? [];
  const itemTypeId = newNeedForm.itemTypeId || itemTypes[0]?.id;
  const unitId = newNeedForm.unitId || units[0]?.id;

  // Handle Edit Image Upload
  const handleEditImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingEditImage(true);
    try {
      const res = await uploadService.uploadFile(file);
      setEditEventForm((prev) => ({ ...prev, imageUrl: res.url }));
      showToast("Tải ảnh bìa chiến dịch thành công!", "success");
    } catch (err: any) {
      showToast(err.message || "Không thể tải lên hình ảnh", "error");
    } finally {
      setIsUploadingEditImage(false);
    }
  };

  // Handle Edit Event
  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !event) return;
    setIsUpdatingEvent(true);
    try {
      const updated = await eventService.update(event.id, editEventForm, user);
      workspace.updateData((data) => ({ ...data, event: updated }));
      showToast("Cập nhật thông tin chiến dịch thành công!", "success");
      setShowEditEventModal(false);
    } catch (err: any) {
      showToast(err.message || "Cập nhật chiến dịch thất bại", "error");
    } finally {
      setIsUpdatingEvent(false);
    }
  };

  // Handle Open Add Need Modal
  const handleOpenAddNeedModal = () => {
    setNewNeedForm({ itemTypeId: "", unitId: "", targetQuantity: 100, notes: "" });
    setShowAddNeedModal(true);
  };

  // Handle Add Donation Need
  const handleAddDonationNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !itemTypeId || !unitId) return;
    setIsAddingNeed(true);
    try {
      await eventService.addDonationNeed(event.id, { ...newNeedForm, itemTypeId, unitId });
      showToast("Thêm nhu cầu cứu trợ thành công!", "success");
      setShowAddNeedModal(false);
      workspace.updateData((data) => ({ ...data, needCount: data.needCount + 1 }));
      requirements.refresh();
    } catch (err: any) {
      showToast(err.message || "Không thể thêm nhu cầu", "error");
    } finally {
      setIsAddingNeed(false);
    }
  };

  // Handle Remove Donation Need
  const handleRemoveDonationNeed = async (needId: string) => {
    if (!event) return;
    if (!confirm("Bạn có chắc chắn muốn xóa nhu cầu hiện vật này khỏi chiến dịch nháp?")) return;
    try {
      await eventService.removeDonationNeed(event.id, needId);
      showToast("Đã xóa nhu cầu hiện vật", "info");
      workspace.updateData((data) => ({ ...data, needCount: Math.max(0, data.needCount - 1) }));
      requirements.updateData((data) => ({ ...data, donationNeeds: data.donationNeeds.filter((need) => need.id !== needId) }));
    } catch (err: any) {
      showToast(err.message || "Không thể xóa nhu cầu", "error");
    }
  };

  // Handle Volunteer Application Review (Approve / Reject)
  const handleReviewVolunteer = async (appId: string, status: "APPROVED" | "REJECTED") => {
    if (!user || actionLoadingId) return;
    setActionLoadingId(appId);
    try {
      const updated = await volunteerService.reviewApplication(appId, status, user);
      volunteerList.updateData((page) => ({
        ...page,
        items: page.items.flatMap((row) => {
          if (row.id !== updated.id) return [row];
          if (volunteerStatusFilter !== "ALL" && updated.status !== volunteerStatusFilter) return [];
          return [{ ...row, ...updated, user: updated.user ?? row.user, role: updated.role ?? row.role }];
        }),
      }));
      workspace.refresh();
      if (volunteerStatusFilter !== "ALL") volunteerList.refresh();
      showToast(
        status === "APPROVED"
          ? "Đã phê duyệt đơn đăng ký tình nguyện viên!"
          : "Đã từ chối đơn đăng ký.",
        status === "APPROVED" ? "success" : "info"
      );
    } catch (err: any) {
      showToast(err?.message || "Thao tác thất bại", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Event Status Change
  const handleStatusChange = async (newStatus: EventStatus) => {
    if (!user || !event) return;
    try {
      const updated = await eventService.changeStatus(event.id, newStatus, user);
      workspace.updateData((data) => ({ ...data, event: updated }));
      showToast(`Đã chuyển trạng thái chiến dịch: ${newStatus}`, "success");
    } catch (err: any) {
      showToast(err?.message || "Không thể đổi trạng thái", "error");
    }
  };

  // Role Gate: Only organizer or system admin
  if (!user || (!isOrganizer && user.systemRole !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-3xl border border-[#E5E7E0] text-center shadow-sm space-y-4">
        <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
        <h2 className="text-lg font-bold text-[#1C2B24]">Yêu Cầu Quyền Ban Tổ Chức</h2>
        <p className="text-xs text-[#5F6F66]">
          Khu vực quản lý chiến dịch chỉ dành cho tài khoản thuộc Ban tổ chức cứu trợ.
        </p>
        <button
          onClick={() => { window.location.href = "/login"; }}
          className="w-full py-2.5 bg-[#1F4D36] hover:bg-[#153a28] text-white rounded-full text-xs font-bold transition cursor-pointer"
        >
          Đăng nhập vai trò Ban tổ chức (Demo)
        </button>
      </div>
    );
  }

  if (workspace.isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#1F4D36]" />
        <span className="text-xs font-semibold text-[#5F6F66]">Đang tải dữ liệu điều phối chiến dịch...</span>
      </div>
    );
  }

  if (!workspaceData || !event) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-[#E5E7E0] text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <OrganizerLoadError error={workspace.error} retry={workspace.refresh} label="Không thể tải thông tin chiến dịch" />
        <Link
          href="/organizer/events"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1F4D36] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về danh sách chiến dịch</span>
        </Link>
      </div>
    );
  }

  // Ownership authorization check: Event must belong to user's activeOrganization or an organization where user is ORGANIZER (or user is system ADMIN)
  const counts = workspaceData.volunteerCounts;
  const pendingVolunteersCount = counts.PENDING ?? 0;
  const approvedVolunteersCount = counts.APPROVED ?? 0;
  const volunteerCount = Object.values(counts).reduce((total, count) => total + count, 0);
  const { donationCount, needCount, totalRequiredVolunteers } = workspaceData;
  const filteredVolunteers = volunteerList.data?.items ?? [];
  const donations = donationList.data?.items ?? [];

  return (
    <div className="w-full space-y-5 pb-10">
      {/* Top Breadcrumb & Back */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/organizer/events"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F4D36] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Bàn Chiến dịch</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href={`/events/${event.id}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
            title="Mở giao diện người dân nhìn thấy"
          >
            <span>Trang công khai</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Main Campaign Management Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E5E7E0] shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Bàn Quản Lý Chiến Dịch
              </span>
              <StatusBadge status={event.status} />
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {getCategoryLabel(event.category)}
              </span>
              <span className="text-xs text-[#5F6F66]">
                Khu vực: <strong className="text-[#1C2B24]">{event.area}</strong>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C2B24] tracking-tight">
              {event.title}
            </h1>

            <div className="flex flex-wrap gap-y-2 gap-x-5 text-xs text-[#5F6F66]">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#1F4D36] shrink-0" />
                {event.location}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#1F4D36] shrink-0" />
                {formatDate(event.startDate)} — {formatDate(event.endDate)}
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-[#1F4D36] shrink-0" />
                {event.contactPerson} ({event.contactPhone})
              </span>
            </div>
          </div>

          {/* Organizer Quick Actions for this campaign */}
          <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end justify-center shrink-0 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider hidden lg:block">
              Thao tác chiến dịch:
            </span>

            <button
              type="button"
              onClick={() => {
                setEditEventForm({
                  title: event.title,
                  description: event.description || "",
                  location: event.location,
                  contactPerson: event.contactPerson,
                  contactPhone: event.contactPhone,
                  startDate: event.startDate ? new Date(event.startDate).toISOString().split("T")[0] : "",
                  endDate: event.endDate ? new Date(event.endDate).toISOString().split("T")[0] : "",
                  imageUrl: event.imageUrl || "",
                });
                setShowEditEventModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-slate-600" />
              <span>Chỉnh sửa thông tin</span>
            </button>

            {event.status === "DRAFT" && (
              <button
                type="button"
                onClick={() => handleStatusChange("PUBLISHED")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1F4D36] hover:bg-[#153a28] text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Phát động công khai</span>
              </button>
            )}

            {event.status === "PUBLISHED" && (
              <>
                <button
                  type="button"
                  onClick={() => handleStatusChange("CLOSED")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold transition cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Đóng tiếp nhận</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Bạn có chắc chắn muốn hủy chiến dịch này không?")) {
                      handleStatusChange("CANCELLED");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Hủy chiến dịch</span>
                </button>
              </>
            )}

            {event.status === "CLOSED" && user?.systemRole === "ADMIN" && (
              <button
                type="button"
                onClick={() => handleStatusChange("PUBLISHED")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Mở lại tiếp nhận</span>
              </button>
            )}
          </div>
        </div>

        {/* Campaign Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-[#E5E7E0]">
            <span className="text-[11px] font-bold text-[#5F6F66] uppercase">Đơn TNV chờ duyệt</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{pendingVolunteersCount}</div>
            <p className="text-[11px] text-[#5F6F66] mt-0.5">Cần bạn xem xét</p>
          </div>

          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-[#E5E7E0]">
            <span className="text-[11px] font-bold text-[#5F6F66] uppercase">TNV Đã duyệt</span>
            <div className="text-2xl font-black text-[#1F4D36] mt-1">
              {approvedVolunteersCount} / {totalRequiredVolunteers}
            </div>
            <p className="text-[11px] text-[#5F6F66] mt-0.5">Chỉ tiêu thực địa</p>
          </div>

          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-[#E5E7E0]">
            <span className="text-[11px] font-bold text-[#5F6F66] uppercase">Lượt gửi hiện vật</span>
            <div className="text-2xl font-black text-[#F28C1B] mt-1">{donationCount}</div>
            <p className="text-[11px] text-[#5F6F66] mt-0.5">Đã đăng ký chuyển về kho</p>
          </div>

          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-[#E5E7E0]">
            <span className="text-[11px] font-bold text-[#5F6F66] uppercase">Danh mục nhu yếu phẩm</span>
            <div className="text-2xl font-black text-slate-800 mt-1">{needCount}</div>
            <p className="text-[11px] text-[#5F6F66] mt-0.5">Mặt hàng đang vận động</p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab("volunteers")}
          className={`flex items-center gap-2 px-4 py-2 rounded-full transition cursor-pointer whitespace-nowrap ${
            activeTab === "volunteers"
              ? "bg-[#1F4D36] text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E5E7E0]"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Duyệt Đơn Tình Nguyện Viên ({volunteerCount})</span>
          {pendingVolunteersCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black flex items-center justify-center">
              {pendingVolunteersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("donations")}
          className={`flex items-center gap-2 px-4 py-2 rounded-full transition cursor-pointer whitespace-nowrap ${
            activeTab === "donations"
              ? "bg-[#1F4D36] text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E5E7E0]"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Hiện Vật Tiếp Nhận ({donationCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("info")}
          className={`flex items-center gap-2 px-4 py-2 rounded-full transition cursor-pointer whitespace-nowrap ${
            activeTab === "info"
              ? "bg-[#1F4D36] text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E5E7E0]"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Chỉ Tiêu & Nhu Cầu</span>
        </button>
      </div>

      {/* TAB 1: DUYỆT ĐƠN TÌNH NGUYỆN VIÊN */}
      {activeTab === "volunteers" && (
        <div className="space-y-4">
          {/* Volunteer Status Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E5E7E0]">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              <span className="text-[11px] font-bold text-slate-400 mr-1">Lọc đơn:</span>
              {[
                { key: "ALL", label: `Tất cả (${volunteerCount})` },
                { key: "PENDING", label: `Chờ duyệt (${pendingVolunteersCount})` },
                { key: "APPROVED", label: `Đã chấp thuận (${approvedVolunteersCount})` },
                { key: "REJECTED", label: `Đã từ chối (${counts.REJECTED ?? 0})` },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => { volunteerList.first(); setVolunteerStatusFilter(f.key); }}
                  className={`px-3 py-1 rounded-full font-bold transition cursor-pointer ${
                    volunteerStatusFilter === f.key
                      ? "bg-[#1F4D36] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-[#5F6F66]">
              Ban tổ chức bấm <strong>Chấp thuận</strong> hoặc <strong>Từ chối</strong> trực tiếp trên từng đơn.
            </p>
          </div>

          <OrganizerLoadError error={volunteerList.error} retry={volunteerList.refresh} />
          {volunteerList.isLoading ? (
            <p role="status" className="py-10 text-center text-sm text-slate-600">Đang tải dữ liệu...</p>
          ) : volunteerList.error && !volunteerList.data ? null : filteredVolunteers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E7E0] space-y-3">
              <Users className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-[#5F6F66]">
                {volunteerStatusFilter === "ALL"
                  ? "Chưa có tình nguyện viên nào nộp đơn ứng tuyển cho chiến dịch này."
                  : "Không có đơn ứng tuyển nào trong trạng thái đã chọn."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredVolunteers.map((app) => (
                <div
                  key={app.id}
                  className="bg-white rounded-3xl p-5 border border-[#E5E7E0] shadow-xs flex flex-col justify-between space-y-4 hover:border-[#1F4D36]/40 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-[#1F4D36]/10 text-[#1F4D36] font-bold text-xs flex items-center justify-center">
                          {app.user?.name?.charAt(0) || "U"}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-[#1C2B24]">{app.user?.name || "Ứng viên"}</h4>
                          <span className="text-[10px] text-[#5F6F66] font-mono">{app.user?.email}</span>
                        </div>
                      </div>
                      <StatusBadge status={app.status} />
                    </div>

                    <div className="p-3 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Vị trí ứng tuyển:</span>
                        <strong className="text-[#1F4D36]">{app.role?.name || "TNV thực địa"}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Số điện thoại:</span>
                        <span className="font-mono font-semibold text-slate-700">{app.user?.phone || "09xx"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Ngày nộp đơn:</span>
                        <span>{formatDateTime(app.createdAt)}</span>
                      </div>
                      {app.note && (
                        <div className="pt-1 border-t border-slate-200">
                          <span className="text-slate-500 block text-[11px]">Ghi chú / Nguyện vọng:</span>
                          <p className="text-slate-700 italic mt-0.5">&ldquo;{app.note}&rdquo;</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions: Approve / Reject Buttons */}
                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                    {app.status === "PENDING" ? (
                      <>
                        <button
                          type="button"
                          disabled={actionLoadingId === app.id}
                          onClick={() => handleReviewVolunteer(app.id, "REJECTED")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Từ chối</span>
                        </button>

                        <button
                          type="button"
                          disabled={actionLoadingId === app.id}
                          onClick={() => handleReviewVolunteer(app.id, "APPROVED")}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1F4D36] hover:bg-[#153a28] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
                        >
                          {actionLoadingId === app.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Chấp thuận</span>
                        </button>
                      </>
                    ) : app.status === "APPROVED" ? (
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã được duyệt tham gia
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReviewVolunteer(app.id, "REJECTED")}
                          className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Hủy duyệt
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" />
                          Đã từ chối
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReviewVolunteer(app.id, "APPROVED")}
                          className="text-[11px] font-bold text-[#1F4D36] hover:underline cursor-pointer"
                        >
                          Duyệt lại
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <OrganizerPagination skip={volunteerList.skip} nextSkip={volunteerList.data?.nextSkip} previous={volunteerList.previous} next={volunteerList.next} isLoading={volunteerList.isLoading} />
        </div>
      )}

      {/* TAB 2: HIỆN VẬT QUYÊN GÓP */}
      {activeTab === "donations" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-[#E5E7E0]">
            <div>
              <h3 className="font-extrabold text-sm text-[#1C2B24]">Danh sách hiện vật quyên góp</h3>
              <p className="text-xs text-[#5F6F66]">
                Theo dõi các phần hiện vật người dân đã cam kết gửi về kho của chiến dịch này.
              </p>
            </div>
            <Link
              href="/organizer/inventory"
              className="px-3.5 py-1.5 rounded-full bg-[#1F4D36] hover:bg-[#153a28] text-white text-xs font-bold transition"
            >
              Vào Sổ Kho Bãi →
            </Link>
          </div>

          <OrganizerLoadError error={donationList.error} retry={donationList.refresh} />
          {donationList.isLoading ? (
            <p role="status" className="py-10 text-center text-sm text-slate-600">Đang tải dữ liệu...</p>
          ) : donationList.error && !donationList.data ? null : donations.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E7E0] space-y-3">
              <Package className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-[#5F6F66]">
                Chưa có lượt cam kết hiện vật nào cho chiến dịch này.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-[#E5E7E0] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-[#FAF9F6] text-[#1C2B24] uppercase font-bold text-[11px] border-b border-[#E5E7E0]">
                    <tr>
                      <th className="py-3.5 px-4">Mã Vận Đơn</th>
                      <th className="py-3.5 px-4">Nhà Hảo Tâm</th>
                      <th className="py-3.5 px-4">Hiện Vật & Số Lượng</th>
                      <th className="py-3.5 px-4">Trạng Thái</th>
                      <th className="py-3.5 px-4">Lô Gom Hàng</th>
                      <th className="py-3.5 px-4">Ngày Đóng Góp</th>
                      <th className="py-3.5 px-4 text-right">Chi Tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {donations.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-[#1F4D36]">
                          {d.trackingId}
                        </td>
                        <td className="py-3 px-4 text-[#1C2B24] font-semibold">
                          {d.donor?.name || "Ẩn danh"}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#1C2B24]">
                          {d.quantity} {d.unit} {d.itemType}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={d.status} />
                        </td>
                        <td className="py-3 px-4">
                          {d.batch ? (
                            <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px] font-bold">
                              {d.batch.batchCode}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa đóng lô</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {formatDate(d.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            href={`/track/${d.trackingId}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-[#1F4D36] hover:underline font-bold text-xs"
                          >
                            <span>Truy vết</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <OrganizerPagination skip={donationList.skip} nextSkip={donationList.data?.nextSkip} previous={donationList.previous} next={donationList.next} isLoading={donationList.isLoading} />
        </div>
      )}

      {/* TAB 3: CHỈ TIÊU & NHU CẦU */}
      {activeTab === "info" && <OrganizerLoadError error={requirements.error} retry={requirements.refresh} />}
      {activeTab === "info" && requirements.isLoading && (
        <p role="status" className="py-10 text-center text-sm text-slate-600">Đang tải chỉ tiêu và nhu cầu...</p>
      )}
      {activeTab === "info" && requirements.data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Volunteer Roles */}
          <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-xs space-y-4">
            <h3 className="font-extrabold text-base text-[#1C2B24] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1F4D36]" />
              <span>Chỉ tiêu vị trí tình nguyện viên</span>
            </h3>

            <div className="space-y-3">
              {requirements.data.volunteerRoles.map((role) => (
                <div
                  key={role.id}
                  className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-[#1C2B24]">{role.name}</h4>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {role.approvedQuantity} / {role.requiredQuantity} chỉ tiêu
                    </span>
                  </div>
                  <p className="text-xs text-[#5F6F66]">{role.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Donation Needs */}
          <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#1C2B24] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#F28C1B]" />
                <span>Nhu cầu hiện vật tiếp nhận</span>
              </h3>
              {event.status === "DRAFT" && (
                <button
                  type="button"
                  onClick={handleOpenAddNeedModal}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-[#F28C1B] border border-orange-200 text-xs font-bold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm mặt hàng</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {requirements.data.donationNeeds.map((need) => {
                const pct =
                  need.targetQuantity > 0
                    ? Math.min(100, Math.round((need.receivedQuantity / need.targetQuantity) * 100))
                    : 100;
                return (
                  <div
                    key={need.id}
                    className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] space-y-2 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#1C2B24]">{need.itemType}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#1F4D36]">{pct}%</span>
                        {event.status === "DRAFT" && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDonationNeed(need.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            title="Xóa mục này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] text-[#5F6F66]">
                      <div>
                        Mục tiêu: <strong>{need.targetQuantity} {need.unit}</strong>
                      </div>
                      <div>
                        Đã cam kết: <strong className="text-blue-700">{need.pledgedQuantity}</strong>
                      </div>
                      <div>
                        Đã nhập kho: <strong className="text-emerald-700">{need.receivedQuantity}</strong>
                      </div>
                    </div>

                    <ProgressBar
                      value={pct}
                      className="h-1.5 rounded-full bg-slate-200 overflow-hidden"
                      fillClassName="h-full bg-[#1F4D36] rounded-full transition-all"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CHỈNH SỬA CHIẾN DỊCH */}
      {showEditEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Edit className="w-5 h-5 text-emerald-600" />
                <span>Chỉnh Sửa Thông Tin Chiến Dịch</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowEditEventModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề chiến dịch *
                </label>
                <input
                  type="text"
                  required
                  value={editEventForm.title}
                  onChange={(e) => setEditEventForm({ ...editEventForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mô tả chi tiết mục tiêu cứu trợ
                </label>
                <textarea
                  rows={3}
                  value={editEventForm.description}
                  onChange={(e) => setEditEventForm({ ...editEventForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa bàn thực hiện *
                </label>
                <input
                  type="text"
                  required
                  value={editEventForm.location}
                  onChange={(e) => setEditEventForm({ ...editEventForm, location: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ảnh bìa chiến dịch (Banner / Poster)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editEventForm.imageUrl}
                    onChange={(e) => setEditEventForm({ ...editEventForm, imageUrl: e.target.value })}
                    placeholder="https://... hoặc tải ảnh từ máy tính"
                    className="flex-1 px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer border border-slate-200 shrink-0">
                    {isUploadingEditImage ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    ) : (
                      <UploadCloud className="w-4 h-4 text-emerald-600" />
                    )}
                    <span>{isUploadingEditImage ? "Đang tải..." : "Tải ảnh"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleEditImageFileChange}
                      className="hidden"
                      disabled={isUploadingEditImage}
                    />
                  </label>
                </div>
                {editEventForm.imageUrl && (
                  <div className="mt-2 relative w-full h-28 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editEventForm.imageUrl}
                      alt="Event cover preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Người phụ trách liên hệ *
                  </label>
                  <input
                    type="text"
                    required
                    value={editEventForm.contactPerson}
                    onChange={(e) => setEditEventForm({ ...editEventForm, contactPerson: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Số điện thoại liên lạc *
                  </label>
                  <input
                    type="tel"
                    required
                    value={editEventForm.contactPhone}
                    onChange={(e) => setEditEventForm({ ...editEventForm, contactPhone: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ngày bắt đầu *
                  </label>
                  <input
                    type="date"
                    required
                    value={editEventForm.startDate}
                    onChange={(e) => setEditEventForm({ ...editEventForm, startDate: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ngày kết thúc
                  </label>
                  <input
                    type="date"
                    value={editEventForm.endDate}
                    onChange={(e) => setEditEventForm({ ...editEventForm, endDate: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditEventModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingEvent}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                >
                  {isUpdatingEvent ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isUpdatingEvent ? "Đang lưu..." : "Lưu thay đổi"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: THÊM NHU CẦU HIỆN VẬT */}
      {showAddNeedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-[#F28C1B]" />
                <span>Thêm Nhu Cầu Hiện Vật Mới</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddNeedModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDonationNeed} className="space-y-4">
              <OrganizerLoadError error={catalogs.error} retry={catalogs.refresh} label="Không thể tải danh mục hiện vật" />
              {catalogs.isLoading && <p role="status" className="text-xs text-slate-600">Đang tải danh mục...</p>}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Loại hàng cứu trợ *
                </label>
                <select
                  required
                  value={itemTypeId ?? ""}
                  onChange={(e) => setNewNeedForm({ ...newNeedForm, itemTypeId: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  {itemTypes.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} ({it.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Đơn vị tính *
                  </label>
                  <select
                    required
                    value={unitId ?? ""}
                    onChange={(e) => setNewNeedForm({ ...newNeedForm, unitId: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Chỉ tiêu tiếp nhận *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newNeedForm.targetQuantity}
                    onChange={(e) => setNewNeedForm({ ...newNeedForm, targetQuantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ghi chú tiêu chuẩn tiếp nhận
                </label>
                <input
                  type="text"
                  placeholder="VD: Còn hạn dùng tối thiểu 6 tháng, đóng thùng..."
                  value={newNeedForm.notes}
                  onChange={(e) => setNewNeedForm({ ...newNeedForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddNeedModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isAddingNeed || !itemTypeId || !unitId}
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                >
                  {isAddingNeed ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{isAddingNeed ? "Đang thêm..." : "Thêm vào chiến dịch"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
