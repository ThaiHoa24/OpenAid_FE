"use client";

import React, { useState, useRef, useEffect, useId, useMemo } from "react";
import { ChevronDown, Check, Search } from "lucide-react";

export interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: "sm" | "md";
  menuPlacement?: "bottom" | "top";
}

export function FilterSelect({
  value,
  onChange,
  options,
  placeholder = "Chọn...",
  disabled = false,
  ariaLabel,
  searchable = false,
  searchPlaceholder = "Tìm nhanh...",
  size = "md",
  menuPlacement = "bottom",
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption?.label ?? placeholder;
  const isPlaceholder = !selectedOption;

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const norm = query
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
    return options.filter((opt) => {
      const optNorm = opt.label
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
      return optNorm.includes(norm);
    });
  }, [options, query, searchable]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    if (searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, searchable]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
  };

  const triggerPadding = size === "sm" ? "px-3 py-2" : "px-3 py-2.5";
  const placementClasses =
    menuPlacement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5";

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        className={`w-full flex items-center justify-between gap-2 ${triggerPadding} text-xs text-left rounded-xl border transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:bg-slate-100 disabled:cursor-not-allowed ${
          open
            ? "border-[#1F4D36] bg-white ring-2 ring-[#1F4D36]/12 text-[#1C2B24]"
            : "border-[#E5E7E0] bg-white hover:border-[#C7D2CB] text-[#1C2B24]"
        }`}
      >
        <span
          className={`truncate ${
            isPlaceholder ? "text-slate-400 font-normal" : "font-medium"
          }`}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#5F6F66] transition-transform duration-200 ${
            open ? "rotate-180 text-[#1F4D36]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 z-50 ${placementClasses} w-full rounded-2xl border border-[#E5E7E0] bg-white shadow-xl shadow-slate-900/10 overflow-hidden`}
        >
          {searchable && (
            <div className="p-2 border-b border-slate-100 bg-slate-50/60">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1F4D36]"
                />
              </div>
            </div>
          )}

          <ul
            id={listboxId}
            role="listbox"
            className="max-h-56 overflow-y-auto modal-scrollbar p-1.5 space-y-0.5"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-slate-400">
                Không tìm thấy kết quả phù hợp
              </li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full flex items-start justify-between gap-2 px-2.5 py-2 text-left text-xs rounded-xl transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? "bg-[#EDF6F0] text-[#1F4D36] font-semibold"
                          : "text-[#1C2B24] hover:bg-[#F5F7F5] font-normal"
                      }`}
                    >
                      <span className="leading-snug break-words">
                        {opt.label}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 shrink-0 text-[#1F4D36] mt-0.5" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
