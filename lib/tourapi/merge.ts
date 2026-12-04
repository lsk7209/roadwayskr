import type { Festival, NewFestival } from "../../db/schema";
import { periodState, validDate } from "../festival-dates";
import { extractTourIntroProgram } from "../content";

/** Collector writes cannot overwrite editorial decisions or existing URLs. */
export function prepareFestivalUpdate(
  existing: Festival,
  incoming: NewFestival,
  now = new Date(),
) {
  const oldStart = validDate(existing.startDate);
  const oldEnd = validDate(existing.endDate);
  const nextStart = validDate(incoming.startDate);
  const nextEnd = validDate(incoming.endDate);
  const keepPeriod = oldStart && oldEnd && oldStart <= oldEnd &&
    (!nextStart || !nextEnd || nextStart > nextEnd);
  const row: NewFestival = {
    ...incoming,
    slug: existing.slug,
    curatorNote: existing.curatorNote,
    isIndexable: existing.isIndexable,
    ...(keepPeriod ? { startDate: oldStart, endDate: oldEnd } : {}),
    status: existing.status === "cancelled" || incoming.status === "cancelled"
      ? "cancelled"
      : keepPeriod ? periodState(oldStart, oldEnd, undefined, now) : incoming.status,
  };
  const ignored = new Set(["syncedAt", "rawJson", "createdAt", "updatedAt"]);
  const changed =
    (Object.keys(row) as (keyof NewFestival)[]).some(
      (key) =>
        !ignored.has(key) &&
        row[key] !== undefined &&
        row[key] !== existing[key],
    ) ||
    (row.rawJson !== undefined &&
      extractTourIntroProgram(row.rawJson) !==
        extractTourIntroProgram(existing.rawJson));
  return {
    changed,
    row: { ...row, updatedAt: changed ? now : existing.updatedAt },
  };
}
