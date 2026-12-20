"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { authService, type SessionContext } from "@/services";
import { useToast } from "@/components/ui/ToastProvider";
import { clearChatbotCache } from "@/lib/chatbotCache";
import { invalidateOrganizerEventOptions } from "@/lib/api/organizerEventOptionsCache";
import { tokenStorage } from "@/lib/api/tokenStorage";
import type { Organization, User } from "@/types";

interface AuthContextValue {
  session: SessionContext | null;
  user: User | null;
  currentUser: User | null; // Alias for convenience
  isOrganizer: boolean;
  isAdmin: boolean;
  activeOrganization: Organization | null;
  setActiveOrganizationId: (orgId: string) => void;
  isLoading: boolean;
  refreshSession: () => void;
  logout: () => void;
  login: (email: string, password: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  register: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    isOrganization?: boolean;
    organizationName?: string;
    organizationDescription?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  sendRegisterOtp: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  verifyAndRegister: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    otp: string;
    isOrganization?: boolean;
    organizationName?: string;
    organizationDescription?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  sendForgotPasswordOtp: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  resetPassword: (payload: {
    email: string;
    otp: string;
    newPassword: string;
  }) => Promise<{ success: boolean; message?: string; error?: string }>;
  updateProfile: (updates: {
    fullName: string;
    phone: string;
    avatarUrl?: string;
  }) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  currentUser: null,
  isOrganizer: false,
  isAdmin: false,
  activeOrganization: null,
  setActiveOrganizationId: () => {},
  isLoading: true,
  refreshSession: () => {},
  logout: () => {},
  login: async () => ({ success: false, error: "Not initialized" }),
  register: async () => ({ success: false, error: "Not initialized" }),
  sendRegisterOtp: async () => ({ success: false, error: "Not initialized" }),
  verifyAndRegister: async () => ({ success: false, error: "Not initialized" }),
  sendForgotPasswordOtp: async () => ({ success: false, error: "Not initialized" }),
  resetPassword: async () => ({ success: false, error: "Not initialized" }),
  updateProfile: async () => ({ success: false, error: "Not initialized" }),
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [session, setSession] = useState<SessionContext | null>(null);
  const [activeOrgId, setActiveOrgId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(() => {
    const ctx = authService.getSessionContext();
    setSession(ctx);
    setActiveOrgId((previous) => ctx ? previous || ctx.primaryOrganization?.id || "" : "");
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadSession();
    });

    const handleAuthChange = () => {
      const ctx = authService.getSessionContext();
      setSession(ctx);
      if (ctx?.primaryOrganization) {
        setActiveOrgId(ctx.primaryOrganization.id);
      } else {
        setActiveOrgId("");
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== null && event.key !== "openaid_access_token" && event.key !== "currentUser") return;
      if (!tokenStorage.get()) clearChatbotCache();
      invalidateOrganizerEventOptions();
      handleAuthChange();
    };
    window.addEventListener("openaid-auth-changed", handleAuthChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      active = false;
      window.removeEventListener("openaid-auth-changed", handleAuthChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [loadSession]);

  const logout = useCallback(() => {
    authService.logout();
    setSession(null);
    setActiveOrgId("");
    showToast("Đăng xuất thành công", "success");
    router.replace("/login");
  }, [router, showToast]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const ctx = await authService.login(email, password);
      setSession(ctx);
      if (ctx.primaryOrganization) {
        setActiveOrgId(ctx.primaryOrganization.id);
      }
      return { success: true, user: ctx.user };
    } catch (err: any) {
      return { success: false, error: err?.message || "Đăng nhập thất bại" };
    }
  }, []);


  const register = useCallback(async (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    isOrganization?: boolean;
    organizationName?: string;
    organizationDescription?: string;
  }) => {
    try {
      const ctx = await authService.register({
        name: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        password: payload.password,
        createOrgName: payload.isOrganization ? payload.organizationName : undefined,
        createOrgDescription: payload.isOrganization ? payload.organizationDescription : undefined,
      });
      setSession(ctx);
      if (ctx.primaryOrganization) {
        setActiveOrgId(ctx.primaryOrganization.id);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || "Đăng ký thất bại" };
    }
  }, []);

  const sendRegisterOtp = useCallback(async (email: string) => {
    try {
      const res = await authService.sendRegisterOtp(email);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, error: err?.message || "Không thể gửi mã xác thực." };
    }
  }, []);

  const verifyAndRegister = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      otp: string;
      isOrganization?: boolean;
      organizationName?: string;
      organizationDescription?: string;
    }) => {
      try {
        await authService.verifyAndRegister({
          name: payload.fullName,
          email: payload.email,
          phone: payload.phone,
          password: payload.password,
          otp: payload.otp,
          createOrgName: payload.isOrganization ? payload.organizationName : undefined,
          createOrgDescription: payload.isOrganization ? payload.organizationDescription : undefined,
        });
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message || "Xác thực OTP và đăng ký thất bại" };
      }
    },
    []
  );

  const sendForgotPasswordOtp = useCallback(async (email: string) => {
    try {
      const res = await authService.sendForgotPasswordOtp(email);
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, error: err?.message || "Không thể gửi mã xác thực." };
    }
  }, []);

  const resetPassword = useCallback(
    async (payload: { email: string; otp: string; newPassword: string }) => {
      try {
        const res = await authService.resetPassword(payload);
        return { success: true, message: res.message };
      } catch (err: any) {
        return { success: false, error: err?.message || "Đặt lại mật khẩu thất bại." };
      }
    },
    []
  );

  const updateProfile = useCallback(async (updates: {
    fullName: string;
    phone: string;
    avatarUrl?: string;
  }) => {
    if (!session?.user) return { success: false, error: "Chưa đăng nhập" };
    try {
      const updated = await authService.updateProfile(session.user.id, {
        name: updates.fullName,
        phone: updates.phone,
        avatarUrl: updates.avatarUrl,
      });
      setSession((prev) => prev ? { ...prev, user: updated } : null);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || "Cập nhật thất bại" };
    }
  }, [session]);

  const activeOrganization =
    session?.memberships.find((m) => m.organization.id === activeOrgId)
      ?.organization ||
    session?.primaryOrganization ||
    null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        currentUser: session?.user || null,
        isOrganizer: Boolean(session?.isOrganizer),
        isAdmin: session?.user.systemRole === "ADMIN",
        activeOrganization,
        setActiveOrganizationId: setActiveOrgId,
        isLoading,
        refreshSession: loadSession,
        logout,
        login,
        register,
        sendRegisterOtp,
        verifyAndRegister,
        sendForgotPasswordOtp,
        resetPassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
