import { Field, InputType, ObjectType } from "@nestjs/graphql";
import { BaseOutput } from "../../common";

@InputType()
export class DeleteTransactionInput {
  @Field(() => Number)
  id: number;
}

@ObjectType()
export class DeleteTransactionOutput extends BaseOutput {
  @Field(() => Number, { nullable: true })
  id?: number;
}
