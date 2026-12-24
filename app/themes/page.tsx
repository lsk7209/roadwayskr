import type { Metadata } from "next";
import Link from "next/link";

import { db, festivals } from "@/db";
import { THEMES } from "@/lib/themes";
import { HubSourceGuide } from "@/components/festival/HubSourceGuide";
import { currentFestivalCondition } from "@/lib/current-festivals";
import { shareMetadata } from "@/lib/page-meta";

const SITE_URL = (process.env.SITE_URL ?? "https://roadways.kr").trim().replace(/\/+$/, "");

export const revalidate = 3600;

const PAGE_TITLE = "테마별 축제·행사";
const PAGE_DESCRIPTION =
  "벚꽃축제, 음식축제, 음악축제, 전통축제처럼 관심사별로 전국 축제와 행사를 모았습니다.";
const PAGE_URL = `${SITE_URL}/themes`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  ...shareMetadata({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
  }),
};

export default async function ThemesIndex() {
  const counts: Record<string, number> = await getCountsByTheme().catch(
    () => ({}),
  );

  return (
    <article className="prose-body prose-ko">
      <h1 className="text-3xl font-bold tracking-tight">테마별 축제·행사</h1>
      <p className="mt-2 text-[var(--color-ink-muted)]">
        관심사별로 진행 중·예정 행사를 골라볼 수 있어요.
      </p>

      <ul className="not-prose mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {THEMES.map((theme) => {
          const count = counts[theme.name] ?? 0;
          return (
            <li key={theme.slug}>
              <Link
                href={`/themes/${theme.slug}`}
                className="group block h-full rounded-xl border border-[var(--color-line)] bg-[var(--color-card)] p-4 transition-all hover:border-[var(--color-brand)] hover:shadow-sm"
              >
                <div className="font-semibold text-[var(--color-ink)]">
                  {theme.name}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  {theme.description}
                </p>
                <div className="mt-3 text-sm text-[var(--color-ink-muted)]">
                  진행·예정 {count}건
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <HubSourceGuide
        title="테마별"
        scope="행사 제목·소개·장소·프로그램에서 추출한 테마"
      />
    </article>
  );
}

async function getCountsByTheme() {
  const rows = await db
    .select({
      themesCsv: festivals.themesCsv,
    })
    .from(festivals)
    .where(currentFestivalCondition());

  const counts: Record<string, number> = {};
  for (const row of rows) {
    if (!row.themesCsv) continue;

    for (const theme of THEMES) {
      if (row.themesCsv.includes(`,${theme.name},`)) {
        counts[theme.name] = (counts[theme.name] ?? 0) + 1;
      }
    }
  }

  return counts;
}

