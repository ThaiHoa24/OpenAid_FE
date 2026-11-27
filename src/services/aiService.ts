import apiClient from "@/lib/api/axiosClient";
import type { CampaignRecommendation, ChatFeedback } from "@/types/chatbot";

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

export interface ApiChatConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: ApiChatMessage[];
}

export interface GuestChatResponse {
  reply: string;
  campaigns?: CampaignRecommendation[];
}

export interface SendUserMessageResponse {
  conversation: {
    id: string;
    title: string;
    updatedAt: string;
  };
  userMessage: ApiChatMessage;
  assistantMessage: ApiChatMessage;
}

const CHAT_TIMEOUT_MS = 35000;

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

  async listConversations(): Promise<ApiChatConversation[]> {
    const res = await apiClient.get<unknown, ApiChatConversation[]>(
      "/ai/conversations"
    );
    return Array.isArray(res) ? res : [];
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
  ): Promise<{ assistantMessage: ApiChatMessage }> {
    return apiClient.post<unknown, { assistantMessage: ApiChatMessage }>(
      `/ai/conversations/${conversationId}/regenerate`,
      targetMessageId ? { targetMessageId } : {},
      { timeout: CHAT_TIMEOUT_MS, signal }
    );
  },
};
