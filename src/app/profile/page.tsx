"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  User,
  Mail,
  Building2,
  HandHeart,
  Loader2,
  Save,
  Calendar,
  Package,
  LogOut,
  Pencil,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

export default function ProfilePage() {
  const { user, session, logout, updateProfile, refreshSession } = useAuth();
  const { showToast } = useToast();
  const { t, formatDate } = useTranslation();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    fullName: user?.fullName || user?.name || "",
    phone: user?.phoneNumber || user?.phone || "",
    avatarUrl: user?.avatarUrl || "",
    bio: "",
  });

  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || user.name || "",
        phone: user.phoneNumber || user.phone || "",
        avatarUrl: user.avatarUrl || "",
        bio: "",
      });
    }
  }, [user]);

  const handleToggleEdit = () => {
    if (isEditing && user) {
      setFormData({
        fullName: user.fullName || user.name || "",
        phone: user.phoneNumber || user.phone || "",
        avatarUrl: user.avatarUrl || "",
        bio: "",
      });
    }
    setIsEditing(!isEditing);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSaving(true);
    try {
      await updateProfile({
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        avatarUrl: formData.avatarUrl.trim() || undefined,
      });
      showToast(t("profile.updateSuccess"), "success");
      setIsEditing(false);
      refreshSession();
    } catch (err: any) {
      showToast(err.message || t("common.error"), "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-3xl border border-[#E5E7E0] text-center shadow-[0_8px_24px_-4px_rgba(31,77,54,0.08)] space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#EDF6F0] text-[#1F4D36] flex items-center justify-center mx-auto">
          <User className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#1C2B24]">{t("common.loginRequired")}</h2>
        <p className="text-sm text-[#5F6F66] leading-relaxed">
          {t("profile.mustLoginPrompt")}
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

  const isOrganizer = session?.isOrganizer || false;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#EDF6F0] border border-[#D6ECDC] text-[#1F4D36] flex items-center justify-center shrink-0 mt-0.5">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B24]">
              {t("profile.title")}
            </h1>
            <p className="text-sm text-[#5F6F66] mt-0.5">{t("profile.updateTitle")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E5E7E0] bg-white rounded-xl text-[#5F6F66] hover:text-rose-700 hover:bg-rose-50 hover:border-rose-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t("nav.logout")}</span>
        </button>
      </div>

      {/* Avatar & Basic Info */}
      <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="relative shrink-0">
            {formData.avatarUrl ? (
              <img
                src={formData.avatarUrl}
                alt={user.name}
                className="w-24 h-24 rounded-full object-cover border-4 border-[#D6ECDC] shadow-xs"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#EDF6F0] border-4 border-[#D6ECDC] flex items-center justify-center">
                <User className="w-10 h-10 text-[#1F4D36]" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2.5">
            <h2 className="text-xl font-bold text-[#1C2B24] truncate">{user.name}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  user.systemRole === "ADMIN"
                    ? "bg-purple-100 text-purple-800 border-purple-200"
                    : isOrganizer
                    ? "bg-[#EDF6F0] text-[#1F4D36] border-[#B0D9BD]"
                    : "bg-[#F4F1EA] text-[#4A5850] border-[#E5E7E0]"
                }`}
              >
                {t(`roles.${user.systemRole}`)}
              </span>
              <StatusBadge status={user.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#5F6F66]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                <span className="truncate">{user.email}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#81C098] shrink-0" />
                <span>
                  {t("profile.registeredAt")}{" "}
                  <strong className="font-medium text-[#1C2B24]">{formatDate(user.createdAt)}</strong>
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] space-y-5">
          <h3 className="text-base font-bold text-[#1C2B24] flex items-center gap-2">
            <User className="w-5 h-5 text-[#1F4D36]" />
            {t("profile.updateTitle")}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C2B24] mb-1.5">
                {t("profile.fullName")} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={!isEditing}
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5E7E0] rounded-xl text-[#1C2B24] focus:outline-none focus:ring-2 focus:ring-[#1F4D36]/25 focus:border-[#1F4D36] text-xs transition-colors disabled:bg-[#FAF9F6] disabled:text-[#5F6F66]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2B24] mb-1.5">
                {t("profile.emailReadOnly")}
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="w-full px-3.5 py-2.5 border border-[#E5E7E0] rounded-xl text-[#5F6F66] bg-[#FAF9F6] text-xs cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C2B24] mb-1.5">
                {t("profile.phone")}
              </label>
              <input
                type="tel"
                disabled={!isEditing}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5E7E0] rounded-xl text-[#1C2B24] focus:outline-none focus:ring-2 focus:ring-[#1F4D36]/25 focus:border-[#1F4D36] text-xs transition-colors disabled:bg-[#FAF9F6] disabled:text-[#5F6F66]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2B24] mb-1.5">
                {t("profile.avatarUrl")}
              </label>
              <input
                type="url"
                disabled={!isEditing}
                value={formData.avatarUrl}
                onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                placeholder="https://example.com/avatar.jpg"
                className="w-full px-3.5 py-2.5 border border-[#E5E7E0] rounded-xl text-[#1C2B24] focus:outline-none focus:ring-2 focus:ring-[#1F4D36]/25 focus:border-[#1F4D36] text-xs transition-colors disabled:bg-[#FAF9F6] disabled:text-[#5F6F66]"
              />
            </div>
          </div>

          {formData.avatarUrl && (
            <div className="p-3.5 bg-[#FAF9F6] rounded-2xl border border-[#E5E7E0]/80 flex items-center gap-3.5">
              <img
                src={formData.avatarUrl}
                alt={t("profile.avatarPreview")}
                className="w-12 h-12 rounded-full object-cover border-2 border-[#D6ECDC]"
              />
              <p className="text-xs font-medium text-[#5F6F66]">{t("profile.avatarPreview")}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1C2B24] mb-1.5">
              {t("profile.bio")}
            </label>
            <textarea
              rows={3}
              disabled={!isEditing}
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              placeholder={t("profile.bioPlaceholder")}
              className="w-full px-3.5 py-2.5 border border-[#E5E7E0] rounded-xl text-[#1C2B24] focus:outline-none focus:ring-2 focus:ring-[#1F4D36]/25 focus:border-[#1F4D36] text-xs transition-colors disabled:bg-[#FAF9F6] disabled:text-[#5F6F66] resize-none"
            />
          </div>

          <div className="pt-4 border-t border-[#E5E7E0]/80 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleToggleEdit}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E5E7E0] bg-white rounded-xl text-xs text-[#1C2B24] hover:bg-[#FAF9F6] font-semibold transition-colors cursor-pointer"
            >
              {!isEditing && <Pencil className="w-3.5 h-3.5 text-[#5F6F66]" />}
              {isEditing ? t("common.cancel") : t("common.edit")}
            </button>
            <button
              type="submit"
              disabled={!isEditing || isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#1F4D36] hover:bg-[#183E2C] text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isSaving ? t("common.loading") : t("profile.saveChangesBtn")}
            </button>
          </div>
        </div>
      </form>

      {/* Organization Memberships */}
      {session?.memberships && session.memberships.length > 0 ? (
        <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] space-y-4">
          <h3 className="text-base font-bold text-[#1C2B24] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#1F4D36]" />
            {t("profile.orgMemberships")}
          </h3>
          <div className="space-y-3">
            {session.memberships.map((m) => (
              <div
                key={m.organization.id}
                className="p-4 rounded-2xl border border-[#E5E7E0] bg-[#FAF9F6] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EDF6F0] border border-[#D6ECDC] flex items-center justify-center text-[#1F4D36] font-bold shrink-0">
                    {m.organization.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-[#1C2B24] truncate">
                      {m.organization.name}
                    </h4>
                    <div className="text-xs text-[#5F6F66]">
                      {t("profile.orgIdLabel", { id: m.organization.id.slice(0, 8) })}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      m.role === "ORGANIZER"
                        ? "bg-[#EDF6F0] text-[#1F4D36] border-[#B0D9BD]"
                        : "bg-white text-[#5F6F66] border-[#E5E7E0]"
                    }`}
                  >
                    {t(`profile.org${m.role === "ORGANIZER" ? "Organizer" : "Member"}Role`)}
                  </span>
                  {m.role === "ORGANIZER" && (
                    <Link
                      href="/organizer/events"
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1F4D36] hover:bg-[#183E2C] text-white rounded-xl text-xs font-semibold transition-colors"
                    >
                      <span>{t("profile.enterOrganizerConsole")}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF9F6] border border-[#E5E7E0] flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6 text-[#5F6F66]" />
          </div>
          <h3 className="text-sm font-bold text-[#1C2B24]">{t("profile.noOrgPrompt")}</h3>
          <p className="text-xs text-[#5F6F66] max-w-md mx-auto leading-relaxed">
            {t("profile.noOrgDesc")}
          </p>
        </div>
      )}

      {/* Activity Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/my/activities"
          className="group bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] hover:shadow-[0_12px_28px_-8px_rgba(31,77,54,0.12)] hover:border-[#B0D9BD] transition-all text-center space-y-2"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#EDF6F0] border border-[#D6ECDC] text-[#1F4D36] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
            <HandHeart className="w-6 h-6" />
          </div>
          <div className="text-2xl font-bold text-[#1F4D36] tabular-nums">
            {session?.user?.volunteerApplicationsCount || 0}
          </div>
          <div className="text-xs font-medium text-[#5F6F66] group-hover:text-[#1F4D36] transition-colors">
            {t("profile.totalVolunteered")}
          </div>
        </Link>
        <Link
          href="/my/donations"
          className="group bg-white rounded-3xl p-6 border border-[#E5E7E0] shadow-[0_2px_10px_-2px_rgba(28,43,36,0.05)] hover:shadow-[0_12px_28px_-8px_rgba(31,77,54,0.12)] hover:border-[#FFDEA8] transition-all text-center space-y-2"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#FFF9ED] border border-[#FFDEA8] text-[#D9740F] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
            <Package className="w-6 h-6" />
          </div>
          <div className="text-2xl font-bold text-[#D9740F] tabular-nums">
            {session?.user?.donationsCount || 0}
          </div>
          <div className="text-xs font-medium text-[#5F6F66] group-hover:text-[#D9740F] transition-colors">
            {t("profile.totalDonations")}
          </div>
        </Link>
      </div>
    </div>
  );
}
