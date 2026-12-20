import type { Evidence } from "@/types";

export function evidenceReviewHref(eventId: string, tripId: string, pointId?: string) {
  const query = new URLSearchParams({ eventId, tripId });
  if (pointId) query.set("pointId", pointId);
  return `/organizer/transparency?${query}`;
}

// A trip can carry multiple batches and stop at several locations. Don't match by name.
export function selectTripPhotos<T extends Pick<Evidence, "eventId" | "tripId" | "distributionPointId">>(
  photos: T[],
  eventId: string,
  tripId: string,
  pointId?: string,
) {
  return photos.filter((photo) =>
    photo.eventId === eventId && photo.tripId === tripId &&
    (!pointId || photo.distributionPointId === pointId)
  );
}

export function isPublishedPhoto(photo: Pick<Evidence, "status" | "privacyConfirmed">) {
  return photo.status === "APPROVED_PUBLIC" && photo.privacyConfirmed === true;
}
