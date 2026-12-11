import { Field, InputType, ObjectType } from "@nestjs/graphql";
import { BaseOutput } from "../../../src/common";

@InputType()
export class CreateUserInput {
  @Field(() => String)
  email: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  password: string;

  @Field(() => String, { nullable: true, description: "사용자 전화번호" })
  phone?: string;

  @Field(() => String, { nullable: true, description: "사용자 프로필 이미지" })
  avatarUrl?: string;
}

@ObjectType()
export class CreateUserOutput extends BaseOutput {
  @Field(() => Number, { nullable: true })
  id?: number;

  @Field(() => String, { nullable: true })
  uuid?: string;
}
