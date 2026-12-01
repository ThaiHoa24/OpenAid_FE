"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapPickerProps {
  lat: number;
  lng: number;
  zoom?: number;
  onSelectLocation: (lat: number, lng: number) => void;
}

const PIN_ICON = L.divIcon({
  className: "openaid-map-pin",
  html: `<div style="
    width: 30px;
    height: 30px;
    border-radius: 50% 50% 50% 0;
    background: #1F4D36;
    border: 3px solid #ffffff;
    box-shadow: 0 4px 12px rgba(0,0,0,0.35);
    transform: rotate(-45deg);
    display: flex;
    align-items: center;
    justify-content: center;
  "><div style="
    width: 8px;
    height: 8px;
    border-radius: 9999px;
    background: #F28C1B;
  "></div></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 30],
});

export function MapPicker({
  lat,
  lng,
  zoom = 13,
  onSelectLocation,
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const callbackRef = useRef(onSelectLocation);
  callbackRef.current = onSelectLocation;

  // Khởi tạo bản đồ Leaflet 1 lần duy nhất
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      icon: PIN_ICON,
      draggable: true,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      callbackRef.current(pos.lat, pos.lng);
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      callbackRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Đảm bảo bản đồ render đúng kích thước bên trong modal
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cập nhật vị trí ghim & di chuyển bản đồ khi tọa độ thay đổi từ dropdown
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const current = markerRef.current.getLatLng();
    const dist = Math.hypot(current.lat - lat, current.lng - lng);
    if (dist > 0.00005) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.flyTo([lat, lng], zoom, { duration: 0.7 });
    }
  }, [lat, lng, zoom]);

  return (
    <div
      ref={containerRef}
      className="w-full h-56 sm:h-64 rounded-2xl overflow-hidden border border-slate-200 z-0"
    />
  );
}
