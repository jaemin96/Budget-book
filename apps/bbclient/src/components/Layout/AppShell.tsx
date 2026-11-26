"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import classNames from "classnames";
import {
  LayoutDashboard,
  ReceiptText,
  Landmark,
  ChartPie,
  Target,
  Settings,
  Plus,
  LogOut,
  LucideIcon,
} from "lucide-react";
import { NeedsBuildBadge, useToast } from "@/components/ui";
import styles from "./styles/appShell.module.scss";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** 화면만 있는 기능 (서버 + 클라 구축 필요) */
  needsBuild?: boolean;
}

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "홈", icon: LayoutDashboard },
  { href: "/transaction", label: "거래 내역", icon: ReceiptText },
  { href: "/accounts", label: "자산", icon: Landmark },
];

const INSIGHT_NAV: NavItem[] = [
  { href: "/stats", label: "통계", icon: ChartPie, needsBuild: true },
  { href: "/budget", label: "예산", icon: Target, needsBuild: true },
];

const MOBILE_TABS: NavItem[] = [
  { href: "/", label: "홈", icon: LayoutDashboard },
  { href: "/transaction", label: "내역", icon: ReceiptText },
  { href: "/stats", label: "통계", icon: ChartPie },
  { href: "/accounts", label: "자산", icon: Landmark },
];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** 모바일 상단바에 표시할 현재 화면 이름 */
const titleFor = (pathname: string) => {
  if (pathname === "/") return "Budget Book";
  if (pathname.startsWith("/transaction/create")) return "거래 기록";
  if (pathname.startsWith("/transaction/preset")) return "간편 입력";
  if (pathname.startsWith("/transaction/detail")) return "거래 상세";
  if (/^\/transaction\/\d+/.test(pathname)) return "거래 수정";
  if (pathname.startsWith("/transaction")) return "거래 내역";
  if (pathname.startsWith("/accounts/new")) return "계좌 추가";
  if (pathname.startsWith("/accounts")) return "자산";
  if (pathname.startsWith("/stats")) return "통계";
  if (pathname.startsWith("/budget")) return "예산";
  if (pathname.startsWith("/settings")) return "설정";
  return "Budget Book";
};

export const AppShell = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname() ?? "/";
  const toast = useToast();

  const handleLogout = () => toast("로그아웃은 서버(logout mutation) 구축 후 사용할 수 있어요", "info");

  const renderNav = (items: NavItem[]) =>
    items.map(({ href, label, icon: Icon, needsBuild }) => (
      <Link
        key={href}
        href={href}
        className={classNames(styles.navItem, isActive(pathname, href) && styles.navItemActive)}
        aria-current={isActive(pathname, href) ? "page" : undefined}
      >
        <Icon size={19} />
        <span className={styles.navLabel}>{label}</span>
        {needsBuild && <NeedsBuildBadge />}
      </Link>
    ));

  return (
    <div className={styles.shell}>
      {/* ------------------------------------------------ Desktop sidebar */}
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>B</span>
          <span className={styles.brandName}>Budget Book</span>
        </Link>

        <Link href="/transaction/create" className={styles.ctaButton}>
          <Plus size={18} strokeWidth={2.5} />
          거래 기록하기
        </Link>

        <nav className={styles.nav} aria-label="주요 메뉴">
          <div className={styles.navGroup}>{renderNav(MAIN_NAV)}</div>
          <p className={styles.navGroupLabel}>분석</p>
          <div className={styles.navGroup}>{renderNav(INSIGHT_NAV)}</div>
        </nav>

        <div className={styles.sidebarFooter}>
          {renderNav([{ href: "/settings", label: "설정", icon: Settings }])}
          <button type="button" className={styles.navItem} onClick={handleLogout}>
            <LogOut size={19} />
            <span className={styles.navLabel}>로그아웃</span>
            <NeedsBuildBadge />
          </button>
        </div>
      </aside>

      {/* ------------------------------------------------ Mobile top bar */}
      <header className={styles.topbar}>
        <span className={styles.topbarTitle}>{titleFor(pathname)}</span>
        <Link href="/settings" className={styles.topbarAction} aria-label="설정">
          <Settings size={20} />
        </Link>
      </header>

      <main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>

      {/* ------------------------------------------------ Mobile tab bar */}
      <nav className={styles.tabbar} aria-label="하단 메뉴">
        {MOBILE_TABS.slice(0, 2).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={classNames(styles.tab, isActive(pathname, href) && styles.tabActive)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </Link>
        ))}
        <Link href="/transaction/create" className={styles.fab} aria-label="거래 기록하기">
          <Plus size={26} strokeWidth={2.6} />
        </Link>
        {MOBILE_TABS.slice(2).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={classNames(styles.tab, isActive(pathname, href) && styles.tabActive)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
};

export default AppShell;
