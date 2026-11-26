import KakaoPayPresetForm from "@/components/Transaction/KakaoPayPresetForm";
import { PageHeader } from "@/components/ui";

export default function KakaoPayExpensePresetPage() {
  return (
    <>
      <PageHeader title="카카오페이 간편 입력" description="자동충전으로 결제한 내역을 충전과 지출로 나눠 기록해요." />
      <KakaoPayPresetForm />
    </>
  );
}
