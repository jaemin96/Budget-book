"use client";

import classNames from "classnames";
import { Pencil, Plus } from "lucide-react";
import { CategoryAvatar, NeedsBuildBanner, PageHeader, Panel, Progress, ui, useToast } from "@/components/ui";
import { formatKRW } from "@/lib/format";
import styles from "./budget.module.scss";

// ⚠️ 목업 데이터 — 예산 모델/API 구축 후 교체
const MOCK_TOTAL_BUDGET = 2500000;
const MOCK_SPENT = 1820000;
const MOCK_DAY = 26;
const MOCK_DAYS_IN_MONTH = 30;

const MOCK_CATEGORY_BUDGETS = [
  { category: "FOOD", label: "식비", budget: 700000, spent: 612000 },
  { category: "SHOPPING", label: "쇼핑", budget: 300000, spent: 342000 },
  { category: "TRANSPORT", label: "교통비", budget: 150000, spent: 98000 },
  { category: "SUBSCRIBE", label: "구독료", budget: 80000, spent: 76000 },
  { category: "DRINK", label: "음료", budget: 100000, spent: 41000 },
];

const toneFor = (ratio: number) =>
  ratio >= 1 ? "var(--bb-expense)" : ratio >= 0.8 ? "var(--bb-yellow)" : "var(--bb-income)";

export default function BudgetPage() {
  const toast = useToast();
  const notReady = () => toast("예산 설정은 서버 + 클라 구축 후 사용할 수 있어요", "info");

  const remaining = MOCK_TOTAL_BUDGET - MOCK_SPENT;
  const ratio = MOCK_SPENT / MOCK_TOTAL_BUDGET;
  const daysLeft = MOCK_DAYS_IN_MONTH - MOCK_DAY + 1;
  const perDay = Math.max(0, Math.floor(remaining / daysLeft));
  const pacePct = (MOCK_DAY / MOCK_DAYS_IN_MONTH) * 100;

  return (
    <>
      <PageHeader
        title="예산"
        description="이번 달 쓸 돈을 정해두고 남은 금액을 확인하세요."
        actions={
          <button type="button" className={classNames(ui.btn, ui.btnSecondary)} onClick={notReady}>
            <Pencil size={15} /> 예산 수정
          </button>
        }
      />

      <NeedsBuildBanner
        description="예산 기능은 아직 없어요. 숫자는 모두 예시예요. 예산 모델과 월별 지출 집계가 필요해요."
        requirements={[
          "Budget 모델 (userId, month, category?, amount)",
          "setBudget / getBudgets mutation·query",
          "카테고리별 월 지출 합계 (통계와 공유)",
        ]}
      />

      <section className={styles.hero}>
        <div className={styles.heroTop}>
          <div>
            <span className={styles.heroLabel}>11월 남은 예산</span>
            <strong className={classNames(styles.heroValue, "tabular")}>{formatKRW(remaining)}</strong>
            <span className={styles.heroSub}>
              {formatKRW(MOCK_TOTAL_BUDGET)} 중 {formatKRW(MOCK_SPENT)} 사용
            </span>
          </div>
          <div className={styles.perDay}>
            <span>하루에</span>
            <strong className="tabular">{formatKRW(perDay)}</strong>
            <span>쓸 수 있어요 · {daysLeft}일 남음</span>
          </div>
        </div>

        <div className={styles.meter}>
          <span className={styles.meterFill} style={{ width: `${Math.min(ratio, 1) * 100}%`, background: toneFor(ratio) }} />
          <span className={styles.pace} style={{ left: `${pacePct}%` }} title="오늘까지 써야 할 적정 비율" />
        </div>
        <div className={styles.meterLegend}>
          <span>{Math.round(ratio * 100)}% 사용</span>
          <span>오늘 기준 적정 {Math.round(pacePct)}%</span>
        </div>
      </section>

      <Panel
        title="카테고리 예산"
        sub="80%를 넘으면 노랑, 넘기면 빨강으로 알려드려요"
        extra={
          <button type="button" className={classNames(ui.btn, ui.btnGhost, ui.btnSm)} onClick={notReady}>
            <Plus size={14} /> 추가
          </button>
        }
      >
        <ul className={styles.list}>
          {MOCK_CATEGORY_BUDGETS.map((c) => {
            const r = c.spent / c.budget;
            const left = c.budget - c.spent;
            return (
              <li key={c.category}>
                <CategoryAvatar category={c.category} size={38} />
                <div className={styles.body}>
                  <div className={styles.row}>
                    <strong>{c.label}</strong>
                    <span className="tabular">
                      {formatKRW(c.spent)} <small>/ {formatKRW(c.budget)}</small>
                    </span>
                  </div>
                  <Progress value={Math.min(r, 1) * 100} color={toneFor(r)} />
                  <small className={classNames(styles.left, left < 0 && styles.over)}>
                    {left >= 0 ? `${formatKRW(left)} 남음` : `${formatKRW(-left)} 초과`}
                  </small>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}
