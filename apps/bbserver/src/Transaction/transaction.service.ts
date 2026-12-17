import { BadRequestException, Injectable, HttpException, HttpStatus, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../Prisma/prisma.service";
import {
  CreateTransactionInput,
  CreateTransactionOutput,
  GetTransactionInput,
  GetTransactionListInput,
  GetTransactionListOutput,
  GetTransactionOutput,
  GetTransactionSummaryInput,
  GetTransactionSummaryOutput,
  UpdateTransactionInput,
  UpdateTransactionOutput,
  DeleteTransactionInput,
  DeleteTransactionOutput,
} from "./dto";
import {
  BalanceEffect,
  computeBalanceEffects,
  invertEffects,
  assertCardLink,
  assertPaymentAllowed,
  mergeEffects,
  normalizeAccounts,
} from "./transaction-balance";
import { TransactionModel } from "./model";
import { Prisma } from "@prisma/client";

type PrismaClientLike = Prisma.TransactionClient | PrismaService;

const TRANSACTION_SORT_FIELDS = ["occurredAt", "createdAt", "amount"] as const;
type TransactionSortField = (typeof TRANSACTION_SORT_FIELDS)[number];

const occurredAtRange = (from?: Date, to?: Date): Prisma.DateTimeFilter | undefined => {
  if (from && to && from >= to) throw new BadRequestException("시작일이 종료일보다 앞서야 합니다.");
  if (!from && !to) return undefined;
  return { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
};

@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertOwnAccounts(
    prisma: PrismaClientLike,
    userId: number,
    accountIds: (number | null | undefined)[],
  ): Promise<void> {
    const ids = [...new Set(accountIds.filter((id): id is number => typeof id === "number"))];
    if (ids.length === 0) return;

    const owned = await prisma.account.count({
      where: { id: { in: ids }, userId, deletedAt: null },
    });
    if (owned !== ids.length) {
      throw new NotFoundException("계좌를 찾을 수 없습니다.");
    }
  }

  private async applyEffects(prisma: PrismaClientLike, userId: number, effects: BalanceEffect[]): Promise<void> {
    for (const { accountId, changes } of effects) {
      const data = Object.fromEntries(Object.entries(changes).map(([field, value]) => [field, { increment: value }]));
      await prisma.account.update({ where: { userId, id: accountId }, data });
    }
  }

  /**
   * 입출금 항목 추가
   */
  async createTransaction(userId: number, input: CreateTransactionInput): Promise<CreateTransactionOutput> {
    const { accountId: _accountId, ...rest } = input;
    const accounts = normalizeAccounts(input);
    assertPaymentAllowed(input.type, input.paymentType, input.category);
    assertCardLink(accounts, input.paymentType, input.category);

    const tx = await this.prisma.$transaction(async (prisma) => {
      await this.assertOwnAccounts(prisma, userId, [accounts.fromAccountId, accounts.toAccountId]);

      const transaction = await prisma.transaction.create({
        data: { userId, ...rest, ...accounts, balanceApplied: true },
      });

      await this.applyEffects(prisma, userId, computeBalanceEffects({ ...rest, ...accounts }));
      return transaction;
    });

    return { id: tx.id };
  }

  /**
   * 입출금 항목 수정
   * 잔액이 반영된 거래는 기존 효과를 되돌리고 수정된 값으로 다시 반영
   */
  async updateTransaction(userId: number, input: UpdateTransactionInput): Promise<UpdateTransactionOutput> {
    const { id, accountId: _accountId, fromAccountId: _from, toAccountId: _to, type: _type, ...fields } = input;
    const data = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== null));

    const transaction = await this.prisma.$transaction(async (prisma) => {
      const existing = await prisma.transaction.findFirst({ where: { userId, id } });
      if (!existing) {
        throw new NotFoundException("입출금 내역이 존재 하지 않습니다.");
      }

      const accounts = normalizeAccounts(input, existing);
      assertPaymentAllowed(accounts.type, input.paymentType ?? existing.paymentType, input.category ?? existing.category);
      assertCardLink(accounts, input.paymentType ?? existing.paymentType, input.category ?? existing.category);
      await this.assertOwnAccounts(prisma, userId, [accounts.fromAccountId, accounts.toAccountId]);

      if (existing.balanceApplied) {
        const before = computeBalanceEffects({ ...existing, amount: Number(existing.amount) });
        const after = computeBalanceEffects({ ...existing, amount: Number(existing.amount), ...data, ...accounts });
        await this.applyEffects(prisma, userId, mergeEffects(invertEffects(before), after));
      }

      return prisma.transaction.update({
        where: { userId, id },
        data: { ...data, ...accounts },
      });
    });

    return { id: transaction.id };
  }

  /**
   * 입출금 항목 삭제
   * 잔액이 반영된 거래는 효과를 되돌린 뒤 삭제
   */
  async deleteTransaction(userId: number, input: DeleteTransactionInput): Promise<DeleteTransactionOutput> {
    await this.prisma.$transaction(async (prisma) => {
      const existing = await prisma.transaction.findFirst({ where: { userId, id: input.id } });
      if (!existing) {
        throw new NotFoundException("입출금 내역이 존재 하지 않습니다.");
      }

      if (existing.balanceApplied) {
        const effects = computeBalanceEffects({ ...existing, amount: Number(existing.amount) });
        await this.applyEffects(prisma, userId, invertEffects(effects));
      }

      await prisma.transaction.delete({ where: { userId, id: input.id } });
    });

    return { id: input.id };
  }

  /**
   * 입출금 단건 조회
   */
  async getTransaction(userId: number, input: GetTransactionInput): Promise<GetTransactionOutput> {
    const transactionData = await this.prisma.transaction.findUnique({
      where: { userId, id: input.id },
      include: { fromAccount: true, toAccount: true },
    });

    if (!transactionData) {
      throw new HttpException("입출금 내역이 존재 하지 않습니다.", HttpStatus.NOT_FOUND);
    }

    const transaction: TransactionModel = {
      ...transactionData,
      amount: Number(transactionData.amount),
      fromAccount: transactionData.fromAccount
        ? {
            ...transactionData.fromAccount,
            availableBalance: transactionData.fromAccount.availableBalance.toNumber(),
            savingBalance: transactionData.fromAccount.savingBalance.toNumber(),
            investmentBalance: transactionData.fromAccount.investmentBalance.toNumber(),
            fixedDepositBalance: transactionData.fromAccount.fixedDepositBalance.toNumber(),
            holdBalance: transactionData.fromAccount.holdBalance.toNumber(),
            totalBalance: transactionData.fromAccount.totalBalance.toNumber(),
          }
        : null,
      toAccount: transactionData.toAccount
        ? {
            ...transactionData.toAccount,
            availableBalance: transactionData.toAccount.availableBalance.toNumber(),
            savingBalance: transactionData.toAccount.savingBalance.toNumber(),
            investmentBalance: transactionData.toAccount.investmentBalance.toNumber(),
            fixedDepositBalance: transactionData.toAccount.fixedDepositBalance.toNumber(),
            holdBalance: transactionData.toAccount.holdBalance.toNumber(),
            totalBalance: transactionData.toAccount.totalBalance.toNumber(),
          }
        : null,
    };

    return { transaction };
  }

  /**
   * 입출금 리스트 조회
   */
  async getTransactionList(userId: number, input?: GetTransactionListInput): Promise<GetTransactionListOutput> {
    const page = input?.page ?? 1;
    const size = input?.size ?? 10;

    const where: Prisma.TransactionWhereInput = {
      userId,
      type: input?.type ?? undefined,
      category: input?.category ?? undefined,
      occurredAt: occurredAtRange(input?.from, input?.to),
    };

    const sortBy = TRANSACTION_SORT_FIELDS.includes(input?.sortBy as TransactionSortField)
      ? (input?.sortBy as TransactionSortField)
      : "occurredAt";
    const order: Prisma.SortOrder = input?.order?.toLowerCase() === "asc" ? "asc" : "desc";

    const transactions = await this.prisma.transaction.findMany({
      where,
      orderBy: [{ [sortBy]: order }, { id: order }],
      skip: (page - 1) * size,
      take: size,
    });

    if (!transactions || transactions.length === 0) {
      return { transactions: [], totalCount: 0, totalPages: 0 };
    }

    const convertedTransactions = transactions.map((tx) => ({
      ...tx,
      amount: Number(tx.amount),
    }));

    const totalCount = await this.prisma.transaction.count({ where });

    return { transactions: convertedTransactions, totalCount, totalPages: Math.ceil(totalCount / size) };
  }

  /**
   * 기간별 수입·지출·이체 합계와 분류별 합계
   */
  async getTransactionSummary(userId: number, input?: GetTransactionSummaryInput): Promise<GetTransactionSummaryOutput> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["type", "category"],
      where: { userId, occurredAt: occurredAtRange(input?.from, input?.to) },
      _sum: { amount: true },
      _count: { _all: true },
    });

    const categories = groups
      .filter((g) => g.category !== "CREDIT_CARD_PAYMENT")
      .map((g) => ({ type: g.type, category: g.category, amount: Number(g._sum.amount ?? 0), count: g._count._all }))
      .sort((a, b) => b.amount - a.amount);

    const sumOf = (type: string) => categories.filter((c) => c.type === type).reduce((acc, c) => acc + c.amount, 0);

    return {
      income: sumOf("INCOME"),
      expense: sumOf("EXPENSE"),
      transfer: sumOf("TRANSFER"),
      count: categories.reduce((acc, c) => acc + c.count, 0),
      categories,
    };
  }

  /**
   * 계좌 총액 조회
   */
  async getTotalAmount(userId: number): Promise<number> {
    const result = await this.prisma.$queryRawUnsafe<{ total_balance: number }>(`
      SELECT SUM(
        CASE
          WHEN type = '입금' THEN amount
          WHEN type = '출금' THEN -amount
          ELSE 0
        END
      ) AS total_balance
      FROM "Transaction"
      WHERE userId = ${userId}
    `);

    return result?.[0]?.total_balance ?? 0;
  }
}
