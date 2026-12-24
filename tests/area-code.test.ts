import assert from "node:assert/strict";
import { test } from "node:test";
import { getAreaCode } from "@/lib/tourapi/normalizer";

test("keeps a known provider area code", () => {
  assert.equal(
    getAreaCode({ areacode: "1", lDongRegnCd: "11", addr1: "서울특별시 중구 을지로 281" }),
    "1",
  );
});

test("falls back to the address when the provider area code is not one of the 17 regions", () => {
  const merged = "전남광주통합특별시 함평군 함평읍 곤재로 27";
  assert.equal(getAreaCode({ areacode: "40", lDongRegnCd: "45", addr1: merged }), "38");
  assert.equal(
    getAreaCode({ areacode: "40", lDongRegnCd: null, addr1: "전남광주통합특별시 서구 상무누리로 30" }),
    "5",
  );
});

test("uses a known legal-dong code before the address", () => {
  assert.equal(getAreaCode({ areacode: "99", lDongRegnCd: "46", addr1: null }), "38");
});

test("keeps the provider code when nothing else identifies the region", () => {
  assert.equal(getAreaCode({ areacode: "40", lDongRegnCd: null, addr1: "알 수 없는 주소" }), "40");
  assert.equal(getAreaCode({ areacode: null, lDongRegnCd: null, addr1: null }), null);
});
