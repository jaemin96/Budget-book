"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import classNames from "classnames";
import { CalendarRange, Plus, ReceiptText, Search, Zap } from "lucide-react";
import { useAccounts } from "@/components/Transaction/hooks/useAccounts";
import { useTransactionFeed } from "@/components/Transaction/hooks/useTransactionFeed";
import { TransactionList, TransactionListSkeleton } from "@/components/Transaction/TransactionList";
import { EmptyState, NeedsBuildBadge, PageHeader, Panel, Segmented, ui } from "@/components/ui";
import { formatKRW } from "@/lib/format";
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
  const { items, loading, loadingMore, error, totalCount, hasMore, loadMore } = useTransactionFeed({
    type: filter === "ALL" ? undefined : filter,
    size: 20,
  });
  const { accounts } = useAccounts();
  const accountNames = useMemo(() => Object.fromEntries(accounts.map((a) => [a.value, a.label])), [accounts]);

  const totals = useMemo(
    () => ({
      income: items.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0),
      expense: items.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0),
    }),
    [items],
  );

  return (
    <>
      <PageHeader
        title="거래 내역"
        description="모든 수입·지출·이체 기록을 날짜별로 확인하세요."
        actions={
          <>
            <Link href="/transaction/preset/kakaopay-expense" className={classNames(ui.btn, ui.btnGhost, styles.hideSm)}>
              <Zap size={16} /> 카카오페이 간편 입력
            </Link>
            <Link href="/transaction/create" className={classNames(ui.btn, ui.btnPrimary, styles.hideSm)}>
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
          <div className={styles.fakeInput} title="기간 필터 API 구축 후 사용할 수 있어요">
            <CalendarRange size={16} />
            <span>기간</span>
            <NeedsBuildBadge />
          </div>
        </div>
      </div>

      <div className={styles.summary}>
        <div className={styles.summaryItem}>
          <span>불러온 거래</span>
          <strong className="tabular">
            {items.length}
            <small> / {totalCount}건</small>
          </strong>
        </div>
        <div className={styles.summaryItem}>
          <span>수입</span>
          <strong className={classNames("tabular", styles.income)}>{totals.income > 0 ? "+" : ""}{formatKRW(totals.income)}</strong>
        </div>
        <div className={styles.summaryItem}>
          <span>지출</span>
          <strong className={classNames("tabular", styles.expense)}>{totals.expense > 0 ? "-" : ""}{formatKRW(totals.expense)}</strong>
        </div>
      </div>

      <Panel>
        {loading ? (
          <TransactionListSkeleton rows={8} />
        ) : error ? (
          <EmptyState icon={ReceiptText} title="거래 내역을 불러오지 못했어요" text="잠시 후 다시 시도해 주세요." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={filter === "ALL" ? "아직 기록된 거래가 없어요" : "이 유형의 거래가 없어요"}
            action={
              <Link href="/transaction/create" className={classNames(ui.btn, ui.btnPrimary, ui.btnSm)}>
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
