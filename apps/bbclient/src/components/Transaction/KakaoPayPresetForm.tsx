"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import classNames from "classnames";
import { useRouter } from "next/navigation";
import { useMutation } from "@apollo/client";
import { AlertCircle, ArrowRight, Info, Zap } from "lucide-react";
import { getNonKakaoPayAccounts, findKakaoPayAccountId } from "@/constants/data/account.data";
import { CATEGORY_OPTIONS } from "@/constants/data";
import { CREATE_TRANSACTION } from "@/graphql/mutations/Transaction";
import { useForm } from "../Form/hooks/useForm";
import { Field, ui } from "@/components/ui";
import { fromDateTimeInputs, toDateInputValue, toTimeInputValue } from "@/lib/format";
import styles from "./styles/kakaoPayForm.module.scss";
import { useAccounts } from "./hooks/useAccounts";

type TransactionStep = "idle" | "transferring" | "recording-expense" | "success" | "error";

const KakaoPayPresetForm: React.FC = () => {
  const { formRef, getValues } = useForm<any>();
  const router = useRouter();
  const { accounts } = useAccounts();
  const [transactionState, setTransactionState] = useState<{
    step: TransactionStep;
    error: string | null;
  }>({
    step: "idle",
    error: null,
  });

  const [createMutation, { loading }] = useMutation(CREATE_TRANSACTION);
  const [occurredDate, setOccurredDate] = useState("");
  const [occurredTime, setOccurredTime] = useState("");

  useEffect(() => {
    setOccurredDate(toDateInputValue());
    setOccurredTime(toTimeInputValue());
  }, []);

  // 동적으로 카카오페이 계좌 ID 찾기
  const kakaoPayAccountId = useMemo(() => findKakaoPayAccountId(accounts), [accounts]);

  // 카카오페이 제외한 계좌 목록
  const nonKakaoPayAccounts = useMemo(() => getNonKakaoPayAccounts(accounts), [accounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const values = getValues();

    // Validation
    if (!values.expenseAmount || values.expenseAmount <= 0) {
      setTransactionState({
        step: "error",
        error: "지출 금액을 올바르게 입력해주세요.",
      });
      return;
    }

    if (!values.rechargeAmount || values.rechargeAmount <= 0) {
      setTransactionState({
        step: "error",
        error: "충전 금액을 올바르게 입력해주세요.",
      });
      return;
    }

    if (!values.fromAccountId) {
      setTransactionState({
        step: "error",
        error: "충전 계좌를 선택해주세요.",
      });
      return;
    }

    if (!values.depositor || values.depositor.trim() === "") {
      setTransactionState({
        step: "error",
        error: "거래처 이름을 입력해주세요.",
      });
      return;
    }

    if (!values.category) {
      setTransactionState({
        step: "error",
        error: "지출 분류를 선택해주세요.",
      });
      return;
    }

    if (!occurredDate || !occurredTime) {
      setTransactionState({ step: "error", error: "결제 일시를 선택해주세요." });
      return;
    }

    const occurredAt = fromDateTimeInputs(occurredDate, occurredTime);
    if (occurredAt.getTime() > Date.now() + 60_000) {
      setTransactionState({ step: "error", error: "지금 이후 시각은 선택할 수 없어요." });
      return;
    }

    if (!kakaoPayAccountId) {
      setTransactionState({
        step: "error",
        error: "카카오페이 계좌를 찾을 수 없습니다.",
      });
      return;
    }

    try {
      // Step 1: 충전 거래 생성 (TRANSFER)
      setTransactionState({ step: "transferring", error: null });

      const transferResult = await createMutation({
        variables: {
          input: {
            type: "TRANSFER",
            amount: Number(values.rechargeAmount),
            fromAccountId: Number(values.fromAccountId),
            toAccountId: kakaoPayAccountId,
            category: "RECHARGE",
            depositor: "카카오페이",
            description: `카카오페이 자동충전 - ${values.depositor} (지출: ${Number(values.expenseAmount).toLocaleString()}원)`,
            paymentType: "KAKAO_PAY",
            occurredAt: occurredAt.toISOString(),
          },
        },
      });

      if (!transferResult.data?.createTransaction?.id) {
        throw new Error("충전 거래 생성 실패");
      }

      // Step 2: 지출 거래 생성 (EXPENSE)
      setTransactionState({ step: "recording-expense", error: null });

      const expenseResult = await createMutation({
        variables: {
          input: {
            type: "EXPENSE",
            amount: Number(values.expenseAmount),
            accountId: kakaoPayAccountId,
            depositor: values.depositor,
            category: values.category,
            description:
              values.description || `자동충전: ${Number(values.rechargeAmount).toLocaleString()}원`,
            paymentType: "KAKAO_PAY",
            occurredAt: occurredAt.toISOString(),
          },
        },
      });

      if (!expenseResult.data?.createTransaction?.id) {
        throw new Error("지출 거래 생성 실패");
      }

      // 성공
      setTransactionState({ step: "success", error: null });
      formRef?.current?.reset();
      router.push("/transaction");
    } catch (err) {
      console.error({ err });
      const errorMessage =
        transactionState.step === "transferring"
          ? "충전 처리 중 오류가 발생했습니다."
          : "충전은 완료되었으나 지출 기록에 실패했습니다. 수동으로 지출 내역을 추가해주세요.";

      setTransactionState({
        step: "error",
        error: errorMessage,
      });
    }
  };

  const getLoadingMessage = () => {
    if (transactionState.step === "transferring") {
      return "1/2 충전 중...";
    }
    if (transactionState.step === "recording-expense") {
      return "2/2 지출 기록 중...";
    }
    return null;
  };

  // 지출 관련 카테고리만 필터링 (충전, 급여, 저축 등 제외)
  const expenseCategories = CATEGORY_OPTIONS.filter(
    (option) =>
      !["RECHARGE", "SALARY", "SAVINGS", "EMERGENCY_FUND", "INVESTMENT", "LOAN_REPAYMENT"].includes(
        option.value,
      ),
  );

  const busy =
    loading || transactionState.step === "transferring" || transactionState.step === "recording-expense";

  return (
    <div className={styles.wrap}>
      <section className={styles.explain}>
        <div className={styles.explainIcon}>
          <Zap size={20} />
        </div>
        <div>
          <p className={styles.explainTitle}>자동충전 결제를 한 번에 기록해요</p>
          <ol className={styles.steps}>
            <li>
              <span>1</span> 충전 계좌 <ArrowRight size={12} /> 카카오페이 <b>이체</b>
            </li>
            <li>
              <span>2</span> 카카오페이에서 <b>지출</b>
            </li>
          </ol>
        </div>
      </section>

      {transactionState.error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={18} />
          <div>
            <p>{transactionState.error}</p>
            {transactionState.step === "error" && transactionState.error.includes("충전은 완료") && (
              <Link href="/transaction/create">지출 내역 직접 추가하기</Link>
            )}
          </div>
        </div>
      )}

      {!kakaoPayAccountId && accounts.length > 0 && (
        <div className={styles.notice}>
          <Info size={16} /> 카카오페이 계좌가 없어요. 자산 메뉴에서 카카오페이 계좌를 먼저 추가해 주세요.
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.amountRow}>
          <Field label="실제 결제 금액" required htmlFor="expenseAmount">
            <input id="expenseAmount" name="expenseAmount" type="number" min={0} inputMode="numeric" placeholder="52000" className={ui.control} />
          </Field>
          <Field label="자동충전된 금액" required htmlFor="rechargeAmount">
            <input id="rechargeAmount" name="rechargeAmount" type="number" min={0} inputMode="numeric" placeholder="10000" className={ui.control} />
          </Field>
        </div>

        <Field label="충전 계좌" required htmlFor="fromAccountId" hint="카카오페이에 돈을 채운 계좌예요.">
          <select id="fromAccountId" name="fromAccountId" defaultValue="" className={ui.control}>
            <option value="">선택하세요</option>
            {nonKakaoPayAccounts.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <div className={styles.amountRow}>
          <Field label="사용처" required htmlFor="depositor">
            <input id="depositor" name="depositor" type="text" placeholder="예: 스타벅스" className={ui.control} />
          </Field>
          <Field label="지출 분류" required htmlFor="category">
            <select id="category" name="category" defaultValue="" className={ui.control}>
              <option value="">선택하세요</option>
              {expenseCategories.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="결제 일시" required htmlFor="occurredDate">
          <div className={styles.dateTimeRow}>
            <input
              id="occurredDate"
              type="date"
              value={occurredDate}
              max={toDateInputValue()}
              onChange={(e) => setOccurredDate(e.target.value)}
              className={ui.control}
            />
            <input
              type="time"
              aria-label="결제 시각"
              value={occurredTime}
              onChange={(e) => setOccurredTime(e.target.value)}
              className={ui.control}
            />
          </div>
        </Field>

        <Field label="메모" htmlFor="description">
          <textarea id="description" name="description" placeholder="예: 아메리카노" className={ui.control} />
        </Field>

        <div className={styles.actions}>
          <Link href="/transaction" className={classNames(ui.btn, ui.btnGhost, ui.btnLg)}>
            취소
          </Link>
          <button type="submit" className={classNames(ui.btn, ui.btnPrimary, ui.btnLg, styles.submit)} disabled={busy}>
            {busy ? getLoadingMessage() ?? "저장 중…" : "충전 + 지출 기록하기"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default KakaoPayPresetForm;
