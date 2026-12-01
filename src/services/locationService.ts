export interface ProvinceOption {
  code: number;
  name: string;
}

export interface DistrictOption {
  code: number;
  name: string;
  wards?: WardOption[];
}

export interface WardOption {
  code: number;
  name: string;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
}

export interface ReverseGeocodeResult {
  displayName: string;
  detail: string;
  wardName: string;
  districtName: string;
  provinceName: string;
}

const PROVINCES_API_BASE = "https://provinces.open-api.vn/api";
const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

let provincesCache: ProvinceOption[] | null = null;
const districtsCache = new Map<number, DistrictOption[]>();
const wardsCache = new Map<number, WardOption[]>();

/**
 * Chuẩn hóa tên địa danh tiếng Việt để so khớp giữa Nominatim và danh mục hành chính
 */
export function normalizeAdminName(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(
      /^(tinh|thanh pho|tp\.?|quan|huyen|thi xa|tx\.?|phuong|xa|thi tran|tt\.?)\s+/i,
      ""
    )
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const locationService = {
  async getProvinces(): Promise<ProvinceOption[]> {
    if (provincesCache) return provincesCache;
    try {
      const res = await fetch(`${PROVINCES_API_BASE}/p/`);
      if (!res.ok) throw new Error("Failed to fetch provinces");
      const data = await res.json();
      if (Array.isArray(data)) {
        provincesCache = data.map((p: any) => ({
          code: Number(p.code),
          name: String(p.name || ""),
        }));
        return provincesCache;
      }
      return [];
    } catch (err) {
      console.error("Không thể tải danh sách Tỉnh/Thành phố:", err);
      return [];
    }
  },

  async getDistricts(provinceCode: number): Promise<DistrictOption[]> {
    if (districtsCache.has(provinceCode)) {
      return districtsCache.get(provinceCode)!;
    }
    try {
      const res = await fetch(`${PROVINCES_API_BASE}/p/${provinceCode}?depth=2`);
      if (!res.ok) throw new Error("Failed to fetch districts");
      const data = await res.json();
      const districts: DistrictOption[] = Array.isArray(data?.districts)
        ? data.districts.map((d: any) => ({
            code: Number(d.code),
            name: String(d.name || ""),
          }))
        : [];
      districtsCache.set(provinceCode, districts);
      return districts;
    } catch (err) {
      console.error("Không thể tải danh sách Quận/Huyện:", err);
      return [];
    }
  },

  async getWards(districtCode: number): Promise<WardOption[]> {
    if (wardsCache.has(districtCode)) {
      return wardsCache.get(districtCode)!;
    }
    try {
      const res = await fetch(`${PROVINCES_API_BASE}/d/${districtCode}?depth=2`);
      if (!res.ok) throw new Error("Failed to fetch wards");
      const data = await res.json();
      const wards: WardOption[] = Array.isArray(data?.wards)
        ? data.wards.map((w: any) => ({
            code: Number(w.code),
            name: String(w.name || ""),
          }))
        : [];
      wardsCache.set(districtCode, wards);
      return wards;
    } catch (err) {
      console.error("Không thể tải danh sách Xã/Phường:", err);
      return [];
    }
  },

  async geocodeAddress(query: string): Promise<GeocodeResult | null> {
    if (!query.trim()) return null;
    try {
      const url = `${NOMINATIM_BASE}/search?format=json&countrycodes=vn&limit=1&accept-language=vi&q=${encodeURIComponent(
        query
      )}`;
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
        },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          displayName: data[0].display_name || query,
        };
      }
      return null;
    } catch {
      return null;
    }
  },

  async reverseGeocode(
    lat: number,
    lng: number
  ): Promise<ReverseGeocodeResult | null> {
    try {
      const url = `${NOMINATIM_BASE}/reverse?format=json&accept-language=vi&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
        },
      });
      if (!res.ok) return null;
      const data = await res.json();
      const addr = data?.address || {};

      const provinceName = addr.city || addr.state || addr.province || "";
      const districtName =
        addr.county ||
        addr.city_district ||
        addr.district ||
        addr.town ||
        addr.suburb ||
        "";
      const wardName =
        addr.village ||
        addr.quarter ||
        addr.suburb ||
        addr.neighbourhood ||
        addr.hamlet ||
        "";

      const detailParts = [
        addr.amenity || addr.building || addr.office || addr.public_building,
        addr.house_number,
        addr.road,
      ].filter(Boolean);

      return {
        displayName: data?.display_name || "",
        detail: detailParts.join(", "),
        wardName,
        districtName,
        provinceName,
      };
    } catch {
      return null;
    }
  },
};
