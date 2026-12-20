// node --experimental-strip-types --test test/evidence.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { evidenceReviewHref, isPublishedPhoto, selectTripPhotos } from "../src/lib/evidence.ts";

const photo = { eventId: "e", tripId: "t", distributionPointId: "p", status: "PENDING_REVIEW", privacyConfirmed: true };

test("a point link opens the right campaign, trip and point without any private photo URL", () => {
  assert.equal(evidenceReviewHref("e", "t", "p"), "/organizer/transparency?eventId=e&tripId=t&pointId=p");
  assert.equal(evidenceReviewHref("e", "t"), "/organizer/transparency?eventId=e&tripId=t");
});

test("the organizer can retrieve pending photos even when two stops have the same name", () => {
  const otherStop = { ...photo, distributionPointId: "p2" };
  const photos = [photo, otherStop, { ...photo, eventId: "other" }, { ...photo, tripId: "another" }];
  assert.deepEqual(selectTripPhotos(photos, "e", "t"), [photo, otherStop]);
  assert.deepEqual(selectTripPhotos(photos, "e", "t", "p"), [photo]);
  assert.deepEqual(selectTripPhotos(photos, "e", "t", "missing"), []);
});

test("public photo lists require both approval and privacy confirmation", () => {
  assert.equal(isPublishedPhoto(photo), false);
  assert.equal(isPublishedPhoto({ ...photo, status: "REJECTED_PUBLIC" }), false);
  const approved = { ...photo, status: "APPROVED_PUBLIC" };
  assert.equal(isPublishedPhoto(approved), true);
  assert.equal(isPublishedPhoto({ ...approved, privacyConfirmed: false }), false);
  assert.equal(isPublishedPhoto({ ...approved, privacyConfirmed: undefined }), false);
});
