"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import classNames from "classnames";
import { Check } from "lucide-react";
import { BANK_META } from "@/constants/data/account.data";
import { BankAvatar, Field, NeedsBuildBadge, NeedsBuildBanner, PageHeader, ui, useToast } from "@/components/ui";
import { digitsOnly, formatKRW, formatNumber } from "@/lib/format";
import styles from "./newAccount.module.scss";

const BALANCE_FIELDS = [
  { key: "availableBalance", label: "사용 가능 금액", hint: "바로 쓸 수 있는 돈" },
  { key: "savingBalance", label: "적금", hint: "적금에 묶인 돈" },
  { key: "fixedDepositBalance", label: "예금", hint: "예금에 묶인 돈" },
  { key: "investmentBalance", label: "투자", hint: "CMA, 펀드 등" },
] as const;

type BalanceKey = (typeof BALANCE_FIELDS)[number]["key"];

export default function NewAccountPage() {
  const toast = useToast();
  const [bank, setBank] = useState<string>("");
  const [balances, setBalances] = useState<Record<BalanceKey, string>>({
    availableBalance: "",
    savingBalance: "",
    fixedDepositBalance: "",
    investmentBalance: "",
  });

  const total = Object.values(balances).reduce((s, v) => s + Number(v || 0), 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    toast("계좌 추가는 createAccount 클라 연동 후 저장돼요", "info");
  };

  return (
    <>
      <PageHeader title="계좌 추가" description="은행을 고르고 지금 잔액을 입력하세요." />

      <NeedsBuildBanner
        scope="클라"
        description="서버에는 createAccount mutation이 이미 있어요. 이 화면의 입력값을 mutation에 연결하면 바로 쓸 수 있어요. 계좌 별칭은 서버 필드가 없어 서버 작업도 필요해요."
        requirements={["createAccount(input: { bankName, totalBalance, availableBalance, … })", "Account.nickname (서버 신규)"]}
      />

      <form className={styles.form} onSubmit={handleSubmit}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            은행 / 계좌 종류 <span className={styles.required}>*</span>
          </h2>
          <div className={styles.bankGrid} role="radiogroup">
            {Object.entries(BANK_META).map(([key, meta]) => {
              const active = bank === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={classNames(styles.bank, active && styles.bankActive)}
                  onClick={() => setBank(key)}
                >
                  <BankAvatar bankName={key} size={36} />
                  <span>{meta.name}</span>
                  {active && <Check size={15} className={styles.check} />}
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>현재 잔액</h2>
          <div className={styles.balanceGrid}>
            {BALANCE_FIELDS.map((f) => (
              <Field key={f.key} label={f.label} hint={f.hint} htmlFor={f.key}>
                <div className={styles.moneyInput}>
                  <input
                    id={f.key}
                    inputMode="numeric"
                    placeholder="0"
                    className={classNames(ui.control, "tabular")}
                    value={balances[f.key] ? formatNumber(Number(balances[f.key])) : ""}
                    onChange={(e) => setBalances((prev) => ({ ...prev, [f.key]: digitsOnly(e.target.value) }))}
                  />
                  <span>원</span>
                </div>
              </Field>
            ))}
          </div>
          <div className={styles.total}>
            <span>총 잔액</span>
            <strong className="tabular">{formatKRW(total)}</strong>
          </div>
        </section>

        <section className={styles.section}>
          <Field label="계좌 별칭" badge={<NeedsBuildBadge label="서버 필드 필요" />} hint="예: 월급 통장, 생활비 통장">
            <input className={ui.control} placeholder="별칭 (선택)" disabled />
          </Field>
        </section>

        <div className={styles.actions}>
          <Link href="/accounts" className={classNames(ui.btn, ui.btnGhost, ui.btnLg)}>
            취소
          </Link>
          <button type="submit" className={classNames(ui.btn, ui.btnPrimary, ui.btnLg, styles.submit)} disabled={!bank}>
            계좌 추가하기
          </button>
        </div>
      </form>
    </>
  );
}
