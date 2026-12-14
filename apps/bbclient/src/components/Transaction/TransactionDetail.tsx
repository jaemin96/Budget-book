"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";
import classNames from "classnames";
import { ArrowLeft, ArrowRight, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { GET_TRANSACTION } from "@/graphql/queries/Transaction";
import {
  TransactionCategoryLabels,
  TransactionPaymentTypeLabels,
  TransactionTypeLabels,
} from "@/constants/enum";
import { BankAvatar, CategoryAvatar, EmptyState, NeedsBuildBadge, Skeleton, ui, useToast } from "@/components/ui";
import { formatFullDateTime, formatSignedAmount } from "@/lib/format";
import { counterpartyLabel } from "@/lib/transaction";
import { Transaction } from "@/model/transaction.model";
import { useAccounts } from "./hooks/useAccounts";
import styles from "./styles/transactionDetail.module.scss";

interface TransactionDetailProps {
  transactionId: number;
}

export const TransactionDetail = ({ transactionId }: TransactionDetailProps) => {
  const toast = useToast();
  const { list: accounts } = useAccounts();
  const { data, loading, error } = useQuery(GET_TRANSACTION, {
    variables: { input: { id: transactionId } },
    fetchPolicy: "cache-and-network",
  });
  const t: Transaction | undefined = data?.getTransaction?.transaction;

  const accountById = useMemo(() => Object.fromEntries(accounts.map((a) => [a.value, a])), [accounts]);
  const from = t?.fromAccountId ? accountById[t.fromAccountId as number] : undefined;
  const to = t?.toAccountId ? accountById[t.toAccountId as number] : undefined;

  if (loading && !t) {
    return (
      <div className={styles.wrap}>
        <Skeleton h={220} r={20} />
        <Skeleton h={260} r={20} />
      </div>
    );
  }

  if (error || !t) {
    return (
      <div className={styles.wrap}>
        <EmptyState
          icon={ReceiptText}
          title="거래를 찾을 수 없어요"
          text="삭제되었거나 접근할 수 없는 거래예요."
          action={
            <Link href="/transaction" className={classNames(ui.btn, ui.btnSecondary, ui.btnSm)}>
              거래 내역으로
            </Link>
          }
        />
      </div>
    );
  }

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "유형", value: TransactionTypeLabels[t.type] },
    { label: "분류", value: TransactionCategoryLabels[t.category] ?? t.category },
    ...(t.type !== "TRANSFER"
      ? [{ label: "결제 수단", value: t.paymentType ? TransactionPaymentTypeLabels[t.paymentType] : "-" }]
      : []),
    {
      label: counterpartyLabel(t.type, t.paymentType),
      value: t.depositor || "-",
    },
    { label: "거래일", value: formatFullDateTime(t.occurredAt) },
    { label: "기록 시각", value: formatFullDateTime(t.createdAt) },
  ];

  const accountChip = (a?: (typeof accounts)[number]) =>
    a ? (
      <span className={styles.accountChip}>
        <BankAvatar bankName={a.bankName} size={28} />
        {a.label}
      </span>
    ) : (
      <span className={styles.accountChip}>알 수 없는 계좌</span>
    );

  return (
    <div className={styles.wrap}>
      <div className={styles.topNav}>
        <Link href="/transaction" className={styles.back}>
          <ArrowLeft size={18} /> 거래 내역
        </Link>
        <div className={styles.topActions}>
          <button
            type="button"
            className={classNames(ui.btn, ui.btnDanger, ui.btnSm)}
            onClick={() => toast("삭제는 서버(deleteTransaction) 구축 후 사용할 수 있어요", "info")}
          >
            <Trash2 size={14} /> 삭제 <NeedsBuildBadge />
          </button>
          <Link href={`/transaction/${t.id}`} className={classNames(ui.btn, ui.btnPrimary, ui.btnSm)}>
            <Pencil size={14} /> 수정
          </Link>
        </div>
      </div>

      <section
        className={classNames(styles.hero, {
          [styles.heroIncome]: t.type === "INCOME",
          [styles.heroExpense]: t.type === "EXPENSE",
          [styles.heroTransfer]: t.type === "TRANSFER",
        })}
      >
        <CategoryAvatar category={t.category} type={t.type} size={56} />
        <p className={styles.heroTitle}>{t.depositor || TransactionCategoryLabels[t.category]}</p>
        <p className={classNames(styles.heroAmount, "tabular")}>{formatSignedAmount(t.type, t.amount)}</p>
        <p className={styles.heroDate}>{formatFullDateTime(t.occurredAt)}</p>

        <div className={styles.flow}>
          {t.type === "TRANSFER" ? (
            <>
              {accountChip(from)}
              <ArrowRight size={18} className={styles.flowArrow} />
              {accountChip(to)}
            </>
          ) : (
            <>
              <span className={styles.flowLabel}>{t.type === "INCOME" ? "입금 계좌" : "출금 계좌"}</span>
              {accountChip(t.type === "INCOME" ? to : from)}
            </>
          )}
        </div>
      </section>

      <section className={styles.card}>
        <dl className={styles.rows}>
          {rows.map((r) => (
            <div key={r.label} className={styles.row}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>메모</h2>
        <p className={classNames(styles.memo, !t.description && styles.memoEmpty)}>
          {t.description || "남긴 메모가 없어요."}
        </p>
      </section>
    </div>
  );
};

export default TransactionDetail;
