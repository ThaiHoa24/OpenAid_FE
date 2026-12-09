import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { STORAGE_KEYS } from "@/constants";
import { clearChatbotCache } from "@/lib/chatbotCache";
import { tokenStorage } from "./tokenStorage";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach JWT Bearer token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.get();
    if (token && !config.headers.has("Authorization")) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Unwrap BE TransformInterceptor format and standardize errors
apiClient.interceptors.response.use(
  (response) => {
    // BE TransformInterceptor wraps response into { success: true, statusCode: 200, data: ..., timestamp: ... }
    if (
      response.data &&
      typeof response.data === "object" &&
      "success" in response.data &&
      "data" in response.data
    ) {
      return response.data.data;
    }
    return response.data;
  },
  (error: AxiosError<{ success?: boolean; message?: string | string[]; statusCode?: number }>) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    let errorMessage = "Đã có lỗi xảy ra. Vui lòng thử lại.";

    if (error.code === "ERR_NETWORK" || error.message?.includes("Network Error")) {
      errorMessage = "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.";
    } else if (error.response?.data?.message) {
      const msg = error.response.data.message;
      if (Array.isArray(msg)) {
        errorMessage = msg.join("; ");
      } else if (typeof msg === "string") {
        errorMessage = msg;
      }
    } else if (error.message) {
      errorMessage = error.message;
    }

    // Auto-clear invalid token & stale session on 401 Unauthorized
    const currentToken = tokenStorage.get();
    const requestAuthorization = error.config?.headers.get("Authorization");
    if (
      error.response?.status === 401 &&
      (!currentToken || requestAuthorization === `Bearer ${currentToken}`)
    ) {
      const hadToken = Boolean(currentToken);
      clearChatbotCache();
      tokenStorage.clear();
      if (typeof window !== "undefined") {
        let hadStoredUser = false;
        try {
          hadStoredUser = Boolean(
            window.localStorage.getItem("currentUser") ||
              window.localStorage.getItem(STORAGE_KEYS.SESSION)
          );
          window.localStorage.removeItem(STORAGE_KEYS.SESSION);
          window.localStorage.removeItem("currentUser");
          window.localStorage.removeItem("currentMemberships");
          window.sessionStorage.removeItem(STORAGE_KEYS.SESSION);
          window.sessionStorage.removeItem("currentUser");
          window.sessionStorage.removeItem("currentMemberships");
        } catch {
          // Ignore storage cleanup errors
        }
        if (hadToken || hadStoredUser) {
          window.dispatchEvent(new Event("openaid-auth-changed"));
        }
      }
    }

    const customError = new Error(errorMessage) as Error & { status?: number };
    if (error.response?.status) {
      customError.status = error.response.status;
    }

    return Promise.reject(customError);
  }
);

export default apiClient;
