"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import classNames from "classnames";
import { ArrowLeft, ArrowRight, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { GET_TRANSACTION } from "@/graphql/queries/Transaction";
import { DELETE_TRANSACTION } from "@/graphql/mutations/Transaction";
import {
  TransactionCategoryLabels,
  TransactionPaymentTypeLabels,
  TransactionTypeLabels,
} from "@/constants/enum";
import { BankAvatar, CategoryAvatar, EmptyState, Skeleton, ui, useToast } from "@/components/ui";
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
  const router = useRouter();
  const [deleteMutation, { loading: deleting }] = useMutation(DELETE_TRANSACTION);
  const { list: accounts } = useAccounts();
  const { data, loading, error } = useQuery(GET_TRANSACTION, {
    variables: { input: { id: transactionId } },
    fetchPolicy: "cache-and-network",
  });
  const t: Transaction | undefined = data?.getTransaction?.transaction;

  const accountById = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.value, a])),
    [accounts],
  );
  const from = t?.fromAccountId ? accountById[t.fromAccountId as number] : undefined;
  const to = t?.toAccountId ? accountById[t.toAccountId as number] : undefined;

  const handleDelete = async () => {
    if (!t || !window.confirm("이 거래를 삭제할까요? 연결된 계좌 잔액도 함께 되돌려요.")) return;
    try {
      await deleteMutation({
        variables: { input: { id: t.id } },
        refetchQueries: [
          "GetTransactionList",
          "GetTransactionSummary",
          "GetAmountSummary",
          "GetAccountList",
        ],
      });
      toast("거래를 삭제했어요");
      router.push("/transaction");
    } catch {
      toast("삭제하지 못했어요. 잠시 후 다시 시도해 주세요.", "error");
    }
  };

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
      ? [
          {
            label: "결제 수단",
            value: t.paymentType ? TransactionPaymentTypeLabels[t.paymentType] : "-",
          },
        ]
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
            onClick={handleDelete}
            disabled={deleting}
          >
            <Trash2 size={14} /> {deleting ? "삭제 중…" : "삭제"}
          </button>
          <Link
            href={`/transaction/${t.id}`}
            className={classNames(ui.btn, ui.btnPrimary, ui.btnSm)}
          >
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
        <p className={classNames(styles.heroAmount, "tabular")}>
          {formatSignedAmount(t.type, t.amount)}
        </p>
        <p className={styles.heroDate}>{formatFullDateTime(t.occurredAt)}</p>

        <div className={styles.flow}>
          {t.type === "EXPENSE" && to ? (
            <>
              <span className={styles.flowLabel}>{t.category === "CREDIT_CARD_PAYMENT" ? "대금 낸 계좌" : "카드"}</span>
              {accountChip(t.category === "CREDIT_CARD_PAYMENT" ? from : to)}
              <span className={styles.flowLabel}>{t.category === "CREDIT_CARD_PAYMENT" ? "카드" : "대금 계좌"}</span>
              {accountChip(t.category === "CREDIT_CARD_PAYMENT" ? to : from)}
            </>
          ) : t.type === "TRANSFER" ? (
            <>
              {accountChip(from)}
              <ArrowRight size={18} className={styles.flowArrow} />
              {accountChip(to)}
            </>
          ) : (
            <>
              <span className={styles.flowLabel}>
                {t.type === "INCOME" ? "입금 계좌" : "출금 계좌"}
              </span>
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
