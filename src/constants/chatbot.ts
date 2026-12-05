import type { ChatTimeGroup, SuggestedPrompt } from "@/types/chatbot";

export const CHATBOT_BRAND = {
  name: "OpenAid AI",
  subtitle: "Trợ lý tình nguyện thông minh",
  welcomeTitle: "Xin chào, tôi có thể giúp gì cho bạn?",
  welcomeSubtitle:
    "Cùng OpenAid kết nối yêu thương và tạo nên những thay đổi tích cực.",
  composerPlaceholder:
    "Hỏi OpenAid AI về chiến dịch, quyên góp hoặc tình nguyện...",
  disclaimer:
    "OpenAid AI có thể cung cấp thông tin chưa chính xác. Vui lòng kiểm tra thông tin quan trọng trước khi thực hiện.",
  floatingTooltip: "Trò chuyện với OpenAid AI",
} as const;

export const CHAT_TIME_GROUP_LABELS: Record<ChatTimeGroup, string> = {
  today: "Hôm nay",
  yesterday: "Hôm qua",
  last7Days: "7 ngày trước",
  older: "Trước đây",
};

export const CHAT_TIME_GROUP_ORDER: ChatTimeGroup[] = [
  "today",
  "yesterday",
  "last7Days",
  "older",
];

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    id: "find-campaign",
    title: "Tìm chiến dịch",
    description: "Khám phá những chiến dịch cứu trợ và hoạt động đang diễn ra.",
    prompt: "Có những chiến dịch tình nguyện nào đang diễn ra tại Đà Nẵng?",
    icon: "MapPin",
  },
  {
    id: "donate-items",
    title: "Quyên góp hiện vật",
    description: "Tìm hiểu cách đóng góp và hỗ trợ cộng đồng.",
    prompt: "Tôi có thể quyên góp những loại hiện vật nào?",
    icon: "HeartHandshake",
  },
  {
    id: "join-volunteer",
    title: "Tham gia tình nguyện",
    description: "Tìm kiếm cơ hội tình nguyện phù hợp với bạn.",
    prompt: "Làm thế nào để đăng ký tham gia tình nguyện?",
    icon: "Users",
  },
  {
    id: "track-contribution",
    title: "Theo dõi đóng góp",
    description: "Tìm hiểu hành trình hiện vật và lô hàng cứu trợ.",
    prompt: "Làm thế nào để theo dõi hiện vật tôi đã quyên góp?",
    icon: "PackageCheck",
  },
];
