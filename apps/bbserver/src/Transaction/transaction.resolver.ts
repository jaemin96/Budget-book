import { Args, Info, Mutation, Query, Resolver } from "@nestjs/graphql";
import { TransactionService } from "./transaction.service";
import {
  CreateTransactionOutput,
  CreateTransactionInput,
  GetTransactionOutput,
  GetTransactionInput,
  GetTransactionListOutput,
  GetTransactionListInput,
  GetTransactionSummaryInput,
  GetTransactionSummaryOutput,
  UpdateTransactionOutput,
  UpdateTransactionInput,
  DeleteTransactionInput,
  DeleteTransactionOutput,
} from "./dto";
import { UseGuards } from "@nestjs/common";
import { GqlAuthGuard } from "../Auth/gql-auth.guard";
import { CurrentUser, UserPayload } from "../common/decorators/current-user.decorator";
import { GraphQLResolveInfo } from "graphql";

@Resolver()
export class TransactionResolver {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * Resolver - 입출금 내역 추가
   * @param CreateTransactionInput
   * @return CreateTransactionOutput
   */
  @Mutation(() => CreateTransactionOutput)
  @UseGuards(GqlAuthGuard)
  async createTransaction(
    @CurrentUser() user: UserPayload,
    @Args("input") input: CreateTransactionInput,
  ): Promise<CreateTransactionOutput> {
    return this.transactionService.createTransaction(user.userId, input);
  }

  /**
   * Resolver - 입출금 내역 수정
   * @param UpdateTransactionInput
   * @return UpdateTransactionOutput
   */
  @Mutation(() => UpdateTransactionOutput)
  @UseGuards(GqlAuthGuard)
  async updateTransaction(
    @CurrentUser() user: UserPayload,
    @Args("input") input: UpdateTransactionInput,
  ): Promise<UpdateTransactionOutput> {
    return this.transactionService.updateTransaction(user.userId, input);
  }

  @Mutation(() => DeleteTransactionOutput)
  @UseGuards(GqlAuthGuard)
  async deleteTransaction(
    @CurrentUser() user: UserPayload,
    @Args("input") input: DeleteTransactionInput,
  ): Promise<DeleteTransactionOutput> {
    return this.transactionService.deleteTransaction(user.userId, input);
  }

  /**
   * Resolver - 입출금 내역 조회
   * @param GetTransactionInput
   * @return GetTransactionOutput
   */
  @Query(() => GetTransactionOutput)
  @UseGuards(GqlAuthGuard)
  async getTransaction(
    @CurrentUser() user: UserPayload,
    @Args("input") input: GetTransactionInput,
  ): Promise<GetTransactionOutput> {
    const { id } = input;
    return this.transactionService.getTransaction(user.userId, input);
  }

  /**
   * Resolver - 입출금 내역 리스트 조회
   * @param GetTransactionListInput
   * @return GetTransactionListOutput
   */
  @Query(() => GetTransactionListOutput)
  @UseGuards(GqlAuthGuard)
  async getTransactionList(
    @Info() info: GraphQLResolveInfo,
    @CurrentUser() user: UserPayload,
    @Args("input", { nullable: true }) input?: GetTransactionListInput,
  ): Promise<GetTransactionListOutput> {
    return this.transactionService.getTransactionList(user.userId, input);
  }

  @Query(() => GetTransactionSummaryOutput)
  @UseGuards(GqlAuthGuard)
  async getTransactionSummary(
    @CurrentUser() user: UserPayload,
    @Args("input", { nullable: true }) input?: GetTransactionSummaryInput,
  ): Promise<GetTransactionSummaryOutput> {
    return this.transactionService.getTransactionSummary(user.userId, input);
  }

  /**
   * Resolver - 계좌 총액 조회
   */
  @Query(() => Number)
  @UseGuards(GqlAuthGuard)
  async getTotalAmount(@CurrentUser() user: UserPayload): Promise<number> {
    return this.transactionService.getTotalAmount(user.userId);
  }
}
