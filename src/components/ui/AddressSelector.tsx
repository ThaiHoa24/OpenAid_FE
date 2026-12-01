"use client";

import React, { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { MapPin, ExternalLink, Map as MapIcon, Loader2 } from "lucide-react";
import { FilterSelect } from "@/components/ui/FilterSelect";
import {
  locationService,
  normalizeAdminName,
  type ProvinceOption,
  type DistrictOption,
  type WardOption,
} from "@/services/locationService";

const MapPicker = dynamic(
  () => import("@/components/ui/MapPicker").then((mod) => mod.MapPicker),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-56 sm:h-64 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
        <span>Đang tải bản đồ...</span>
      </div>
    ),
  }
);

interface AddressSelectorProps {
  location: string;
  area: string;
  onChange: (value: { location: string; area: string }) => void;
}

// Mặc định tọa độ trung tâm Đà Nẵng
const DEFAULT_LAT = 16.0544;
const DEFAULT_LNG = 108.2022;

export function AddressSelector({
  location,
  area,
  onChange,
}: AddressSelectorProps) {
  const [provinces, setProvinces] = useState<ProvinceOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [wards, setWards] = useState<WardOption[]>([]);

  const [selectedProvinceCode, setSelectedProvinceCode] = useState<string>("");
  const [selectedDistrictCode, setSelectedDistrictCode] = useState<string>("");
  const [selectedWardCode, setSelectedWardCode] = useState<string>("");
  const [detailAddress, setDetailAddress] = useState<string>("");

  const [loadingProvinces, setLoadingProvinces] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);

  // Map picker state
  const [showMap, setShowMap] = useState(false);
  const [mapCoords, setMapCoords] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
    zoom: 12,
  });
  const [hasPinnedCoords, setHasPinnedCoords] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Tải danh sách Tỉnh/Thành phố
  useEffect(() => {
    let mounted = true;
    locationService.getProvinces().then((list) => {
      if (mounted) {
        setProvinces(list);
        setLoadingProvinces(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedProvince = provinces.find(
    (p) => String(p.code) === selectedProvinceCode
  );
  const selectedDistrict = districts.find(
    (d) => String(d.code) === selectedDistrictCode
  );
  const selectedWard = wards.find((w) => String(w.code) === selectedWardCode);

  // Ghép địa chỉ & báo lên parent khi user chọn dropdown hoặc nhập chi tiết
  const emitAddress = (
    detail: string,
    ward?: WardOption,
    district?: DistrictOption,
    province?: ProvinceOption
  ) => {
    const parts = [
      detail.trim(),
      ward?.name,
      district?.name,
      province?.name,
    ].filter(Boolean);

    const fullLocation = parts.join(", ");
    const computedArea =
      district && province
        ? `${district.name}, ${province.name}`
        : province?.name || area;

    if (fullLocation) {
      onChangeRef.current({
        location: fullLocation,
        area: computedArea,
      });
    }
  };

  // Di chuyển bản đồ tới địa chỉ vừa chọn ở dropdown (nếu bản đồ đang mở)
  const syncMapToQuery = async (query: string, zoomLevel: number) => {
    if (!query.trim()) return;
    setGeocoding(true);
    const res = await locationService.geocodeAddress(query);
    setGeocoding(false);
    if (res) {
      setMapCoords({ lat: res.lat, lng: res.lng, zoom: zoomLevel });
      setHasPinnedCoords(false);
    }
  };

  const handleProvinceChange = async (codeStr: string) => {
    setSelectedProvinceCode(codeStr);
    setSelectedDistrictCode("");
    setSelectedWardCode("");
    setDistricts([]);
    setWards([]);

    const prov = provinces.find((p) => String(p.code) === codeStr);
    if (!prov) return;

    emitAddress(detailAddress, undefined, undefined, prov);

    setLoadingDistricts(true);
    const dList = await locationService.getDistricts(prov.code);
    setDistricts(dList);
    setLoadingDistricts(false);

    if (showMap) {
      syncMapToQuery(`${prov.name}, Việt Nam`, 11);
    }
  };

  const handleDistrictChange = async (codeStr: string) => {
    setSelectedDistrictCode(codeStr);
    setSelectedWardCode("");
    setWards([]);

    const dist = districts.find((d) => String(d.code) === codeStr);
    if (!dist) return;

    emitAddress(detailAddress, undefined, dist, selectedProvince);

    setLoadingWards(true);
    const wList = await locationService.getWards(dist.code);
    setWards(wList);
    setLoadingWards(false);

    if (showMap) {
      syncMapToQuery(
        `${dist.name}, ${selectedProvince?.name || ""}, Việt Nam`,
        13
      );
    }
  };

  const handleWardChange = (codeStr: string) => {
    setSelectedWardCode(codeStr);
    const ward = wards.find((w) => String(w.code) === codeStr);
    emitAddress(detailAddress, ward, selectedDistrict, selectedProvince);

    if (ward && showMap) {
      syncMapToQuery(
        `${ward.name}, ${selectedDistrict?.name || ""}, ${selectedProvince?.name || ""}, Việt Nam`,
        15
      );
    }
  };

  const handleDetailChange = (val: string) => {
    setDetailAddress(val);
    if (selectedProvince || selectedDistrict || selectedWard) {
      emitAddress(val, selectedWard, selectedDistrict, selectedProvince);
    } else {
      onChangeRef.current({ location: val, area });
    }
  };

  // Khi bật bản đồ lần đầu, nếu đã chọn khu vực thì zoom tới khu vực đó
  const handleToggleMap = () => {
    const nextOpen = !showMap;
    setShowMap(nextOpen);
    if (nextOpen && !hasPinnedCoords) {
      const q = [
        selectedWard?.name,
        selectedDistrict?.name,
        selectedProvince?.name,
      ]
        .filter(Boolean)
        .join(", ");
      if (q) {
        const zoomLevel = selectedWard ? 15 : selectedDistrict ? 13 : 11;
        syncMapToQuery(`${q}, Việt Nam`, zoomLevel);
      }
    }
  };

  // Khi người dùng click hoặc kéo ghim trên bản đồ → reverse geocode & tự điền các ô
  const handleMapSelect = async (lat: number, lng: number) => {
    setMapCoords((prev) => ({ ...prev, lat, lng }));
    setHasPinnedCoords(true);
    setGeocoding(true);

    const rev = await locationService.reverseGeocode(lat, lng);
    setGeocoding(false);

    if (!rev) return;

    let matchedProv: ProvinceOption | undefined;
    let matchedDist: DistrictOption | undefined;
    let matchedWard: WardOption | undefined;

    // 1. Tự khớp Tỉnh/Thành phố
    if (rev.provinceName && provinces.length > 0) {
      const normProv = normalizeAdminName(rev.provinceName);
      matchedProv = provinces.find((p) => {
        const np = normalizeAdminName(p.name);
        return np === normProv || np.includes(normProv) || normProv.includes(np);
      });
    }

    if (matchedProv) {
      setSelectedProvinceCode(String(matchedProv.code));
      const dList = await locationService.getDistricts(matchedProv.code);
      setDistricts(dList);

      // 2. Tự khớp Quận/Huyện
      if (rev.districtName && dList.length > 0) {
        const normDist = normalizeAdminName(rev.districtName);
        matchedDist = dList.find((d) => {
          const nd = normalizeAdminName(d.name);
          return nd === normDist || nd.includes(normDist) || normDist.includes(nd);
        });
      }

      if (matchedDist) {
        setSelectedDistrictCode(String(matchedDist.code));
        const wList = await locationService.getWards(matchedDist.code);
        setWards(wList);

        // 3. Tự khớp Xã/Phường
        if (rev.wardName && wList.length > 0) {
          const normWard = normalizeAdminName(rev.wardName);
          matchedWard = wList.find((w) => {
            const nw = normalizeAdminName(w.name);
            return nw === normWard || nw.includes(normWard) || normWard.includes(nw);
          });
        }

        setSelectedWardCode(matchedWard ? String(matchedWard.code) : "");
      } else {
        setSelectedDistrictCode("");
        setSelectedWardCode("");
        setWards([]);
      }
    }

    const nextDetail = rev.detail || "";
    setDetailAddress(nextDetail);

    if (matchedProv) {
      emitAddress(nextDetail, matchedWard, matchedDist, matchedProv);
    } else if (rev.displayName) {
      onChangeRef.current({
        location: rev.displayName,
        area: rev.districtName || rev.provinceName || area,
      });
    }
  };

  const googleMapsUrl = hasPinnedCoords
    ? `https://www.google.com/maps/search/?api=1&query=${mapCoords.lat},${mapCoords.lng}`
    : location.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`
    : "";

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <span>Địa điểm tập kết & Khu vực hành chính *</span>
        </label>

        <button
          type="button"
          onClick={handleToggleMap}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
            showMap
              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
              : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>{showMap ? "Ẩn bản đồ" : "Chọn trên bản đồ"}</span>
        </button>
      </div>

      {/* 3 Dropdown hành chính Việt Nam (custom bo tròn + tìm kiếm nhanh) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 block">
            Tỉnh / Thành phố
          </span>
          <FilterSelect
            value={selectedProvinceCode}
            onChange={handleProvinceChange}
            disabled={loadingProvinces}
            size="sm"
            searchable
            searchPlaceholder="Tìm tỉnh/thành..."
            placeholder={loadingProvinces ? "Đang tải..." : "Chọn Tỉnh / TP"}
            ariaLabel="Tỉnh / Thành phố"
            options={provinces.map((p) => ({
              value: String(p.code),
              label: p.name,
            }))}
          />
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 block">
            Quận / Huyện
          </span>
          <FilterSelect
            value={selectedDistrictCode}
            onChange={handleDistrictChange}
            disabled={!selectedProvinceCode || loadingDistricts}
            size="sm"
            searchable
            searchPlaceholder="Tìm quận/huyện..."
            placeholder={
              loadingDistricts ? "Đang tải..." : "Chọn Quận / Huyện"
            }
            ariaLabel="Quận / Huyện"
            options={districts.map((d) => ({
              value: String(d.code),
              label: d.name,
            }))}
          />
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 block">
            Xã / Phường
          </span>
          <FilterSelect
            value={selectedWardCode}
            onChange={handleWardChange}
            disabled={!selectedDistrictCode || loadingWards}
            size="sm"
            searchable
            searchPlaceholder="Tìm xã/phường..."
            placeholder={loadingWards ? "Đang tải..." : "Chọn Xã / Phường"}
            ariaLabel="Xã / Phường"
            options={wards.map((w) => ({
              value: String(w.code),
              label: w.name,
            }))}
          />
        </div>
      </div>

      {/* Địa điểm chi tiết */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold text-slate-600 block">
          Địa điểm cụ thể (UBND, Nhà văn hóa, Trường học, Số nhà...)
        </span>
        <input
          type="text"
          value={detailAddress}
          onChange={(e) => handleDetailChange(e.target.value)}
          placeholder="VD: UBND Xã Hòa Phong, Nhà văn hóa thôn 3..."
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
        />
      </div>

      {/* Khung Bản đồ chọn điểm (Phương án B) */}
      {showMap && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Nhấn hoặc kéo ghim trên bản đồ để chọn chính xác vị trí tập kết (tự động điền địa chỉ).
            </span>
            {geocoding && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold shrink-0 ml-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                Đang định vị...
              </span>
            )}
          </div>
          <MapPicker
            lat={mapCoords.lat}
            lng={mapCoords.lng}
            zoom={mapCoords.zoom}
            onSelectLocation={handleMapSelect}
          />
        </div>
      )}

      {/* Xem trước địa chỉ đầy đủ + link mở Google Maps */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-slate-500">
            Địa chỉ hiển thị:{" "}
          </span>
          <span className="font-semibold text-slate-800 break-words">
            {location || "Chưa chọn địa điểm"}
          </span>
        </div>

        {googleMapsUrl && (
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline shrink-0"
          >
            <span>Kiểm tra trên Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
