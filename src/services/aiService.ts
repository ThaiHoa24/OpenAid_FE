import { CanceledError } from "axios";
import apiClient from "@/lib/api/axiosClient";
import { shareRead, type PendingRead } from "@/lib/api/readAdapter";
import { tokenStorage } from "@/lib/api/tokenStorage";
import { CHAT_HISTORY_PAGE_SIZE, getChatbotCacheGeneration } from "@/lib/chatbotCache";
import { authService } from "./authService";
import type {
  CampaignRecommendation,
  ChatConversationMetadata,
  ChatFeedback,
  ChatHistoryPage,
  DonationEvidencePage,
  DonationEvidenceRequest,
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
  donationEvidence?: DonationEvidenceRequest;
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

const listRequests = new Map<string, PendingRead<ChatHistoryPage>>();
const detailRequests = new Map<string, PendingRead<ApiChatConversation>>();

function getHistoryToken(userId: string) {
  const token = tokenStorage.get();
  return authService.getSessionContext()?.user.id === userId ? token : null;
}

export const aiService = {
  getDonationEvidence(userId: string, request: DonationEvidenceRequest, skip: number, take: number, signal: AbortSignal) {
    const token = getHistoryToken(userId);
    if (!token) return Promise.reject<DonationEvidencePage>(new CanceledError());
    return apiClient.get<unknown, DonationEvidencePage>("/ai/donation-evidence", {
      params: { trackingId: request.trackingId, skip, take },
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
  },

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
    return shareRead(listRequests, key, signal, (requestSignal) =>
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
    return shareRead(detailRequests, key, signal, (requestSignal) =>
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
