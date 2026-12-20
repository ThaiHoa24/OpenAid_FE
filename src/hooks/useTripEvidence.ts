"use client";

import { useCallback } from "react";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { transparencyService } from "@/services/transparencyService";
import { selectTripPhotos } from "@/lib/evidence";

// The public trip projection deliberately omits pending and rejected images.
// Request the authenticated list once per open trip, independent of its point count.
export function useTripEvidence(
  userId?: string,
  organizationId?: string,
  eventId?: string,
  tripId?: string,
) {
  const key = userId && organizationId && eventId && tripId
    ? `${userId}:${organizationId}:${eventId}:${tripId}`
    : null;
  const load = useCallback(async (signal: AbortSignal) => {
    if (!eventId || !tripId) return [];
    const photos = await transparencyService.getEvidences({ tripId }, signal);
    return selectTripPhotos(photos, eventId, tripId);
  }, [eventId, tripId]);
  return useResourceQuery(key, load);
}
