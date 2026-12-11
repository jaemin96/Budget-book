import { notFound } from "next/navigation";
import { TransactionDetail } from "@/components/Transaction/TransactionDetail";

interface TransactionDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TransactionDetailPage({ params }: TransactionDetailPageProps) {
  const { id } = await params;
  if (!id || Number.isNaN(Number(id))) return notFound();
  return <TransactionDetail transactionId={Number(id)} />;
}
