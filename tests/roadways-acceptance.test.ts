import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { getTableColumns } from "drizzle-orm";
import { festivals, type Festival } from "../db/schema";
import {
  festivalGroups,
  festivalPage,
  parseListSearch,
  listHref,
} from "../lib/festival-list";
import {
  formatPeriod,
  scheduleOnDate,
  seoulDate,
  withinTimeWindow,
  periodState,
  monthCategory,
  relativeMonth,
} from "../lib/festival-dates";
import { festivalPeriod } from "../lib/festival-facts";
import { eventSourceNote, officialScheduleLabel } from "../lib/event-source-notes";
import { normalizeFestival } from "../lib/tourapi/normalizer";
import { prepareFestivalUpdate } from "../lib/tourapi/merge";
import { trackAction } from "../lib/analytics";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/synthetic-test-fixtures.json", import.meta.url),
    "utf8",
  ),
);

test("T03 malformed, partial and raw fallback periods stay honest", () => {
  assert.equal(formatPeriod(null, ""), "일정 확인 중");
  assert.equal(formatPeriod("2026-02-30", "bad"), "일정 확인 중");
  assert.equal(formatPeriod("2026-09-20", "2026-09-19"), "일정 확인 중");
  assert.match(formatPeriod("2026-09-19", null), /종료일 확인 중/);
  assert.deepEqual(
    festivalPeriod({
      startDate: "",
      endDate: null,
      rawJson: JSON.stringify({
        intro: { eventstartdate: "20260919", eventenddate: "20260920" },
      }),
    }),
    { startDate: "2026-09-19", endDate: "2026-09-20" },
  );
  assert.equal(
    periodState(
      "2026-09-19",
      "2026-09-19",
      "ongoing",
      new Date("2026-09-19T15:00:00Z"),
    ),
    "ended",
  );
});

test("T07/T08/T09 all 13 supplied calendar cases, cancellation and timed boundaries", () => {
  for (const c of fixture.calendar_cases) {
    const e = fixture.calendar_events.find(
      (item: { id: string }) => item.id === c.event_id,
    );
    const date = seoulDate(new Date(c.at_utc));
    assert.equal(date, c.expected_kst_date, c.case_id);
    assert.equal(
      scheduleOnDate(
        {
          startDate: e.start_date,
          endDate: e.end_date,
          recurrence: {
            mode: e.recurrence.mode,
            isoWeekdays: e.recurrence.iso_weekdays,
          },
          cancelledDates: e.cancelled_dates,
        },
        date,
      ),
      c.expected_schedule_state,
      c.case_id,
    );
  }
  for (const c of fixture.time_window_cases.cases) {
    assert.equal(
      withinTimeWindow(
        fixture.time_window_cases.starts_at,
        fixture.time_window_cases.ends_at,
        new Date(c.at_utc),
      ),
      c.expected_within_scheduled_time_window,
      c.case_id,
    );
  }
});

test("official operating dates take priority before the limit and exclude known off-days", async () => {
  const client = createClient({ url: ":memory:" });
  try {
    const columns = Object.values(getTableColumns(festivals)).map(
      (column) => `"${column.name}" ${column.getSQLType()}`,
    );
    await client.execute(`CREATE TABLE festivals (${columns.join(", ")})`);
    const db = drizzle(client);
    const common = { areaCode: "6", status: "ongoing", isIndexable: true } as const;
    const drone = { contentId: 2786391, startDate: "2026-01-01", endDate: "2026-12-31" };
    await db.insert(festivals).values([
      { ...common, ...drone, title: "광안리 드론", slug: "drone" },
      { ...common, contentId: 2, startDate: "2026-12-04", endDate: "2026-12-06", title: "후보", slug: "candidate" },
      { ...common, contentId: 2789700, startDate: "2026-10-31", endDate: "2026-12-31", title: "지나간 회차", slug: "past" },
    ]);
    const filter = { prioritizeOfficialSchedule: true, range: { from: "2026-12-05", to: "2026-12-06" } };
    const result = await festivalPage(db, { ...filter, pageSize: 1 });
    assert.equal(result.total, 2);
    assert.equal(result.items[0].contentId, drone.contentId);
    assert.match(officialScheduleLabel(eventSourceNote(drone), filter.range) ?? "", /12\/05/);
    const sunday = { ...filter, range: { from: "2026-12-06", to: "2026-12-06" } };
    assert.deepEqual((await festivalPage(db, sunday)).items.map((row) => row.contentId), [2]);
    assert.deepEqual(await festivalGroups(db, sunday), [{ code: "6", count: 1 }]);
    assert.equal(officialScheduleLabel(eventSourceNote({ ...drone, endDate: "2027-12-31" }), filter.range), null);
  } finally {
    client.close();
  }
});

test("T04/T05 actual SQL filters before pagination, keeps Saturday on Sunday, sums unmapped rows", async () => {
  const client = createClient({ url: ":memory:" });
  try {
    const columns = Object.values(getTableColumns(festivals)).map(
      (c) => `"${c.name}" ${c.getSQLType()}`,
    );
    await client.execute(`CREATE TABLE festivals (${columns.join(", ")})`);
    const db = drizzle(client);
    const regions: Record<string, string> = {
      서울: "1",
      경기도: "31",
      제주: "39",
    };
    for (const row of fixture.groups_fixture.items)
      await db
        .insert(festivals)
        .values({
          contentId: Number(row.id.slice(5)),
          title: row.id,
          slug: row.id,
          areaCode: regions[row.region] ?? "SYN-UNMAPPED",
          startDate: row.start_date,
          endDate: row.end_date,
          status: "ongoing",
          isIndexable: row.published,
        });
    const range = { from: "2026-09-19", to: "2026-09-20" };
    const groups = await festivalGroups(db, { range });
    assert.deepEqual(Object.fromEntries(groups.map((g) => [g.code, g.count])), {
      "1": 2,
      "31": 1,
      "39": 1,
      unknown: 1,
    });
    const ids: number[] = [];
    for (let page = 1; page <= 3; page++) {
      const result = await festivalPage(db, { range, pageSize: 2, page });
      assert.equal(result.total, 5);
      ids.push(...result.items.map((f) => f.contentId));
    }
    assert.deepEqual([...ids].sort(), [1, 2, 3, 4, 5]);
    assert.equal(new Set(ids).size, 5);
    const unknown = await festivalPage(db, { range, areaCode: "unknown" });
    assert.deepEqual(
      unknown.items.map((f) => f.contentId),
      [5],
    );
    await db
      .insert(festivals)
      .values(
        Array.from({ length: 70 }, (_, i) => ({
          contentId: i + 100,
          title: "synthetic",
          slug: `synthetic-${i}`,
          areaCode: "1",
          startDate: "2026-09-19",
          endDate: "2026-09-20",
          status: "ongoing",
          isIndexable: true,
        })),
      );
    assert.equal((await festivalPage(db, { range })).total, 75);
    assert.equal(
      (await festivalGroups(db, { range })).reduce((n, g) => n + g.count, 0),
      75,
    );
    // Past-month records remain available after their period ends.
    assert.equal(
      (await festivalPage(db, { range, now: new Date("2027-01-01T00:00:00Z") }))
        .total,
      75,
    );
  } finally {
    client.close();
  }
});

test("T06 selected absolute dates and page survive links; malformed filters never widen scope", () => {
  const range = { from: "2026-09-19", to: "2026-09-20" };
  const href = listHref("/regions/서울", range, 2);
  const params = Object.fromEntries(
    new URL(href, "https://roadways.kr").searchParams,
  );
  assert.deepEqual(parseListSearch(params), { range, page: 2 });
  assert.deepEqual(parseListSearch({ from: "20260919", to: "20260920" }), {
    range,
    page: 1,
  });
  for (const q of [
    { from: "2026-09-19" },
    { from: "2026-02-30", to: "2026-09-20" },
    { from: "2026-09-20", to: "2026-09-19" },
    { from: ["2026-09-19"], to: "2026-09-20" },
    { page: "NaN" },
  ])
    assert.equal(parseListSearch(q), null);
});

test("T11 same-content sync preserves lastmod, curator, indexing decision, cancellation and URL", () => {
  const existing = {
    contentId: 1,
    title: "A",
    slug: "old-url",
    curatorNote: "confirmed note",
    isIndexable: false,
    status: "cancelled",
    updatedAt: new Date("2026-09-01T00:00:00Z"),
  } as Festival;
  const incoming = {
    contentId: 1,
    title: "A",
    slug: "new-url",
    curatorNote: null,
    isIndexable: true,
    status: "ongoing",
    syncedAt: new Date(),
  };
  const noChange = prepareFestivalUpdate(existing, incoming);
  assert.equal(noChange.changed, false);
  assert.equal(noChange.row.updatedAt, existing.updatedAt);
  assert.equal(noChange.row.curatorNote, existing.curatorNote);
  assert.equal(noChange.row.isIndexable, false);
  assert.equal(noChange.row.slug, "old-url");
  assert.equal(noChange.row.status, "cancelled");
  assert.equal(
    prepareFestivalUpdate(existing, { ...incoming, title: "B" }).changed,
    true,
  );
  assert.equal(
    prepareFestivalUpdate(existing, {
      ...incoming,
      rawJson: JSON.stringify({ intro: { program: "New public program" } }),
    }).changed,
    true,
  );
  assert.equal(
    prepareFestivalUpdate(existing, {
      ...incoming,
      rawJson: JSON.stringify({ fetchedAt: "new transport metadata" }),
    }).changed,
    false,
  );
});

test("T09/T10 notes are source-period scoped and each program uses its own place", () => {
  const event = {
    contentId: 2809535,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
  };
  const note = eventSourceNote(event)!;
  assert.notEqual(note.programs![0].address, note.programs![1].address);
  assert.equal(
    eventSourceNote({ ...event, startDate: "2027-01-01" }),
    undefined,
  );
  assert.equal(
    note.recurrence,
    undefined,
    "partial Bosingak cancellation must not classify all programs",
  );
});

test("T12 month categories are exclusive and navigation follows Seoul year rollover", () => {
  assert.equal(
    monthCategory("2026-09-01", "2026-09-20", "2026-09-01", "2026-09-30"),
    "이달 한정",
  );
  assert.equal(
    monthCategory("2026-09-01", "2026-10-20", "2026-09-01", "2026-09-30"),
    "이달 시작",
  );
  assert.equal(
    monthCategory("2026-08-01", "2026-09-20", "2026-09-01", "2026-09-30"),
    "이달 종료",
  );
  assert.equal(
    monthCategory("2026-08-01", "2026-10-20", "2026-09-01", "2026-09-30"),
    "여러 달에 걸친 행사",
  );
  assert.deepEqual(relativeMonth(0, new Date("2026-12-31T15:00:00Z")), {
    year: 2027,
    month: 1,
  });
});

test("T19 action sends one allowlisted event through existing tag and no local traffic", () => {
  const calls: unknown[][] = [];
  const target = {
    location: { hostname: "localhost" },
    gtag: (...args: unknown[]) => calls.push(args),
  };
  trackAction("map_open", 1, target as unknown as Window);
  assert.equal(calls.length, 0);
  target.location.hostname = "roadways.kr";
  trackAction("map_open", 1, target as unknown as Window);
  assert.deepEqual(calls, [
    ["event", "map_open", { content_id: 1, page_type: "festival" }],
  ]);
});

test("a verified venue and date change replaces the old weekend, while partial data and cancellation are handled safely", async () => {
  const client = createClient({ url: ":memory:" });
  try {
    const columns = Object.values(getTableColumns(festivals)).map(
      (column) => `"${column.name}" ${column.getSQLType()}`,
    );
    await client.execute(`CREATE TABLE festivals (${columns.join(", ")})`);
    const db = drizzle(client);
    const base = {
      contentid: "100",
      title: "Fixture festival",
      addr1: "부산광역시 기존장소",
      areacode: "6",
      eventstartdate: "20300105",
      eventenddate: "20300106",
    };
    const correctedLocation = normalizeFestival({
      base: { ...base, mapx: "129", mapy: "35" },
      common: { contentid: "100", addr1: base.addr1, areacode: "1", addr2: "새 안내", mapx: "127", mapy: "37" },
    });
    assert.deepEqual(
      [correctedLocation.areaCode, correctedLocation.addressDetail, correctedLocation.lng, correctedLocation.lat],
      ["1", "새 안내", 127, 37],
    );
    const original = normalizeFestival({ base });
    const [existing] = await db.insert(festivals).values(original).returning();
    const next = normalizeFestival({
      base,
      common: { contentid: "100", addr1: "서울특별시 새 장소", areacode: "1" },
      intro: { contentid: "100", contenttypeid: "15", eventstartdate: "20300112", eventenddate: "20300113" },
    });
    const now = new Date("2030-01-04T00:00:00Z");
    const change = prepareFestivalUpdate(existing, next, now);
    assert.equal(change.changed, true);
    const [saved] = await db.update(festivals).set(change.row).returning();
    assert.deepEqual(festivalPeriod(saved), { startDate: "2030-01-12", endDate: "2030-01-13" });
    assert.equal(saved.address, "서울특별시 새 장소");
    assert.equal(saved.areaCode, "1");
    assert.equal(saved.slug, existing.slug);

    const oldRange = { from: "2030-01-05", to: "2030-01-06" };
    const range = { from: "2030-01-12", to: "2030-01-13" };
    assert.equal((await festivalPage(db, { range: oldRange })).total, 0);
    assert.equal((await festivalPage(db, { range, prioritizeOfficialSchedule: true, pageSize: 3 })).total, 1);

    const incomplete = normalizeFestival({
      base,
      intro: { contentid: "100", contenttypeid: "15", eventenddate: "20300120" },
    });
    assert.equal(incomplete.startDate, null);
    assert.equal(incomplete.endDate, null);
    const fallback = prepareFestivalUpdate(saved, incomplete, now);
    assert.equal(fallback.row.startDate, saved.startDate);
    assert.equal(fallback.row.endDate, saved.endDate);

    const cancellation = prepareFestivalUpdate(saved, { ...next, status: "cancelled" }, now);
    const [cancelled] = await db.update(festivals).set(cancellation.row).returning();
    assert.equal((await festivalPage(db, { range, prioritizeOfficialSchedule: true })).total, 0);
    assert.equal(periodState(cancelled.startDate, cancelled.endDate, cancelled.status, now), "cancelled");
    assert.equal(prepareFestivalUpdate(cancelled, next, now).row.status, "cancelled");
  } finally {
    client.close();
  }
});

test("official end date controls default listings and totals before pagination, not other editions", async () => {
  const client = createClient({ url: ":memory:" });
  try {
    const columns = Object.values(getTableColumns(festivals)).map(
      (column) => `"${column.name}" ${column.getSQLType()}`,
    );
    await client.execute(`CREATE TABLE festivals (${columns.join(", ")})`);
    const db = drizzle(client);
    const common = { areaCode: "31", status: "ongoing", isIndexable: true } as const;
    await db.insert(festivals).values([
      { ...common, contentId: 2789700, startDate: "2026-10-31", endDate: "2026-12-31", title: "불꽃축제", slug: "fireworks" },
      { ...common, contentId: 2, startDate: "2026-12-12", endDate: "2026-12-13", title: "다음 행사", slug: "next" },
      { ...common, contentId: 3, startDate: null, endDate: "2026-12-13", title: "다른 행사", slug: "other" },
    ]);
    const oct31 = { now: new Date("2026-10-31T14:59:59Z"), areaCode: "31" };
    assert.equal((await festivalPage(db, oct31)).total, 3);
    const nov01 = { ...oct31, now: new Date("2026-10-31T15:00:00Z") };
    assert.equal((await festivalPage(db, nov01)).total, 2);
    const dec = { ...oct31, now: new Date("2026-12-07T00:00:00+09:00") };
    const groups = await festivalGroups(db, dec);
    assert.deepEqual(groups, [{ code: "31", count: 2 }]);
    const first = await festivalPage(db, { ...dec, knownTotal: groups[0].count, pageSize: 1 });
    const second = await festivalPage(db, { ...dec, page: 2, pageSize: 1 });
    assert.equal(first.pages, 2);
    assert.deepEqual([...first.items, ...second.items].map((row) => row.contentId).sort(), [2, 3]);
    await db.update(festivals).set({ endDate: "2026-12-30" });
    assert.equal((await festivalPage(db, dec)).total, 3);
  } finally {
    client.close();
  }
});
