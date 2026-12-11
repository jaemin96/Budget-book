import { Suspense } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import TransactionForm from "@/components/Transaction/TransactionForm";
import { PageHeader } from "@/components/ui";
import ui from "@/components/ui/ui.module.scss";

export default function CreateTransactionPage() {
  return (
    <>
      <PageHeader
        title="거래 기록"
        description="얼마를, 어느 계좌에서, 어디에 썼는지 남겨두세요."
        actions={
          <Link href="/transaction/preset/kakaopay-expense" className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}>
            <Zap size={14} /> 카카오페이 간편 입력
          </Link>
        }
      />
      <Suspense>
        <TransactionForm mode="create" />
      </Suspense>
    </>
  );
}
