import { CanceledError } from "axios";
import apiClient from "@/lib/api/axiosClient";
import { tokenStorage } from "@/lib/api/tokenStorage";
import { CHAT_HISTORY_PAGE_SIZE, getChatbotCacheGeneration } from "@/lib/chatbotCache";
import { authService } from "./authService";
import type {
  CampaignRecommendation,
  ChatConversationMetadata,
  ChatFeedback,
  ChatHistoryPage,
} from "@/types/chatbot";

export interface AiHistoryItem {
  role: "user" | "model";
  text: string;
}

export interface ApiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  feedback?: ChatFeedback;
  campaigns?: CampaignRecommendation[];
}

export interface ApiChatConversation extends ChatConversationMetadata {
  messages: ApiChatMessage[];
}

export interface GuestChatResponse {
  reply: string;
  campaigns?: CampaignRecommendation[];
}

export interface SendUserMessageResponse {
  conversation: ChatConversationMetadata;
  userMessage: ApiChatMessage;
  assistantMessage: ApiChatMessage;
}

const CHAT_TIMEOUT_MS = 35000;

// Each subscriber can cancel independently. Strict Mode re-subscribes in the
// same turn, so wait a microtask before aborting a request with no subscribers.
interface HistoryRequest<T> {
  controller: AbortController;
  promise: Promise<T>;
  subscribers: number;
}

function requestHistory<T>(
  requests: Map<string, HistoryRequest<T>>,
  key: string,
  signal: AbortSignal | undefined,
  fetchData: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (signal?.aborted) return Promise.reject(new CanceledError());

  let request = requests.get(key);
  if (!request) {
    const controller = new AbortController();
    const entry = {
      controller,
      subscribers: 0,
      promise: fetchData(controller.signal).finally(() => {
        if (requests.get(key) === entry) requests.delete(key);
      }),
    };
    requests.set(key, entry);
    request = entry;
  }

  const shared = request;
  shared.subscribers += 1;
  return new Promise<T>((resolve, reject) => {
    function unsubscribe() {
      signal?.removeEventListener("abort", cancel);
      shared.subscribers -= 1;
    }
    function cancel() {
      unsubscribe();
      reject(new CanceledError());
      queueMicrotask(() => {
        if (shared.subscribers === 0 && requests.get(key) === shared) {
          requests.delete(key);
          shared.controller.abort();
        }
      });
    }
    signal?.addEventListener("abort", cancel, { once: true });
    shared.promise.then(
      (data) => {
        if (signal?.aborted) return;
        unsubscribe();
        resolve(data);
      },
      (error: unknown) => {
        if (signal?.aborted) return;
        unsubscribe();
        reject(error);
      },
    );
  });
}

const listRequests = new Map<string, HistoryRequest<ChatHistoryPage>>();
const detailRequests = new Map<string, HistoryRequest<ApiChatConversation>>();

function getHistoryToken(userId: string) {
  const token = tokenStorage.get();
  return authService.getSessionContext()?.user.id === userId ? token : null;
}

export const aiService = {
  async chatGuest(
    message: string,
    history: AiHistoryItem[],
    signal?: AbortSignal
  ): Promise<GuestChatResponse> {
    return apiClient.post<unknown, GuestChatResponse>(
      "/ai/chat",
      { message, history },
      { timeout: CHAT_TIMEOUT_MS, signal }
    );
  },

  listConversations(userId: string, skip: number, q: string, signal?: AbortSignal) {
    const token = getHistoryToken(userId);
    if (!token) return Promise.reject<ChatHistoryPage>(new CanceledError());
    const key = JSON.stringify([getChatbotCacheGeneration(), userId, token, skip, q]);
    return requestHistory(listRequests, key, signal, (requestSignal) =>
      apiClient.get<unknown, ChatHistoryPage>("/ai/conversations", {
        params: { skip, take: CHAT_HISTORY_PAGE_SIZE, q: q || undefined },
        headers: { Authorization: `Bearer ${token}` },
        signal: requestSignal,
      })
    );
  },

  getConversation(userId: string, id: string, signal?: AbortSignal) {
    const token = getHistoryToken(userId);
    if (!token) return Promise.reject<ApiChatConversation>(new CanceledError());
    const key = JSON.stringify([getChatbotCacheGeneration(), userId, token, id]);
    return requestHistory(detailRequests, key, signal, (requestSignal) =>
      apiClient.get<unknown, ApiChatConversation>(`/ai/conversations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: requestSignal,
      })
    );
  },

  async sendUserMessage(
    payload: { conversationId?: string; message: string },
    signal?: AbortSignal
  ): Promise<SendUserMessageResponse> {
    return apiClient.post<unknown, SendUserMessageResponse>(
      "/ai/conversations/messages",
      payload,
      { timeout: CHAT_TIMEOUT_MS, signal }
    );
  },

  async renameConversation(
    conversationId: string,
    title: string
  ): Promise<{ id: string; title: string; updatedAt: string }> {
    return apiClient.patch<unknown, { id: string; title: string; updatedAt: string }>(
      `/ai/conversations/${conversationId}`,
      { title }
    );
  },

  async deleteConversation(conversationId: string): Promise<{ deleted: boolean; id: string }> {
    return apiClient.delete<unknown, { deleted: boolean; id: string }>(
      `/ai/conversations/${conversationId}`
    );
  },

  async updateFeedback(
    messageId: string,
    feedback: ChatFeedback
  ): Promise<ApiChatMessage> {
    return apiClient.patch<unknown, ApiChatMessage>(
      `/ai/messages/${messageId}/feedback`,
      { feedback }
    );
  },

  async regenerateMessage(
    conversationId: string,
    targetMessageId?: string,
    signal?: AbortSignal
  ): Promise<{ conversation: ChatConversationMetadata; assistantMessage: ApiChatMessage }> {
    return apiClient.post<unknown, { conversation: ChatConversationMetadata; assistantMessage: ApiChatMessage }>(
      `/ai/conversations/${conversationId}/regenerate`,
      targetMessageId ? { targetMessageId } : {},
      { timeout: CHAT_TIMEOUT_MS, signal }
    );
  },
};
