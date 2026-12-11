import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../Prisma/prisma.service";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";

export const LOGIN_FAILED_MESSAGE = "이메일 또는 비밀번호가 올바르지 않습니다.";
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async signIn(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const valid = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
    if (!user || !valid) {
      throw new UnauthorizedException(LOGIN_FAILED_MESSAGE);
    }

    const payload = { sub: user.id, uuid: user.uuid, email: user.email, role: user.role };
    const token = await this.jwtService.signAsync(payload);

    return { accessToken: token, user };
  }
}
