import type { CampaignRecommendation } from "../types/chatbot";

export function chatImageUrl(source: string | undefined, apiBase: string) {
  const url = source?.trim();
  if (!url || url.includes("\\") || url.startsWith("//")) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/(?:api\/)?uploads\//.test(url)) {
    return apiBase.replace(/\/$/, "") + url.replace(/^\/api/, "");
  }
  return url.startsWith("/") ? url : "";
}

// Older replies can contain a second numbered list, sometimes with more
// entries than were saved as cards. Keep the original accessible on demand.
export function hasRepeatedCampaignList(content: string, campaigns?: CampaignRecommendation[]) {
  if (!campaigns?.length || !/^\s*\d+[.)]\s+/m.test(content)) return false;
  const matches = campaigns.filter(({ title, href }) =>
    content.includes(title) || content.includes(`(${href})`)
  );
  return matches.length >= Math.min(2, campaigns.length);
}
