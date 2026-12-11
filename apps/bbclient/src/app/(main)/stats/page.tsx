"use client";

import { useState } from "react";
import classNames from "classnames";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CategoryAvatar, NeedsBuildBanner, PageHeader, Panel, Progress, Segmented, ui } from "@/components/ui";
import { formatCompactKRW, formatKRW } from "@/lib/format";
import styles from "./stats.module.scss";

// ⚠️ 목업 데이터 — 서버 월별 집계 API 구축 후 교체
const MOCK_MONTHS = [
  { label: "6월", income: 3200000, expense: 2450000 },
  { label: "7월", income: 3200000, expense: 2810000 },
  { label: "8월", income: 3450000, expense: 2380000 },
  { label: "9월", income: 3200000, expense: 2990000 },
  { label: "10월", income: 3600000, expense: 2650000 },
  { label: "11월", income: 3200000, expense: 2120000 },
];

const MOCK_CATEGORIES = {
  EXPENSE: [
    { category: "FOOD", label: "식비", amount: 680000, color: "#ff9208" },
    { category: "SHOPPING", label: "쇼핑", amount: 420000, color: "#ff5e3a" },
    { category: "SUBSCRIBE", label: "구독료", amount: 350000, color: "#84a9ff" },
    { category: "TRANSPORT", label: "교통비", amount: 210000, color: "#ffd36e" },
    { category: "ETC", label: "기타", amount: 460000, color: "#8a8a8a" },
  ],
  INCOME: [
    { category: "SALARY", label: "급여", amount: 3000000, color: "#3ddc84" },
    { category: "PRESENT", label: "선물", amount: 150000, color: "#ffd36e" },
    { category: "ETC", label: "기타", amount: 50000, color: "#8a8a8a" },
  ],
};

const MOCK_MERCHANTS = [
  { name: "편의점", count: 18, amount: 142000 },
  { name: "카페", count: 12, amount: 68400 },
  { name: "배달앱", count: 7, amount: 189000 },
  { name: "대중교통", count: 32, amount: 48600 },
];

type View = "EXPENSE" | "INCOME";

export default function StatsPage() {
  const [view, setView] = useState<View>("EXPENSE");
  const max = Math.max(...MOCK_MONTHS.flatMap((m) => [m.income, m.expense]));
  const current = MOCK_MONTHS[MOCK_MONTHS.length - 1];
  const prev = MOCK_MONTHS[MOCK_MONTHS.length - 2];
  const diff = current.expense - prev.expense;
  const categories = MOCK_CATEGORIES[view];
  const catTotal = categories.reduce((s, c) => s + c.amount, 0);

  return (
    <>
      <PageHeader title="통계" description="월별 흐름과 어디에 돈을 많이 썼는지 확인하세요." />

      <NeedsBuildBanner
        scope="서버 + 클라"
        description="지금 보이는 숫자는 모두 예시 데이터예요. 월·기간별 집계와 카테고리별 합계를 주는 API가 필요해요."
        requirements={[
          "getMonthlySummary(year, month) — 수입/지출 합계",
          "getCategorySummary(from, to, type)",
          "거래 목록 기간 필터 (from / to)",
        ]}
      />

      <div className={styles.monthNav}>
        <button type="button" className={ui.iconBtn} aria-label="이전 달" disabled>
          <ChevronLeft size={18} />
        </button>
        <strong>2026년 11월</strong>
        <button type="button" className={ui.iconBtn} aria-label="다음 달" disabled>
          <ChevronRight size={18} />
        </button>
      </div>

      <section className={styles.kpis}>
        <div className={styles.kpi}>
          <span>수입</span>
          <strong className={classNames("tabular", styles.income)}>{formatKRW(current.income)}</strong>
        </div>
        <div className={styles.kpi}>
          <span>지출</span>
          <strong className="tabular">{formatKRW(current.expense)}</strong>
          <small className={diff <= 0 ? styles.good : styles.bad}>
            지난달보다 {formatKRW(Math.abs(diff))} {diff <= 0 ? "덜 썼어요" : "더 썼어요"}
          </small>
        </div>
        <div className={styles.kpi}>
          <span>남은 돈</span>
          <strong className="tabular">{formatKRW(current.income - current.expense)}</strong>
          <small>저축률 {Math.round(((current.income - current.expense) / current.income) * 100)}%</small>
        </div>
      </section>

      <div className={styles.grid}>
        <Panel title="최근 6개월" sub="수입과 지출 비교">
          <div className={styles.legend}>
            <span>
              <i style={{ background: "var(--bb-income)" }} /> 수입
            </span>
            <span>
              <i style={{ background: "var(--bb-accent)" }} /> 지출
            </span>
          </div>
          <div className={styles.chart} role="img" aria-label="최근 6개월 수입 지출 막대 차트 (예시)">
            {MOCK_MONTHS.map((m, i) => (
              <div key={m.label} className={classNames(styles.col, i === MOCK_MONTHS.length - 1 && styles.colActive)}>
                <div className={styles.bars}>
                  <span
                    className={styles.barIncome}
                    style={{ height: `${(m.income / max) * 100}%` }}
                    title={`수입 ${formatKRW(m.income)}`}
                  />
                  <span
                    className={styles.barExpense}
                    style={{ height: `${(m.expense / max) * 100}%` }}
                    title={`지출 ${formatKRW(m.expense)}`}
                  />
                </div>
                <em className="tabular">{formatCompactKRW(m.expense)}</em>
                <small>{m.label}</small>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="카테고리별"
          extra={
            <Segmented<View>
              value={view}
              onChange={setView}
              ariaLabel="통계 유형"
              options={[
                { value: "EXPENSE", label: "지출", tone: "expense" },
                { value: "INCOME", label: "수입", tone: "income" },
              ]}
            />
          }
        >
          <div className={styles.stack}>
            {categories.map((c) => (
              <span key={c.category} style={{ width: `${(c.amount / catTotal) * 100}%`, background: c.color }} />
            ))}
          </div>
          <ul className={styles.catList}>
            {categories.map((c) => {
              const pct = Math.round((c.amount / catTotal) * 100);
              return (
                <li key={c.category}>
                  <CategoryAvatar category={c.category} type={view} size={34} />
                  <div className={styles.catBody}>
                    <div className={styles.catTop}>
                      <strong>{c.label}</strong>
                      <span className="tabular">{formatKRW(c.amount)}</span>
                    </div>
                    <Progress value={pct} color={c.color} />
                  </div>
                  <em className="tabular">{pct}%</em>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="자주 쓴 곳" sub="사용처 기준 · 예시">
          <ul className={styles.merchants}>
            {MOCK_MERCHANTS.map((m, i) => (
              <li key={m.name}>
                <b>{i + 1}</b>
                <div>
                  <strong>{m.name}</strong>
                  <small>{m.count}회</small>
                </div>
                <span className="tabular">{formatKRW(m.amount)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
