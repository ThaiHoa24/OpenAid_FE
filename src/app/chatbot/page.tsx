import type { Metadata } from "next";
import { ChatLayout } from "@/components/chatbot/ChatLayout";

export const metadata: Metadata = {
  title: "OpenAid AI – Trợ lý tình nguyện thông minh",
  description:
    "Trò chuyện cùng OpenAid AI để tìm kiếm chiến dịch cứu trợ, hướng dẫn quyên góp hiện vật, đăng ký tình nguyện và tra cứu hành trình lô hàng.",
};

export default function ChatbotPage() {
  return <ChatLayout />;
}
