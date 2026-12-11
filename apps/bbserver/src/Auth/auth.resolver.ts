import { Args, Context, Field, Mutation, ObjectType, Resolver } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AuthService } from "./auth.service";
import { GqlThrottlerGuard } from "./gql-throttler.guard";

@ObjectType()
class AuthOutput {
  @Field(() => Boolean)
  result: boolean;

  @Field(() => String)
  token: string;
}

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  /**
   * @note 로그인 요청은 1분동안 5회 제한
   */
  @Mutation(() => AuthOutput)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Args("email") email: string,
    @Args("password") password: string,
    @Context() context: any,
  ): Promise<AuthOutput> {
    const { accessToken } = await this.authService.signIn(email, password);

    context.res.cookie("token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });

    return { result: true, token: accessToken };
  }
}
