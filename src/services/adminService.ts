import apiClient from "@/lib/api/axiosClient";
import { mapBeEventToEnriched } from "./eventService";
import type {
  EventStatus,
  OrganizationRole,
  OrgStatus,
  SupportCategory,
  SystemRole,
} from "@/types";

export interface AdminListParams {
  skip: number;
  take: number;
  search?: string;
  status?: string;
}

export interface AdminPage<T> {
  items: T[];
  counts: Partial<Record<string, number>>;
  total: number;
  skip: number;
  take: number;
  nextSkip: number | null;
}

interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  systemRole: SystemRole;
  isActive: boolean;
  memberships: {
    role: OrganizationRole;
    organization: { id: string; name: string; status: OrgStatus };
  }[];
  _count: { volunteerApplications: number; donations: number };
}

interface OrganizationContact {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  status: OrgStatus;
}

interface AdminOrganization extends OrganizationContact {
  description: string | null;
  address: string | null;
  createdAt: string;
  _count: { events: number; members: number };
}

interface AdminEventCard {
  id: string;
  title: string;
  status: EventStatus;
  category: SupportCategory | null;
  location: string;
  startDate: string;
  endDate: string | null;
  rejectionReason: string | null;
  organization: { name: string };
  createdBy: { fullName: string };
  totalRequiredVolunteers: number;
  totalApprovedVolunteers: number;
  donationsCount: number;
}

interface AdminDashboard {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalOrganizations: number;
    approvedOrganizations: number;
    pendingOrganizations: number;
    totalEvents: number;
    publishedEvents: number;
    totalLogs: number;
  };
  pendingOrganizations: OrganizationContact[];
  recentLogs: {
    id: string;
    action: string;
    details: unknown;
    timestamp: string;
    actorName: string;
    actorRole: SystemRole;
  }[];
}

export const adminService = {
  getDashboard(signal: AbortSignal) {
    return apiClient.get<unknown, AdminDashboard>("/admin/summary", { signal });
  },

  getUsersPage(params: AdminListParams, signal: AbortSignal) {
    return apiClient.get<unknown, AdminPage<AdminUser>>("/admin/users/list", { params, signal });
  },

  getOrganizationsPage(params: AdminListParams, signal: AbortSignal) {
    return apiClient.get<unknown, AdminPage<AdminOrganization>>("/admin/organizations", { params, signal });
  },

  getEventsPage(params: AdminListParams, signal: AbortSignal) {
    return apiClient.get<unknown, AdminPage<AdminEventCard>>("/admin/events/list", { params, signal });
  },

  async getEventDetail(id: string, signal: AbortSignal) {
    const event = await apiClient.get<unknown, unknown>(`/admin/events/${id}`, { signal });
    return mapBeEventToEnriched(event);
  },

  updateUserStatus(userId: string, isActive: boolean) {
    return apiClient.patch(`/admin/users/${userId}/active`, { isActive });
  },

  async updateOrganizationStatus(orgId: string, status: OrgStatus) {
    await apiClient.patch(`/admin/organizations/${orgId}/review`, { status });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("openaid-auth-changed"));
    }
  },

  moderateEventStatus(eventId: string, status: EventStatus | "SUSPENDED", reason?: string) {
    return apiClient.patch(`/admin/events/${eventId}/status`, {
      status,
      ...(reason?.trim() ? { reason: reason.trim() } : {}),
    });
  },
};
