-- DropIndex
DROP INDEX "Transaction_userId_createdAt_idx";

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "occurredAt" TIMESTAMPTZ(3);

-- Backfill
UPDATE "Transaction" SET "occurredAt" = "createdAt" WHERE "occurredAt" IS NULL;

-- AlterTable
ALTER TABLE "Transaction"
  ALTER COLUMN "occurredAt" SET NOT NULL,
  ALTER COLUMN "occurredAt" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "Transaction_userId_occurredAt_idx" ON "Transaction"("userId", "occurredAt");
