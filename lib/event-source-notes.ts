import { scheduleOnDate, type CalendarEvent } from "./festival-dates";
// Editorial evidence is separate from imported DB fields. Matching the source
// period prevents a reused TourAPI ID inheriting a previous year's advice.
type SourceNote = {
  contentId: number;
  startDate: string;
  endDate: string;
  sourceUrl: string;
  checkedAt: string;
  label: string;
  scheduleText?: string;
  admission?: { value: string; notice: string; bookingUrl: string };
  recurrence?: CalendarEvent["recurrence"];
  publishedDates?: { from: string; to: string; dates: string[] };
  checkedFields: string;
  /**
   * 공식 공지로 확인한 개최일. 수집된 전체 기간(startDate~endDate)이 이보다 길 때
   * 상세 표시와 Event 구조화 데이터는 이 값을 사용한다(전체 기간 매일 운영 오해 방지).
   */
  officialOccurrence?: { startDate: string; endDate: string };
  programs?: {
    name: string;
    venue: string;
    address: string;
    time: string;
    notice?: string;
  }[];
};
export const EVENT_SOURCE_NOTES: SourceNote[] = [
  {
    contentId: 3352452,
    startDate: "2026-12-12",
    endDate: "2026-12-13",
    sourceUrl: "https://comicw.net/e/340/8",
    checkedAt: "2026-12-08",
    label: "코믹월드 WINTER 2026 공식 관람 안내",
    checkedFields: "회차·사전 예매·일반 입장권 정상가",
    admission: {
      value: "일반 입장권 정상가 10,000원",
      notice: "사전 예매가 필요합니다. 날짜별 할인·잔여석은 공식 예매처에서 확인하세요. 현장 판매는 보장되지 않습니다.",
      bookingUrl: "https://comicw.net/shop/1792746444",
    },
  },
  {
    contentId: 4076709,
    startDate: "2026-12-19",
    endDate: "2026-12-20",
    sourceUrl: "https://m.comicw.net/notice_mg/68",
    checkedAt: "2026-12-08",
    label: "문구전 2026 겨울 공식 관람 안내",
    checkedFields: "회차·사전 예매·공식 티켓 링크",
    admission: {
      value: "날짜·티켓별 요금 확인",
      notice: "사전 예매가 필요합니다. 방문 날짜의 요금과 잔여석을 문구전 공식 예매처에서 확인하세요.",
      bookingUrl: "https://comicw.net/shop/item.php?it_id=1791953331",
    },
  },
  {
    contentId: 2786391,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    sourceUrl: "https://www.gwangallimdrone.co.kr/notice/gwanganri-m-deuronraiteusyo-12weol-gongyeon-peurogeuraem-annae-3",
    checkedAt: "2026-12-04",
    label: "광안리 M 드론라이트쇼 12월 공식 공연 공지",
    checkedFields: "12월 공연일·기상 취소 가능성",
    publishedDates: {
      from: "2026-12-01",
      to: "2026-12-31",
      dates: ["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26", "2026-12-31"],
    },
    scheduleText:
      "12월 토요일 공연은 5일·12일·19일·26일이며, 31일(목)에는 새해맞이 특별 공연이 예정돼 있습니다. 기상이나 통신 상황에 따라 당일에도 취소되거나 늦어질 수 있으므로 출발 전 공지를 확인하세요.",
  },
  {
    // 기존 원자료 링크(no=182)는 2025년 제7회(2025-11-01) 공지였다. 원자료는 그대로 두고
    // 2026년 제8회 공지로 게시 링크만 교체한다.
    contentId: 2789700,
    startDate: "2026-10-31",
    endDate: "2026-12-31",
    sourceUrl: "https://www.pajucf.or.kr/business/02_3_view.php?no=430&page=",
    checkedAt: "2026-10-23",
    label: "파주문화재단 2026년 제8회 운정호수공원 불꽃축제 공지",
    checkedFields: "행사명·연도·회차·개최일·행사 운영 시간",
    officialOccurrence: { startDate: "2026-10-31", endDate: "2026-10-31" },
    scheduleText:
      "공식 공지 기준 제8회 불꽃축제는 2026년 10월 31일(토) 14:00~22:00 운영입니다. 이 시간은 행사 전체 운영 시간이며 불꽃쇼 시작 시각이 아닙니다. 불꽃쇼 세부 시각과 불빛정원 운영 기간·시간은 공지에 아직 없어 확인 중이며, 10월 31일 이후 기간을 불꽃쇼 날짜로 안내하지 않습니다.",
  },
  {
    contentId: 2434545,
    startDate: "2026-04-25",
    endDate: "2026-10-31",
    sourceUrl:
      "https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_300000000014207",
    checkedAt: "2026-09-20",
    label: "제주관광공사 행사 안내",
    checkedFields: "운영 요일·시간",
    recurrence: { mode: "iso_weekdays", isoWeekdays: [5, 6] },
    scheduleText:
      "금·토 19:00~20:40. 7월 17일~8월 1일은 20:50까지 안내되어 있습니다. 기상 상황에 따라 취소·변경될 수 있습니다.",
  },
  {
    contentId: 2809535,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    sourceUrl: "https://namsanbongsu.kr/",
    checkedAt: "2026-09-20",
    label: "행사 공식 프로그램 안내",
    checkedFields: "프로그램별 장소·시간·취소 공지 범위",
    scheduleText:
      "장소별 프로그램과 시간을 확인해 주세요. 보신각의 9월~12월 초 취소 일정 공지가 있으므로 방문 날짜를 공식 안내에서 확인해야 합니다.",
    programs: [
      {
        name: "보신각 시민상설 타종행사",
        venue: "보신각",
        address: "서울 종로구 종로 54",
        time: "11:00~12:10, 월요일 휴무",
        notice:
          "9월~12월 초 취소 일정 공지 대상. 해당 날짜 운영 여부 확인 필요.",
      },
      {
        name: "남산 봉수대 봉화의식",
        venue: "남산봉수대",
        address: "서울 중구 예장동 8-1",
        time: "11:00~12:10, 월요일 휴무",
        notice: "기상·안전 사정에 따라 해당일 취소 가능.",
      },
      {
        name: "전통문화 공연",
        venue: "N서울타워 팔각정 광장",
        address: "",
        time: "15:00~15:40, 월요일 휴무",
        notice: "정확한 위치는 공식 행사장 안내에서 확인해 주세요.",
      },
    ],
  },
  {
    contentId: 3359644,
    startDate: "2026-09-19",
    endDate: "2026-09-19",
    sourceUrl:
      "https://www.nowon.kr/www/user/bbs/BD_selectBbs.do?q_bbsCode=1001&q_bbscttSn=20260819164642302&q_currPage=1&q_estnColumn1=11&q_rowPerPage=10&q_searchKeyTy=sj___1002&q_searchVal=&q_sortName=&q_sortOrder=",
    checkedAt: "2026-09-20",
    label: "노원구 행사 공식 공지",
    checkedFields: "행사 날짜·공식 공지 목적지",
    scheduleText:
      "이 공지는 2026년 9월 19일 행사에 대한 안내입니다. 다른 회차의 일정으로 적용하지 않습니다.",
  },
];

export function eventSourceNote(event: {
  contentId: number;
  startDate: string | null;
  endDate: string | null;
}) {
  return EVENT_SOURCE_NOTES.find(
    (n) =>
      n.contentId === event.contentId &&
      n.startDate === event.startDate &&
      n.endDate === event.endDate,
  );
}

type ScheduleRange = { from: string; to: string };

export function officialScheduleRank(note: SourceNote, { from, to }: ScheduleRange) {
  if (note.officialOccurrence) {
    return note.officialOccurrence.startDate <= to && note.officialOccurrence.endDate >= from ? 0 : 2;
  }
  const published = note.publishedDates;
  if (published) {
    if (published.dates.some((date) => date >= from && date <= to)) return 0;
    if (from >= published.from && to <= published.to) return 2;
  }
  if (!note.recurrence || note.recurrence.mode === "unknown") return 1;
  const start = from > note.startDate ? from : note.startDate;
  const end = to < note.endDate ? to : note.endDate;
  const date = new Date(`${start}T00:00:00Z`);
  for (let i = 0; i < 7 && Number.isFinite(+date); i++, date.setUTCDate(date.getUTCDate() + 1)) {
    const iso = date.toISOString().slice(0, 10);
    if (iso > end) break;
    if (scheduleOnDate(note, iso) === "CONFIRMED_SCHEDULE_ON_DATE") return 0;
  }
  return 2;
}

export function officialScheduleLabel(note: SourceNote | undefined, range: ScheduleRange | undefined) {
  if (!note || !range || officialScheduleRank(note, range) !== 0) return null;
  const dates = note.publishedDates?.dates.filter((date) => date >= range.from && date <= range.to);
  return dates?.length === 1
    ? `공식 운영일 ${dates[0].slice(5).replace("-", "/")} · 변경 공지 확인`
    : "공식 운영일 확인 · 변경 공지 확인";
}
