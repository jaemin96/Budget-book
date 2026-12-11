"use client";

import { ReactNode, CSSProperties } from "react";
import Link from "next/link";
import classNames from "classnames";
import { ChevronRight, Hammer, LucideIcon } from "lucide-react";
import { categoryIcons } from "@/constants/icons/transaction.icons";
import { getBankMeta } from "@/constants/data/account.data";
import { TransactionCategory, TransactionType } from "@/model/transaction.model";
import styles from "./ui.module.scss";

export { styles as ui };
export { ToastProvider, useToast } from "./Toast";

/* ---------------------------------------------------------------- PageHeader */
interface PageHeaderProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export const PageHeader = ({ title, eyebrow, description, actions }: PageHeaderProps) => (
  <header className={styles.pageHeader}>
    <div className={styles.pageTitleBlock}>
      {eyebrow && <span className={styles.pageEyebrow}>{eyebrow}</span>}
      <h1 className={styles.pageTitle}>{title}</h1>
      {description && <p className={styles.pageDescription}>{description}</p>}
    </div>
    {actions && <div className={styles.pageActions}>{actions}</div>}
  </header>
);

/* --------------------------------------------------------------------- Panel */
interface PanelProps {
  title?: ReactNode;
  sub?: ReactNode;
  action?: { label: string; href: string };
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export const Panel = ({ title, sub, action, extra, children, className, style }: PanelProps) => (
  <section className={classNames(styles.panel, className)} style={style}>
    {(title || action || extra) && (
      <div className={styles.panelHeader}>
        <div>
          {title && <h2 className={styles.panelTitle}>{title}</h2>}
          {sub && <p className={styles.panelSub}>{sub}</p>}
        </div>
        {extra}
        {action && (
          <Link href={action.href} className={styles.panelAction}>
            {action.label}
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
    )}
    {children}
  </section>
);

/* ---------------------------------------------------------------- Segmented */
type SegmentTone = "default" | "expense" | "income" | "transfer";

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; tone?: SegmentTone }[];
  block?: boolean;
  ariaLabel?: string;
}

const toneClass: Record<SegmentTone, string> = {
  default: styles.segmentActive,
  expense: styles.segmentActiveExpense,
  income: styles.segmentActiveIncome,
  transfer: styles.segmentActiveTransfer,
};

export function Segmented<T extends string>({ value, onChange, options, block, ariaLabel }: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={classNames(styles.segmented, block && styles.segmentedBlock)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={classNames(styles.segment, active && toneClass[opt.tone ?? "default"])}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------- Needs-build markers */
export const NeedsBuildBadge = ({ label = "준비 중" }: { label?: string }) => (
  <span className={styles.badge} title="서버 + 클라이언트 구축이 필요한 기능입니다">
    <Hammer size={11} />
    {label}
  </span>
);

interface NeedsBuildBannerProps {
  title?: string;
  /** 어느 쪽 작업이 필요한지 */
  scope?: "서버 + 클라" | "클라" | "서버";
  description: ReactNode;
  /** 필요한 API / 모델 목록 */
  requirements?: string[];
}

export const NeedsBuildBanner = ({
  title = "화면만 구현된 기능입니다",
  scope = "서버 + 클라",
  description,
  requirements,
}: NeedsBuildBannerProps) => (
  <div className={styles.banner} role="note">
    <div className={styles.bannerIcon}>
      <Hammer size={18} />
    </div>
    <div className={styles.bannerBody}>
      <p className={styles.bannerTitle}>
        {title} · <span className={styles.bannerScope}>{scope} 구축 필요</span>
      </p>
      <p className={styles.bannerText}>{description}</p>
      {requirements && requirements.length > 0 && (
        <ul className={styles.bannerList}>
          {requirements.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  </div>
);

/* --------------------------------------------------------------- EmptyState */
export const EmptyState = ({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  action?: ReactNode;
}) => (
  <div className={styles.empty}>
    <div className={styles.emptyIcon}>
      <Icon size={22} />
    </div>
    <p className={styles.emptyTitle}>{title}</p>
    {text && <p className={styles.emptyText}>{text}</p>}
    {action}
  </div>
);

/* ------------------------------------------------------------------ Avatars */
const typeTone: Record<TransactionType, { bg: string; fg: string }> = {
  EXPENSE: { bg: "var(--bb-surface-3)", fg: "var(--bb-text)" },
  INCOME: { bg: "var(--bb-income-soft)", fg: "var(--bb-income)" },
  TRANSFER: { bg: "var(--bb-transfer-soft)", fg: "var(--bb-transfer)" },
};

export const CategoryAvatar = ({
  category,
  type = "EXPENSE",
  size = 40,
}: {
  category?: TransactionCategory | string;
  type?: TransactionType;
  size?: number;
}) => {
  const Icon = categoryIcons[(category as TransactionCategory) ?? "ETC"] ?? categoryIcons.ETC;
  const tone = typeTone[type] ?? typeTone.EXPENSE;
  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, background: tone.bg, color: tone.fg, borderRadius: size * 0.32 }}
    >
      <Icon size={Math.round(size * 0.45)} />
    </span>
  );
};

export const BankAvatar = ({ bankName, size = 40 }: { bankName?: string; size?: number }) => {
  const meta = getBankMeta(bankName);
  return (
    <span
      className={styles.avatar}
      style={{
        width: size,
        height: size,
        background: `${meta.color}22`,
        color: meta.color,
        border: `1px solid ${meta.color}44`,
        fontSize: size * 0.28,
        borderRadius: size * 0.32,
      }}
      aria-hidden
    >
      {meta.short}
    </span>
  );
};

/* ----------------------------------------------------------------- Progress */
export const Progress = ({ value, color = "var(--bb-accent)" }: { value: number; color?: string }) => (
  <div className={styles.progress} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div className={styles.progressBar} style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
  </div>
);

/* ----------------------------------------------------------------- Skeleton */
export const Skeleton = ({ w = "100%", h = 16, r = 8, style }: { w?: number | string; h?: number | string; r?: number; style?: CSSProperties }) => (
  <span className={styles.skeleton} style={{ display: "block", width: w, height: h, borderRadius: r, ...style }} />
);

/* -------------------------------------------------------------------- Field */
export const Field = ({
  label,
  required,
  hint,
  error,
  badge,
  children,
  htmlFor,
}: {
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: string | null;
  badge?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) => (
  <div className={styles.field}>
    <label className={styles.fieldLabel} htmlFor={htmlFor}>
      {label}
      {required && <span className={styles.required}>*</span>}
      {badge}
    </label>
    {children}
    {error ? <p className={styles.fieldError}>{error}</p> : hint ? <p className={styles.fieldHint}>{hint}</p> : null}
  </div>
);
