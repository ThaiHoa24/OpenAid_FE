import apiClient, { API_BASE_URL } from "@/lib/api/axiosClient";

export interface UploadedFileResponse {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export const uploadService = {
  validateImage(file: File) {
    if (!file) {
      throw new Error("Vui lòng chọn tệp hình ảnh để tải lên.");
    }

    // Validate size (max 5MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error("Kích thước tệp vượt quá giới hạn cho phép (tối đa 5MB).");
    }

    // Validate mime type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      throw new Error("Định dạng tệp không hợp lệ. Chỉ chấp nhận JPG, PNG hoặc WebP.");
    }
  },

  async uploadFile(file: File): Promise<UploadedFileResponse> {
    uploadService.validateImage(file);
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiClient.post<unknown, UploadedFileResponse>(
      "/uploads",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    // Format full absolute URL for browser rendering (ensure /api/uploads/:key prefix)
    const serverHost = API_BASE_URL.replace(/\/api\/?$/, "");
    const normalizedPath = res.url.startsWith("/uploads/")
      ? `/api${res.url}`
      : res.url.startsWith("/")
      ? res.url
      : `/${res.url}`;
    const fullUrl = res.url.startsWith("http")
      ? res.url
      : `${serverHost}${normalizedPath}`;

    return {
      ...res,
      url: fullUrl,
    };
  },
};
