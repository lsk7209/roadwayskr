import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { notFoundMetadata } from "@/lib/page-meta";

test("missing records get noindex metadata without the home canonical", () => {
  const meta = notFoundMetadata();
  assert.deepEqual(meta.robots, { index: false, follow: false });
  assert.equal(meta.alternates?.canonical, null);
  assert.equal(meta.openGraph, null);
});

test("dynamic routes do not return empty metadata for missing records", () => {
  for (const file of [
    "app/festivals/[contentId]/[slug]/page.tsx",
    "app/guides/[slug]/page.tsx",
    "app/regions/[areaSlug]/page.tsx",
    "app/themes/[themeSlug]/page.tsx",
    "app/monthly/[year]/[month]/[areaSlug]/page.tsx",
    "app/weekend/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.ok(!source.includes("return {};"), file);
    assert.ok(source.includes("return notFoundMetadata();"), file);
  }
});
