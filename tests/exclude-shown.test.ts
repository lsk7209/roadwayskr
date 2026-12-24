import assert from "node:assert/strict";
import { test } from "node:test";
import { excludeShown } from "@/lib/exclude-shown";

test("skips events already in the weekend section and keeps the order", () => {
  const latest = [1, 2, 3, 4, 5].map((contentId) => ({ contentId }));
  const weekend = [{ contentId: 2 }, { contentId: 4 }];
  assert.deepEqual(excludeShown(latest, weekend, 2), [{ contentId: 1 }, { contentId: 3 }]);
});

test("returns fewer items when not enough remain", () => {
  assert.deepEqual(excludeShown([{ contentId: 1 }], [{ contentId: 1 }], 8), []);
});
