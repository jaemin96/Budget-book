import { ArrowLeftRight, ChartPie, Landmark } from "lucide-react";
import { UserAuthForm } from "./components/UserAuthForm";
import styles from "./authenticationPage.module.scss";

const FEATURES = [
  { icon: Landmark, title: "계좌별 자산 한눈에", text: "사용 가능 · 적금 · 투자 · 결제 예정까지 나눠서" },
  { icon: ArrowLeftRight, title: "돈의 흐름 기록", text: "지출, 수입, 내 계좌 간 이체를 몇 번의 탭으로" },
  { icon: ChartPie, title: "이번 달 흐름 파악", text: "어디에 얼마나 썼는지 분류별로" },
];

export default function AuthenticationPage() {
  return (
    <div className={styles.page}>
      <aside className={styles.brandPanel}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>B</span>
          Budget Book
        </div>

        <div className={styles.pitch}>
          <h1>
            내 돈의 흐름을
            <br />
            <em>한눈에.</em>
          </h1>
          <p>계좌, 거래, 자산을 한곳에서 관리하는 개인 가계부</p>
        </div>

        <ul className={styles.features}>
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className={styles.featureIcon}>
                <Icon size={18} />
              </span>
              <div>
                <strong>{title}</strong>
                <span>{text}</span>
              </div>
            </li>
          ))}
        </ul>

        <p className={styles.copyright}>© {new Date().getFullYear()} Jaemin Kim</p>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.formBox}>
          <div className={styles.mobileBrand}>
            <span className={styles.brandMark}>B</span>
            Budget Book
          </div>
          <h2 className={styles.formTitle}>로그인</h2>
          <p className={styles.formSub}>이메일과 비밀번호로 가계부에 들어가요.</p>
          <UserAuthForm />
        </div>
      </main>
    </div>
  );
}
