import { UserAuthForm } from "./components/UserAuthForm";
import styles from "./authenticationPage.module.scss";

/** 대문자 B만 강조 — Budget Book의 BB */
const B = () => <b className={styles.bb}>B</b>;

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
            <B />uild <B />etter habits,
            <br />
            <B />udget <B />ook.
          </h1>
          <p>작은 기록이 좋은 습관이 돼요.</p>
          <p className={styles.copyright}>© {new Date().getFullYear()} Jaemin Kim</p>
        </div>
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
