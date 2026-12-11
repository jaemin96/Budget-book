"use client";

import Link from "next/link";
import classNames from "classnames";
import { ChevronRight, Download, KeyRound, Landmark, LogOut, Moon, Tags, Target, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NeedsBuildBadge, NeedsBuildBanner, PageHeader, Panel, ui, useToast } from "@/components/ui";
import styles from "./settings.module.scss";

interface Row {
  icon: LucideIcon;
  label: string;
  desc?: string;
  href?: string;
  badge?: string;
  danger?: boolean;
}

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "자산 관리",
    rows: [
      { icon: Landmark, label: "계좌 관리", desc: "계좌 추가·잔액 확인", href: "/accounts" },
      { icon: Target, label: "예산", desc: "월 예산과 카테고리 예산", href: "/budget" },
      { icon: Tags, label: "카테고리 편집", desc: "나만의 분류 추가·숨기기", badge: "서버 + 클라" },
    ],
  },
  {
    title: "데이터",
    rows: [{ icon: Download, label: "내보내기 (CSV)", desc: "기간별 거래 내역 다운로드", badge: "서버 + 클라" }],
  },
  {
    title: "앱",
    rows: [{ icon: Moon, label: "화면 테마", desc: "지금은 다크 모드만 지원해요", badge: "클라" }],
  },
  {
    title: "계정",
    rows: [
      { icon: KeyRound, label: "비밀번호 변경", badge: "서버 + 클라" },
      { icon: LogOut, label: "로그아웃", badge: "서버 + 클라", danger: true },
    ],
  },
];

export default function SettingsPage() {
  const toast = useToast();

  return (
    <>
      <PageHeader title="설정" description="계정과 앱 설정을 관리하세요." />

      <NeedsBuildBanner
        description="프로필, 비밀번호 변경, 로그아웃, 내보내기는 아직 화면만 있어요."
        requirements={[
          "me query (토큰 기준 내 정보)",
          "logout mutation (쿠키 삭제)",
          "changePassword mutation",
          "거래 내보내기 (CSV)",
        ]}
      />

      <section className={styles.profile}>
        <span className={styles.avatar}>
          <UserRound size={26} />
        </span>
        <div className={styles.profileBody}>
          <strong>
            내 계정 <NeedsBuildBadge label="me 쿼리 필요" />
          </strong>
          <span>로그인한 사용자 정보가 여기 표시돼요</span>
        </div>
      </section>

      <div className={styles.sections}>
        {SECTIONS.map((section) => (
          <Panel key={section.title} title={section.title}>
            <ul className={styles.rows}>
              {section.rows.map((row) => {
                const Icon = row.icon;
                const inner = (
                  <>
                    <span className={classNames(styles.rowIcon, row.danger && styles.danger)}>
                      <Icon size={18} />
                    </span>
                    <span className={styles.rowText}>
                      <strong className={classNames(row.danger && styles.dangerText)}>{row.label}</strong>
                      {row.desc && <small>{row.desc}</small>}
                    </span>
                    {row.badge && <NeedsBuildBadge label={row.badge} />}
                    <ChevronRight size={16} className={styles.chevron} />
                  </>
                );
                return (
                  <li key={row.label}>
                    {row.href ? (
                      <Link href={row.href} className={styles.row}>
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={styles.row}
                        onClick={() => toast(`${row.label}은(는) ${row.badge} 구축 후 사용할 수 있어요`, "info")}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>

      <p className={classNames(styles.version, ui.badge)}>Budget Book · dev</p>
    </>
  );
}
