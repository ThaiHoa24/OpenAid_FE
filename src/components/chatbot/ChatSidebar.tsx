"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Search,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import {
  CHAT_TIME_GROUP_LABELS,
  CHAT_TIME_GROUP_ORDER,
  CHATBOT_BRAND,
} from "@/constants/chatbot";
import type { ChatConversationSummary, ChatTimeGroup } from "@/types/chatbot";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import styles from "./chatbot.module.css";

interface ChatSidebarProps {
  conversations: ChatConversationSummary[];
  activeConversationId: string | null;
  searchQuery: string;
  isLoading: boolean;
  error?: string;
  onRetry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onSearchChange: (query: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, nextTitle: string) => void;
  onDeleteConversation: (id: string) => void;
}

export function ChatSidebar({
  conversations,
  activeConversationId,
  searchQuery,
  isLoading,
  error,
  onRetry,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onSearchChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
}: ChatSidebarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!openMenuId) return;
    const handleClick = () => setOpenMenuId(null);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [openMenuId]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isMobileOpen, onCloseMobile]);

  const groupedConversations = useMemo(() => {
    const groups: Record<ChatTimeGroup, ChatConversationSummary[]> = {
      today: [],
      yesterday: [],
      last7Days: [],
      older: [],
    };
    for (const conv of conversations) {
      groups[conv.timeGroup].push(conv);
    }
    return groups;
  }, [conversations]);

  const startRename = (conv: ChatConversationSummary) => {
    setOpenMenuId(null);
    setEditingId(conv.id);
    setEditingValue(conv.title);
  };

  const commitRename = () => {
    if (editingId && editingValue.trim()) {
      onRenameConversation(editingId, editingValue);
    }
    setEditingId(null);
    setEditingValue("");
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingValue("");
  };

  const renderSidebarBody = (compact: boolean) => (
    <div className="flex flex-col h-full bg-mint-50 border-r border-brand-border text-brand-dark select-none">
      {/* Top Brand & Collapse Row */}
      <div
        className={`shrink-0 h-[68px] flex items-center border-b border-brand-border/70 ${
          compact ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        {!compact && (
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 group focus-visible:outline-2 focus-visible:outline-forest-700 rounded-xl"
          >
            <OpenAidAIIcon size="sm" />
            <div className="min-w-0">
              <span className="font-heading text-sm font-bold text-brand-dark tracking-tight block truncate">
                {CHATBOT_BRAND.name}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/80 block truncate">
                OpenAid Platform
              </span>
            </div>
          </Link>
        )}

        {/* Desktop collapse/expand toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={compact ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          title={compact ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          className="hidden lg:inline-flex w-9 h-9 rounded-xl items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-white/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 shrink-0"
        >
          {compact ? (
            <PanelLeftOpen className="w-[18px] h-[18px]" />
          ) : (
            <PanelLeftClose className="w-[18px] h-[18px]" />
          )}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Đóng thanh bên"
          className="lg:hidden inline-flex w-9 h-9 rounded-xl items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-white/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className={`shrink-0 pt-3.5 pb-2 ${compact ? "px-2.5" : "px-3.5"}`}>
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          title="Cuộc trò chuyện mới"
          aria-label="Cuộc trò chuyện mới"
          className={`w-full flex items-center justify-center gap-2 rounded-xl bg-forest-700 text-white font-semibold text-xs sm:text-[13px] shadow-subtle hover:bg-forest-800 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 ${
            compact ? "h-10 px-0" : "h-10 px-3.5"
          }`}
        >
          <SquarePen className="w-4 h-4 shrink-0" />
          {!compact && <span>Cuộc trò chuyện mới</span>}
        </button>
      </div>

      {/* Search History (expanded only) */}
      {!compact && (
        <div className="shrink-0 px-3.5 py-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm kiếm lịch sử..."
              aria-label="Tìm kiếm lịch sử trò chuyện"
              className="w-full h-9 pl-8.5 pr-8 rounded-xl bg-white/85 border border-brand-border text-xs text-brand-dark placeholder:text-brand-muted/75 focus:outline-none focus:bg-white focus:border-forest-400 focus:ring-2 focus:ring-mint-100 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-brand-muted hover:text-brand-dark cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Conversation History */}
      <div
        aria-busy={isLoading || isLoadingMore}
        className={`flex-1 min-h-0 overflow-y-auto py-2 ${
          compact ? "px-2" : "px-3"
        } ${styles.chatScroll}`}
      >
        {isLoading && conversations.length === 0 ? (
          <div className="space-y-2 px-2 pt-2" aria-label="Đang tải lịch sử hội thoại">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="h-8 rounded-lg bg-mint-100/80 animate-pulse motion-reduce:animate-none" />
            ))}
          </div>
        ) : compact ? (
          <div className="flex flex-col items-center gap-1.5 pt-1">
            {conversations.slice(0, 6).map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  title={conv.title}
                  aria-label={conv.title}
                  className={`w-10 h-10 rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 ${
                    isActive
                      ? "bg-mint-100 text-forest-800 border border-mint-200 shadow-2xs"
                      : "text-brand-muted hover:bg-white/80 hover:text-forest-700"
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        ) : conversations.length === 0 && !error ? (
          <div className="px-3 py-8 text-center">
            <div className="w-10 h-10 rounded-2xl bg-white border border-brand-border flex items-center justify-center mx-auto mb-2.5 text-brand-muted">
              <Search className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-brand-dark">
              Không tìm thấy hội thoại
            </p>
            <p className="text-[11px] text-brand-muted mt-1 leading-relaxed">
              Thử từ khóa khác hoặc bắt đầu một cuộc trò chuyện mới.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="mt-3 px-3 py-1.5 rounded-lg bg-white border border-brand-border text-[11px] font-semibold text-forest-700 hover:bg-mint-100/70 transition-colors cursor-pointer"
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {CHAT_TIME_GROUP_ORDER.map((groupKey) => {
              const items = groupedConversations[groupKey];
              if (items.length === 0) return null;

              return (
                <section key={groupKey} aria-label={CHAT_TIME_GROUP_LABELS[groupKey]}>
                  <h3 className="px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-muted/85">
                    {CHAT_TIME_GROUP_LABELS[groupKey]}
                  </h3>

                  <ul className="space-y-0.5">
                    {items.map((conv) => {
                      const isActive = conv.id === activeConversationId;
                      const isEditing = editingId === conv.id;
                      const isMenuOpen = openMenuId === conv.id;

                      return (
                        <li key={conv.id} className="relative group">
                          {isEditing ? (
                            <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white border border-forest-400">
                              <input
                                ref={editInputRef}
                                type="text"
                                value={editingValue}
                                onChange={(e) => setEditingValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") commitRename();
                                  if (e.key === "Escape") cancelRename();
                                }}
                                aria-label="Đổi tên cuộc trò chuyện"
                                className="flex-1 min-w-0 text-xs text-brand-dark bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={commitRename}
                                aria-label="Lưu tên mới"
                                className="p-1 rounded-md text-forest-700 hover:bg-mint-50 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelRename}
                                aria-label="Hủy đổi tên"
                                className="p-1 rounded-md text-brand-muted hover:bg-brand-sand cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div
                              className={`flex items-center rounded-xl transition-colors ${
                                isActive
                                  ? "bg-mint-100 text-forest-800 font-semibold shadow-2xs"
                                  : "text-brand-dark/85 hover:bg-white/80"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectConversation(conv.id);
                                  onCloseMobile();
                                }}
                                className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left text-[13px] cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 rounded-xl"
                              >
                                <MessageSquare
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isActive
                                      ? "text-forest-700"
                                      : "text-brand-muted/75"
                                  }`}
                                />
                                <span className="truncate">{conv.title}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(isMenuOpen ? null : conv.id);
                                }}
                                aria-label={`Tùy chọn cho ${conv.title}`}
                                aria-expanded={isMenuOpen}
                                className={`mr-1 p-1.5 rounded-lg text-brand-muted hover:text-forest-700 hover:bg-white/90 transition-opacity cursor-pointer focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-forest-700 ${
                                  isActive || isMenuOpen
                                    ? "opacity-100"
                                    : "opacity-0 group-hover:opacity-100"
                                }`}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {isMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              role="menu"
                              className="absolute right-1 top-9 z-30 w-36 rounded-xl bg-white border border-brand-border shadow-card p-1"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => startRename(conv)}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-brand-dark hover:bg-mint-50 hover:text-forest-700 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Đổi tên</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDeleteConversation(conv.id);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa</span>
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
        {!compact && error && (
          <div className="px-3 py-3 text-center text-xs text-brand-muted" role="status">
            <p>{error}</p>
            <button type="button" onClick={onRetry} className="mt-2 cursor-pointer font-semibold text-forest-700 hover:underline">
              Thử lại
            </button>
          </div>
        )}
        {!compact && hasMore && !error && (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="mt-3 w-full rounded-xl border border-brand-border/80 px-3 py-2 text-xs font-semibold text-forest-700 hover:bg-white/80 cursor-pointer disabled:cursor-default disabled:opacity-60"
          >
            {isLoadingMore ? "Đang tải…" : "Tải thêm"}
          </button>
        )}
      </div>

      {/* Bottom Return to OpenAid */}
      <div
        className={`shrink-0 border-t border-brand-border/80 py-3 ${
          compact ? "px-2" : "px-3.5"
        }`}
      >
        <Link
          href="/"
          title="Quay về OpenAid"
          aria-label="Quay về trang chủ OpenAid"
          className={`flex items-center gap-2.5 rounded-xl text-xs font-semibold text-forest-700 hover:bg-white/90 border border-transparent hover:border-brand-border transition-all focus-visible:outline-2 focus-visible:outline-forest-700 ${
            compact ? "justify-center h-10 px-0" : "px-3 py-2.5"
          }`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          {!compact && <span>Quay về trang chủ OpenAid</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Lịch sử hội thoại OpenAid AI"
        className={`hidden lg:block shrink-0 h-full transition-[width] duration-250 ease-out ${
          isCollapsed ? "w-[72px]" : "w-[272px]"
        }`}
      >
        {renderSidebarBody(isCollapsed)}
      </aside>

      {/* Mobile / Tablet Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-40 transition-opacity duration-250 ${
          isMobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!isMobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className="absolute inset-0 bg-brand-dark/35 backdrop-blur-[1px]"
        />
        <aside
          aria-label="Lịch sử hội thoại OpenAid AI"
          className={`relative z-10 h-full w-[280px] max-w-[85vw] shadow-float transition-transform duration-250 ease-out ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderSidebarBody(false)}
        </aside>
      </div>
    </>
  );
}
