"use client";

import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";
import classNames from "classnames";
import { CheckCircle2, AlertCircle, Hammer } from "lucide-react";
import styles from "./ui.module.scss";

type ToastTone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const show = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++seq.current;
    setItems((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 2800);
  }, []);

  const Icon = { success: CheckCircle2, error: AlertCircle, info: Hammer };

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.toastStack} aria-live="polite">
        {items.map((t) => {
          const I = Icon[t.tone];
          return (
            <div
              key={t.id}
              className={classNames(styles.toast, {
                [styles.toastSuccess]: t.tone === "success",
                [styles.toastError]: t.tone === "error",
                [styles.toastInfo]: t.tone === "info",
              })}
            >
              <I size={18} />
              {t.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

/** const toast = useToast(); toast("저장했어요"); toast("준비 중인 기능이에요", "info"); */
export const useToast = () => useContext(ToastContext);
