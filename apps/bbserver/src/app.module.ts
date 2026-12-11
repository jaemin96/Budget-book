import { Module } from "@nestjs/common";
import { ApolloDriver, ApolloDriverConfig } from "@nestjs/apollo";
import { join } from "path";
import * as dotenv from "dotenv";

import { GraphQLModule } from "@nestjs/graphql";
import { TransactionModule } from "./Transaction/transaction.module";
import { PrismaService } from "./Prisma/prisma.service";
import { AccountModule } from "./Account/account.module";
import { readFileSync } from "fs";
import { AccountResolver } from "./Account/account.resolver";
import { TransactionResolver } from "./Transaction/transaction.resolver";
import { UserModule } from "./User/user.module";
import { UserResolver } from "./User/user.resolver";
import { AuthModule } from "./Auth/auth.module";
import { AuthResolver } from "./Auth/auth.resolver";
import { CustomLogger } from "./common/log/custom-logger.service";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { LoggingInterceptor } from "./common/interceptor";
import { formatGqlError } from "./common/format-error";
import { ThrottlerModule } from "@nestjs/throttler";

dotenv.config();

const isProd = process.env.NODE_ENV === "production";

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      playground: !isProd,
      path: "/api/graphql",
      autoSchemaFile: isProd ? false : join(process.cwd(), "src/schema.gql"),
      typeDefs: isProd ? readFileSync(join(__dirname, "schema.gql"), "utf-8") : undefined,
      sortSchema: true,
      introspection: !isProd,
      includeStacktraceInErrorResponses: !isProd,
      formatError: (error) => formatGqlError(error, isProd),
      context: ({ req, res }) => {
        return { req, res };
      },
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: "default", ttl: 60_000, limit: 100 }],
      errorMessage: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
    }),
    TransactionModule,
    AccountModule,
    UserModule,
    AuthModule,
  ],
  providers: [
    PrismaService,
    AccountResolver,
    TransactionResolver,
    UserResolver,
    AuthResolver,
    CustomLogger,
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
