import { TransactionPaymentType, TransactionType } from "@/model/transaction.model";

/** 거래 상대(depositor) 칸 이름: 유형·결제수단에 따라 */
export const counterpartyLabel = (type: TransactionType, paymentType?: TransactionPaymentType | string | null) => {
  if (type === "INCOME") return "보낸 사람 / 출처";
  if (type === "TRANSFER") return "이체 이름";
  return paymentType === "BANK_TRANSFER" ? "받는 사람" : "사용처";
};

export const counterpartyPlaceholder = (type: TransactionType, paymentType?: TransactionPaymentType | string | null) => {
  if (type === "INCOME") return "예: 회사, 친구";
  if (type === "TRANSFER") return "예: 적금 납입";
  return paymentType === "BANK_TRANSFER" ? "예: 집주인, 홍길동" : "예: 스타벅스";
};
