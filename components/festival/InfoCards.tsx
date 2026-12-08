/**
 * 페르소나 시그니처: 모든 행사 페이지에 강제 적용되는 4대 기본 정보 카드.
 * - 거리: 클라이언트 위치 기반 (없으면 주요 도시 기준 표기)
 * - 운영시간: useTime / playTime
 * - 입장료: fee (free 추정 시 "무료" 강조)
 * - 주차: TourAPI에 직접 필드 없음 → eventPlace + tel + 큐레이터 보강 영역
 */

import type { Festival } from "@/db";
import {
  festivalPeriod,
  festivalAdmission,
  operatingTime,
} from "@/lib/festival-facts";
import {
  formatPeriod,
  periodState,
  PERIOD_LABELS,
  scheduleOnDate,
  seoulDate,
} from "@/lib/festival-dates";
import { eventSourceNote } from "@/lib/event-source-notes";

interface Props {
  festival: Festival;
}

export function InfoCards({ festival }: Props) {
  const admission = festivalAdmission(festival);
  const period = festivalPeriod(festival);
  const note = eventSourceNote({ ...festival, ...period });
  // 공식 공지로 확인한 개최일이 수집된 전체 기간보다 좁으면 그 개최일을 주 일정으로 쓴다.
  const occurrence = note?.officialOccurrence;
  const shown = occurrence ?? period;
  const state = periodState(shown.startDate, shown.endDate, festival.status);
  const todaySchedule = scheduleOnDate(
    { ...shown, status: festival.status, recurrence: note?.recurrence },
    seoulDate(),
  );
  const cards: Array<{
    label: string;
    value: string;
    hint?: string;
    accent?: boolean;
    href?: string;
  }> = [
    {
      label: "기간",
      value: formatPeriod(shown.startDate, shown.endDate),
      hint: occurrence
        ? `${PERIOD_LABELS[state]} · 공식 확인 개최일 (수집된 전체 기간 ${formatPeriod(period.startDate, period.endDate)}은 매일 운영을 뜻하지 않음)`
        : PERIOD_LABELS[state],
    },
    {
      label: "운영 시간",
      value: note?.programs
        ? "프로그램별 시간 참조"
        : (operatingTime(festival) ?? "운영 시간 미확인"),
      hint:
        todaySchedule === "CONFIRMED_SCHEDULE_ON_DATE"
          ? "오늘 일정 있음 · 당일 공지 확인"
          : todaySchedule === "NO_SCHEDULE_ON_DATE"
            ? "오늘은 운영 일정 없음"
            : todaySchedule === "CANCELLED_OCCURRENCE"
              ? "취소 안내 확인"
              : "개별 운영일 확인 필요",
    },
    {
      label: "입장료",
      value: admission.value,
      hint: admission.notice,
      href: admission.bookingUrl,
      accent: admission.isFree,
    },
    {
      label: "어린이 동반",
      value:
        festival.familyFriendly === true
          ? "가능"
          : festival.familyFriendly === false
            ? "제한 있음"
            : "확인 필요",
      accent: festival.familyFriendly === true,
    },
  ];

  return (
    <section
      aria-labelledby="before-you-go"
      className="mt-6 bg-[var(--color-highlight)] p-4 sm:p-5"
    >
      <h2
        id="before-you-go"
        className="text-xl font-extrabold leading-tight sm:text-2xl"
      >
        <span className="mark-underline">가기 전에, 이것만</span>
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="border-t-2 border-[var(--color-ink)] pt-2">
            <dt className="text-sm font-semibold">{c.label}</dt>
            <dd
              className={
                "mt-1 text-base leading-snug font-bold break-words " +
                (c.accent ? "text-[var(--color-brand-dark)]" : "")
              }
            >
              {c.value}
            </dd>
            {c.hint && <dd className="mt-1 text-sm leading-snug">{c.hint}</dd>}
            {c.href && (
              <dd className="mt-2">
                <a className="inline-flex min-h-11 items-center text-sm font-semibold underline" href={c.href}>
                  공식 예매처에서 날짜 확인
                </a>
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}
