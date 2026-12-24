import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, sql } from "drizzle-orm";

import { db, festivals } from "@/db";
import { findThemeBySlug, THEMES } from "@/lib/themes";
import { FestivalListCard } from "@/components/festival/FestivalListCard";
import {
  JsonLd,
  buildCollectionPageLd,
  buildBreadcrumbListLd,
} from "@/components/seo/JsonLd";
import { pageCanonical, shareMetadata, notFoundMetadata } from "@/lib/page-meta";
import { PageAds } from "@/components/ads/PageAds";
import { ListNavigation } from "@/components/festival/ListNavigation";
import { parseListSearch, type SearchValues } from "@/lib/festival-list";
import { currentFestivalCondition } from "@/lib/current-festivals";
import { formatCollectionCountLabel } from "@/lib/collection-count-label";

export const revalidate = 3600;

interface Params {
  params: Promise<{ themeSlug: string }>;
  searchParams: Promise<SearchValues>;
}

const SITE_URL = (process.env.SITE_URL ?? "https://roadways.kr")
  .trim()
  .replace(/\/+$/, "");
const MIN_ITEMS_FOR_INDEX = 3;

export async function generateStaticParams() {
  return THEMES.map((theme) => ({ themeSlug: theme.slug }));
}

export async function generateMetadata({
  params,
  searchParams,
}: Params): Promise<Metadata> {
  const parsed = await parseParams(params);
  if (!parsed) return notFoundMetadata();

  const count = await getCount(parsed.theme.name);
  const search = parseListSearch(await searchParams);
  const indexable = count >= MIN_ITEMS_FOR_INDEX && !!search && !search.range;
  const title = `${parsed.theme.name} 일정`;
  const description = `${parsed.theme.name}로 분류된 진행 중·예정 축제와 행사 ${count}건을 정리했습니다. 지역, 일정, 장소를 한눈에 확인하세요.`;
  const canonical = pageCanonical(
    `/themes/${parsed.theme.slug}`,
    search?.page ?? 1,
  );

  return {
    title,
    description,
    alternates: { canonical },
    ...shareMetadata({ title, description, url: canonical }),
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

export default async function ThemePage({ params, searchParams }: Params) {
  const parsed = await parseParams(params);
  if (!parsed) return notFound();

  const { theme } = parsed;
  const search = parseListSearch(await searchParams);
  if (!search || search.range) return notFound();
  const [items, totalCount] = await Promise.all([
    db
      .select()
      .from(festivals)
      .where(
        and(
          currentFestivalCondition(),
          sql`${festivals.themesCsv} LIKE ${`%,${theme.name},%`}`,
        ),
      )
      .orderBy(festivals.startDate, festivals.contentId)
      .limit(24)
      .offset((search.page - 1) * 24),
    getCount(theme.name),
  ]);

  const pages = Math.max(1, Math.ceil(totalCount / 24));
  if (search.page > pages) return notFound();
  const pageUrl = `${SITE_URL}/themes/${theme.slug}`;
  const collectionLd = buildCollectionPageLd({
    name: `${theme.name} 일정`,
    description: `${theme.name}로 분류된 진행 중·예정 축제와 행사 목록`,
    url: pageUrl,
    items: items.map((f) => ({
      name: f.title,
      url: `${SITE_URL}/festivals/${f.contentId}/${f.slug}`,
    })),
  });
  const breadcrumbLd = buildBreadcrumbListLd([
    { name: "홈", url: SITE_URL },
    { name: "테마별", url: `${SITE_URL}/themes` },
    { name: theme.name, url: pageUrl },
  ]);

  return (
    <article className="prose-body prose-ko">
      <JsonLd id="ld-collection" data={collectionLd} />
      <JsonLd id="ld-breadcrumb" data={breadcrumbLd} />
      <nav className="mb-2 text-xs text-[var(--color-ink-muted)]">
        <Link href="/" className="hover:underline">
          홈
        </Link>{" "}
        ›{" "}
        <Link href="/themes" className="hover:underline">
          테마별
        </Link>{" "}
        › <span>{theme.name}</span>
      </nav>

      <h1 className="text-3xl font-bold tracking-tight">{theme.name} 일정</h1>
      <p className="mt-2 text-[var(--color-ink-muted)]">
        {theme.description}. 진행 중·예정 행사{" "}
        {formatCollectionCountLabel(totalCount, items.length)}
      </p>

      {items.length === 0 ? (
        <p className="mt-6 rounded border border-dashed border-[var(--color-line)] p-4 text-sm text-[var(--color-ink-muted)]">
          이 테마에 등록된 진행 중·예정 행사가 없습니다. 지역별 페이지나 이번
          주말 페이지에서 행사를 확인해 주세요.
        </p>
      ) : (
        <ul className="not-prose mt-8 grid gap-4 sm:grid-cols-2">
          {items.map((festival, i) => (
            <FestivalListCard
              key={festival.contentId}
              href={`/festivals/${festival.contentId}/${festival.slug}`}
              festival={festival}
              priority={i === 0}
              sizes="(min-width: 640px) 50vw, 100vw"
            />
          ))}
        </ul>
      )}
      <ListNavigation
        path={`/themes/${theme.slug}`}
        page={search.page}
        pages={pages}
      />
      <PageAds eligible={items.length > 0} />
    </article>
  );
}

async function parseParams(params: Params["params"]) {
  const { themeSlug } = await params;
  const decoded = safeDecode(themeSlug);
  if (!decoded) return null;

  const theme = findThemeBySlug(decoded);

  return theme ? { theme } : null;
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

async function getCount(themeName: string) {
  const rows = await db
    .select({ cnt: sql<number>`count(*)` })
    .from(festivals)
    .where(
      and(
        currentFestivalCondition(),
        sql`${festivals.themesCsv} LIKE ${`%,${themeName},%`}`,
      ),
    );

  return Number(rows[0]?.cnt ?? 0);
}
