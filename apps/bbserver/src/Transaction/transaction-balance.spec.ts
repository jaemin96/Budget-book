import { BadRequestException } from "@nestjs/common";
import {
  BalanceEffect,
  BalanceSource,
  computeBalanceEffects,
  invertEffects,
  assertCardLink,
  assertPaymentAllowed,
  mergeEffects,
  normalizeAccounts,
} from "./transaction-balance";

type Balances = Record<number, Record<string, number>>;

const apply = (balances: Balances, effects: BalanceEffect[]) => {
  const next: Balances = JSON.parse(JSON.stringify(balances));
  for (const { accountId, changes } of effects) {
    next[accountId] ??= {};
    for (const [field, value] of Object.entries(changes)) {
      next[accountId][field] = (next[accountId][field] ?? 0) + (value as number);
    }
  }
  return next;
};

const clean = (balances: Balances) =>
  Object.fromEntries(
    Object.entries(balances).map(([id, fields]) => [
      id,
      Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== 0)),
    ]),
  );

describe("computeBalanceEffects", () => {
  it("지출은 출금 계좌의 총액·사용가능 금액을 줄인다", () => {
    expect(computeBalanceEffects({ type: "EXPENSE", amount: 1000, fromAccountId: 1 })).toEqual([
      { accountId: 1, changes: { totalBalance: -1000, availableBalance: -1000 } },
    ]);
  });

  it("수입은 toAccountId 계좌를 늘리고, 예전 데이터처럼 fromAccountId만 있으면 그 계좌를 쓴다", () => {
    expect(computeBalanceEffects({ type: "INCOME", amount: 500, toAccountId: 2 })).toEqual([
      { accountId: 2, changes: { totalBalance: 500, availableBalance: 500 } },
    ]);
    expect(computeBalanceEffects({ type: "INCOME", amount: 500, fromAccountId: 3 })[0].accountId).toBe(3);
  });

  it("신용카드 지출은 총액은 그대로 두고 사용가능 금액을 줄이고 대기 금액을 늘린다", () => {
    expect(computeBalanceEffects({ type: "EXPENSE", amount: 300, fromAccountId: 1, paymentType: "CREDIT_CARD" })).toEqual([
      { accountId: 1, changes: { availableBalance: -300, holdBalance: 300 } },
    ]);
  });

  it("카드 대금 결제는 총액과 대기 금액을 줄인다", () => {
    expect(
      computeBalanceEffects({ type: "EXPENSE", amount: 300, fromAccountId: 1, category: "CREDIT_CARD_PAYMENT" }),
    ).toEqual([{ accountId: 1, changes: { totalBalance: -300, holdBalance: -300 } }]);
  });

  it("저축 이체는 받는 계좌의 저축 금액도 늘린다", () => {
    expect(
      computeBalanceEffects({ type: "TRANSFER", amount: 100, fromAccountId: 1, toAccountId: 2, category: "SAVINGS" }),
    ).toEqual([
      { accountId: 1, changes: { totalBalance: -100, availableBalance: -100 } },
      { accountId: 2, changes: { totalBalance: 100, availableBalance: 100, savingBalance: 100 } },
    ]);
  });

  it("계좌가 없는 예전 거래는 잔액에 영향이 없다", () => {
    expect(computeBalanceEffects({ type: "EXPENSE", amount: 100 })).toEqual([]);
  });
});

describe("수정·삭제 시 잔액 정합성", () => {
  const start: Balances = { 1: { totalBalance: 10000, availableBalance: 10000 }, 2: { totalBalance: 5000 } };

  const update = (balances: Balances, before: BalanceSource, after: BalanceSource) =>
    apply(balances, mergeEffects(invertEffects(computeBalanceEffects(before)), computeBalanceEffects(after)));

  const cases: [string, BalanceSource, BalanceSource][] = [
    ["금액 변경", { type: "EXPENSE", amount: 1000, fromAccountId: 1 }, { type: "EXPENSE", amount: 1200, fromAccountId: 1 }],
    ["계좌 변경", { type: "EXPENSE", amount: 1000, fromAccountId: 1 }, { type: "EXPENSE", amount: 1000, fromAccountId: 2 }],
    ["유형 변경", { type: "EXPENSE", amount: 1000, fromAccountId: 1 }, { type: "INCOME", amount: 1000, toAccountId: 1 }],
    [
      "결제수단 변경",
      { type: "EXPENSE", amount: 1000, fromAccountId: 1, paymentType: "CREDIT_CARD" },
      { type: "EXPENSE", amount: 1000, fromAccountId: 1, paymentType: "CHECK_CARD" },
    ],
    [
      "이체 → 지출",
      { type: "TRANSFER", amount: 700, fromAccountId: 1, toAccountId: 2, category: "INVESTMENT" },
      { type: "EXPENSE", amount: 700, fromAccountId: 2 },
    ],
  ];

  it.each(cases)("%s: 수정 결과는 처음부터 수정된 값으로 생성한 것과 같다", (_, before, after) => {
    const created = apply(start, computeBalanceEffects(before));
    expect(clean(update(created, before, after))).toEqual(clean(apply(start, computeBalanceEffects(after))));
  });

  it.each(cases)("%s: 생성 후 삭제하면 원래 잔액으로 돌아간다", (_, before) => {
    const created = apply(start, computeBalanceEffects(before));
    expect(clean(apply(created, invertEffects(computeBalanceEffects(before))))).toEqual(clean(start));
  });
});

describe("normalizeAccounts", () => {
  it("수입의 accountId는 toAccountId, 지출의 accountId는 fromAccountId로 저장한다", () => {
    expect(normalizeAccounts({ type: "INCOME", accountId: 3 })).toEqual({ type: "INCOME", fromAccountId: null, toAccountId: 3 });
    expect(normalizeAccounts({ type: "EXPENSE", accountId: 3 })).toEqual({ type: "EXPENSE", fromAccountId: 3, toAccountId: null });
  });

  it("수정 시 입력이 없으면 기존 계좌를 유지하고, 유형이 바뀌면 기존 계좌를 이어받지 않는다", () => {
    const existing = { type: "TRANSFER" as const, fromAccountId: 1, toAccountId: 2 };
    expect(normalizeAccounts({}, existing)).toEqual(existing);
    expect(normalizeAccounts({ type: "EXPENSE", accountId: 5 }, existing)).toEqual({
      type: "EXPENSE",
      fromAccountId: 5,
      toAccountId: null,
    });
    expect(() => normalizeAccounts({ type: "EXPENSE" }, existing)).toThrow(BadRequestException);
  });

  it("예전 방식(fromAccountId)으로 저장된 수입을 수정하면 toAccountId로 옮긴다", () => {
    expect(normalizeAccounts({}, { type: "INCOME", fromAccountId: 4, toAccountId: null })).toEqual({
      type: "INCOME",
      fromAccountId: null,
      toAccountId: 4,
    });
  });

  it("이체는 서로 다른 두 계좌가 필요하다", () => {
    expect(() => normalizeAccounts({ type: "TRANSFER", fromAccountId: 1 })).toThrow("requires both");
    expect(() => normalizeAccounts({ type: "TRANSFER", fromAccountId: 1, toAccountId: 1 })).toThrow("different");
  });
});

describe("assertPaymentAllowed", () => {
  it("수입은 신용카드를 쓸 수 없다", () => {
    expect(() => assertPaymentAllowed("INCOME", "CREDIT_CARD")).toThrow(BadRequestException);
    expect(() => assertPaymentAllowed("INCOME", "BANK_TRANSFER")).not.toThrow();
    expect(() => assertPaymentAllowed("EXPENSE", "CREDIT_CARD")).not.toThrow();
  });

  it("카드대금은 신용카드로 낼 수 없다", () => {
    expect(() => assertPaymentAllowed("EXPENSE", "CREDIT_CARD", "CREDIT_CARD_PAYMENT")).toThrow(BadRequestException);
    expect(() => assertPaymentAllowed("EXPENSE", "BANK_TRANSFER", "CREDIT_CARD_PAYMENT")).not.toThrow();
  });
});

describe("신용카드 지출의 카드 연결", () => {
  it("신용카드 지출은 대금 계좌의 결제 예정을 늘리고, 카드 계좌에는 갚을 금액을 마이너스로 쌓는다", () => {
    const accounts = normalizeAccounts({ type: "EXPENSE", accountId: 1, toAccountId: 20 });
    expect(accounts).toEqual({ type: "EXPENSE", fromAccountId: 1, toAccountId: 20 });
    expect(() => assertCardLink(accounts, "CREDIT_CARD", "FOOD")).not.toThrow();
    expect(computeBalanceEffects({ ...accounts, amount: 30000, paymentType: "CREDIT_CARD" })).toEqual([
      { accountId: 1, changes: { availableBalance: -30000, holdBalance: 30000 } },
      { accountId: 20, changes: { totalBalance: -30000 } },
    ]);
  });

  it("카드 사용 후 대금을 결제하면 대금 계좌의 결제 예정과 카드 계좌 금액이 0으로 돌아온다", () => {
    const use = computeBalanceEffects({ type: "EXPENSE", amount: 30000, fromAccountId: 1, toAccountId: 20, paymentType: "CREDIT_CARD" });
    const pay = computeBalanceEffects({
      type: "EXPENSE",
      amount: 30000,
      fromAccountId: 1,
      toAccountId: 20,
      paymentType: "BANK_TRANSFER",
      category: "CREDIT_CARD_PAYMENT",
    });
    expect(mergeEffects(use, pay)).toEqual([{ accountId: 1, changes: { totalBalance: -30000, availableBalance: -30000 } }]);
  });

  it("신용카드·카드대금이 아닌 지출에는 카드를 연결할 수 없다", () => {
    const accounts = normalizeAccounts({ type: "EXPENSE", accountId: 1, toAccountId: 20 });
    expect(() => assertCardLink(accounts, "CHECK_CARD", "FOOD")).toThrow(BadRequestException);
    expect(() => assertCardLink(accounts, "BANK_TRANSFER", "CREDIT_CARD_PAYMENT")).not.toThrow();
  });

  it("카드와 대금 계좌가 같으면 거부한다", () => {
    expect(() => normalizeAccounts({ type: "EXPENSE", accountId: 1, toAccountId: 1 })).toThrow("must differ");
  });
});
