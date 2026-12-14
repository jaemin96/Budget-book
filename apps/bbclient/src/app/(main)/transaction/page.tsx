"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import classNames from "classnames";
import { CalendarRange, Plus, ReceiptText, Search, Zap } from "lucide-react";
import { useAccounts } from "@/components/Transaction/hooks/useAccounts";
import { useTransactionFeed } from "@/components/Transaction/hooks/useTransactionFeed";
import { useTransactionSummary } from "@/components/Transaction/hooks/useTransactionSummary";
import { TransactionList, TransactionListSkeleton } from "@/components/Transaction/TransactionList";
import { EmptyState, NeedsBuildBadge, PageHeader, Panel, Segmented, ui } from "@/components/ui";
import { formatKRW, toDateInputValue } from "@/lib/format";
import {
  PERIOD_PRESETS,
  PeriodPreset,
  presetRange,
  rangeFromDates,
  rangeToDateInputs,
} from "@/lib/period";
import { TransactionType } from "@/model/transaction.model";
import styles from "./transactionPage.module.scss";

type Filter = "ALL" | TransactionType;

const FILTERS: { value: Filter; label: string; tone?: "expense" | "income" | "transfer" }[] = [
  { value: "ALL", label: "전체" },
  { value: "EXPENSE", label: "지출", tone: "expense" },
  { value: "INCOME", label: "수입", tone: "income" },
  { value: "TRANSFER", label: "이체", tone: "transfer" },
];

export default function TransactionListPage() {
  const [filter, setFilter] = useState<Filter>("ALL");
  const [preset, setPreset] = useState<PeriodPreset>("THIS_MONTH");
  const [custom, setCustom] = useState(() => rangeToDateInputs(presetRange("THIS_MONTH")));
  const range = useMemo(() => {
    if (preset !== "CUSTOM") return presetRange(preset);
    if (!custom.start || !custom.end) return presetRange("THIS_MONTH");
    return rangeFromDates(custom.start, custom.end);
  }, [preset, custom]);
  const { items, loading, loadingMore, error, totalCount, hasMore, loadMore } = useTransactionFeed({
    type: filter === "ALL" ? undefined : filter,
    size: 20,
    from: range.from,
    to: range.to,
  });
  const { summary } = useTransactionSummary(range);
  const { accounts } = useAccounts();
  const accountNames = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.value, a.label])),
    [accounts],
  );

  const totals =
    filter === "ALL" || filter === "INCOME" || filter === "EXPENSE"
      ? {
          income: filter === "EXPENSE" ? 0 : summary.income,
          expense: filter === "INCOME" ? 0 : summary.expense,
        }
      : { income: 0, expense: 0 };

  const changePreset = (next: PeriodPreset) => {
    if (next === "CUSTOM") setCustom(rangeToDateInputs(range));
    setPreset(next);
  };

  return (
    <>
      <PageHeader
        title="거래 내역"
        description="모든 수입·지출·이체 기록을 날짜별로 확인하세요."
        actions={
          <>
            <Link
              href="/transaction/preset/kakaopay-expense"
              className={classNames(ui.btn, ui.btnGhost, styles.hideSm)}
            >
              <Zap size={16} /> 카카오페이 간편 입력
            </Link>
            <Link
              href="/transaction/create"
              className={classNames(ui.btn, ui.btnPrimary, styles.hideSm)}
            >
              <Plus size={16} /> 거래 기록
            </Link>
          </>
        }
      />

      <div className={styles.toolbar}>
        <Segmented value={filter} onChange={setFilter} options={FILTERS} ariaLabel="거래 유형" />
        <div className={styles.toolbarRight}>
          <div className={styles.fakeInput} title="검색 API 구축 후 사용할 수 있어요">
            <Search size={16} />
            <span>거래처·메모 검색</span>
            <NeedsBuildBadge />
          </div>
          <label className={styles.period}>
            <CalendarRange size={16} />
            <select
              value={preset}
              onChange={(e) => changePreset(e.target.value as PeriodPreset)}
              aria-label="기간"
            >
              {PERIOD_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          {preset === "CUSTOM" && (
            <div className={styles.customRange}>
              <input
                type="date"
                className={ui.control}
                value={custom.start}
                max={custom.end || toDateInputValue()}
                onChange={(e) =>
                  setCustom((c) => ({
                    start: e.target.value,
                    end: c.end && c.end < e.target.value ? e.target.value : c.end,
                  }))
                }
                aria-label="시작일"
              />
              <span>~</span>
              <input
                type="date"
                className={ui.control}
                value={custom.end}
                min={custom.start}
                max={toDateInputValue()}
                onChange={(e) =>
                  setCustom((c) => ({
                    start: c.start && c.start > e.target.value ? e.target.value : c.start,
                    end: e.target.value,
                  }))
                }
                aria-label="종료일"
              />
            </div>
          )}
        </div>
      </div>

      <div className={styles.summary}>
        <div className={styles.summaryItem}>
          <span>거래</span>
          <strong className="tabular">
            {items.length}
            <small> / {totalCount}건</small>
          </strong>
        </div>
        <div className={styles.summaryItem}>
          <span>수입</span>
          <strong className={classNames("tabular", styles.income)}>
            {totals.income > 0 ? "+" : ""}
            {formatKRW(totals.income)}
          </strong>
        </div>
        <div className={styles.summaryItem}>
          <span>지출</span>
          <strong className={classNames("tabular", styles.expense)}>
            {totals.expense > 0 ? "-" : ""}
            {formatKRW(totals.expense)}
          </strong>
        </div>
      </div>

      <Panel>
        {loading ? (
          <TransactionListSkeleton rows={8} />
        ) : error ? (
          <EmptyState
            icon={ReceiptText}
            title="거래 내역을 불러오지 못했어요"
            text="잠시 후 다시 시도해 주세요."
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={
              preset === "ALL" && filter === "ALL"
                ? "아직 기록된 거래가 없어요"
                : "이 기간에 해당하는 거래가 없어요"
            }
            action={
              <Link
                href="/transaction/create"
                className={classNames(ui.btn, ui.btnPrimary, ui.btnSm)}
              >
                거래 기록하기
              </Link>
            }
          />
        ) : (
          <>
            <TransactionList items={items} accountNames={accountNames} />
            {hasMore && (
              <button
                type="button"
                className={classNames(ui.btn, ui.btnSecondary, ui.btnBlock, styles.more)}
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "불러오는 중…" : "더 보기"}
              </button>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
