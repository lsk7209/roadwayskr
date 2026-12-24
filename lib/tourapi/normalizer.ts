import type { FestivalRaw, FestivalIntroRaw, FestivalCommonRaw } from "./types";
import type { NewFestival } from "@/db/schema";
import { validDate, periodState } from "../festival-dates";
import { explicitFree } from "../festival-facts";
import { findAreaByCode, resolveAreaCodeFromAddress } from "../regions";

/**
 * TourAPI 원본 → DB 스키마 정규화
 *
 * - 빈 문자열 → null
 * - 'YYYYMMDD' → 'YYYY-MM-DD'
 * - 좌표 string → number
 * - 무료/유료 휴리스틱 (text 필드에서 키워드 검출)
 * - 가족 동반 휴리스틱 (placeinfo + program + agelimit 분석)
 * - 슬러그 생성 (한글 그대로 + contentId prefix로 충돌 방지)
 * - 테마 추출 (cat1/2/3 + 제목 키워드 매칭)
 */

const FAMILY_BLOCK_KEYWORDS = ["19세 이상", "성인 전용", "청소년 관람불가"];
const LDONG_TO_AREA_CODE: Record<string, string> = {
  "11": "1",
  "26": "6",
  "27": "4",
  "28": "2",
  "29": "5",
  "30": "3",
  "31": "7",
  "36": "8",
  "41": "31",
  "51": "32",
  "43": "33",
  "44": "34",
  "47": "35",
  "48": "36",
  "52": "37",
  "46": "38",
  "50": "39",
};

// 1글자 키워드는 "동선 배치", "눈치", "재미와 맛" 처럼 무관한 단어의 일부로 자주
// 등장해 오분류를 일으킨다(예: "배"만으로 과일축제 판정). 모든 키워드는 2글자
// 이상으로 유지하고, 원래 1글자였던 항목은 실제 축제명에 쓰이는 복합어로 대체한다.
const THEME_KEYWORD_MAP: Record<string, string[]> = {
  벚꽃축제: ["벚꽃", "벚나무", "사쿠라"],
  단풍축제: ["단풍"],
  도자기축제: ["도자기", "도자", "공예", "도예"],
  불꽃축제: ["불꽃", "불꽃놀이", "폭죽"],
  야시장: ["야시장", "야간장"],
  음식축제: ["음식", "푸드", "먹거리"],
  음악축제: ["음악", "콘서트", "재즈", "록 페스티벌"],
  꽃축제: ["꽃", "튤립", "장미", "유채", "수국"],
  눈축제: ["눈꽃", "눈사람", "눈축제", "함박눈", "얼음", "빙어", "송어"],
  바다축제: ["바다", "해변", "갯벌", "어촌", "어시장"],
  전통축제: ["전통", "민속", "한복", "탈춤"],
  과일축제: ["과일", "사과", "포도", "토마토", "딸기", "수박"],
};

export function normalizeFestival(args: {
  base: FestivalRaw;
  common?: FestivalCommonRaw;
  intro?: FestivalIntroRaw;
}): NewFestival {
  const { base, common, intro } = args;

  const title = base.title.trim();
  const overview = clean(common?.overview);
  const description = overview ? truncate(overview, 200) : null;

  const introStart = validDate(intro?.eventstartdate);
  const introEnd = validDate(intro?.eventenddate);
  const listStart = validDate(base.eventstartdate);
  const listEnd = validDate(base.eventenddate);
  // Use a complete pair from one endpoint. Mixing two versions can invent a range.
  const detailPeriod = introStart && introEnd && introStart <= introEnd;
  const listPeriod = listStart && listEnd && listStart <= listEnd &&
    (!introStart || introStart === listStart) && (!introEnd || introEnd === listEnd);
  const startDate = detailPeriod ? introStart : listPeriod ? listStart : null;
  const endDate = detailPeriod ? introEnd : listPeriod ? listEnd : null;
  const status = periodState(startDate, endDate);

  const eventPlace = clean(intro?.eventplace);
  const program = clean(intro?.program);
  const ageLimit = clean(intro?.agelimit);
  const fee = clean(intro?.usetimefestival);

  const themes = extractThemes({ title, overview, eventPlace, program });

  const familyFriendly = computeFamilyFriendly({ ageLimit, title, overview });
  const feeIsFree = computeFeeFree(fee);

  const detailAddress = clean(common?.addr1);
  const baseAddress = clean(base.addr1);
  const sameAddress = !detailAddress || detailAddress === baseAddress;
  const location = {
    addr1: detailAddress ?? baseAddress,
    addr2: clean(common?.addr2) ?? (sameAddress ? clean(base.addr2) : null),
    areacode: clean(common?.areacode) ?? (sameAddress ? clean(base.areacode) : null),
    sigungucode: clean(common?.sigungucode) ?? (sameAddress ? clean(base.sigungucode) : null),
    lDongRegnCd: clean(common?.lDongRegnCd) ?? (sameAddress ? clean(base.lDongRegnCd) : null),
    lDongSignguCd: clean(common?.lDongSignguCd) ?? (sameAddress ? clean(base.lDongSignguCd) : null),
  };
  const detailLat = toNumber(common?.mapy);
  const detailLng = toNumber(common?.mapx);
  const detailCoordinates = detailLat !== null && detailLng !== null;
  const lat = detailCoordinates ? detailLat : sameAddress ? toNumber(base.mapy) : null;
  const lng = detailCoordinates ? detailLng : sameAddress ? toNumber(base.mapx) : null;

  return {
    contentId: Number(base.contentid),
    source: "tourapi",
    title,
    slug: makeSlug(title, base.contentid),
    description,
    overview,

    startDate,
    endDate,

    areaCode: getAreaCode(location),
    sigunguCode: clean(location.sigungucode),
    ldongRegnCd: clean(location.lDongRegnCd),
    ldongSignguCd: clean(location.lDongSignguCd),

    address: clean(location.addr1),
    addressDetail: clean(location.addr2),
    lat,
    lng,

    imageUrl: clean(base.firstimage ?? common?.firstimage),
    imageThumbnail: clean(base.firstimage2 ?? common?.firstimage2),
    sourceUrl: clean(common?.homepage),

    themesJson: themes.length ? JSON.stringify(themes) : null,
    themesCsv: themes.length ? `,${themes.join(",")},` : null,

    familyFriendly,
    petFriendly: null, // TourAPI에 직접 필드 없음 → 추후 큐레이터 보강

    fee,
    feeIsFree,

    organizer: clean(intro?.sponsor1),
    sponsor: clean(intro?.sponsor2),
    eventPlace,
    playTime: clean(intro?.playtime),
    useTime: null, // usetimefestival is a fee field, not opening hours.
    homepage: clean(common?.homepage),
    tel: clean(base.tel ?? common?.tel),

    status,
    rawJson: JSON.stringify({ base, common, intro }),
    curatorNote: null, // 후속 단계: LLM이 페르소나 톤으로 생성

    isIndexable: true,
    syncedAt: new Date(),
  };
}

// ─────────────────────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────────────────────

function clean(v: string | undefined | null): string | null {
  if (v === undefined || v === null) return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function toNumber(v: string | undefined): number | null {
  const c = clean(v);
  if (!c) return null;
  const n = Number(c);
  return Number.isFinite(n) ? n : null;
}

function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, n - 1).trimEnd() + "…";
}

function computeFamilyFriendly(args: {
  ageLimit: string | null;
  title: string;
  overview: string | null;
}): boolean | null {
  const blob = `${args.ageLimit ?? ""} ${args.title} ${args.overview ?? ""}`;
  if (FAMILY_BLOCK_KEYWORDS.some((k) => blob.includes(k))) return false;
  if (args.ageLimit && args.ageLimit.includes("전체")) return true;
  if (args.ageLimit && args.ageLimit.includes("가족")) return true;
  return null; // 모르면 null로 두고 큐레이터 보강
}

function computeFeeFree(fee: string | null): boolean | null {
  if (!fee) return null;
  return explicitFree(fee);
}

/**
 * Picks the site's 17-region code. A provider areacode that the site does not
 * know (for example a code issued after a regional merger) would put the event
 * under "지역 확인 필요" and out of every region list, so it only wins when it
 * is one of the known regions; otherwise the legal-dong code and then the
 * address are tried, and the provider code is kept only as a last resort.
 */
export function getAreaCode(
  location: { areacode: string | null; lDongRegnCd: string | null; addr1: string | null },
): string | null {
  const areaCode = clean(location.areacode);
  if (areaCode && findAreaByCode(areaCode)) return areaCode;

  const ldongRegnCd = clean(location.lDongRegnCd);
  const byLdong = ldongRegnCd ? LDONG_TO_AREA_CODE[ldongRegnCd] : undefined;
  if (byLdong) return byLdong;
  return resolveAreaCodeFromAddress(clean(location.addr1)) ?? areaCode;
}

/** 본문(소개·프로그램·장소)에서만 단서가 나온 경우 대표 테마로 보려면 필요한 최소 언급 수. */
const BODY_MENTIONS_FOR_THEME = 3;

function countMentions(text: string, keywords: string[]): number {
  let n = 0;
  for (const k of keywords) n += text.split(k).length - 1;
  return n;
}

/**
 * 대표 테마 판정: 제목에 단서가 있으면 포함. 제목에 없으면 본문 언급이
 * 충분히 반복될 때만 포함한다(드론쇼·역사탐방·커피 행사 소개문의 곁가지
 * "꽃" 한 단어로 꽃축제가 되는 것을 막는다). 애매한 경우는 테마 없음으로 두어
 * 잘못된 테마 목록 노출 대신 검토 대상으로 남긴다.
 */
export function extractThemes(args: {
  title: string;
  overview: string | null;
  eventPlace: string | null;
  program: string | null;
}): string[] {
  const body = [args.overview, args.eventPlace, args.program]
    .filter(Boolean)
    .join(" ");
  const found = new Set<string>();
  for (const [theme, keywords] of Object.entries(THEME_KEYWORD_MAP)) {
    const strip = (t: string) =>
      theme === "꽃축제" ? t.replace(/불꽃|눈꽃/g, "") : t;
    if (keywords.some((k) => strip(args.title).includes(k))) {
      found.add(theme);
    } else if (
      countMentions(strip(body), keywords) >= BODY_MENTIONS_FOR_THEME
    ) {
      found.add(theme);
    }
  }
  return [...found];
}

function makeSlug(title: string, contentId: string): string {
  // 한글은 그대로, 공백·특수문자만 정리. contentId 없이는 충돌 위험.
  const cleaned = title
    .normalize("NFC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "") // zero-width
    .replace(/[\\/?%*:|"<>]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${contentId}-${cleaned}`;
}
