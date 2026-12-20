"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import type { ChatFeedback, ChatMessage as ChatMessageType } from "@/types/chatbot";
import { ChatMessage } from "./ChatMessage";
import { ChatTypingIndicator } from "./ChatTypingIndicator";
import styles from "./chatbot.module.css";

interface ChatMessageListProps {
  conversationId: string;
  messages: ChatMessageType[];
  isTyping: boolean;
  isSwitching: boolean;
  error: string;
  onRetry: () => void;
  onFeedback: (messageId: string, feedback: ChatFeedback) => void;
  onRegenerate: (messageId: string) => void;
}

const NEAR_BOTTOM_THRESHOLD = 110;

export function ChatMessageList({
  conversationId,
  messages,
  isTyping,
  isSwitching,
  error,
  onRetry,
  onFeedback,
  onRegenerate,
}: ChatMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const prevConversationIdRef = useRef<string | null>(null);
  const wasSwitchingRef = useRef(isSwitching);
  const prevMessageCountRef = useRef(messages.length);
  const prevIsTypingRef = useRef(isTyping);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const last = messages.at(-1);
  const hasCards = !!(last?.campaigns?.length || last?.donationEvidence);

  const checkScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceToBottom <= NEAR_BOTTOM_THRESHOLD;
    isNearBottomRef.current = nearBottom;
    setShowScrollToBottom(!nearBottom);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (el) {
      if (behavior === "auto" || behavior === "instant") {
        el.scrollTop = el.scrollHeight;
      } else {
        el.scrollTo({ top: el.scrollHeight, behavior });
      }
    } else {
      bottomAnchorRef.current?.scrollIntoView({ behavior, block: "end" });
    }
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
  }, []);

  // Scroll to bottom when opening/switching conversations or receiving new messages
  useEffect(() => {
    const conversationChanged = prevConversationIdRef.current !== conversationId;
    const finishedSwitching = wasSwitchingRef.current && !isSwitching;
    const contentChanged =
      prevMessageCountRef.current !== messages.length ||
      prevIsTypingRef.current !== isTyping;

    prevConversationIdRef.current = conversationId;
    wasSwitchingRef.current = isSwitching;
    prevMessageCountRef.current = messages.length;
    prevIsTypingRef.current = isTyping;

    if (isSwitching) {
      isNearBottomRef.current = true;
      return;
    }

    // A long result should open at its first card, not its last row.
    if (hasCards && !isTyping &&
      (conversationChanged || finishedSwitching || (contentChanged && isNearBottomRef.current))) {
      const raf = requestAnimationFrame(() => {
        bottomAnchorRef.current?.previousElementSibling?.scrollIntoView({ block: "start" });
        checkScrollPosition();
      });
      return () => cancelAnimationFrame(raf);
    }

    if (conversationChanged || finishedSwitching) {
      scrollToBottom("auto");
      const raf = requestAnimationFrame(() => {
        scrollToBottom("auto");
      });
      return () => cancelAnimationFrame(raf);
    }

    if (contentChanged && isNearBottomRef.current) {
      const raf = requestAnimationFrame(() => {
        scrollToBottom("smooth");
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [conversationId, isSwitching, messages.length, isTyping, scrollToBottom, hasCards, checkScrollPosition]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={checkScrollPosition}
        className={`flex-1 overflow-y-auto overscroll-contain ${styles.chatScroll}`}
        role="log"
        aria-live="polite"
        aria-label="Nội dung hội thoại"
        aria-busy={isSwitching}
      >
        <div className="w-full max-w-[820px] mx-auto px-4 sm:px-6 pt-6 pb-8 space-y-7">
          {isSwitching ? (
            <div className="space-y-6 py-2" aria-label="Đang tải hội thoại">
              <div className="flex justify-end">
                <div className="h-11 w-56 rounded-2xl bg-mint-100/70 animate-pulse" />
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-mint-100 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-4 w-1/3 rounded bg-forest-100/70 animate-pulse" />
                  <div className="h-3.5 w-full rounded bg-[#E5E7EB]/80 animate-pulse" />
                  <div className="h-3.5 w-4/5 rounded bg-[#E5E7EB]/80 animate-pulse" />
                </div>
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-brand-border bg-white p-4 text-sm text-brand-dark" role="alert">
              <p>{error}</p>
              <button type="button" onClick={onRetry} className="mt-2 cursor-pointer font-semibold text-forest-700 hover:underline">
                Thử lại
              </button>
            </div>
          ) : (
            <>
              {messages.map((msg, index) => (
                <ChatMessage
                  key={msg.id || `${conversationId}-msg-${index}`}
                  message={msg}
                  isTyping={isTyping}
                  onFeedback={onFeedback}
                  onRegenerate={onRegenerate}
                />
              ))}

              {isTyping && <ChatTypingIndicator />}
            </>
          )}

          <div ref={bottomAnchorRef} className="h-1" />
        </div>
      </div>

      {/* Scroll to bottom button */}
      {!isSwitching && showScrollToBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          aria-label="Cuộn xuống tin nhắn mới nhất"
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 border border-brand-border text-xs font-semibold text-forest-700 shadow-card hover:bg-mint-50 hover:border-forest-300 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Cuộn xuống cuối</span>
        </button>
      )}
    </div>
  );
}
