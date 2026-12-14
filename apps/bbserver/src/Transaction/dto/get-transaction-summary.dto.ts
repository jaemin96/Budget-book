import { Field, InputType, Int, ObjectType } from "@nestjs/graphql";
import { TransactionCategory, TransactionType } from "@prisma/client";
import { BaseOutput } from "../../common";

@InputType()
export class GetTransactionSummaryInput {
  @Field(() => Date, { nullable: true, description: "거래일 시작 (포함)" })
  from?: Date;

  @Field(() => Date, { nullable: true, description: "거래일 끝 (미포함)" })
  to?: Date;
}

@ObjectType()
export class TransactionCategorySummary {
  @Field(() => TransactionType)
  type: TransactionType;

  @Field(() => TransactionCategory, { nullable: true })
  category: TransactionCategory | null;

  @Field(() => Number)
  amount: number;

  @Field(() => Int)
  count: number;
}

@ObjectType()
export class GetTransactionSummaryOutput extends BaseOutput {
  @Field(() => Number)
  income: number;

  @Field(() => Number)
  expense: number;

  @Field(() => Number)
  transfer: number;

  @Field(() => Int)
  count: number;

  @Field(() => [TransactionCategorySummary])
  categories: TransactionCategorySummary[];
}
