"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { eventService, type EnrichedEvent, type CreateEventInput } from "@/services/eventService";
import { uploadService } from "@/services/uploadService";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AddressSelector } from "@/components/ui/AddressSelector";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { DatePicker } from "@/components/ui/DatePicker";
import { SUPPORT_CATEGORIES, type SupportCategoryId } from "@/lib/constants";
import type { ItemType, Unit } from "@/types";
import { 
  Calendar, Plus, Trash2, Globe, 
  Ban, CheckCircle, MapPin, Users, Package, 
  X, Loader2, ArrowUpRight, UploadCloud, Truck,
  Clock, Lock, Send, AlertTriangle
} from "lucide-react";

export default function OrganizerEventsPage() {
  const { user, activeOrganization, isOrganizer, loginAsDemo } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate } = useTranslation();

  const [events, setEvents] = useState<EnrichedEvent[]>([]);
  const [catalogItemTypes, setCatalogItemTypes] = useState<ItemType[]>([]);
  const [catalogUnits, setCatalogUnits] = useState<Unit[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);

  // Create Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [newForm, setNewForm] = useState<CreateEventInput>({
    title: "",
    description: "",
    location: "UBND Xã Hòa Phong, Huyện Hòa Vang, TP. Đà Nẵng",
    area: "Hòa Vang",
    startDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    endDate: new Date(Date.now() + 86400000 * 7).toISOString().split("T")[0],
    contactPerson: user?.name || "Ban Tổ Chức",
    contactPhone: user?.phone || "0905123456",
    contactEmail: user?.email || "contact@openaid.demo",
    imageUrl: "https://images.unsplash.com/photo-1547082299-de196ea013d6?w=800&auto=format&fit=crop&q=80",
    category: "disaster_relief",
    organizationId: activeOrganization?.id || "",
    publishImmediately: true,
    volunteerRoles: [
      { name: "Phân phát quà cứu trợ", description: "Hỗ trợ trao quà tận tay bà con vùng ngập", requiredQuantity: 10 },
      { name: "Bốc xếp & Điều phối kho", description: "Bốc dỡ gạo, mì từ xe tải vào điểm tập kết", requiredQuantity: 5 },
    ],
    donationNeeds: [
      { itemType: "Gạo tẻ", unit: "kg", targetQuantity: 500 },
      { itemType: "Nước khoáng", unit: "thùng", targetQuantity: 200 },
      { itemType: "Mì ăn liền", unit: "thùng", targetQuantity: 300 },
    ],
  });

  const loadData = useCallback(async () => {
    if (!activeOrganization) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const list = await eventService.getAll({
        organizationId: activeOrganization.id,
        includeDrafts: true,
      });
      setEvents(list);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [activeOrganization]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    Promise.all([
      eventService.getItemTypes().catch(() => []),
      eventService.getUnits().catch(() => []),
    ]).then(([items, unitList]) => {
      setCatalogItemTypes(items);
      setCatalogUnits(unitList);
      if (unitList.length > 0) {
        const findUnitId = (raw: string) => {
          const lower = raw.trim().toLowerCase();
          const matched = unitList.find((u) => {
            const name = u.name.toLowerCase();
            const code = u.code.toLowerCase();
            if (u.id === raw || name === lower || code === lower) return true;
            if (lower === "kg" && (name.includes("kilogram") || code === "kg")) return true;
            if (lower === "thùng" && (name.includes("thùng") || code.includes("box"))) return true;
            if (lower === "chai" && (name.includes("chai") || code.includes("bottle"))) return true;
            return name.includes(lower) || lower.includes(name);
          });
          return matched?.id || unitList[0].id;
        };
        setNewForm((prev) => ({
          ...prev,
          donationNeeds: prev.donationNeeds.map((need) => ({
            ...need,
            unit: findUnitId(need.unit),
          })),
        }));
      }
    });
  }, []);

  useEffect(() => {
    if (!showCreateModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showCreateModal]);

  // Handle status changes
  const handleStatusChange = async (eventId: string, newStatus: any) => {
    if (!user) return;
    try {
      await eventService.changeStatus(eventId, newStatus, user);
      showToast(`${t("common.status")}: ${newStatus}`, "success");
      loadData();
    } catch (err: any) {
      showToast(err.message || t("common.error"), "error");
    }
  };

  // Handle delete draft
  const handleDeleteDraft = async (eventId: string) => {
    if (!user) return;
    if (confirm(t("organizer.events.confirmDeleteDraft"))) {
      try {
        await eventService.delete(eventId, user);
        showToast(t("common.success"), "info");
        loadData();
      } catch (err: any) {
        showToast(err.message || t("common.error"), "error");
      }
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const res = await uploadService.uploadFile(file);
      setNewForm((prev) => ({ ...prev, imageUrl: res.url }));
      showToast("Tải ảnh bìa chiến dịch thành công!", "success");
    } catch (err: any) {
      showToast(err.message || "Không thể tải lên hình ảnh", "error");
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Handle Create Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeOrganization) return;
    if (!newForm.title.trim() || !newForm.location.trim()) {
      showToast(t("auth.fillRequired"), "error");
      return;
    }

    setIsSubmitting(true);
    try {
      await eventService.create({
        ...newForm,
        organizationId: activeOrganization.id,
      }, user);
      showToast(
        newForm.publishImmediately
          ? "Chiến dịch đã được gửi lên hệ thống và đang chờ Admin phê duyệt!"
          : "Đã lưu bản nháp chiến dịch thành công!",
        "success"
      );
      setShowCreateModal(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || t("common.error"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user || (!isOrganizer && user.systemRole !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">{t("organizer.dashboard.accessDenied")}</h2>
        <p className="text-xs text-slate-500 mt-1 mb-6">
          {t("organizer.dashboard.accessDeniedDesc")}
        </p>
        <button
          onClick={() => loginAsDemo("organizer@openaid.demo")}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          {t("organizer.dashboard.loginAsOrganizerBtn")}
        </button>
      </div>
    );
  }

  const filteredEvents = events.filter((ev) => {
    if (filterStatus === "ALL") return true;
    return ev.status === filterStatus;
  });

  return (
    <div className="w-full space-y-6 animate-fadeIn pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Calendar className="w-7 h-7 text-emerald-600" />
            {t("organizer.events.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t("organizer.events.subtitle", { org: activeOrganization?.name || "Da Nang Fund" })}
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("organizer.events.createBtn")}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs">
        {[
          { key: "ALL", label: `${t("organizer.events.tabs.all")} (${events.length})` },
          { key: "PENDING_APPROVAL", label: `Đang chờ duyệt (${events.filter(e => e.status === "PENDING_APPROVAL").length})` },
          { key: "PUBLISHED", label: `${t("organizer.events.tabs.published")} (${events.filter(e => e.status === "PUBLISHED").length})` },
          { key: "DRAFT", label: `${t("organizer.events.tabs.draft")} (${events.filter(e => e.status === "DRAFT").length})` },
          { key: "REJECTED", label: `Bị từ chối (${events.filter(e => e.status === "REJECTED").length})` },
          { key: "CLOSED", label: `${t("organizer.events.tabs.closed")} (${events.filter(e => e.status === "CLOSED").length})` },
          { key: "CANCELLED", label: `${t("organizer.events.tabs.cancelled")} (${events.filter(e => e.status === "CANCELLED").length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterStatus === tab.key
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Events Table / Cards */}
      {isLoading ? (
        <div className="py-16 flex justify-center items-center text-slate-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span className="text-xs">{t("common.loading")}</span>
        </div>
      ) : filteredEvents.length > 0 ? (
        <div className="grid grid-cols-1 gap-4">
          {filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-6"
            >
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={ev.status} />
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {t(`categories.${ev.category}`) !== `categories.${ev.category}` ? t(`categories.${ev.category}`) : ev.category}
                  </span>
                  <span className="text-xs text-slate-500">
                    {t("organizer.events.areaLabel")} <strong>{ev.area}</strong>
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors">
                    <Link href={`/organizer/events/${ev.id}`}>
                      {ev.title}
                    </Link>
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {ev.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-y-1 gap-x-5 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {ev.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatDate(ev.startDate)} - {formatDate(ev.endDate)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {t("organizer.events.volunteersCount", { approved: ev.totalApprovedVolunteers, required: ev.totalRequiredVolunteers })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-slate-400" />
                    {t("organizer.events.donationsCount", { count: ev.donationsCount })}
                  </span>
                </div>

                {ev.status === "PENDING_APPROVAL" && (
                  <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Chiến dịch đang chờ Quản trị viên (Admin) xét duyệt trước khi công khai. Các thao tác điều phối tạm thời được khóa.</span>
                  </div>
                )}

                {ev.status === "REJECTED" && (
                  <div className="mt-2 flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <div>
                      <span className="font-semibold">Chiến dịch bị từ chối: </span>
                      <span>{ev.rejectionReason || "Không đạt yêu cầu kiểm duyệt."}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Actions */}
              <div className="lg:border-l lg:pl-6 border-slate-100 flex flex-wrap lg:flex-col items-center lg:items-end justify-center gap-2 shrink-0">
                {ev.status === "PENDING_APPROVAL" ? (
                  <>
                    <div className="px-3.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Đang chờ Admin duyệt</span>
                    </div>
                    <button
                      type="button"
                      disabled
                      title="Đang chờ Admin duyệt — tạm khóa"
                      className="px-3.5 py-1.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-not-allowed opacity-70"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Quản lý & Duyệt đơn</span>
                    </button>
                    <button
                      type="button"
                      disabled
                      title="Chiến dịch chưa được công khai"
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold flex items-center gap-1 cursor-not-allowed opacity-70"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{t("common.viewPublic")}</span>
                    </button>
                    <button
                      type="button"
                      disabled
                      title="Đang chờ Admin duyệt — tạm khóa"
                      className="px-3.5 py-1.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-not-allowed opacity-70"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Phát động chuyến xe</span>
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Bạn có chắc muốn hủy yêu cầu duyệt và hủy chiến dịch này?")) {
                          handleStatusChange(ev.id, "CANCELLED");
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {t("organizer.events.cancelCampaignBtn")}
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/organizer/events/${ev.id}`}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Quản lý & Duyệt đơn</span>
                    </Link>

                    {ev.status === "PUBLISHED" || ev.status === "CLOSED" ? (
                      <Link
                        href={`/events/${ev.id}`}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        {t("common.viewPublic")}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Chiến dịch chưa được công khai"
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-xs font-semibold flex items-center gap-1 cursor-not-allowed opacity-70"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t("common.viewPublic")}</span>
                      </button>
                    )}

                    {(ev.status === "DRAFT" || ev.status === "REJECTED") && (
                      <>
                        <button
                          onClick={() => handleStatusChange(ev.id, "PENDING_APPROVAL")}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{ev.status === "REJECTED" ? "Gửi duyệt lại" : "Gửi Admin duyệt"}</span>
                        </button>
                        {ev.canPhysicalDelete && (
                          <button
                            onClick={() => handleDeleteDraft(ev.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {t("organizer.events.deleteDraftBtn")}
                          </button>
                        )}
                      </>
                    )}

                    {ev.status === "PUBLISHED" && (
                      <>
                        <Link
                          href={`/organizer/trips?eventId=${ev.id}&create=true`}
                          className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Phát động chuyến xe</span>
                        </Link>
                        <button
                          onClick={() => {
                            if (confirm(t("organizer.events.confirmCloseReception"))) {
                              handleStatusChange(ev.id, "CLOSED");
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          {t("organizer.events.closeReceptionBtn")}
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(t("organizer.events.confirmCancelEvent"))) {
                              handleStatusChange(ev.id, "CANCELLED");
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {t("organizer.events.cancelCampaignBtn")}
                        </button>
                      </>
                    )}

                    {ev.status === "CLOSED" && user?.systemRole === "ADMIN" && (
                      <button
                        onClick={() => handleStatusChange(ev.id, "PUBLISHED")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {t("organizer.events.reopenCampaignBtn")}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-700">{t("organizer.events.noEvents")}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {t("organizer.events.noEventsPrompt")}
          </p>
        </div>
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-6 sm:px-8 pt-6 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t("organizer.events.modalCreateTitle")}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{t("common.organization")}: {activeOrganization?.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto modal-scrollbar px-6 sm:px-8 py-5">
            <form onSubmit={handleCreateSubmit} className="space-y-5 text-xs">
              {/* Basic Info */}
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{t("organizer.events.campaignNameLabel")}</label>
                  <input
                    type="text"
                    required
                    value={newForm.title}
                    onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                    placeholder={t("organizer.events.campaignNamePlaceholder")}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{t("organizer.events.campaignDescLabel")}</label>
                  <textarea
                    rows={3}
                    required
                    value={newForm.description}
                    onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                    placeholder={t("organizer.events.campaignDescPlaceholder")}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{t("organizer.events.campaignCategoryLabel")}</label>
                  <FilterSelect
                    value={newForm.category}
                    onChange={(val) => setNewForm({ ...newForm, category: val as SupportCategoryId })}
                    size="sm"
                    ariaLabel={t("organizer.events.campaignCategoryLabel")}
                    options={SUPPORT_CATEGORIES.map((c) => ({
                      value: c.id,
                      label:
                        t(`categories.${c.id}`) !== `categories.${c.id}`
                          ? t(`categories.${c.id}`)
                          : c.label,
                    }))}
                  />
                </div>

                {/* Chọn địa điểm phân cấp hành chính + Bản đồ Leaflet (A + B) */}
                <AddressSelector
                  location={newForm.location}
                  area={newForm.area}
                  onChange={({ location, area }) =>
                    setNewForm((prev) => ({ ...prev, location, area }))
                  }
                />

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ảnh bìa chiến dịch (Banner / Poster)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newForm.imageUrl || ""}
                      onChange={(e) => setNewForm({ ...newForm, imageUrl: e.target.value })}
                      placeholder="https://... hoặc tải ảnh từ máy tính"
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                    />
                    <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer border border-slate-200 shrink-0">
                      {isUploadingImage ? <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> : <UploadCloud className="w-4 h-4 text-emerald-600" />}
                      <span>{isUploadingImage ? "Đang tải..." : "Tải ảnh"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageFileChange}
                        className="hidden"
                        disabled={isUploadingImage}
                      />
                    </label>
                  </div>
                  {newForm.imageUrl && (
                    <div className="mt-2 relative w-full h-24 rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={newForm.imageUrl} alt="Event preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{t("organizer.events.startDateLabel")}</label>
                    <DatePicker
                      value={newForm.startDate}
                      onChange={(val) =>
                        setNewForm((prev) => ({
                          ...prev,
                          startDate: val,
                          endDate: prev.endDate && prev.endDate < val ? val : prev.endDate,
                        }))
                      }
                      ariaLabel={t("organizer.events.startDateLabel")}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{t("organizer.events.endDateLabel")}</label>
                    <DatePicker
                      value={newForm.endDate}
                      minDate={newForm.startDate}
                      onChange={(val) => setNewForm({ ...newForm, endDate: val })}
                      ariaLabel={t("organizer.events.endDateLabel")}
                    />
                  </div>
                </div>
              </div>

              {/* Donation Needs Definition */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-emerald-600" />
                    {t("organizer.events.goodsTargetsTitle")}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setNewForm({
                      ...newForm,
                      donationNeeds: [
                        ...newForm.donationNeeds,
                        {
                          itemType: "",
                          unit: catalogUnits[0]?.id || "Kilogram",
                          targetQuantity: 0,
                        },
                      ],
                    })}
                    className="text-emerald-600 font-semibold text-xs hover:underline cursor-pointer"
                  >
                    {t("organizer.events.addGoodsBtn")}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {newForm.donationNeeds.map((need, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={need.itemType}
                        onChange={(e) => {
                          const updated = [...newForm.donationNeeds];
                          updated[idx].itemType = e.target.value;
                          setNewForm({ ...newForm, donationNeeds: updated });
                        }}
                        placeholder="Nhập tên mặt hàng (VD: Gạo, Áo phao, Thuốc men...)"
                        className="flex-1 px-3 py-2 border border-[#E5E7E0] rounded-xl text-xs text-[#1C2B24] bg-white placeholder:text-slate-400 hover:border-[#C7D2CB] focus:outline-none focus:border-[#1F4D36] focus:ring-2 focus:ring-[#1F4D36]/12 transition-all"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={need.targetQuantity > 0 ? String(need.targetQuantity) : ""}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          const updated = [...newForm.donationNeeds];
                          updated[idx].targetQuantity = digits === "" ? 0 : Number(digits);
                          setNewForm({ ...newForm, donationNeeds: updated });
                        }}
                        placeholder={t("common.quantity")}
                        className="w-24 px-3 py-2 border border-[#E5E7E0] rounded-xl text-xs text-[#1C2B24] bg-white placeholder:text-slate-400 hover:border-[#C7D2CB] focus:outline-none focus:border-[#1F4D36] focus:ring-2 focus:ring-[#1F4D36]/12 transition-all"
                      />
                      <div className="w-32 shrink-0">
                        {catalogUnits.length > 0 ? (
                          <FilterSelect
                            value={need.unit}
                            onChange={(val) => {
                              const updated = [...newForm.donationNeeds];
                              updated[idx].unit = val;
                              setNewForm({ ...newForm, donationNeeds: updated });
                            }}
                            size="sm"
                            menuPlacement="top"
                            placeholder={t("common.unit")}
                            ariaLabel={t("common.unit")}
                            options={catalogUnits.map((u) => ({
                              value: u.id,
                              label: u.name,
                            }))}
                          />
                        ) : (
                          <input
                            type="text"
                            value={need.unit}
                            onChange={(e) => {
                              const updated = [...newForm.donationNeeds];
                              updated[idx].unit = e.target.value;
                              setNewForm({ ...newForm, donationNeeds: updated });
                            }}
                            placeholder={t("common.unit")}
                            className="w-full px-3 py-2 border border-[#E5E7E0] rounded-xl text-xs text-[#1C2B24] bg-white focus:outline-none focus:border-[#1F4D36]"
                          />
                        )}
                      </div>
                      {newForm.donationNeeds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewForm({
                              ...newForm,
                              donationNeeds: newForm.donationNeeds.filter((_, i) => i !== idx)
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Xóa mặt hàng"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Volunteer Roles Definition */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-teal-600" />
                    {t("organizer.events.volunteerTargetsTitle")}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setNewForm({
                      ...newForm,
                      volunteerRoles: [...newForm.volunteerRoles, { name: "", description: "", requiredQuantity: 0 }]
                    })}
                    className="text-teal-600 font-semibold text-xs hover:underline cursor-pointer"
                  >
                    {t("organizer.events.addRoleBtn")}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {newForm.volunteerRoles.map((role, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={role.name}
                        onChange={(e) => {
                          const updated = [...newForm.volunteerRoles];
                          updated[idx].name = e.target.value;
                          setNewForm({ ...newForm, volunteerRoles: updated });
                        }}
                        placeholder="Nhập vai trò tình nguyện viên..."
                        className="flex-1 px-3 py-2 border border-[#E5E7E0] rounded-xl text-xs text-[#1C2B24] bg-white placeholder:text-slate-400 hover:border-[#C7D2CB] focus:outline-none focus:border-[#1F4D36] focus:ring-2 focus:ring-[#1F4D36]/12 transition-all"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={role.requiredQuantity > 0 ? String(role.requiredQuantity) : ""}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          const updated = [...newForm.volunteerRoles];
                          updated[idx].requiredQuantity = digits === "" ? 0 : Number(digits);
                          setNewForm({ ...newForm, volunteerRoles: updated });
                        }}
                        placeholder={t("common.quantity")}
                        className="w-24 px-3 py-2 border border-[#E5E7E0] rounded-xl text-xs text-[#1C2B24] bg-white placeholder:text-slate-400 hover:border-[#C7D2CB] focus:outline-none focus:border-[#1F4D36] focus:ring-2 focus:ring-[#1F4D36]/12 transition-all"
                      />
                      {newForm.volunteerRoles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewForm({
                              ...newForm,
                              volunteerRoles: newForm.volunteerRoles.filter((_, i) => i !== idx)
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Xóa vai trò"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Publish toggle */}
              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newForm.publishImmediately}
                    onChange={(e) => setNewForm({ ...newForm, publishImmediately: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-semibold text-slate-800">{t("organizer.events.publishImmediately")}</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {t("organizer.events.submitCreateBtn")}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
