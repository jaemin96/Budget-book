import { TransactionType } from "@/model/transaction.model";

const KRW = new Intl.NumberFormat("ko-KR");

/** 1234567 → "1,234,567" (부호 없이 절댓값) */
export const formatNumber = (value?: number | null) => KRW.format(Math.abs(Number(value ?? 0)));

/** 1234567 → "1,234,567원" */
export const formatKRW = (value?: number | null) => `${formatNumber(value)}원`;

/** 거래 유형에 맞는 부호를 붙인 금액. 이체는 부호 없이 표시 */
export const formatSignedAmount = (type: TransactionType, amount: number) => {
  if (type === "TRANSFER") return formatKRW(amount);
  return `${type === "INCOME" ? "+" : "-"}${formatKRW(amount)}`;
};

/** 큰 금액을 짧게: 3,200,000 → "320만", 125,000,000 → "1.3억" */
export const formatCompactKRW = (value: number) => {
  const abs = Math.abs(value);
  if (abs >= 100_000_000) return `${(value / 100_000_000).toFixed(1).replace(/\.0$/, "")}억`;
  if (abs >= 10_000) return `${Math.round(value / 10_000).toLocaleString("ko-KR")}만`;
  return KRW.format(value);
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const toDate = (value: Date | string) => (value instanceof Date ? value : new Date(value));

/** 날짜 그룹 키 (YYYY-MM-DD, 로컬 기준) */
export const dateKey = (value: Date | string) => {
  const d = toDate(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** "오늘" / "어제" / "11월 24일 월요일" */
export const formatDateHeading = (value: Date | string) => {
  const d = toDate(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (dateKey(d) === dateKey(today)) return "오늘";
  if (dateKey(d) === dateKey(yesterday)) return "어제";

  const base = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
  return d.getFullYear() === today.getFullYear() ? base : `${d.getFullYear()}년 ${base}`;
};

/** "오후 3:24" */
export const formatTime = (value: Date | string) =>
  toDate(value).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });

/** "2026년 11월 26일 (수) 오후 3:24" */
export const formatFullDateTime = (value: Date | string) => {
  const d = toDate(value);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]}) ${formatTime(d)}`;
};

export const isSameMonth = (value: Date | string, base = new Date()) => {
  const d = toDate(value);
  return d.getFullYear() === base.getFullYear() && d.getMonth() === base.getMonth();
};

/** 입력 문자열에서 숫자만 남긴 값 */
export const digitsOnly = (value: string) => value.replace(/[^\d]/g, "");

/** <input type="date"> 값 (YYYY-MM-DD, 로컬 기준) */
export const toDateInputValue = (value: Date | string = new Date()) => dateKey(value);

/** <input type="time"> 값 (HH:MM, 로컬 기준) */
export const toTimeInputValue = (value: Date | string = new Date()) => {
  const d = toDate(value);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** 날짜·시각 입력값을 합쳐 Date로 (로컬 기준) */
export const fromDateTimeInputs = (date: string, time: string) => {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm);
};
