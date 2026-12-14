"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";
import classNames from "classnames";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Zap,
  ReceiptText,
  Landmark,
  Target,
  ChevronRight,
} from "lucide-react";
import { GET_AMOUNT_SUMMARY } from "@/graphql/queries/Account";
import { BALANCE_BREAKDOWN } from "@/constants/data/account.data";
import { TransactionCategoryLabels } from "@/constants/enum";
import { useAccounts } from "@/components/Transaction/hooks/useAccounts";
import { useTransactionFeed } from "@/components/Transaction/hooks/useTransactionFeed";
import { useTransactionSummary } from "@/components/Transaction/hooks/useTransactionSummary";
import { TransactionList, TransactionListSkeleton } from "@/components/Transaction/TransactionList";
import {
  BankAvatar,
  CategoryAvatar,
  EmptyState,
  NeedsBuildBadge,
  Panel,
  Progress,
  Skeleton,
} from "@/components/ui";
import { formatKRW, formatNumber } from "@/lib/format";
import { monthRange } from "@/lib/period";
import { TransactionCategory } from "@/model/transaction.model";
import styles from "./home.module.scss";

const QUICK_ACTIONS = [
  { href: "/transaction/create?type=EXPENSE", label: "지출", icon: ArrowUpRight, tone: "expense" },
  { href: "/transaction/create?type=INCOME", label: "수입", icon: ArrowDownLeft, tone: "income" },
  {
    href: "/transaction/create?type=TRANSFER",
    label: "이체",
    icon: ArrowLeftRight,
    tone: "transfer",
  },
  { href: "/transaction/preset/kakaopay-expense", label: "카카오페이", icon: Zap, tone: "accent" },
] as const;

export default function HomePage() {
  const now = new Date();
  const monthLabel = `${now.getMonth() + 1}월`;

  const { data: summaryData, loading: summaryLoading } = useQuery(GET_AMOUNT_SUMMARY, {
    variables: { input: {} },
    fetchPolicy: "cache-and-network",
  });
  const summary = summaryData?.getAmountSummary;

  const { list: accounts, loading: accountsLoading } = useAccounts();
  const { items, loading: feedLoading } = useTransactionFeed({ size: 8 });
  const thisMonth = useMemo(() => monthRange(), []);
  const { summary: monthSummary, loading: monthLoading } = useTransactionSummary(thisMonth);

  const accountNames = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.value, a.label])),
    [accounts],
  );

  const month = useMemo(() => {
    const { income, expense } = monthSummary;
    const categories = monthSummary.categories
      .filter((c) => c.type === "EXPENSE" && c.category)
      .map((c) => ({ category: c.category as string, amount: c.amount }))
      .slice(0, 5);
    return { income, expense, net: income - expense, categories };
  }, [monthSummary]);

  const total = Number(summary?.totalBalance ?? 0);
  const breakdown = BALANCE_BREAKDOWN.map((b) => ({
    ...b,
    value: Number(summary?.[b.key] ?? 0),
  })).filter((b) => b.value > 0);
  const breakdownSum = breakdown.reduce((s, b) => s + b.value, 0) || 1;
  const flowMax = Math.max(month.income, month.expense, 1);

  return (
    <div className={styles.page}>
      <header className={styles.greeting}>
        <div>
          <p className={styles.greetingEyebrow}>
            {now.getFullYear()}년 {monthLabel}
          </p>
          <h1 className={styles.greetingTitle}>내 돈의 흐름</h1>
        </div>
      </header>

      {/* ------------------------------------------------ Top: assets + flow */}
      <div className={styles.topGrid}>
        <section className={styles.hero}>
          <div className={styles.heroHead}>
            <span className={styles.heroLabel}>총 자산</span>
            <Link href="/accounts" className={styles.heroLink}>
              자산 보기 <ChevronRight size={15} />
            </Link>
          </div>
          <div className={classNames(styles.heroAmount, "tabular")}>
            {summaryLoading && !summary ? (
              <Skeleton w={220} h={40} />
            ) : (
              <>
                {formatNumber(total)}
                <span className={styles.heroUnit}>원</span>
              </>
            )}
          </div>

          <div className={styles.stackBar} aria-label="자산 구성">
            {breakdown.map((b) => (
              <span
                key={b.key}
                style={{ width: `${(b.value / breakdownSum) * 100}%`, background: b.color }}
                title={`${b.label} ${formatKRW(b.value)}`}
              />
            ))}
          </div>

          <ul className={styles.legend}>
            {BALANCE_BREAKDOWN.map((b) => {
              const value = Number(summary?.[b.key] ?? 0);
              return (
                <li key={b.key} className={classNames(value === 0 && styles.legendMuted)}>
                  <span className={styles.legendDot} style={{ background: b.color }} />
                  <span className={styles.legendLabel}>{b.label}</span>
                  <span className={classNames(styles.legendValue, "tabular")}>
                    {formatKRW(value)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.flowCard}>
          <div className={styles.flowHead}>
            <span className={styles.heroLabel}>{monthLabel} 흐름</span>
            <span
              className={styles.flowNote}
              title="서버 월간 집계 API가 생기면 정확한 월 합계로 바뀝니다"
            >
              최근 50건 기준
            </span>
          </div>

          <div className={styles.flowNet}>
            <span className={styles.flowNetLabel}>남은 돈</span>
            <span
              className={classNames(
                styles.flowNetValue,
                "tabular",
                month.net < 0 && styles.negative,
              )}
            >
              {monthLoading && !monthSummary.count ? (
                <Skeleton w={140} h={30} />
              ) : (
                `${month.net < 0 ? "-" : "+"}${formatKRW(month.net)}`
              )}
            </span>
          </div>

          <div className={styles.flowRows}>
            <div className={styles.flowRow}>
              <div className={styles.flowRowHead}>
                <span>
                  <ArrowDownLeft size={14} /> 수입
                </span>
                <strong className="tabular">{formatKRW(month.income)}</strong>
              </div>
              <Progress value={(month.income / flowMax) * 100} color="var(--bb-income)" />
            </div>
            <div className={styles.flowRow}>
              <div className={styles.flowRowHead}>
                <span>
                  <ArrowUpRight size={14} /> 지출
                </span>
                <strong className="tabular">{formatKRW(month.expense)}</strong>
              </div>
              <Progress value={(month.expense / flowMax) * 100} color="var(--bb-expense)" />
            </div>
          </div>

          <Link href="/budget" className={styles.budgetTeaser}>
            <Target size={16} />
            <span>예산을 정하면 남은 예산을 보여드려요</span>
            <NeedsBuildBadge />
          </Link>
        </section>
      </div>

      {/* ------------------------------------------------ Quick actions */}
      <nav className={styles.quick} aria-label="빠른 기록">
        {QUICK_ACTIONS.map(({ href, label, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className={classNames(styles.quickItem, styles[`tone_${tone}`])}
          >
            <span className={styles.quickIcon}>
              <Icon size={20} />
            </span>
            <span className={styles.quickLabel}>{label}</span>
          </Link>
        ))}
      </nav>

      {/* ------------------------------------------------ Bottom grid */}
      <div className={styles.bottomGrid}>
        <Panel
          title="최근 거래"
          action={{ label: "전체 보기", href: "/transaction" }}
          className={styles.recent}
        >
          {feedLoading ? (
            <TransactionListSkeleton rows={6} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="아직 기록된 거래가 없어요"
              text="첫 지출이나 수입을 기록해 보세요."
              action={
                <Link href="/transaction/create" className={styles.inlineCta}>
                  거래 기록하기
                </Link>
              }
            />
          ) : (
            <TransactionList items={items.slice(0, 8)} accountNames={accountNames} compact />
          )}
        </Panel>

        <div className={styles.side}>
          <Panel title="계좌" action={{ label: "관리", href: "/accounts" }}>
            {accountsLoading && accounts.length === 0 ? (
              <div className={styles.accountList}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} h={40} />
                ))}
              </div>
            ) : accounts.length === 0 ? (
              <EmptyState
                icon={Landmark}
                title="등록된 계좌가 없어요"
                text="자산 메뉴에서 계좌를 추가하세요."
              />
            ) : (
              <ul className={styles.accountList}>
                {accounts.map((a) => (
                  <li key={a.value} className={styles.accountItem}>
                    <BankAvatar bankName={a.bankName} size={36} />
                    <div className={styles.accountMain}>
                      <span className={styles.accountName}>{a.label}</span>
                      <span className={styles.accountSub}>
                        사용 가능 {formatKRW(a.availableBalance)}
                      </span>
                    </div>
                    <span className={classNames(styles.accountTotal, "tabular")}>
                      {formatKRW(a.totalBalance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`${monthLabel} 지출 TOP 5`} action={{ label: "통계", href: "/stats" }}>
            {month.categories.length === 0 ? (
              <p className={styles.muted}>이번 달 지출 기록이 없어요.</p>
            ) : (
              <ul className={styles.catList}>
                {month.categories.map(({ category, amount }) => (
                  <li key={category} className={styles.catItem}>
                    <CategoryAvatar category={category} size={32} />
                    <div className={styles.catMain}>
                      <div className={styles.catHead}>
                        <span>
                          {TransactionCategoryLabels[category as TransactionCategory] ?? category}
                        </span>
                        <strong className="tabular">{formatKRW(amount)}</strong>
                      </div>
                      <Progress
                        value={(amount / (month.expense || 1)) * 100}
                        color="var(--bb-accent)"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
