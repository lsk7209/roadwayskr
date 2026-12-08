import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { festivalAdmission } from "../lib/festival-facts";

const stale = "사전예매가 7,000원 – 현장구매가 10,000원";
const winter = { contentId: 3352452, startDate: "2026-12-12", endDate: "2026-12-13", fee: stale };
const stationery = { contentId: 4076709, startDate: "2026-12-19", endDate: "2026-12-20", fee: stale };

test("the two editions replace the stale top-card price and use distinct booking destinations", () => {
  const a = festivalAdmission(winter);
  const b = festivalAdmission(stationery);
  assert.equal(a.value, "일반 입장권 정상가 10,000원");
  assert.match(a.notice ?? "", /현장 판매는 보장되지 않습니다/);
  assert.equal(a.bookingUrl, "https://comicw.net/shop/1792746444");
  assert.equal(b.value, "날짜·티켓별 요금 확인");
  assert.equal(b.bookingUrl, "https://comicw.net/shop/item.php?it_id=1791953331");
  assert.equal(festivalAdmission({ ...winter, fee: "무료" }).isFree, false);
});

test("a later edition or another festival keeps its own imported presentation", () => {
  const future = festivalAdmission({ ...winter, startDate: "2027-12-12", endDate: "2027-12-13", fee: "무료" });
  assert.equal(future.value, "무료");
  assert.equal(future.bookingUrl, undefined);
  assert.equal(future.isFree, true);
  assert.equal(festivalAdmission({ ...winter, endDate: "2026-12-14" }).value, stale);
});

test("top card and Event structured data share the admission presentation", () => {
  const info = readFileSync(new URL("../components/festival/InfoCards.tsx", import.meta.url), "utf8");
  const schema = readFileSync(new URL("../components/festival/EventSchema.tsx", import.meta.url), "utf8");
  assert.ok(info.includes("value: admission.value"));
  assert.ok(info.includes("href: admission.bookingUrl"));
  assert.ok(schema.includes("festivalAdmission(festival).isFree"));
});
