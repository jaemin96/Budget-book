import { toDateInputValue } from "./format";

export type PeriodPreset = "ALL" | "THIS_MONTH" | "LAST_MONTH" | "1M" | "3M" | "CUSTOM";

export interface PeriodRange {
  from?: string;
  to?: string;
}

export const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: "THIS_MONTH", label: "이번 달" },
  { value: "LAST_MONTH", label: "지난 달" },
  { value: "1M", label: "최근 1개월" },
  { value: "3M", label: "최근 3개월" },
  { value: "ALL", label: "전체" },
  { value: "CUSTOM", label: "직접 선택" },
];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const addDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

const addMonths = (d: Date, months: number) => {
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), lastDay));
};

const parseDateInput = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** 시작일 00:00(포함) ~ 종료일 다음 날 00:00(미포함), 로컬 기준 */
export const rangeFromDates = (startDate: string, endDate: string): PeriodRange => ({
  from: parseDateInput(startDate).toISOString(),
  to: addDays(parseDateInput(endDate), 1).toISOString(),
});

export const monthRange = (base = new Date(), offset = 0): PeriodRange => {
  const start = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { from: start.toISOString(), to: end.toISOString() };
};

export const presetRange = (preset: PeriodPreset, now = new Date()): PeriodRange => {
  const today = startOfDay(now);
  switch (preset) {
    case "THIS_MONTH":
      return monthRange(now, 0);
    case "LAST_MONTH":
      return monthRange(now, -1);
    case "1M":
      return rangeFromDates(
        toDateInputValue(addDays(addMonths(today, -1), 1)),
        toDateInputValue(today),
      );
    case "3M":
      return rangeFromDates(
        toDateInputValue(addDays(addMonths(today, -3), 1)),
        toDateInputValue(today),
      );
    default:
      return {};
  }
};

/** 범위를 화면용 날짜 문자열(YYYY-MM-DD)로. 종료일은 미포함 끝값의 전날 */
export const rangeToDateInputs = (range: PeriodRange) => ({
  start: range.from ? toDateInputValue(range.from) : "",
  end: range.to ? toDateInputValue(addDays(new Date(range.to), -1)) : "",
});
