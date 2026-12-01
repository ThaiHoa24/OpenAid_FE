"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { useAuth } from "@/hooks/useAuth";
import {
  aiService,
  type AiHistoryItem,
  type ApiChatConversation,
  type ApiChatMessage,
} from "@/services/aiService";
import type {
  ChatConversation,
  ChatFeedback,
  ChatMessage,
  ChatTimeGroup,
} from "@/types/chatbot";

const GUEST_STORAGE_KEY = "openaid_chatbot_guest_session_v1";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatTimeFromIso(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeTimeGroup(iso?: string): ChatTimeGroup {
  if (!iso) return "today";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "today";

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.floor(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays <= 0) return "today";
  if (diffDays === 1) return "yesterday";
  if (diffDays <= 7) return "last7Days";
  return "older";
}

function makeConversationTitle(input: string): string {
  const cleaned = input.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 44).trim()}...`;
}

function createLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function isUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

function mapApiMessage(m: ApiChatMessage): ChatMessage {
  const id = typeof m.id === "string" && m.id.trim().length > 0
    ? m.id.trim()
    : createLocalId(`msg-${m.role}`);
  return {
    id,
    role: m.role,
    content: m.content,
    createdAt: formatTimeFromIso(m.createdAt),
    status: "sent",
    feedback: m.feedback ?? null,
    campaigns: m.campaigns,
  };
}

function mapApiConversation(conv: ApiChatConversation): ChatConversation {
  const id = typeof conv.id === "string" && conv.id.trim().length > 0
    ? conv.id.trim()
    : createLocalId("conv");
  return {
    id,
    title: conv.title,
    timeGroup: computeTimeGroup(conv.updatedAt),
    updatedAt: formatTimeFromIso(conv.updatedAt),
    messages: Array.isArray(conv.messages)
      ? conv.messages.map(mapApiMessage)
      : [],
  };
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return "Không thể kết nối với trợ lý AI lúc này. Vui lòng thử lại sau.";
}

export function useChatbot() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const isAuthenticated = Boolean(user?.id);

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isGuestHydrated, setIsGuestHydrated] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync conversations when auth state changes (DB for logged-in user, sessionStorage for guest)
  useEffect(() => {
    if (isAuthLoading) return;

    let cancelled = false;
    setActiveConversationId(null);

    if (isAuthenticated) {
      setIsGuestHydrated(false);
      aiService
        .listConversations()
        .then((list) => {
          if (!cancelled) {
            setConversations(list.map(mapApiConversation));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setConversations([]);
          }
        });
    } else {
      try {
        const raw = sessionStorage.getItem(GUEST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatConversation[];
          if (Array.isArray(parsed)) {
            setConversations(
              parsed.map((conv) => ({
                ...conv,
                id:
                  typeof conv.id === "string" && conv.id.trim().length > 0
                    ? conv.id.trim()
                    : createLocalId("conv"),
                messages: Array.isArray(conv.messages)
                  ? conv.messages.map((m) => ({
                      ...m,
                      id:
                        typeof m.id === "string" && m.id.trim().length > 0
                          ? m.id.trim()
                          : createLocalId(`msg-${m.role}`),
                    }))
                  : [],
              }))
            );
          } else {
            setConversations([]);
          }
        } else {
          setConversations([]);
        }
      } catch {
        setConversations([]);
      } finally {
        setIsGuestHydrated(true);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, isAuthLoading]);

  // Persist guest conversations in sessionStorage
  useEffect(() => {
    if (isAuthenticated || !isGuestHydrated) return;
    try {
      sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage write errors
    }
  }, [conversations, isAuthenticated, isGuestHydrated]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    };
  }, []);

  // Listen for auth changes (login/logout) to refresh conversations
  useEffect(() => {
    const handleAuthChange = () => {
      // Use the latest isAuthenticated from useAuth context
      // We need to trigger a re-fetch by updating a dummy state or calling listConversations
      if (isAuthenticated) {
        aiService
          .listConversations()
          .then((list) => {
            setConversations(list.map(mapApiConversation));
          })
          .catch(() => {
            setConversations([]);
          });
      }
    };

    window.addEventListener("openaid-auth-changed", handleAuthChange);
    return () => window.removeEventListener("openaid-auth-changed", handleAuthChange);
  }, [isAuthenticated]);

  const abortPendingRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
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
    abortPendingRequest();
    setActiveConversationId(null);
  }, [abortPendingRequest]);

  const selectConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) return;
      abortPendingRequest();
      setIsSwitching(true);
      setActiveConversationId(id);

      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
      switchTimerRef.current = setTimeout(() => {
        setIsSwitching(false);
      }, 150);
    },
    [activeConversationId, abortPendingRequest]
  );

  const renameConversation = useCallback(
    (id: string, nextTitle: string) => {
      const trimmed = nextTitle.trim();
      if (!trimmed) return;
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === id ? { ...conv, title: trimmed } : conv
        )
      );

      if (isAuthenticated && isUuid(id)) {
        aiService.renameConversation(id, trimmed).catch(() => {
          // Keep optimistic title; will re-sync on next load
        });
      }
    },
    [isAuthenticated]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      if (activeConversationId === id) {
        abortPendingRequest();
        setActiveConversationId(null);
      }
      setConversations((prev) => prev.filter((conv) => conv.id !== id));

      if (isAuthenticated && isUuid(id)) {
        aiService.deleteConversation(id).catch(() => {
          // Ignore delete errors
        });
      }
    },
    [activeConversationId, abortPendingRequest, isAuthenticated]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content || isTyping) return;

      const tempUserMsgId = createLocalId("msg-user");
      const optimisticUserMessage: ChatMessage = {
        id: tempUserMsgId,
        role: "user",
        content,
        createdAt: formatTimeFromIso(),
        status: "sent",
      };

      const existingConv = activeConversationId
        ? conversations.find((c) => c.id === activeConversationId) ?? null
        : null;

      const isNewConversation = !existingConv;
      const tempConvId = existingConv ? existingConv.id : createLocalId("conv");

      const historyForGuest: AiHistoryItem[] = existingConv
        ? existingConv.messages
            .filter((m) => m.status !== "error" && m.content.trim().length > 0)
            .slice(-10)
            .map((m) => ({
              role: m.role === "user" ? "user" : "model",
              text: m.content,
            }))
        : [];

      if (isNewConversation) {
        const newConv: ChatConversation = {
          id: tempConvId,
          title: makeConversationTitle(content),
          timeGroup: "today",
          updatedAt: formatTimeFromIso(),
          messages: [optimisticUserMessage],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(tempConvId);
      } else {
        setConversations((prev) => {
          const updated = prev.map((conv) =>
            conv.id === tempConvId
              ? {
                  ...conv,
                  timeGroup: "today" as const,
                  updatedAt: formatTimeFromIso(),
                  messages: [...conv.messages, optimisticUserMessage],
                }
              : conv
          );
          const target = updated.find((c) => c.id === tempConvId);
          return target
            ? [target, ...updated.filter((c) => c.id !== tempConvId)]
            : updated;
        });
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsTyping(true);

      try {
        if (isAuthenticated) {
          const res = await aiService.sendUserMessage(
            {
              conversationId:
                !isNewConversation && isUuid(tempConvId)
                  ? tempConvId
                  : undefined,
              message: content,
            },
            controller.signal
          );

          const realConvId = res.conversation.id;
          const realUserMsg = mapApiMessage(res.userMessage);
          const realAiMsg = mapApiMessage(res.assistantMessage);

          setConversations((prev) =>
            prev.map((conv) => {
              if (conv.id !== tempConvId) return conv;
              const nextMessages = conv.messages.map((m) =>
                m.id === tempUserMsgId ? realUserMsg : m
              );
              return {
                ...conv,
                id: realConvId,
                title: res.conversation.title,
                timeGroup: computeTimeGroup(res.conversation.updatedAt),
                updatedAt: formatTimeFromIso(res.conversation.updatedAt),
                messages: [...nextMessages, realAiMsg],
              };
            })
          );

          if (tempConvId !== realConvId) {
            setActiveConversationId(realConvId);
          }
        } else {
          const res = await aiService.chatGuest(
            content,
            historyForGuest,
            controller.signal
          );

          const aiMessage: ChatMessage = {
            id: createLocalId("msg-ai"),
            role: "assistant",
            content: res.reply,
            createdAt: formatTimeFromIso(),
            status: "sent",
            feedback: null,
            campaigns:
              res.campaigns && res.campaigns.length > 0
                ? res.campaigns
                : undefined,
          };

          setConversations((prev) =>
            prev.map((conv) =>
              conv.id === tempConvId
                ? {
                    ...conv,
                    updatedAt: formatTimeFromIso(),
                    messages: [...conv.messages, aiMessage],
                  }
                : conv
            )
          );
        }
      } catch (err) {
        if (axios.isCancel(err) || controller.signal.aborted) {
          return;
        }
        const errorMsg: ChatMessage = {
          id: createLocalId("msg-ai-err"),
          role: "assistant",
          content: "",
          createdAt: formatTimeFromIso(),
          status: "error",
          errorMessage: getErrorMessage(err),
        };
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === tempConvId
              ? {
                  ...conv,
                  updatedAt: formatTimeFromIso(),
                  messages: [...conv.messages, errorMsg],
                }
              : conv
          )
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsTyping(false);
      }
    },
    [activeConversationId, conversations, isAuthenticated, isTyping]
  );

  const stopGenerating = useCallback(() => {
    if (!isTyping) return;
    abortPendingRequest();
  }, [isTyping, abortPendingRequest]);

  const regenerateMessage = useCallback(
    async (messageId: string) => {
      if (!activeConversationId || isTyping) return;
      const conv = conversations.find((c) => c.id === activeConversationId);
      if (!conv) return;

      const targetIndex = conv.messages.findIndex((m) => m.id === messageId);
      if (targetIndex === -1) return;

      let userIndex = -1;
      for (let i = targetIndex - 1; i >= 0; i--) {
        if (conv.messages[i].role === "user") {
          userIndex = i;
          break;
        }
      }
      if (userIndex === -1) return;

      const userPrompt = conv.messages[userIndex].content;
      const targetConvId = conv.id;

      // Remove old assistant message while regenerating
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? { ...c, messages: c.messages.filter((m) => m.id !== messageId) }
            : c
        )
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsTyping(true);

      try {
        if (isAuthenticated && isUuid(targetConvId)) {
          const res = await aiService.regenerateMessage(
            targetConvId,
            isUuid(messageId) ? messageId : undefined,
            controller.signal
          );
          const aiMessage = mapApiMessage(res.assistantMessage);
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: formatTimeFromIso(),
                    messages: [...c.messages, aiMessage],
                  }
                : c
            )
          );
        } else {
          const historyForGuest: AiHistoryItem[] = conv.messages
            .slice(Math.max(0, userIndex - 10), userIndex)
            .filter((m) => m.status !== "error" && m.content.trim().length > 0)
            .map((m) => ({
              role: m.role === "user" ? "user" : "model",
              text: m.content,
            }));

          const res = await aiService.chatGuest(
            userPrompt,
            historyForGuest,
            controller.signal
          );
          const aiMessage: ChatMessage = {
            id: createLocalId("msg-ai"),
            role: "assistant",
            content: res.reply,
            createdAt: formatTimeFromIso(),
            status: "sent",
            feedback: null,
            campaigns:
              res.campaigns && res.campaigns.length > 0
                ? res.campaigns
                : undefined,
          };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: formatTimeFromIso(),
                    messages: [...c.messages, aiMessage],
                  }
                : c
            )
          );
        }
      } catch (err) {
        if (axios.isCancel(err) || controller.signal.aborted) {
          return;
        }
        const errorMsg: ChatMessage = {
          id: createLocalId("msg-ai-err"),
          role: "assistant",
          content: "",
          createdAt: formatTimeFromIso(),
          status: "error",
          errorMessage: getErrorMessage(err),
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: formatTimeFromIso(),
                  messages: [...c.messages, errorMsg],
                }
              : c
          )
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsTyping(false);
      }
    },
    [activeConversationId, conversations, isAuthenticated, isTyping]
  );

  const setFeedback = useCallback(
    (messageId: string, feedback: ChatFeedback) => {
      if (!activeConversationId) return;

      let nextFeedback: ChatFeedback = feedback;
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversationId) return conv;
          return {
            ...conv,
            messages: conv.messages.map((msg) => {
              if (msg.id !== messageId) return msg;
              nextFeedback = msg.feedback === feedback ? null : feedback;
              return { ...msg, feedback: nextFeedback };
            }),
          };
        })
      );

      if (isAuthenticated && isUuid(messageId)) {
        aiService.updateFeedback(messageId, nextFeedback).catch(() => {
          // Keep optimistic state
        });
      }
    },
    [activeConversationId, isAuthenticated]
  );

  const triggerDemoErrorState = useCallback(() => {
    if (isTyping) return;
    const targetId = activeConversationId ?? createLocalId("conv");
    const errorMsg: ChatMessage = {
      id: createLocalId("msg-ai-err"),
      role: "assistant",
      content: "",
      createdAt: formatTimeFromIso(),
      status: "error",
      errorMessage:
        "Không thể kết nối tới trợ lý AI. Vui lòng thử lại để kiểm tra khôi phục.",
    };

    if (!activeConversationId) {
      setConversations((prev) => [
        {
          id: targetId,
          title: "Kiểm tra trạng thái lỗi",
          timeGroup: "today",
          updatedAt: formatTimeFromIso(),
          messages: [
            {
              id: createLocalId("msg-user"),
              role: "user",
              content: "Kiểm tra trạng thái lỗi phản hồi",
              createdAt: formatTimeFromIso(),
              status: "sent",
            },
            errorMsg,
          ],
        },
        ...prev,
      ]);
      setActiveConversationId(targetId);
    } else {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? { ...c, messages: [...c.messages, errorMsg] }
            : c
        )
      );
    }
  }, [activeConversationId, isTyping]);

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
