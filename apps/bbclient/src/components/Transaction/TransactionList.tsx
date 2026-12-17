"use client";

import { useMemo } from "react";
import Link from "next/link";
import classNames from "classnames";
import { ArrowRight } from "lucide-react";
import { CategoryAvatar, Skeleton } from "@/components/ui";
import { TransactionCategoryLabels, TransactionPaymentTypeLabels } from "@/constants/enum";
import { Transaction } from "@/model/transaction.model";
import { dateKey, formatDateHeading, formatKRW, formatSignedAmount, formatTime } from "@/lib/format";
import styles from "./styles/transactionList.module.scss";

interface TransactionListProps {
  items: Transaction[];
  /** 계좌 ID → 이름 */
  accountNames?: Record<number, string>;
  /** 날짜별 그룹 헤더 표시 */
  grouped?: boolean;
  compact?: boolean;
}

const titleOf = (t: Transaction) =>
  t.depositor?.trim() || t.description?.trim() || TransactionCategoryLabels[t.category] || "거래";

export const TransactionRow = ({
  t,
  accountNames = {},
  compact,
}: {
  t: Transaction;
  accountNames?: Record<number, string>;
  compact?: boolean;
}) => {
  const from = t.fromAccountId ? accountNames[t.fromAccountId as number] : undefined;
  const to = t.toAccountId ? accountNames[t.toAccountId as number] : undefined;

  const meta = [
    TransactionCategoryLabels[t.category],
    t.type !== "TRANSFER" && t.paymentType ? TransactionPaymentTypeLabels[t.paymentType] : null,
  ].filter(Boolean);

  return (
    <Link href={`/transaction/detail/${t.id}`} className={classNames(styles.row, compact && styles.rowCompact)}>
      <CategoryAvatar category={t.category} type={t.type} size={compact ? 38 : 42} />
      <div className={styles.rowMain}>
        <span className={styles.rowTitle}>{titleOf(t)}</span>
        <span className={styles.rowMeta}>
          {t.type === "TRANSFER" && (from || to) ? (
            <span className={styles.flow}>
              {from ?? "?"} <ArrowRight size={11} /> {to ?? "?"}
            </span>
          ) : (
            <>
              {meta.join(" · ")}
              {(from || to) && (
                <span className={styles.rowAccount}>
                  {" "}
                  · {t.type === "EXPENSE" && to && from ? `${to} · ${from}` : (from ?? to)}
                </span>
              )}
            </>
          )}
        </span>
      </div>
      <div className={styles.rowRight}>
        <span
          className={classNames(styles.amount, "tabular", {
            [styles.amountIncome]: t.type === "INCOME",
            [styles.amountExpense]: t.type === "EXPENSE",
            [styles.amountTransfer]: t.type === "TRANSFER",
          })}
        >
          {formatSignedAmount(t.type, t.amount)}
        </span>
        <span className={styles.rowTime}>{formatTime(t.occurredAt)}</span>
      </div>
    </Link>
  );
};

export const TransactionList = ({ items, accountNames, grouped = true, compact }: TransactionListProps) => {
  const groups = useMemo(() => {
    if (!grouped) return [{ key: "all", label: "", items, net: 0 }];
    const map = new Map<string, { key: string; label: string; items: Transaction[]; net: number }>();
    items.forEach((t) => {
      const key = dateKey(t.occurredAt);
      if (!map.has(key)) map.set(key, { key, label: formatDateHeading(t.occurredAt), items: [], net: 0 });
      const g = map.get(key)!;
      g.items.push(t);
      if (t.type === "INCOME") g.net += t.amount;
      if (t.type === "EXPENSE") g.net -= t.amount;
    });
    return [...map.values()];
  }, [items, grouped]);

  return (
    <div className={styles.list}>
      {groups.map((g) => (
        <div key={g.key} className={styles.group}>
          {grouped && (
            <div className={styles.groupHeader}>
              <span>{g.label}</span>
              {g.net !== 0 && (
                <span className={classNames("tabular", g.net > 0 ? styles.netPositive : styles.netNegative)}>
                  {g.net > 0 ? "+" : "-"}
                  {formatKRW(g.net)}
                </span>
              )}
            </div>
          )}
          <div className={styles.groupItems}>
            {g.items.map((t) => (
              <TransactionRow key={t.id} t={t} accountNames={accountNames} compact={compact} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export const TransactionListSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div className={styles.groupItems}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className={styles.row} style={{ pointerEvents: "none" }}>
        <Skeleton w={42} h={42} r={13} />
        <div className={styles.rowMain} style={{ gap: 6 }}>
          <Skeleton w="45%" h={14} />
          <Skeleton w="30%" h={12} />
        </div>
        <Skeleton w={72} h={16} />
      </div>
    ))}
  </div>
);

export default TransactionList;
