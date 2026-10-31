import type { Guide, GuideBlock } from "./types";
import { guide as festivalCancellationCheck } from "./articles/festival-cancellation-check";
import { guide as kidsFestivalChecklist } from "./articles/kids-festival-checklist";
import { guide as festivalPublicTransport } from "./articles/festival-public-transport";
import { guide as festivalParkingTips } from "./articles/festival-parking-tips";
import { guide as freeVsPaidFestivals } from "./articles/free-vs-paid-festivals";
import { guide as rainyDayFestival } from "./articles/rainy-day-festival";
import { guide as seasonalFestivalCalendar } from "./articles/seasonal-festival-calendar";
import { guide as weekendFestivalPlanning } from "./articles/weekend-festival-planning";
import { guide as nightFestivalTips } from "./articles/night-festival-tips";
import { guide as howToReadFestivalInfo } from "./articles/how-to-read-festival-info";
import { guide as festivalFoodBudget } from "./articles/festival-food-budget";
import { guide as elderlyParentsFestival } from "./articles/elderly-parents-festival";
import { guide as winterLightFestivalGuide } from "./articles/winter-light-festival-guide";

export type { Guide, GuideBlock, GuideFaq } from "./types";

/** 목록 노출 순서. */
export const GUIDES: Guide[] = [
  weekendFestivalPlanning,
  winterLightFestivalGuide,
  festivalCancellationCheck,
  kidsFestivalChecklist,
  festivalPublicTransport,
  festivalParkingTips,
  freeVsPaidFestivals,
  rainyDayFestival,
  nightFestivalTips,
  seasonalFestivalCalendar,
  festivalFoodBudget,
  elderlyParentsFestival,
  howToReadFestivalInfo,
];

const BY_SLUG = new Map(GUIDES.map((g) => [g.slug, g]));

export const findGuideBySlug = (slug: string) => BY_SLUG.get(slug);

export function relatedGuides(guide: Guide): Guide[] {
  return guide.related
    .map((slug) => BY_SLUG.get(slug))
    .filter((g): g is Guide => Boolean(g));
}

const LINK_PATTERN = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;

function blockText(block: GuideBlock): string {
  if ("items" in block) return block.items.join(" ");
  if (block.type === "tip") return `${block.title} ${block.text}`;
  return block.text;
}

/** 본문 글자 수(공백·링크 문법 제외). 품질 하한 테스트용. */
export function guideTextLength(guide: Guide): number {
  return guide.body
    .map(blockText)
    .join("")
    .replace(LINK_PATTERN, "$1")
    .replace(/\s+/g, "").length;
}

/** 본문에 쓰인 내부 링크 경로. 깨진 링크 테스트용. */
export function guideInternalLinks(guide: Guide): string[] {
  const text = guide.body.map(blockText).join(" ");
  return [...text.matchAll(LINK_PATTERN)].map((m) => m[2]);
}

/** 축제 제목·소개·테마를 바탕으로 상황에 맞는 유용한 가이드 2~3편을 매칭합니다. */
export function matchGuidesForFestival(festival: {
  title: string;
  overview?: string | null;
  themesCsv?: string | null;
}): Guide[] {
  const content = `${festival.title} ${festival.overview ?? ""} ${festival.themesCsv ?? ""}`.toLowerCase();
  const matchedSlugs: string[] = [];

  // 1. 야간 / 불꽃 / 빛축제
  if (/불꽃|야간|야경|빛축제|일루미네이션|루미나리에|조명|별빛|달빛|등불/.test(content)) {
    if (/빛축제|일루미네이션|루미나리에|조명|등불/.test(content)) {
      matchedSlugs.push("winter-light-festival-guide", "night-festival-tips");
    } else {
      matchedSlugs.push("night-festival-tips", "winter-light-festival-guide");
    }
  }

  // 2. 아이 / 가족 / 체험
  if (/어린이|아이|가족|키즈|체험|유아|학생|동반/.test(content)) {
    matchedSlugs.push("kids-festival-checklist");
  }

  // 3. 먹거리 / 음식 / 시장
  if (/먹거리|음식|푸드|야시장|식도락|요리|바비큐|특산물/.test(content)) {
    matchedSlugs.push("festival-food-budget");
  }

  // 4. 어르신 / 부모님 / 휠체어
  if (/부모님|어르신|효|실버|휠체어|무장애/.test(content)) {
    matchedSlugs.push("elderly-parents-festival");
  }

  // 5. 주차 / 대중교통
  if (/주차|차량|대중교통|셔틀|전철|역/.test(content)) {
    matchedSlugs.push("festival-parking-tips", "festival-public-transport");
  }

  // 6. 기본 범용 가이드 폴백
  matchedSlugs.push(
    "festival-cancellation-check",
    "how-to-read-festival-info",
    "weekend-festival-planning"
  );

  // 중복 제거 후 최대 3개 반환
  const uniqueSlugs = Array.from(new Set(matchedSlugs));
  return uniqueSlugs
    .map((slug) => BY_SLUG.get(slug))
    .filter((g): g is Guide => Boolean(g))
    .slice(0, 3);
}
