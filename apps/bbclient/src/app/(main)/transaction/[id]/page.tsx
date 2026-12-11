import { Suspense } from "react";
import TransactionForm from "@/components/Transaction/TransactionForm";
import { PageHeader } from "@/components/ui";

interface UpdateTransactionPageProps {
  params: Promise<{ id: string }>;
}

export default async function UpdateTransactionPage({ params }: UpdateTransactionPageProps) {
  const { id } = await params;
  return (
    <>
      <PageHeader title="거래 수정" description="금액·계좌·분류를 고친 뒤 저장하세요." />
      <Suspense>
        <TransactionForm mode="edit" transactionId={id} />
      </Suspense>
    </>
  );
}
