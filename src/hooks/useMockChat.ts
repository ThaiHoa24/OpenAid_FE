"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildMockAIResponse,
  INITIAL_MOCK_CONVERSATIONS,
} from "@/constants/chatbot";
import type {
  ChatConversation,
  ChatFeedback,
  ChatMessage,
} from "@/types/chatbot";

const SESSION_STORAGE_KEY = "openaid_chatbot_mock_session_v1";

function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function makeConversationTitle(input: string): string {
  const cleaned = input.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 44).trim()}...`;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useMockChat() {
  const [conversations, setConversations] = useState<ChatConversation[]>(
    INITIAL_MOCK_CONVERSATIONS
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore session-scoped mock conversations after mount (no SSR mismatch)
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatConversation[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setConversations(parsed);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        setIsHydrated(true);
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, []);

  // Persist mock conversations for current browser session
  useEffect(() => {
    if (!isHydrated) return;
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage write errors
    }
  }, [conversations, isHydrated]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    };
  }, []);

  const clearPendingTyping = useCallback(() => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    setIsTyping(false);
  }, []);

  const activeConversation = useMemo(
    () =>
      activeConversationId
        ? conversations.find((c) => c.id === activeConversationId) ?? null
        : null,
    [conversations, activeConversationId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (conv) =>
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const createNewChat = useCallback(() => {
    clearPendingTyping();
    setActiveConversationId(null);
  }, [clearPendingTyping]);

  const selectConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) return;
      clearPendingTyping();
      setIsSwitching(true);
      setActiveConversationId(id);

      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
      switchTimerRef.current = setTimeout(() => {
        setIsSwitching(false);
      }, 180);
    },
    [activeConversationId, clearPendingTyping]
  );

  const renameConversation = useCallback((id: string, nextTitle: string) => {
    const trimmed = nextTitle.trim();
    if (!trimmed) return;
    setConversations((prev) =>
      prev.map((conv) => (conv.id === id ? { ...conv, title: trimmed } : conv))
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      if (activeConversationId === id) {
        clearPendingTyping();
        setActiveConversationId(null);
      }
      setConversations((prev) => prev.filter((conv) => conv.id !== id));
    },
    [activeConversationId, clearPendingTyping]
  );

  const scheduleAssistantReply = useCallback(
    (
      conversationId: string,
      promptText: string,
      options?: { forceSuccess?: boolean; forceError?: boolean }
    ) => {
      clearPendingTyping();
      setIsTyping(true);

      const delayMs = 950 + Math.floor(Math.random() * 450);

      typingTimerRef.current = setTimeout(() => {
        const mockPayload = buildMockAIResponse(promptText);
        const shouldFail =
          options?.forceError ||
          (!options?.forceSuccess && Boolean(mockPayload.shouldFail));

        const aiMessage: ChatMessage = shouldFail
          ? {
              id: createId("msg-ai-err"),
              role: "assistant",
              content: "",
              createdAt: formatNowTime(),
              status: "error",
              errorMessage:
                "Không thể tạo phản hồi mô phỏng lúc này. Vui lòng thử lại để kiểm tra trạng thái khôi phục.",
            }
          : {
              id: createId("msg-ai"),
              role: "assistant",
              content: mockPayload.content,
              createdAt: formatNowTime(),
              status: "sent",
              feedback: null,
              campaigns: mockPayload.campaigns,
            };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  updatedAt: formatNowTime(),
                  messages: [...conv.messages, aiMessage],
                }
              : conv
          )
        );
        setIsTyping(false);
        typingTimerRef.current = null;
      }, delayMs);
    },
    [clearPendingTyping]
  );

  const sendMessage = useCallback(
    (rawText: string) => {
      const content = rawText.trim();
      if (!content || isTyping) return;

      const userMessage: ChatMessage = {
        id: createId("msg-user"),
        role: "user",
        content,
        createdAt: formatNowTime(),
        status: "sent",
      };

      let targetId = activeConversationId;

      if (!targetId) {
        targetId = createId("conv");
        const newConversation: ChatConversation = {
          id: targetId,
          title: makeConversationTitle(content),
          timeGroup: "today",
          updatedAt: formatNowTime(),
          messages: [userMessage],
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(targetId);
      } else {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === targetId
              ? {
                  ...conv,
                  timeGroup: "today",
                  updatedAt: formatNowTime(),
                  messages: [...conv.messages, userMessage],
                }
              : conv
          )
        );
      }

      scheduleAssistantReply(targetId, content);
    },
    [activeConversationId, isTyping, scheduleAssistantReply]
  );

  const stopGenerating = useCallback(() => {
    if (!isTyping) return;
    clearPendingTyping();
  }, [isTyping, clearPendingTyping]);

  const regenerateMessage = useCallback(
    (messageId: string) => {
      if (!activeConversationId || isTyping) return;
      const conv = conversations.find((c) => c.id === activeConversationId);
      if (!conv) return;

      const targetIndex = conv.messages.findIndex((m) => m.id === messageId);
      if (targetIndex === -1) return;

      // Find nearest preceding user message
      let precedingUserContent = "";
      for (let i = targetIndex - 1; i >= 0; i--) {
        if (conv.messages[i].role === "user") {
          precedingUserContent = conv.messages[i].content;
          break;
        }
      }

      const wasError = conv.messages[targetIndex].status === "error";

      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversationId
            ? {
                ...c,
                messages: c.messages.filter((m) => m.id !== messageId),
              }
            : c
        )
      );

      scheduleAssistantReply(
        activeConversationId,
        precedingUserContent || "Tìm hiểu về OpenAid",
        { forceSuccess: wasError }
      );
    },
    [activeConversationId, conversations, isTyping, scheduleAssistantReply]
  );

  const setFeedback = useCallback(
    (messageId: string, feedback: ChatFeedback) => {
      if (!activeConversationId) return;
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversationId
            ? {
                ...conv,
                messages: conv.messages.map((msg) =>
                  msg.id === messageId
                    ? {
                        ...msg,
                        feedback: msg.feedback === feedback ? null : feedback,
                      }
                    : msg
                ),
              }
            : conv
        )
      );
    },
    [activeConversationId]
  );

  const triggerDemoErrorState = useCallback(() => {
    if (isTyping) return;
    const demoText = "Kiểm tra trạng thái lỗi phản hồi";
    const userMessage: ChatMessage = {
      id: createId("msg-user"),
      role: "user",
      content: demoText,
      createdAt: formatNowTime(),
      status: "sent",
    };

    let targetId = activeConversationId;
    if (!targetId) {
      targetId = createId("conv");
      const newConversation: ChatConversation = {
        id: targetId,
        title: "Kiểm tra trạng thái lỗi UI",
        timeGroup: "today",
        updatedAt: formatNowTime(),
        messages: [userMessage],
      };
      setConversations((prev) => [newConversation, ...prev]);
      setActiveConversationId(targetId);
    } else {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === targetId
            ? {
                ...conv,
                updatedAt: formatNowTime(),
                messages: [...conv.messages, userMessage],
              }
            : conv
        )
      );
    }

    scheduleAssistantReply(targetId, demoText, { forceError: true });
  }, [activeConversationId, isTyping, scheduleAssistantReply]);

  return {
    conversations,
    filteredConversations,
    activeConversation,
    activeConversationId,
    searchQuery,
    setSearchQuery,
    isTyping,
    isSwitching,
    createNewChat,
    selectConversation,
    renameConversation,
    deleteConversation,
    sendMessage,
    stopGenerating,
    regenerateMessage,
    setFeedback,
    triggerDemoErrorState,
  };
}
