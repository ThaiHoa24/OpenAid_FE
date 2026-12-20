"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  getChatbotCacheGeneration,
  readChatHistory,
  readChatMessages,
  removeChatMessages,
  writeChatHistory,
  writeChatMessages,
} from "@/lib/chatbotCache";
import {
  aiService,
  type AiHistoryItem,
  type ApiChatMessage,
} from "@/services/aiService";
import type {
  ChatConversation,
  ChatConversationMetadata,
  ChatConversationSummary,
  ChatFeedback,
  ChatHistoryPage,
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
    donationEvidence: m.donationEvidence,
  };
}

function asSummary({ id, title, updatedAt }: ChatConversationMetadata, messagesLoaded = false): ChatConversationSummary {
  return { id, title, updatedAt, timeGroup: computeTimeGroup(updatedAt), messagesLoaded };
}

function readGuestConversations(): ChatConversation[] {
  try {
    const raw = sessionStorage.getItem(GUEST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) as ChatConversation[] : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((conv) => ({
      ...conv,
      id: (typeof conv.id === "string" && conv.id.trim()) || createLocalId("conv"),
      messagesLoaded: true,
      messages: Array.isArray(conv.messages)
        ? conv.messages.map((message) => ({
            ...message,
            id: (typeof message.id === "string" && message.id.trim()) || createLocalId("msg-" + message.role),
          }))
        : [],
    }));
  } catch {
    return [];
  }
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return "Không thể kết nối với trợ lý AI lúc này. Vui lòng thử lại sau.";
}

interface HistoryEdit {
  id: string;
  changes?: Partial<ChatConversationMetadata>;
  promotion?: ChatConversationMetadata;
}

function editHistoryPage(page: ChatHistoryPage | null, edit: HistoryEdit, allowInsert: boolean) {
  const items = page?.items ?? [];
  const existing = items.find(({ id }) => id === edit.id);
  let nextItems: ChatConversationMetadata[];
  if (edit.promotion && (allowInsert || existing)) {
    nextItems = [edit.promotion, ...items.filter(({ id }) => id !== edit.id)];
  } else if (existing && edit.changes) {
    nextItems = items.map((item) => item.id === edit.id ? { ...item, ...edit.changes } : item);
  } else if (existing) {
    nextItems = items.filter(({ id }) => id !== edit.id);
  } else {
    return page;
  }
  const nextSkip = page?.nextSkip ?? null;
  return {
    items: nextItems,
    hasMore: page?.hasMore ?? false,
    nextSkip: nextSkip === null ? null : nextSkip + nextItems.length - items.length,
  };
}

interface PendingHistoryPage {
  controller: AbortController;
  edits: HistoryEdit[];
  skip: number;
  loadNextPage: boolean;
}

interface HistoryError {
  query: string;
  message: string;
  skip: number;
}

export function useChatbot(userId: string | null, isAuthLoading: boolean) {
  const isAuthenticated = userId !== null;
  const [cacheGeneration] = useState(getChatbotCacheGeneration);
  const [initialHistory] = useState(() => userId ? readChatHistory(userId) : null);
  const [history, setHistory] = useState(initialHistory);
  const [searchHistory, setSearchHistory] = useState<{ query: string; page: ChatHistoryPage } | null>(null);
  const [historyError, setHistoryError] = useState<HistoryError | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [serverQuery, setServerQuery] = useState("");
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    userId || isAuthLoading ? [] : readGuestConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [detailError, setDetailError] = useState("");

  const generationRequestRef = useRef<AbortController | null>(null);
  const detailRequestRef = useRef<AbortController | null>(null);
  const listRequestRef = useRef<PendingHistoryPage | null>(null);

  const fetchHistory = useCallback(async function fetchPage(query: string, skip: number) {
    if (!userId || listRequestRef.current) return;

    const request: PendingHistoryPage = {
      controller: new AbortController(),
      edits: [],
      skip,
      loadNextPage: false,
    };
    listRequestRef.current = request;
    const { signal } = request.controller;
    let nextSkip: number | null = null;

    try {
      const page = await aiService.listConversations(userId, skip, query, signal);
      if (signal.aborted) return;

      function mergePage(previous: ChatHistoryPage | null): ChatHistoryPage {
        const items = skip > 0
          ? [...new Map([...(previous?.items ?? []), ...page.items].map((item) => [item.id, item])).values()]
          : page.items;
        return request.edits.reduce<ChatHistoryPage>(
          (merged, edit) => editHistoryPage(merged, edit, !query) ?? merged,
          { ...page, items },
        );
      }

      if (query) {
        setSearchHistory((previous) => ({
          query,
          page: mergePage(previous?.query === query ? previous.page : null),
        }));
      } else {
        setHistory(mergePage);
      }
      if (request.loadNextPage) nextSkip = mergePage(null).nextSkip;
      setHistoryError(null);
    } catch (error) {
      if (!signal.aborted && !axios.isCancel(error)) {
        setHistoryError({ query, message: getErrorMessage(error), skip });
      }
    } finally {
      if (listRequestRef.current === request) {
        listRequestRef.current = null;
        if (nextSkip !== null && nextSkip > 0) {
          void fetchPage(query, nextSkip);
        } else if (skip > 0 || request.loadNextPage) {
          setIsLoadingMore(false);
        }
      }
    }
  }, [userId]);

  const query = searchQuery.trim().slice(0, 200);
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = window.setTimeout(() => setServerQuery(query), query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [isAuthenticated, query]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchHistory(serverQuery, 0);
    });
    return () => {
      active = false;
      listRequestRef.current?.controller.abort();
      listRequestRef.current = null;
    };
  }, [fetchHistory, serverQuery]);

  useEffect(() => {
    if (userId && history && history !== initialHistory) {
      writeChatHistory(userId, history, cacheGeneration);
    }
  }, [userId, history, initialHistory, cacheGeneration]);

  useEffect(() => {
    if (isAuthenticated || isAuthLoading) return;
    try {
      sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Storage may be disabled.
    }
  }, [conversations, isAuthenticated, isAuthLoading]);

  useEffect(() => () => {
    generationRequestRef.current?.abort();
    detailRequestRef.current?.abort();
  }, []);

  const abortPendingRequest = useCallback(() => {
    generationRequestRef.current?.abort();
    generationRequestRef.current = null;
    setIsTyping(false);
  }, []);

  const abortDetail = useCallback(() => {
    detailRequestRef.current?.abort();
    detailRequestRef.current = null;
    setIsSwitching(false);
    setDetailError("");
  }, []);

  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId) ?? null;

  useEffect(() => {
    if (!userId || !activeConversation?.messagesLoaded || !isUuid(activeConversation.id) || isTyping) return;
    writeChatMessages(userId, activeConversation.id, {
      updatedAt: activeConversation.updatedAt,
      messages: activeConversation.messages.filter((message) => isUuid(message.id)),
    }, cacheGeneration);
  }, [userId, activeConversation, isTyping, cacheGeneration]);

  const visibleHistory = query
    ? searchHistory?.query === query ? searchHistory.page : null
    : history;
  const visibleHistoryError = historyError?.query === query ? historyError : null;

  const filteredConversations = useMemo(() => {
    if (!isAuthenticated) {
      const keyword = searchQuery.trim().toLowerCase();
      return conversations.filter((conversation) =>
        !keyword || conversation.title.toLowerCase().includes(keyword) ||
        conversation.messages.some((message) => message.content.toLowerCase().includes(keyword))
      ).map(({ id, title, updatedAt, timeGroup, messagesLoaded }) => ({
        id, title, updatedAt, timeGroup, messagesLoaded,
      }));
    }

    const loadedIds = new Set(conversations.filter((conv) => conv.messagesLoaded).map(({ id }) => id));
    const localConversations = query ? [] : conversations
      .filter(({ id }) => !isUuid(id))
      .map((item) => asSummary(item, true));
    return [
      ...localConversations,
      ...(visibleHistory?.items ?? []).map((item) => asSummary(item, loadedIds.has(item.id))),
    ];
  }, [conversations, isAuthenticated, query, searchQuery, visibleHistory]);

  const changeSearchQuery = useCallback((value: string) => {
    if (value.trim().slice(0, 200) !== query) {
      setIsLoadingMore(false);
    }
    setSearchQuery(value);
  }, [query]);

  const loadMoreHistory = useCallback(() => {
    const skip = visibleHistory?.nextSkip;
    if (skip == null || query !== serverQuery) return;
    const pending = listRequestRef.current;
    if (pending) {
      if (pending.skip === 0) {
        pending.loadNextPage = true;
        setIsLoadingMore(true);
      }
      return;
    }
    setIsLoadingMore(true);
    void fetchHistory(query, skip);
  }, [fetchHistory, query, serverQuery, visibleHistory?.nextSkip]);

  const retryHistory = useCallback(() => {
    if (!visibleHistoryError || query !== serverQuery || listRequestRef.current) return;
    setHistoryError(null);
    if (visibleHistoryError.skip > 0) setIsLoadingMore(true);
    void fetchHistory(query, visibleHistoryError.skip);
  }, [fetchHistory, query, serverQuery, visibleHistoryError]);

  const editHistory = useCallback((edit: HistoryEdit) => {
    listRequestRef.current?.edits.push(edit);
    setHistory((page) => editHistoryPage(page, edit, true));
    setSearchHistory((result) => {
      if (!result) return result;
      const page = editHistoryPage(result.page, edit, false);
      return page ? { ...result, page } : result;
    });
  }, []);

  const createNewChat = useCallback(() => {
    abortPendingRequest();
    abortDetail();
    setActiveConversationId(null);
  }, [abortDetail, abortPendingRequest]);

  const selectConversation = useCallback(async (id: string) => {
    if (id === activeConversationId && !detailError) return;
    abortPendingRequest();
    abortDetail();
    setActiveConversationId(id);
    if (!userId || !isUuid(id)) return;

    const existing = conversations.find((conversation) => conversation.id === id);
    const summary = visibleHistory?.items.find((item) => item.id === id) ?? existing;
    if (!summary) return;
    if (existing?.messagesLoaded && existing.updatedAt === summary.updatedAt) return;

    const cached = readChatMessages(userId, id);
    const cachedMessages = cached?.updatedAt === summary.updatedAt ? cached.messages : null;
    const { title, updatedAt } = summary;
    const conversation = {
      ...asSummary({ id, title, updatedAt }, cachedMessages !== null),
      messages: cachedMessages ?? [],
    };
    setConversations((previous) => [
      conversation,
      ...previous.filter((item) => item.id !== id),
    ]);
    if (cachedMessages !== null) return;

    const controller = new AbortController();
    detailRequestRef.current = controller;
    setIsSwitching(true);
    try {
      const result = await aiService.getConversation(userId, id, controller.signal);
      if (controller.signal.aborted) return;
      setConversations((previous) => previous.map((item) =>
        item.id === id
          ? { ...item, updatedAt: result.updatedAt, messagesLoaded: true, messages: result.messages.map(mapApiMessage) }
          : item
      ));
    } catch (error) {
      if (!controller.signal.aborted && !axios.isCancel(error)) {
        setDetailError(getErrorMessage(error));
      }
    } finally {
      if (detailRequestRef.current === controller) {
        detailRequestRef.current = null;
        setIsSwitching(false);
      }
    }
  }, [abortDetail, abortPendingRequest, activeConversationId, conversations, detailError, userId, visibleHistory]);

  const renameConversation = useCallback((id: string, nextTitle: string) => {
    const title = nextTitle.trim();
    if (!title) return;
    setConversations((previous) => previous.map((conv) => conv.id === id ? { ...conv, title } : conv));
    if (!userId || !isUuid(id)) return;

    editHistory({ id, changes: { title } });
    aiService.renameConversation(id, title).catch(() => {
      // Retain the optimistic title until the next history refresh.
    });
  }, [editHistory, userId]);

  const deleteConversation = useCallback((id: string) => {
    if (activeConversationId === id) createNewChat();
    setConversations((previous) => previous.filter((conv) => conv.id !== id));
    if (!userId || !isUuid(id)) return;

    editHistory({ id });
    removeChatMessages(userId, id);
    aiService.deleteConversation(id).catch(() => {
      // The next history refresh will include the conversation if deletion failed.
    });
  }, [activeConversationId, createNewChat, editHistory, userId]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content || isTyping || isAuthLoading || generationRequestRef.current) return;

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

      if (existingConv && !existingConv.messagesLoaded) return;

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
          updatedAt: new Date().toISOString(),
          messagesLoaded: true,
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
      generationRequestRef.current = controller;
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
          if (controller.signal.aborted) return;

          const realConvId = res.conversation.id;
          const realUserMsg = mapApiMessage(res.userMessage);
          const realAiMsg = mapApiMessage(res.assistantMessage);

          editHistory({ id: realConvId, promotion: res.conversation });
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
                updatedAt: res.conversation.updatedAt,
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
          if (controller.signal.aborted) return;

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
                    updatedAt: new Date().toISOString(),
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
                  messages: [...conv.messages, errorMsg],
                }
              : conv
          )
        );
      } finally {
        if (generationRequestRef.current === controller) {
          generationRequestRef.current = null;
          setIsTyping(false);
        }
      }
    },
    [activeConversationId, conversations, editHistory, isAuthenticated, isAuthLoading, isTyping]
  );

  const stopGenerating = useCallback(() => {
    if (!isTyping) return;
    abortPendingRequest();
  }, [isTyping, abortPendingRequest]);

  const regenerateMessage = useCallback(
    async (messageId: string) => {
      if (!activeConversationId || isTyping || generationRequestRef.current) return;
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

      const controller = new AbortController();
      generationRequestRef.current = controller;
      setIsTyping(true);

      try {
        if (isAuthenticated && isUuid(targetConvId)) {
          const res = await aiService.regenerateMessage(
            targetConvId,
            isUuid(messageId) ? messageId : undefined,
            controller.signal
          );
          if (controller.signal.aborted) return;
          const aiMessage = mapApiMessage(res.assistantMessage);
          editHistory({ id: targetConvId, promotion: res.conversation });
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: res.conversation.updatedAt,
                    timeGroup: computeTimeGroup(res.conversation.updatedAt),
                    messages: c.messages.some((message) => message.id === aiMessage.id)
                      ? c.messages
                          .filter((message) => message.id !== messageId || message.id === aiMessage.id)
                          .map((message) => message.id === aiMessage.id ? aiMessage : message)
                      : [...c.messages.filter((message) => message.id !== messageId), aiMessage],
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
          if (controller.signal.aborted) return;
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
                    updatedAt: new Date().toISOString(),
                    messages: [...c.messages.filter((message) => message.id !== messageId), aiMessage],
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
                  messages: [
                    ...c.messages.filter((message) => message.id !== messageId || message.status !== "error"),
                    errorMsg,
                  ],
                }
              : c
          )
        );
      } finally {
        if (generationRequestRef.current === controller) {
          generationRequestRef.current = null;
          setIsTyping(false);
        }
      }
    },
    [activeConversationId, conversations, editHistory, isAuthenticated, isTyping]
  );

  const setFeedback = useCallback(
    (messageId: string, feedback: ChatFeedback) => {
      const message = activeConversation?.messages.find((item) => item.id === messageId);
      if (!message || !activeConversationId) return;
      const nextFeedback = message.feedback === feedback ? null : feedback;
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversationId) return conv;
          return {
            ...conv,
            messages: conv.messages.map((msg) => {
              if (msg.id !== messageId) return msg;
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
    [activeConversation, activeConversationId, isAuthenticated]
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
          updatedAt: new Date().toISOString(),
          messagesLoaded: true,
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
    filteredConversations,
    activeConversation,
    activeConversationId,
    searchQuery,
    setSearchQuery: changeSearchQuery,
    isHistoryLoading: isAuthLoading || (isAuthenticated && !visibleHistory && !visibleHistoryError),
    historyError: visibleHistoryError?.message,
    retryHistory,
    hasMoreHistory: visibleHistory?.hasMore ?? false,
    isLoadingMore,
    loadMoreHistory,
    isTyping,
    isSwitching,
    detailError,
    canSend: !isAuthLoading && (!activeConversation || activeConversation.messagesLoaded),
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
