export interface HomeCampaign {
  id: string;
  title: string;
  description: string | null;
  location: string;
  startDate: string;
  endDate: string | null;
  category: string | null;
  imageUrl: string | null;
}

export async function getHomeCampaigns(): Promise<HomeCampaign[] | null> {
  const internalUrl = process.env.BACKEND_API_URL;
  const publicUrl = process.env.NEXT_PUBLIC_API_URL;
  const apiUrl = internalUrl
    ? `${internalUrl.replace(/\/$/, "")}/api`
    : publicUrl?.match(/^https?:\/\//)
      ? publicUrl.replace(/\/$/, "")
      : "http://localhost:3001/api";

  try {
    const response = await fetch(`${apiUrl}/events/home`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;

    const { data } = (await response.json()) as { data: HomeCampaign[] };
    if (!Array.isArray(data)) return null;

    return data
      .filter((event) => event.id && event.title)
      .map((event) => ({
        ...event,
        imageUrl: event.imageUrl?.trim() || null,
      }));
  } catch {
    return null;
  }
}
