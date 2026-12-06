"use client";

import React, { useEffect, useRef } from "react";
import { ArrowUp, Paperclip, Square } from "lucide-react";
import { CHATBOT_BRAND } from "@/constants/chatbot";
import { useToast } from "@/components/ui/ToastProvider";

interface ChatComposerProps {
  value: string;
  onChange: (nextValue: string) => void;
  onSend: () => void;
  onStop: () => void;
  isTyping: boolean;
  sendDisabled?: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

const MAX_TEXTAREA_HEIGHT = 180;

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isTyping,
  sendDisabled = false,
  inputRef,
}: ChatComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? internalRef;
  const { showToast } = useToast();

  // Auto-resize textarea height based on content
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${nextHeight}px`;
  }, [value, textareaRef]);

  const canSend = value.trim().length > 0 && !isTyping && !sendDisabled;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handleAttachmentClick = () => {
    showToast(
      "Tính năng đính kèm tệp chưa được hỗ trợ ở giai đoạn giao diện này.",
      "info",
      "Chưa hỗ trợ"
    );
  };

  return (
    <div className="shrink-0 w-full px-3 sm:px-6 pt-2 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-main-bg via-main-bg/95 to-transparent">
      <div className="w-full max-w-[850px] mx-auto">
        <div className="relative flex items-end gap-2 bg-white border border-brand-border rounded-[22px] px-3 py-2.5 shadow-card transition-all duration-200 focus-within:border-forest-400 focus-within:ring-4 focus-within:ring-mint-100/80">
          {/* Attachment UI Placeholder */}
          <button
            type="button"
            onClick={handleAttachmentClick}
            aria-label="Đính kèm tệp (chưa hỗ trợ)"
            title="Đính kèm tệp (chưa hỗ trợ)"
            className="shrink-0 w-9 h-9 rounded-full inline-flex items-center justify-center text-brand-muted hover:text-forest-700 hover:bg-mint-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 mb-0.5"
          >
            <Paperclip className="w-[18px] h-[18px]" />
          </button>

          {/* Auto-growing Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={CHATBOT_BRAND.composerPlaceholder}
            aria-label="Nhập câu hỏi cho OpenAid AI"
            className="flex-1 min-w-0 resize-none bg-transparent py-2 px-1 text-sm sm:text-[15px] text-brand-dark placeholder:text-brand-muted/75 focus:outline-none leading-relaxed max-h-[180px]"
          />

          {/* Send or Stop Button */}
          {isTyping ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Dừng tạo phản hồi"
              title="Dừng tạo phản hồi"
              className="shrink-0 w-9 h-9 rounded-full inline-flex items-center justify-center bg-forest-700 text-white hover:bg-forest-800 shadow-subtle transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 mb-0.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={!canSend}
              aria-label="Gửi tin nhắn"
              title="Gửi tin nhắn (Enter)"
              className={`shrink-0 w-9 h-9 rounded-full inline-flex items-center justify-center transition-all mb-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 ${
                canSend
                  ? "bg-forest-700 text-white hover:bg-forest-800 shadow-subtle active:scale-95 cursor-pointer"
                  : "bg-mint-50 text-brand-muted/45 border border-brand-border/60 cursor-not-allowed"
              }`}
            >
              <ArrowUp className="w-4 h-4 stroke-[2.4]" />
            </button>
          )}
        </div>

        <p className="mt-2 text-center text-[11px] sm:text-xs text-brand-muted/85 leading-snug px-2">
          {CHATBOT_BRAND.disclaimer}
        </p>
      </div>
    </div>
  );
}
