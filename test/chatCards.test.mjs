import assert from "node:assert/strict";
import test from "node:test";
import { chatImageUrl, hasRepeatedCampaignList } from "../src/lib/chatCards.ts";

test("resolve real uploaded photos on the API server as well as hosted banners", () => {
  const api = "https://api.example.test/api/";
  for (const src of ["/api/uploads/a.jpg", "/uploads/a.jpg"]) {
    assert.equal(chatImageUrl(src, api), "https://api.example.test/api/uploads/a.jpg");
  }
  assert.equal(chatImageUrl("/api/uploads/a.jpg", "/api"), "/api/uploads/a.jpg");
  assert.equal(chatImageUrl("https://images.example.test/cover.jpg", api), "https://images.example.test/cover.jpg");
  for (const url of ["//host/path", "javascript:alert(1)", "data:text/html,bad", undefined]) {
    assert.equal(chatImageUrl(url, api), "");
  }
});

test("collapse duplicated lists from history but preserve useful analysis and plain answers", () => {
  const cards = [{title: "Tây Giang", href: "/events/1"}, {title: "Bến Tre", href: "/events/2"}];
  assert.equal(hasRepeatedCampaignList("1. **[Tây Giang](/events/1)**\n2. [Bến Tre](/events/2)", cards), true);
  assert.equal(hasRepeatedCampaignList("Nhu cầu ở Tây Giang cao hơn ở Bến Tre.", cards), false);
  assert.equal(hasRepeatedCampaignList("1. Đăng nhập\n2. Chọn Tây Giang", cards), false);
  assert.equal(hasRepeatedCampaignList("1. Tây Giang\n2. Bến Tre", []), false);
});
