"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Menu,
  MoreHorizontal,
  PanelLeftOpen,
  SquarePen,
} from "lucide-react";
import { CHATBOT_BRAND } from "@/constants/chatbot";
import { OpenAidAIIcon } from "./OpenAidAIIcon";

interface ChatHeaderProps {
  isSidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onNewChat: () => void;
  onTriggerDemoError: () => void;
  activeTitle?: string;
}

export function ChatHeader({
  isSidebarCollapsed,
  onExpandSidebar,
  onOpenMobileSidebar,
  onNewChat,
  onTriggerDemoError,
  activeTitle,
}: ChatHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  return (
    <header className="shrink-0 h-[68px] w-full px-3 sm:px-6 bg-white/90 backdrop-blur-sm border-b border-brand-border flex items-center justify-between gap-3 z-20">
      {/* Left: Sidebar trigger + Identity */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Mobile drawer button */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Mở danh sách hội thoại"
          className="lg:hidden w-9 h-9 rounded-xl inline-flex items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-mint-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Desktop expand button when sidebar is collapsed */}
        {isSidebarCollapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            aria-label="Mở rộng thanh bên"
            title="Mở rộng thanh bên"
            className="hidden lg:inline-flex w-9 h-9 rounded-xl items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-mint-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 shrink-0"
          >
            <PanelLeftOpen className="w-5 h-5" />
          </button>
        )}

        <OpenAidAIIcon size="md" className="hidden xs:inline-flex" />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-sm sm:text-base font-bold text-brand-dark truncate">
              {CHATBOT_BRAND.name}
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-brand-muted truncate">
            {activeTitle ? activeTitle : CHATBOT_BRAND.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Return to OpenAid + Options menu */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-semibold text-forest-700 bg-mint-50 border border-mint-200/80 hover:bg-mint-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Quay lại OpenAid</span>
          <span className="sm:hidden">OpenAid</span>
        </Link>

        {/* Options menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Tùy chọn hội thoại"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-mint-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-brand-border shadow-card p-1.5 z-30"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onNewChat();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-brand-dark hover:bg-mint-50 hover:text-forest-700 transition-colors cursor-pointer"
              >
                <SquarePen className="w-4 h-4 text-forest-600" />
                <span>Cuộc trò chuyện mới</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onTriggerDemoError();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-brand-muted hover:bg-amber-50 hover:text-amber-800 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Thử trạng thái lỗi (UI)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
