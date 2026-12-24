import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { DEFAULT_SHARE_IMAGE, shareMetadata } from "@/lib/page-meta";

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return pageFiles(full);
    return name === "page.tsx" ? [full] : [];
  });
}

describe("page share metadata", () => {
  it("restates the site preview image so page-level openGraph keeps a picture", () => {
    const meta = shareMetadata({
      title: "서울 축제·행사",
      description: "설명",
      url: "https://roadways.kr/regions/서울",
    });
    const og = meta.openGraph as { url?: string; images?: unknown[] };
    assert.equal(og.url, "https://roadways.kr/regions/서울");
    assert.deepEqual(og.images, [DEFAULT_SHARE_IMAGE]);
    const twitter = meta.twitter as { images?: unknown[] };
    assert.deepEqual(twitter.images, [DEFAULT_SHARE_IMAGE.url]);
  });

  it("gives every indexable page its own share URL instead of the home page's", () => {
    // The layout's openGraph.url is the home URL. A page that sets a canonical
    // but no openGraph is shared as the home page.
    const missing = pageFiles("app").filter((file) => {
      const source = readFileSync(file, "utf8");
      return source.includes("canonical") && !source.includes("openGraph") && !source.includes("shareMetadata(");
    });
    assert.deepEqual(missing, []);
  });
});
