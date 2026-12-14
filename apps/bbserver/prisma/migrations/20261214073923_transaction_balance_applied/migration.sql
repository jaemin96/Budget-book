-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "balanceApplied" BOOLEAN NOT NULL DEFAULT false;

-- INCOME 계좌는 toAccountId에 저장
UPDATE "Transaction"
SET "toAccountId" = "fromAccountId", "fromAccountId" = NULL
WHERE "type" = 'INCOME' AND "toAccountId" IS NULL AND "fromAccountId" IS NOT NULL;
