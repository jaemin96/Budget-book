/**
 * @deprecated 하드코딩된 계좌 목록입니다. useAccounts 훅을 사용하세요.
 */
export const ACCOUNTS = [
  { value: 1, label: "농협은행(NH)" },
  { value: 2, label: "기업은행(IBK)" },
  { value: 3, label: "우리은행(WON)" },
  { value: 4, label: "카카오뱅크(kakaoBank)" },
  { value: 5, label: "새마을금고(MG)" },
  { value: 6, label: "토스뱅크(TOSS)" },
  { value: 7, label: "나무증권(NAMU)" },
  { value: 8, label: "카카오페이(kakaoPay)" },
  { value: 9, label: "현금(cash)" },
];

/** 계좌 잔액 구성 필드. 서버 DTO 설명 기준: fixedDeposit = 예금, investment = 투자 */
export const ACCOUNT_FIELDS = [
  { value: "savingBalance", label: "적금" },
  { value: "fixedDepositBalance", label: "예금" },
  { value: "investmentBalance", label: "투자" },
];

/** 은행 표시 정보 (bankName 키 → 이름, 약칭, 브랜드 색) */
export const BANK_META: Record<string, { name: string; short: string; color: string }> = {
  NH: { name: "농협은행", short: "NH", color: "#00a85a" },
  IBK: { name: "기업은행", short: "IBK", color: "#2a6ebb" },
  WON: { name: "우리은행", short: "우리", color: "#0067ac" },
  kakaoBank: { name: "카카오뱅크", short: "kakao", color: "#ffcd00" },
  kBank: { name: "케이뱅크", short: "K", color: "#3c2cff" },
  MG: { name: "새마을금고", short: "MG", color: "#1e64b4" },
  TOSS: { name: "토스뱅크", short: "toss", color: "#3182f6" },
  NAMU: { name: "나무증권", short: "NAMU", color: "#4fb748" },
  kakaoPay: { name: "카카오페이", short: "pay", color: "#ffeb00" },
  cash: { name: "현금", short: "₩", color: "#8e959c" },
  samsungCard: { name: "삼성카드", short: "삼성", color: "#1428a0" },
  nhCard: { name: "농협카드", short: "농협", color: "#00a85a" },
};

/** 신용카드로 관리하는 계좌 (잔액 없이 어떤 카드인지 기록용) */
export const CARD_BANK_NAMES = ["samsungCard", "nhCard"];

export const isCardAccount = (bankName?: string) =>
  !!bankName && (CARD_BANK_NAMES.includes(bankName) || /card$/i.test(bankName));

export const getBankMeta = (bankName?: string) =>
  (bankName && BANK_META[bankName]) || {
    name: bankName ?? "알 수 없는 계좌",
    short: (bankName ?? "?").slice(0, 3),
    color: "#8e959c",
  };

/** 자산 구성 (총 자산 막대/범례에 사용) */
export const BALANCE_BREAKDOWN = [
  { key: "availableBalance", label: "사용 가능", color: "var(--bb-accent)" },
  { key: "savingBalance", label: "적금", color: "var(--bb-income)" },
  { key: "fixedDepositBalance", label: "예금", color: "var(--bb-transfer)" },
  { key: "investmentBalance", label: "투자", color: "#c792ea" },
  { key: "holdBalance", label: "결제 예정", color: "var(--bb-hold)" },
] as const;

/**
 * 계좌 목록에서 카카오페이 계좌 ID를 찾습니다
 */
export const findKakaoPayAccountId = (
  accounts: Array<{ value: number; label: string; bankName: string }>
): number | null => {
  const kakaoPayAccount = accounts.find((acc) => acc.bankName === "kakaoPay");
  return kakaoPayAccount ? kakaoPayAccount.value : null;
};

/**
 * 카카오페이 계좌를 제외한 계좌 목록을 반환합니다
 */
export const getNonKakaoPayAccounts = (
  accounts: Array<{ value: number; label: string; bankName: string }>
) => {
  return accounts.filter((account) => account.bankName !== "kakaoPay" && !isCardAccount(account.bankName));
};
