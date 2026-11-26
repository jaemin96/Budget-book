"use client";

import Link from "next/link";
import classNames from "classnames";
import { Landmark, MoreHorizontal, Plus } from "lucide-react";
import { useAccounts } from "@/components/Transaction/hooks/useAccounts";
import {
  BankAvatar,
  EmptyState,
  NeedsBuildBadge,
  NeedsBuildBanner,
  PageHeader,
  Panel,
  Skeleton,
  ui,
  useToast,
} from "@/components/ui";
import { BALANCE_BREAKDOWN } from "@/constants/data/account.data";
import { formatKRW, formatNumber } from "@/lib/format";
import styles from "./accounts.module.scss";

export default function AccountsPage() {
  const toast = useToast();
  const { list, loading } = useAccounts();

  const total = list.reduce((s, a) => s + a.totalBalance, 0);
  const sums = BALANCE_BREAKDOWN.map((b) => ({
    ...b,
    value: list.reduce((s, a) => s + Number(a[b.key as keyof typeof a] ?? 0), 0),
  }));

  return (
    <>
      <PageHeader
        title="자산"
        description="계좌별 잔액과 자산 구성을 확인하세요."
        actions={
          <Link href="/accounts/new" className={classNames(ui.btn, ui.btnPrimary)}>
            <Plus size={16} /> 계좌 추가
          </Link>
        }
      />

      <NeedsBuildBanner
        scope="클라"
        title="계좌 조회는 연동, 추가·수정·삭제는 화면만 있어요"
        description="계좌 목록과 잔액은 실제 데이터예요. 계좌 추가는 서버에 createAccount가 있어 클라 연동만 하면 되고, 수정·삭제는 서버 작업도 필요해요."
        requirements={["createAccount (서버 있음 · 클라 연동)", "updateAccount (서버 있음 · 클라 연동)", "deleteAccount (서버 신규)"]}
      />

      <section className={styles.summary}>
        <div className={styles.summaryTotal}>
          <span>총 자산</span>
          <strong className="tabular">
            {loading && list.length === 0 ? <Skeleton w={180} h={34} /> : formatKRW(total)}
          </strong>
          <small>{list.length}개 계좌</small>
        </div>
        <ul className={styles.summaryParts}>
          {sums.map((s) => (
            <li key={s.key}>
              <span className={styles.dot} style={{ background: s.color }} />
              <span className={styles.partLabel}>{s.label}</span>
              <span className={classNames(styles.partValue, "tabular")}>{formatKRW(s.value)}</span>
            </li>
          ))}
        </ul>
      </section>

      <Panel title="계좌 목록" sub="계좌를 누르면 잔액 구성을 볼 수 있어요">
        {loading && list.length === 0 ? (
          <div className={styles.grid}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} h={180} r={16} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="등록된 계좌가 없어요"
            text="계좌를 추가해야 거래를 기록할 수 있어요."
            action={
              <Link href="/accounts/new" className={classNames(ui.btn, ui.btnPrimary, ui.btnSm)}>
                첫 계좌 추가하기
              </Link>
            }
          />
        ) : (
          <div className={styles.grid}>
            {list.map((a) => {
              const parts = BALANCE_BREAKDOWN.map((b) => ({ ...b, value: Number(a[b.key as keyof typeof a] ?? 0) }));
              const partSum = parts.reduce((s, p) => s + p.value, 0) || 1;
              return (
                <article key={a.value} className={styles.card}>
                  <header className={styles.cardHead}>
                    <BankAvatar bankName={a.bankName} size={40} />
                    <div className={styles.cardName}>
                      <strong>{a.label}</strong>
                      <span>{a.bankName}</span>
                    </div>
                    <button
                      type="button"
                      className={ui.iconBtn}
                      aria-label={`${a.label} 계좌 관리`}
                      onClick={() => toast("계좌 수정·삭제는 서버 + 클라 구축 후 사용할 수 있어요", "info")}
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  </header>

                  <p className={classNames(styles.cardTotal, "tabular")}>
                    {formatNumber(a.totalBalance)}
                    <small>원</small>
                  </p>

                  <div className={styles.bar}>
                    {parts
                      .filter((p) => p.value > 0)
                      .map((p) => (
                        <span key={p.key} style={{ width: `${(p.value / partSum) * 100}%`, background: p.color }} />
                      ))}
                  </div>

                  <dl className={styles.parts}>
                    {parts
                      .filter((p) => p.value > 0)
                      .map((p) => (
                        <div key={p.key}>
                          <dt>
                            <span className={styles.dot} style={{ background: p.color }} />
                            {p.label}
                          </dt>
                          <dd className="tabular">{formatKRW(p.value)}</dd>
                        </div>
                      ))}
                  </dl>
                </article>
              );
            })}

            <Link href="/accounts/new" className={styles.addCard}>
              <Plus size={22} />
              계좌 추가
              <NeedsBuildBadge label="클라 연동 필요" />
            </Link>
          </div>
        )}
      </Panel>
    </>
  );
}
