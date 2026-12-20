export type ChatTimeGroup = "today" | "yesterday" | "last7Days" | "older";

export type ChatMessageRole = "user" | "assistant";

export type ChatFeedback = "like" | "dislike" | null;

export type ChatMessageStatus = "sent" | "error";

export interface CampaignVolunteerRole {
  name: string;
  description?: string;
  remainingSlots: number;
}

export interface CampaignRecommendation {
  id: string;
  title: string;
  location: string;
  dateRange: string;
  status:
    | "Đang diễn ra"
    | "Sắp diễn ra"
    | "Cần hỗ trợ gấp"
    | "Đã kết thúc"
    | "Đã huỷ";
  category: string;
  organization?: string;
  needs?: Array<{ item: string; unit: string; remaining: number }>;
  summary: string;
  href: string;
  imageUrl?: string;
  volunteerHref?: string;
  donateHref?: string;
  volunteerRoles?: CampaignVolunteerRole[];
  accentVariant: "forest" | "amber" | "mint";
  isSampleData?: boolean;
}

export interface DonationEvidenceRequest {
  trackingId?: string;
}

export interface ChatEvidencePhoto {
  id: string;
  imageUrl: string;
  caption: string | null;
  pointName: string;
  tripCode: string;
  uploadedAt: string;
}

export interface DonationEvidencePage {
  items: Array<{
    trackingId: string;
    eventTitle: string;
    item: string;
    batchCode: string;
    photos: ChatEvidencePhoto[];
  }>;
  nextSkip: number | null;
}

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  createdAt: string;
  status?: ChatMessageStatus;
  feedback?: ChatFeedback;
  errorMessage?: string;
  campaigns?: CampaignRecommendation[];
  donationEvidence?: DonationEvidenceRequest;
}

export interface ChatConversationMetadata {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ChatHistoryPage {
  items: ChatConversationMetadata[];
  hasMore: boolean;
  nextSkip: number | null;
}

export interface ChatConversationSummary extends ChatConversationMetadata {
  timeGroup: ChatTimeGroup;
  messagesLoaded: boolean;
}

export interface ChatConversation extends ChatConversationSummary {
  messages: ChatMessage[];
}

export type SuggestedPromptIcon =
  | "MapPin"
  | "HeartHandshake"
  | "Users"
  | "PackageCheck";

export interface SuggestedPrompt {
  id: string;
  title: string;
  description: string;
  prompt: string;
  icon: SuggestedPromptIcon;
}

export type SnapEdge = "left" | "right" | "top" | "bottom";

export interface FloatingButtonPosition {
  x: number;
  y: number;
  edge: SnapEdge;
}
