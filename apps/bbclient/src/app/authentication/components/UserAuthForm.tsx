"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@apollo/client";
import classNames from "classnames";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { LOGIN } from "@/graphql/mutations/Auth";
import { Field, NeedsBuildBadge, ui, useToast } from "@/components/ui";
import styles from "./userAuthForm.module.scss";

export function UserAuthForm() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loginMutation, { loading }] = useMutation(LOGIN);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 모두 입력해 주세요.");
      return;
    }

    try {
      const result = await loginMutation({
        variables: { email: email.trim(), password },
        context: { fetchOptions: { credentials: "include" } },
      });

      if (result?.data?.login?.result) {
        router.replace("/");
      }
    } catch (err) {
      const tooMany = (err as { graphQLErrors?: { extensions?: { code?: string } }[] })?.graphQLErrors?.some(
        (e) => e.extensions?.code === "TOO_MANY_REQUESTS",
      );
      setError(
        tooMany
          ? "로그인 시도가 너무 많아요. 1분 뒤에 다시 시도해 주세요."
          : "이메일 또는 비밀번호가 올바르지 않아요.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      <Field label="이메일" htmlFor="email">
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          className={classNames(ui.control, error && ui.controlInvalid)}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
        />
      </Field>

      <Field label="비밀번호" htmlFor="password">
        <div className={styles.passwordWrap}>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="비밀번호"
            className={classNames(ui.control, error && ui.controlInvalid)}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
          />
          <button
            type="button"
            className={styles.eye}
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </Field>

      {error && (
        <p className={styles.error} role="alert">
          <AlertCircle size={16} />
          {error}
        </p>
      )}

      <button type="submit" className={classNames(ui.btn, ui.btnPrimary, ui.btnLg, ui.btnBlock)} disabled={loading}>
        {loading ? "로그인 중…" : "로그인"}
      </button>

      <div className={styles.links}>
        <button type="button" onClick={() => toast("비밀번호 재설정은 서버 구축 후 사용할 수 있어요", "info")}>
          비밀번호 찾기 <NeedsBuildBadge />
        </button>
        <button type="button" onClick={() => toast("회원가입 화면은 서버 권한 정리 후 열 예정이에요", "info")}>
          회원가입 <NeedsBuildBadge />
        </button>
      </div>
    </form>
  );
}
