import { SetMetadata } from "@nestjs/common";
import { UserRole } from "../../User/enum";

export const ROLES_KEY = "roles";

/**
 * @example @UseGuards(GqlAuthGuard, RolesGuard) @Roles(UserRole.ADMIN)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
