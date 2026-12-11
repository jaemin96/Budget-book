import { Resolver, Query, Mutation, Args } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { UserService } from "./user.service";
import {
  CreateUserInput,
  CreateUserOutput,
  GetUserInput,
  GetUserListInput,
  GetUserListOutput,
  GetUserOutput,
} from "./dto";
import { UserRole } from "./enum";
import { GqlAuthGuard } from "../Auth/gql-auth.guard";
import { RolesGuard } from "../Auth/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser, UserPayload } from "../common/decorators/current-user.decorator";

@Resolver("User")
export class UserResolver {
  constructor(private readonly userService: UserService) {}

  /**
   * Resolver - 신규 사용자 추가
   * @param CreateTransactionInput
   * @return CreateTransactionOutput
   */
  @Mutation(() => CreateUserOutput)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async createUser(@Args("input") input: CreateUserInput): Promise<CreateUserOutput> {
    return this.userService.createUser(input);
  }

  /**
   * Resolver - 내 정보 조회 (로그인 사용자)
   * @return GetUserOutput
   */
  @Query(() => GetUserOutput)
  @UseGuards(GqlAuthGuard)
  async me(@CurrentUser() user: UserPayload): Promise<GetUserOutput> {
    return this.userService.getUser({ uuid: user.uuid });
  }

  /**
   * Resolver - 사용자 조회 (ADMIN 전용)
   * @param GetUserInput
   * @return GetUserOutput
   */
  @Query(() => GetUserOutput)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getUser(@Args("input") input: GetUserInput): Promise<GetUserOutput> {
    const { uuid } = input;
    return this.userService.getUser({ uuid });
  }

  /**
   * Resolver - 사용자 목록 조회 (ADMIN 전용)
   * @param GetUserListInput
   * @return GetUserListOutput
   */
  @Query(() => GetUserListOutput)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getUserList(@Args("input", { nullable: true }) input?: GetUserListInput): Promise<GetUserListOutput> {
    return this.userService.getUserList({ ...input });
  }
}
