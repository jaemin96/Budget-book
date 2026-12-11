import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { GqlExecutionContext } from "@nestjs/graphql";
import { ROLES_KEY } from "../common/decorators/roles.decorator";
import { UserPayload } from "../common/decorators/current-user.decorator";
import { UserRole } from "../User/enum";

/**
 * @Roles() 지정 역할만 통과
 * req.user 필요하므로 반드시 GqlAuthGuard 뒤에
 * @example @UseGuards(GqlAuthGuard, RolesGuard)
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!roles || roles.length === 0) return true;

    const user: UserPayload | undefined = GqlExecutionContext.create(context).getContext().req?.user;
    if (!user?.role || !roles.includes(user.role)) {
      throw new ForbiddenException("접근 권한이 없습니다.");
    }
    return true;
  }
}
