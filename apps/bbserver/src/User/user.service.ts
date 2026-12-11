import * as bcrypt from "bcrypt";
import { ConflictException, Injectable } from "@nestjs/common";
import { PrismaService } from "../Prisma/prisma.service";
import {
  CreateUserInput,
  CreateUserOutput,
  GetUserInput,
  GetUserListInput,
  GetUserListOutput,
  GetUserOutput,
} from "./dto";
import { Prisma, UserRole, UserStatus } from "@prisma/client";

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 신규 사용자 추가
   */
  async createUser(input: CreateUserInput): Promise<CreateUserOutput> {
    const { password, ...rest } = input;
    const hashedPassword = await bcrypt.hash(input.password, 10);

    try {
      const user = await this.prisma.user.create({
        data: {
          ...rest,
          password: hashedPassword,
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
        },
      });

      return { id: user.id, uuid: user.uuid };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("이미 가입된 이메일입니다.");
      }
      throw e;
    }
  }

  /**
   * 사용자 단일 조회
   */
  async getUser({ uuid }: GetUserInput): Promise<GetUserOutput> {
    const user = await this.prisma.user.findUnique({
      where: { uuid },
      omit: { password: true }
    });

    return {
      user: user
        ? {
            ...user,
            phone: user.phone ?? undefined,
            avatarUrl: user.avatarUrl ?? undefined,
          }
        : undefined,
    };
  }

  /**
   * 사용자 목록 조회
   */
  async getUserList({ role, status }: GetUserListInput): Promise<GetUserListOutput> {
    const where: any = {};

    if (role) where.role = role;
    if (status) where.status = status;

    const users = await this.prisma.user.findMany({
      where,
      omit: { password: true }
    });

    if (!users || users.length === 0) {
      return { users: [] };
    }

    return {
      users: users.map((u) => ({
        ...u,
        phone: u.phone ?? undefined,
        avatarUrl: u.avatarUrl ?? undefined,
      })),
    };
  }
}
