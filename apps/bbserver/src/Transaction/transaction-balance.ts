import { BadRequestException } from "@nestjs/common";
import { TransactionCategory, TransactionPaymentType, TransactionType } from "@prisma/client";

export type BalanceField =
  | "totalBalance"
  | "availableBalance"
  | "savingBalance"
  | "investmentBalance"
  | "holdBalance";

export interface BalanceSource {
  type: TransactionType;
  amount: number;
  category?: TransactionCategory | null;
  paymentType?: TransactionPaymentType | null;
  fromAccountId?: number | null;
  toAccountId?: number | null;
}

export interface BalanceEffect {
  accountId: number;
  changes: Partial<Record<BalanceField, number>>;
}

export interface AccountCommand {
  type?: TransactionType;
  accountId?: number | null;
  fromAccountId?: number | null;
  toAccountId?: number | null;
}

export interface NormalizedAccounts {
  type: TransactionType;
  fromAccountId: number | null;
  toAccountId: number | null;
}

const TRANSFER_TARGET_FIELD: Partial<Record<TransactionCategory, BalanceField>> = {
  SAVINGS: "savingBalance",
  EMERGENCY_FUND: "savingBalance",
  INVESTMENT: "investmentBalance",
};

export const incomeAccountId = (t: Pick<BalanceSource, "toAccountId" | "fromAccountId">) =>
  t.toAccountId ?? t.fromAccountId ?? null;

export const computeBalanceEffects = (t: BalanceSource): BalanceEffect[] => {
  const amount = Number(t.amount);

  if (t.type === "TRANSFER") {
    const effects: BalanceEffect[] = [];
    if (t.fromAccountId) {
      effects.push({ accountId: t.fromAccountId, changes: { totalBalance: -amount, availableBalance: -amount } });
    }
    if (t.toAccountId) {
      const changes: BalanceEffect["changes"] = { totalBalance: amount, availableBalance: amount };
      const target = t.category ? TRANSFER_TARGET_FIELD[t.category] : undefined;
      if (target) changes[target] = amount;
      effects.push({ accountId: t.toAccountId, changes });
    }
    return effects;
  }

  const accountId = t.type === "INCOME" ? incomeAccountId(t) : t.fromAccountId;
  if (!accountId) return [];

  const change = t.type === "INCOME" ? amount : -amount;
  const cardAccountId = t.type === "EXPENSE" ? t.toAccountId : null;

  if (t.paymentType === "CREDIT_CARD") {
    const effects: BalanceEffect[] = [{ accountId, changes: { availableBalance: change, holdBalance: -change } }];
    if (cardAccountId) effects.push({ accountId: cardAccountId, changes: { totalBalance: change } });
    return effects;
  }

  if (t.category === "CREDIT_CARD_PAYMENT") {
    const effects: BalanceEffect[] = [{ accountId, changes: { totalBalance: change, holdBalance: change } }];
    if (cardAccountId) effects.push({ accountId: cardAccountId, changes: { totalBalance: -change } });
    return effects;
  }

  return [{ accountId, changes: { totalBalance: change, availableBalance: change } }];
};

export const invertEffects = (effects: BalanceEffect[]): BalanceEffect[] =>
  effects.map(({ accountId, changes }) => ({
    accountId,
    changes: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, -(v as number)])),
  }));

export const mergeEffects = (...groups: BalanceEffect[][]): BalanceEffect[] => {
  const byAccount = new Map<number, Partial<Record<BalanceField, number>>>();
  for (const { accountId, changes } of groups.flat()) {
    const acc = byAccount.get(accountId) ?? {};
    for (const [field, value] of Object.entries(changes) as [BalanceField, number][]) {
      acc[field] = (acc[field] ?? 0) + value;
    }
    byAccount.set(accountId, acc);
  }
  return [...byAccount.entries()]
    .map(([accountId, changes]) => ({
      accountId,
      changes: Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== 0)),
    }))
    .filter((e) => Object.keys(e.changes).length > 0);
};

export const assertPaymentAllowed = (
  type: TransactionType,
  paymentType?: TransactionPaymentType | null,
  category?: TransactionCategory | null,
) => {
  if (type === "INCOME" && paymentType === "CREDIT_CARD") {
    throw new BadRequestException("INCOME cannot use CREDIT_CARD payment.");
  }
  if (category === "CREDIT_CARD_PAYMENT" && paymentType === "CREDIT_CARD") {
    throw new BadRequestException("CREDIT_CARD_PAYMENT cannot use CREDIT_CARD payment.");
  }
};

export const isCardLinked = (paymentType?: TransactionPaymentType | null, category?: TransactionCategory | null) =>
  paymentType === "CREDIT_CARD" || category === "CREDIT_CARD_PAYMENT";

export const assertCardLink = (
  accounts: NormalizedAccounts,
  paymentType?: TransactionPaymentType | null,
  category?: TransactionCategory | null,
) => {
  if (accounts.type === "EXPENSE" && accounts.toAccountId != null && !isCardLinked(paymentType, category)) {
    throw new BadRequestException("EXPENSE can link a card only for CREDIT_CARD or CREDIT_CARD_PAYMENT.");
  }
};

export const normalizeAccounts = (input: AccountCommand, existing?: NormalizedAccounts): NormalizedAccounts => {
  const type = input.type ?? existing?.type;
  if (!type) throw new BadRequestException("Transaction type is required.");

  const typeChanged = !!existing && type !== existing.type;
  const pick = (value: number | null | undefined, fallback: number | null | undefined) =>
    value !== undefined ? value : typeChanged ? null : (fallback ?? null);

  const accountId = input.accountId ?? null;
  const fromAccountId = pick(input.fromAccountId, existing?.fromAccountId);
  const toAccountId = pick(input.toAccountId, existing?.toAccountId);

  if (type === "INCOME") {
    const target = accountId ?? toAccountId ?? (existing && !typeChanged ? incomeAccountId(existing) : null);
    if (target == null) throw new BadRequestException("INCOME requires toAccountId or accountId.");
    return { type, fromAccountId: null, toAccountId: target };
  }

  if (type === "EXPENSE") {
    const source = accountId ?? fromAccountId;
    if (source == null) throw new BadRequestException("EXPENSE requires fromAccountId or accountId.");
    if (toAccountId != null && toAccountId === source) {
      throw new BadRequestException("EXPENSE card account must differ from the paying account.");
    }
    return { type, fromAccountId: source, toAccountId };
  }

  if (fromAccountId == null || toAccountId == null) {
    throw new BadRequestException("TRANSFER requires both fromAccountId and toAccountId.");
  }
  if (fromAccountId === toAccountId) {
    throw new BadRequestException("TRANSFER requires different fromAccountId and toAccountId.");
  }
  return { type, fromAccountId, toAccountId };
};
