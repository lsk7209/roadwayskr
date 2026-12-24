import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { getWeekendRange } from "@/lib/current-festivals";
import {
  festivalGroups,
  festivalPage,
  listHref,
  parseListSearch,
  type SearchValues,
} from "@/lib/festival-list";
import { findAreaByCode } from "@/lib/regions";
import { FestivalRow } from "@/components/festival/FestivalRow";
import { shareMetadata, notFoundMetadata } from "@/lib/page-meta";
import { PageAds } from "@/components/ads/PageAds";
import { buildCollectionPageLd, JsonLd } from "@/components/seo/JsonLd";

interface Props {
  searchParams: Promise<SearchValues>;
}

const weekendTitle = "이번 주말 축제 일정";
const weekendDescription = "토요일과 일요일에 겹치는 전국 축제를 지역별로 찾아보고, 공식 발표된 운영일과 방문 전 확인할 사항을 알아보세요.";

async function selectedRange(search: Props["searchParams"]) {
  const parsed = parseListSearch(await search);
  if (!parsed) return null;
  const { satIso, sunIso } = getWeekendRange();
  return parsed.range ?? { from: satIso, to: sunIso };
}
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const range = await selectedRange(searchParams);
  if (!range) return notFoundMetadata();
  const raw = await searchParams;
  const custom = raw.from !== undefined || raw.to !== undefined;
  const url = custom
    ? listHref("https://roadways.kr/weekend", range)
    : "https://roadways.kr/weekend";
  const title = custom ? `축제 일정 (${range.from} ~ ${range.to})` : weekendTitle;
  const description = custom ? "선택한 기간의 지역별 행사와 실제 운영일을 확인하세요." : weekendDescription;
  return {
    title,
    description,
    // 임의 날짜 조회는 기본 주말 목록의 복제본이 아니므로 자기 URL을 canonical로 두고 noindex.
    alternates: { canonical: url },
    robots: custom ? { index: false, follow: true } : undefined,
    ...shareMetadata({ title, description, url }),
  };
}
export default async function WeekendPage({ searchParams }: Props) {
  const range = await selectedRange(searchParams);
  if (!range) notFound();
  const custom = (await searchParams).from !== undefined;
  const groups = await festivalGroups(db, { range, prioritizeOfficialSchedule: true });
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  // festivalGroups() already computed each area's total via GROUP BY, so
  // festivalPage() does not need to redundantly re-run count(*) per area.
  // This turns the fan-out from 1 + 2*G queries into 1 + G.
  const previews = await Promise.all(
    groups.map(async (group) => ({
      ...group,
      ...(await festivalPage(db, {
        range,
        areaCode: group.code,
        pageSize: 6,
        knownTotal: group.count,
        prioritizeOfficialSchedule: true,
      })),
    })),
  );
  return (
    <article className="prose-body prose-ko">
      {!custom && total > 0 && (
        <JsonLd
          id="ld-weekend-collection"
          data={buildCollectionPageLd({
            name: weekendTitle,
            description: weekendDescription,
            url: "https://roadways.kr/weekend",
            items: previews.flatMap((group) => group.items.map((festival) => ({
              name: festival.title,
              url: `https://roadways.kr/festivals/${festival.contentId}/${encodeURIComponent(festival.slug)}`,
            }))),
          })}
        />
      )}
      <h1 className="text-[32px] font-extrabold tracking-tight md:text-5xl">
        {custom ? "선택한 기간의 축제 일정" : weekendTitle}
      </h1>
      <p className="mt-2 text-[var(--color-ink-muted)]">
        {range.from} ~ {range.to} 기간과 겹치는 행사 전체 {total}건
      </p>
      <p className="mt-2 text-sm">
        지역별로 선택 기간의 공식 운영일이 확인된 행사를 먼저 보여줍니다.
        운영일 확인이 필요한 행사와 당일 변경 공지는 상세 안내에서 확인해 주세요.
      </p>
      <p className="mt-2 text-sm">
        출발 전에 <Link href="/guides/festival-cancellation-check" className="underline">당일 취소와 일정 변경 확인 방법</Link>을 참고하세요.
      </p>
      {total === 0 && (
        <div className="my-8 text-sm">
          <p>선택한 기간에 등록된 행사가 없습니다. 수집 오류가 아니라 해당 기간과 겹치는 행사가 없다는 뜻입니다.</p>
          <p className="mt-2 space-x-4">
            <Link href="/weekend" className="underline">
              이번 주말 보기
            </Link>
            <Link href="/regions" className="underline">
              지역별로 찾기
            </Link>
          </p>
        </div>
      )}
      <div className="not-prose mt-8 space-y-10">
        {previews.map((group) => {
          const area = findAreaByCode(group.code);
          const name = area?.name ?? "지역 확인 필요";
          return (
            <section key={group.code}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-line)] pb-2">
                <h2 className="text-xl font-bold">
                  {name}{" "}
                  <span className="text-sm">
                    전체 {group.count}건 · 미리보기 {group.items.length}건
                  </span>
                </h2>
                <Link
                  className="text-sm underline"
                  href={listHref(`/regions/${area?.slug ?? "미분류"}`, range)}
                >
                  {name} 선택 기간 전체 보기
                </Link>
              </div>
              <ul className="border-t border-[var(--color-line)]">
                {group.items.map((festival) => (
                  <FestivalRow
                    key={festival.contentId}
                    festival={festival}
                    href={`/festivals/${festival.contentId}/${festival.slug}`}
                    titleLevel="h3"
                    scheduleRange={range}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <PageAds eligible={total > 0} />
    </article>
  );
}
