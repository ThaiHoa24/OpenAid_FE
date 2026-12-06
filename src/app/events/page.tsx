import {
  ALL_EVENT_AREAS,
  eventDiscoveryParams,
  type EventDiscoveryPage,
} from "@/lib/api/eventDiscovery";
import EventsDiscoveryPage from "@/view/events/page";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function fetchPublicEvents<T>(path: string, revalidate: number | false): Promise<T | null> {
  const backendUrl = process.env.BACKEND_API_URL?.trim();
  const publicUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const apiUrl = backendUrl
    ? `${backendUrl.replace(/\/$/, "")}/api`
    : publicUrl?.match(/^https?:\/\//)
      ? publicUrl.replace(/\/$/, "")
      : "http://localhost:3001/api";

  try {
    const response = await fetch(`${apiUrl}${path}`, {
      ...(revalidate === false ? { cache: "no-store" as const } : { next: { revalidate } }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;

    const { data } = (await response.json()) as { data?: T };
    return data ?? null;
  } catch {
    return null;
  }
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = {
    search: firstParam(params.q) ?? "",
    area: firstParam(params.area) || ALL_EVENT_AREAS,
    category: firstParam(params.category) || "all",
  };
  const query = eventDiscoveryParams(filters);
  const areas = fetchPublicEvents<string[]>("/events/catalogs/areas", 30);
  const page = await fetchPublicEvents<EventDiscoveryPage>(
    `/events/discovery?${query}`,
    query.size === 1 ? 30 : false,
  );

  return (
    <EventsDiscoveryPage
      key={query.toString()}
      initialFilters={filters}
      initialPage={page}
      initialAreas={areas}
    />
  );
}
