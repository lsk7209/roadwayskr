import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toTextBlocks } from "@/lib/content";

describe("toTextBlocks", () => {
  it("groups consecutive bullet lines into one list", () => {
    const blocks = toTextBlocks(
      "1. 미디어파사드<br>- Open the Box | 모스그래픽<br>- 빛나는 모든 계절 | 오요우<br>2. DDP 카운트다운<br>· 불꽃쇼",
    );
    assert.deepEqual(blocks, [
      { type: "paragraph", text: "1. 미디어파사드" },
      { type: "list", items: ["Open the Box | 모스그래픽", "빛나는 모든 계절 | 오요우"] },
      { type: "paragraph", text: "2. DDP 카운트다운" },
      { type: "list", items: ["불꽃쇼"] },
    ]);
  });

  it("keeps prose, negative numbers and bare dashes as paragraphs", () => {
    assert.deepEqual(toTextBlocks("올 겨울 DDP에서<br>-10% 할인<br>-"), [
      { type: "paragraph", text: "올 겨울 DDP에서" },
      { type: "paragraph", text: "-10% 할인" },
      { type: "paragraph", text: "-" },
    ]);
  });

  it("returns nothing for empty text", () => {
    assert.deepEqual(toTextBlocks(null), []);
    assert.deepEqual(toTextBlocks("<br>"), []);
  });
});
