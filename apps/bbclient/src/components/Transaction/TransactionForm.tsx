"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import classNames from "classnames";
import { AlertCircle, ArrowDown, Check } from "lucide-react";
import { CREATE_TRANSACTION, UPDATE_TRANSACTION } from "@/graphql/mutations/Transaction";
import { GET_TRANSACTION } from "@/graphql/queries/Transaction";
import { getCategoriesByType, getPaymentsByAccount } from "@/constants/data";
import { isCardAccount } from "@/constants/data/account.data";
import { categoryIcons } from "@/constants/icons/transaction.icons";
import { TRANSACTION_PRESETS, TransactionPreset } from "@/constants/presets/transaction.presets";
import { BankAvatar, Field, Segmented, Skeleton, ui, useToast } from "@/components/ui";
import { digitsOnly, formatKRW, formatNumber, fromDateTimeInputs, toDateInputValue, toTimeInputValue } from "@/lib/format";
import { counterpartyLabel, counterpartyPlaceholder } from "@/lib/transaction";
import { TransactionCategory, TransactionType } from "@/model/transaction.model";
import { FormMode } from "@/common/types";
import { AccountSummary, useAccounts } from "./hooks/useAccounts";
import styles from "./styles/transactionForm.module.scss";

export interface TransactionFormProps {
  mode: FormMode;
  transactionId?: string;
}

const TYPE_OPTIONS = [
  { value: "EXPENSE" as const, label: "지출", tone: "expense" as const },
  { value: "INCOME" as const, label: "수입", tone: "income" as const },
  { value: "TRANSFER" as const, label: "이체", tone: "transfer" as const },
];

const AMOUNT_STEPS = [10_000, 50_000, 100_000, 1_000_000];

/** 서버 영문 에러를 사용자 문구로 */
const toFriendlyError = (message?: string) => {
  if (!message) return "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
  if (message.includes("different fromAccountId and toAccountId")) return "보내는 계좌와 받는 계좌가 같아요.";
  if (message.includes("requires both fromAccountId and toAccountId")) return "보내는 계좌와 받는 계좌를 모두 골라 주세요.";
  if (message.includes("requires toAccountId or accountId") || message.includes("requires fromAccountId or accountId"))
    return "계좌를 선택해 주세요.";
  if (message.includes("INCOME cannot use CREDIT_CARD")) return "수입은 신용카드로 기록할 수 없어요.";
  if (message.includes("CREDIT_CARD_PAYMENT cannot use CREDIT_CARD")) return "카드대금은 신용카드로 낼 수 없어요. 계좌이체로 골라 주세요.";
  if (message.includes("not found")) return "선택한 계좌나 거래를 찾을 수 없어요.";
  return message;
};

type Errors = Partial<Record<"amount" | "account" | "from" | "to" | "category" | "payment" | "date", string>>;

const AccountPicker = ({
  accounts,
  value,
  onChange,
  disabledId,
  invalid,
}: {
  accounts: AccountSummary[];
  value: number | null;
  onChange: (id: number) => void;
  disabledId?: number | null;
  invalid?: boolean;
}) => (
  <div className={classNames(styles.accountGrid, invalid && styles.invalidGroup)} role="radiogroup">
    {accounts.map((a) => {
      const selected = a.value === value;
      const disabled = a.value === disabledId;
      return (
        <button
          key={a.value}
          type="button"
          role="radio"
          aria-checked={selected}
          disabled={disabled}
          className={classNames(styles.accountCard, selected && styles.accountCardActive)}
          onClick={() => onChange(a.value)}
        >
          <BankAvatar bankName={a.bankName} size={34} />
          <span className={styles.accountCardText}>
            <span className={styles.accountCardName}>{a.label}</span>
            <span className={classNames(styles.accountCardBalance, "tabular")}>
              {formatKRW(a.availableBalance)}
            </span>
          </span>
          {selected && <Check size={16} className={styles.accountCheck} />}
        </button>
      );
    })}
  </div>
);

const TransactionForm = ({ mode, transactionId }: TransactionFormProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { list: allAccounts, loading: accountsLoading } = useAccounts();
  const accounts = useMemo(() => allAccounts.filter((a) => !isCardAccount(a.bankName)), [allAccounts]);
  const cardAccounts = useMemo(() => allAccounts.filter((a) => isCardAccount(a.bankName)), [allAccounts]);

  const initialType = (searchParams?.get("type") as TransactionType) || "EXPENSE";
  const [type, setType] = useState<TransactionType>(
    ["EXPENSE", "INCOME", "TRANSFER"].includes(initialType) ? initialType : "EXPENSE",
  );
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [fromAccountId, setFromAccountId] = useState<number | null>(null);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [cardAccountId, setCardAccountId] = useState<number | null>(null);
  const [category, setCategory] = useState<string>("");
  const [paymentType, setPaymentType] = useState<string>("");
  const [depositor, setDepositor] = useState("");
  const [description, setDescription] = useState("");
  const [occurredDate, setOccurredDate] = useState("");
  const [occurredTime, setOccurredTime] = useState("");
  const [originalOccurredAt, setOriginalOccurredAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createMutation, { loading: creating }] = useMutation(CREATE_TRANSACTION);
  const [updateMutation, { loading: updating }] = useMutation(UPDATE_TRANSACTION);
  const saving = creating || updating;

  /* ------------------------------------------------ 수정 모드: 기존 값 채우기 */
  const { data, loading: loadingExisting } = useQuery(GET_TRANSACTION, {
    skip: mode !== "edit" || !transactionId,
    variables: { input: { id: Number(transactionId) } },
    fetchPolicy: "network-only",
  });

  useEffect(() => {
    if (mode !== "create") return;
    setOccurredDate(toDateInputValue());
    setOccurredTime(toTimeInputValue());
  }, [mode]);

  useEffect(() => {
    const t = data?.getTransaction?.transaction;
    if (!t) return;
    setType(t.type);
    setAmount(String(t.amount ?? ""));
    setCategory(t.category ?? "");
    setPaymentType(t.paymentType ?? "");
    setDepositor(t.depositor ?? "");
    setDescription(t.description ?? "");
    if (t.occurredAt) {
      setOccurredDate(toDateInputValue(t.occurredAt));
      setOccurredTime(toTimeInputValue(t.occurredAt));
      setOriginalOccurredAt(String(t.occurredAt));
    }
    if (t.type === "TRANSFER") {
      setFromAccountId(t.fromAccountId ?? null);
      setToAccountId(t.toAccountId ?? null);
    } else {
      setAccountId((t.type === "INCOME" ? t.toAccountId : t.fromAccountId) ?? null);
      if (t.type === "EXPENSE") setCardAccountId(t.toAccountId ?? null);
    }
  }, [data]);

  /* ------------------------------------------------ 파생 값 */
  const selectedAccount = accounts.find((a) => a.value === accountId);
  const isCreditCardUse = type === "EXPENSE" && paymentType === "CREDIT_CARD";
  const isCardPayment = type === "EXPENSE" && category === "CREDIT_CARD_PAYMENT";
  const showCard = isCreditCardUse || isCardPayment;
  const categories = useMemo(() => getCategoriesByType(type), [type]);
  const payments = useMemo(
    () =>
      getPaymentsByAccount(selectedAccount?.bankName).filter(
        (p) => p.value !== "CREDIT_CARD" || (type !== "INCOME" && category !== "CREDIT_CARD_PAYMENT"),
      ),
    [selectedAccount?.bankName, type, category],
  );
  const amountNumber = Number(amount || 0);
  const presets = TRANSACTION_PRESETS;

  // 유형이 바뀌면 그 유형에 없는 분류는 비움
  useEffect(() => {
    if (category && !categories.some((c) => c.value === category)) setCategory("");
    if (type === "TRANSFER" && !paymentType) setPaymentType("BANK_TRANSFER");
    if (type === "INCOME" && paymentType === "CREDIT_CARD") setPaymentType("");
  }, [type]);

  useEffect(() => {
    if (category === "CREDIT_CARD_PAYMENT" && paymentType === "CREDIT_CARD") setPaymentType("BANK_TRANSFER");
  }, [category]);

  // 계좌에 맞는 기본 결제수단
  useEffect(() => {
    if (!selectedAccount || type === "TRANSFER") return;
    if (paymentType && payments.some((p) => p.value === paymentType)) return;
    if (selectedAccount.bankName === "kakaoPay") setPaymentType("KAKAO_PAY");
    else if (selectedAccount.bankName === "cash") setPaymentType("CASH");
    else setPaymentType("");
  }, [selectedAccount?.bankName]);

  const clearError = (key: keyof Errors) => setErrors((prev) => ({ ...prev, [key]: undefined }));

  const applyPreset = (p: TransactionPreset) => {
    setType(p.type);
    setCategory(p.category);
    setPaymentType(p.paymentType ?? (p.type === "TRANSFER" ? "BANK_TRANSFER" : ""));
    setDepositor(p.depositor ?? "");
    setDescription(p.description ?? "");
    if (p.amount) setAmount(String(p.amount));
    setErrors({});
    setSubmitError(null);
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!amountNumber || amountNumber <= 0) next.amount = "금액을 입력해 주세요.";
    if (type === "TRANSFER") {
      if (!fromAccountId) next.from = "보내는 계좌를 골라 주세요.";
      if (!toAccountId) next.to = "받는 계좌를 골라 주세요.";
      if (fromAccountId && fromAccountId === toAccountId) next.to = "보내는 계좌와 다른 계좌를 골라 주세요.";
    } else {
      if (!accountId) next.account = "계좌를 골라 주세요.";
      if (!paymentType) next.payment = "결제 수단을 골라 주세요.";
    }
    if (!category) next.category = "분류를 골라 주세요.";
    if (!occurredDate || !occurredTime) next.date = "거래 일시를 골라 주세요.";
    else if (fromDateTimeInputs(occurredDate, occurredTime).getTime() > Date.now() + 60_000)
      next.date = "지금 이후 시각은 고를 수 없어요.";
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    const base: Record<string, unknown> = {
      type,
      amount: amountNumber,
      category,
      paymentType: paymentType || undefined,
      depositor: depositor.trim(),
      description: description.trim(),
      occurredAt:
        originalOccurredAt &&
        toDateInputValue(originalOccurredAt) === occurredDate &&
        toTimeInputValue(originalOccurredAt) === occurredTime
          ? originalOccurredAt
          : fromDateTimeInputs(occurredDate, occurredTime).toISOString(),
    };

    if (type === "TRANSFER") {
      const from = accounts.find((a) => a.value === fromAccountId);
      const to = accounts.find((a) => a.value === toAccountId);
      base.fromAccountId = fromAccountId;
      base.toAccountId = toAccountId;
      if (!base.depositor && from && to) base.depositor = `${from.label} → ${to.label}`;
    } else {
      base.accountId = accountId;
      if (type === "EXPENSE") base.toAccountId = showCard ? cardAccountId : null;
    }

    try {
      const refetchQueries = ["GetTransactionList", "GetTransactionSummary", "GetAmountSummary", "GetAccountList"];
      if (mode === "create") {
        await createMutation({ variables: { input: base }, refetchQueries });
        toast("거래를 기록했어요");
        router.push("/transaction");
      } else {
        await updateMutation({ variables: { input: { ...base, id: Number(transactionId) } }, refetchQueries });
        toast("거래를 수정했어요");
        router.push(`/transaction/detail/${transactionId}`);
      }
    } catch (err) {
      setSubmitError(toFriendlyError((err as Error)?.message));
    }
  };

  const tone = type === "INCOME" ? styles.toneIncome : type === "TRANSFER" ? styles.toneTransfer : styles.toneExpense;

  if (mode === "edit" && loadingExisting) {
    return (
      <div className={styles.form}>
        <Skeleton h={120} r={20} />
        <Skeleton h={220} r={20} />
      </div>
    );
  }

  return (
    <form className={classNames(styles.form, tone)} onSubmit={handleSubmit} noValidate>
      {/* ------------------------------------------------ 빠른 입력 */}
      {mode === "create" && (
        <div className={styles.presets} aria-label="빠른 입력">
          {presets.map((p) => (
            <button key={p.id} type="button" className={styles.preset} onClick={() => applyPreset(p)}>
              <span aria-hidden>{p.emoji}</span>
              {p.name}
            </button>
          ))}
        </div>
      )}

      {/* ------------------------------------------------ 금액 카드 */}
      <section className={styles.amountCard}>
        <Segmented
          value={type}
          onChange={(v) => {
            setType(v);
            setErrors({});
          }}
          options={TYPE_OPTIONS}
          block
          ariaLabel="거래 유형"
        />

        <label className={styles.amountLabel} htmlFor="amount">
          {type === "INCOME" ? "받은 금액" : type === "TRANSFER" ? "옮길 금액" : "쓴 금액"}
        </label>
        <div className={classNames(styles.amountInputWrap, errors.amount && styles.amountInvalid)}>
          <input
            id="amount"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            className={classNames(styles.amountInput, "tabular")}
            value={amount ? formatNumber(Number(amount)) : ""}
            onChange={(e) => {
              setAmount(digitsOnly(e.target.value).slice(0, 13));
              clearError("amount");
            }}
          />
          <span className={styles.amountUnit}>원</span>
        </div>
        {errors.amount && <p className={styles.amountError}>{errors.amount}</p>}

        <div className={styles.amountSteps}>
          {AMOUNT_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              className={ui.chip}
              onClick={() => {
                setAmount(String(amountNumber + step));
                clearError("amount");
              }}
            >
              +{step >= 1_000_000 ? `${step / 1_000_000}00만` : `${step / 10_000}만`}
            </button>
          ))}
          {amount && (
            <button type="button" className={ui.chip} onClick={() => setAmount("")}>
              지우기
            </button>
          )}
        </div>
      </section>

      {/* ------------------------------------------------ 계좌 */}
      <section className={styles.section}>
        {accountsLoading && accounts.length === 0 ? (
          <Skeleton h={64} r={14} />
        ) : accounts.length === 0 ? (
          <p className={styles.noAccount}>
            등록된 계좌가 없어요. <a href="/accounts/new">계좌를 먼저 추가</a>해 주세요.
          </p>
        ) : type === "TRANSFER" ? (
          <div className={styles.transfer}>
            <Field label="보내는 계좌" required error={errors.from}>
              <AccountPicker
                accounts={accounts}
                value={fromAccountId}
                invalid={!!errors.from}
                onChange={(id) => {
                  setFromAccountId(id);
                  if (id === toAccountId) setToAccountId(null);
                  clearError("from");
                }}
              />
            </Field>
            <div className={styles.transferArrow} aria-hidden>
              <ArrowDown size={18} />
            </div>
            <Field label="받는 계좌" required error={errors.to}>
              <AccountPicker
                accounts={accounts}
                value={toAccountId}
                disabledId={fromAccountId}
                invalid={!!errors.to}
                onChange={(id) => {
                  setToAccountId(id);
                  clearError("to");
                }}
              />
            </Field>
          </div>
        ) : (
          <Field
            label={
              type === "INCOME"
                ? "받은 계좌"
                : isCreditCardUse
                  ? "대금 나갈 계좌"
                  : isCardPayment
                    ? "대금 낸 계좌"
                    : "쓴 계좌"
            }
            required
            error={errors.account}
            hint={isCreditCardUse ? "카드 대금이 빠져나갈 계좌예요. 결제일 전까지는 결제 예정 금액으로 잡혀요." : undefined}
          >
            <AccountPicker
              accounts={accounts}
              value={accountId}
              invalid={!!errors.account}
              onChange={(id) => {
                setAccountId(id);
                clearError("account");
              }}
            />
          </Field>
        )}
      </section>

      {/* ------------------------------------------------ 분류 */}
      <section className={styles.section}>
        <Field label="분류" required error={errors.category}>
          <div className={classNames(styles.categoryGrid, errors.category && styles.invalidGroup)}>
            {categories.map((c) => {
              const Icon = categoryIcons[c.value as TransactionCategory];
              const active = c.value === category;
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={active}
                  className={classNames(styles.categoryItem, active && styles.categoryItemActive)}
                  onClick={() => {
                    setCategory(c.value);
                    clearError("category");
                  }}
                >
                  <span className={styles.categoryIcon}>{Icon && <Icon size={18} />}</span>
                  {c.label}
                </button>
              );
            })}
          </div>
        </Field>
      </section>

      {/* ------------------------------------------------ 상세 */}
      <section className={classNames(styles.section, styles.detailGrid)}>
        {type !== "TRANSFER" && (
          <Field label="결제 수단" required error={errors.payment} htmlFor="paymentType">
            <select
              id="paymentType"
              className={classNames(ui.control, errors.payment && ui.controlInvalid)}
              value={paymentType}
              onChange={(e) => {
                setPaymentType(e.target.value);
                clearError("payment");
              }}
            >
              <option value="" disabled>
                선택하세요
              </option>
              {payments.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
        )}

        {showCard && (
          <Field
            label="카드"
            htmlFor="cardAccountId"
            hint={cardAccounts.length === 0 ? "카드를 계좌로 추가하면 어떤 카드인지 함께 기록할 수 있어요." : undefined}
          >
            <select
              id="cardAccountId"
              className={ui.control}
              value={cardAccountId ?? ""}
              onChange={(e) => setCardAccountId(e.target.value ? Number(e.target.value) : null)}
              disabled={cardAccounts.length === 0}
            >
              <option value="">선택 안 함</option>
              {cardAccounts.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="거래 일시" required error={errors.date} htmlFor="occurredDate">
          <div className={styles.dateTimeRow}>
            <input
              id="occurredDate"
              type="date"
              className={ui.control}
              value={occurredDate}
              max={toDateInputValue()}
              onChange={(e) => {
                setOccurredDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
            />
            <input
              type="time"
              aria-label="거래 시각"
              className={ui.control}
              value={occurredTime}
              onChange={(e) => {
                setOccurredTime(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
            />
          </div>
        </Field>

        <Field
          label={counterpartyLabel(type, paymentType)}
          htmlFor="depositor"
          hint={type === "TRANSFER" ? "비워두면 '보내는 계좌 → 받는 계좌'로 저장돼요." : undefined}
        >
          <input
            id="depositor"
            className={ui.control}
            placeholder={counterpartyPlaceholder(type, paymentType)}
            value={depositor}
            maxLength={50}
            onChange={(e) => setDepositor(e.target.value)}
          />
        </Field>

        <Field label="메모" htmlFor="description">
          <textarea
            id="description"
            className={ui.control}
            placeholder="기억해 둘 내용을 적어 주세요"
            value={description}
            maxLength={200}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </section>

      {/* ------------------------------------------------ 제출 */}
      {submitError && (
        <div className={styles.submitError} role="alert">
          <AlertCircle size={18} />
          {submitError}
        </div>
      )}

      <div className={styles.actions}>
        <button type="button" className={classNames(ui.btn, ui.btnGhost, ui.btnLg)} onClick={() => router.back()}>
          취소
        </button>
        <button type="submit" className={classNames(ui.btn, ui.btnPrimary, ui.btnLg, styles.submit)} disabled={saving}>
          {saving
            ? "저장 중…"
            : amountNumber > 0
              ? `${formatKRW(amountNumber)} ${mode === "create" ? "기록하기" : "수정하기"}`
              : mode === "create"
                ? "기록하기"
                : "수정하기"}
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
