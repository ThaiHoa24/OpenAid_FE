export const ALL_EVENT_AREAS = "Tất cả khu vực";
const PAGE_SIZE = 12;

export interface EventDiscoveryFilters {
  search: string;
  area: string;
  category: string;
}

export interface EventDiscoveryCard {
  id: string;
  title: string;
  location: string;
  startDate: string;
  category: string | null;
  imageUrl: string | null;
  neededVolunteers: number;
  primaryNeed: {
    itemType: string;
    targetQuantity: number;
    pledgedQuantity: number;
  } | null;
}

export interface EventDiscoveryPage {
  items: EventDiscoveryCard[];
  nextSkip: number | null;
}

export function eventDiscoveryParams(filters: EventDiscoveryFilters) {
  const params = new URLSearchParams({ take: String(PAGE_SIZE) });
  const search = filters.search.trim().slice(0, 200);
  const area = filters.area.trim().slice(0, 200);
  const category = filters.category.trim().slice(0, 80);

  if (search) params.set("search", search);
  if (area && area !== ALL_EVENT_AREAS) params.set("area", area);
  if (category && category !== "all") params.set("category", category);
  return params;
}
