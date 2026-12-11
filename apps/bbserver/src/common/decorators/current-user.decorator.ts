import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { GqlExecutionContext } from "@nestjs/graphql";
import { UserRole } from "../../User/enum";

export interface UserPayload {
  userId: number;
  email: string;
  uuid: string;
  role: UserRole;
}

export const CurrentUser = createParamDecorator((data: unknown, context: ExecutionContext): UserPayload => {
  const ctx = GqlExecutionContext.create(context);
  return ctx.getContext().req.user;
});
