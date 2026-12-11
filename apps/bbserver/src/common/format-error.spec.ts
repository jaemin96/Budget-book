import { formatGqlError, INTERNAL_ERROR_MESSAGE } from "./format-error";

describe("formatGqlError", () => {
  const prismaError = {
    message: "Invalid `this.prisma.user.create()` invocation in C:\\server\\user.service.ts",
    path: ["createUser"],
    extensions: { code: "INTERNAL_SERVER_ERROR", stacktrace: ["at UserService.createUser"] },
  };

  it("개발 환경에서는 원본 에러를 그대로 반환한다", () => {
    expect(formatGqlError(prismaError, false)).toBe(prismaError);
  });

  it("프로덕션에서 내부 에러는 메시지와 상세 정보를 숨긴다", () => {
    expect(formatGqlError(prismaError, true)).toEqual({
      message: INTERNAL_ERROR_MESSAGE,
      path: ["createUser"],
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    });
  });

  it("프로덕션에서 code가 없는 에러도 내부 에러로 처리한다", () => {
    expect(formatGqlError({ message: "connect ECONNREFUSED db.host:5432" }, true).message).toBe(INTERNAL_ERROR_MESSAGE);
  });

  it.each(["UNAUTHENTICATED", "FORBIDDEN", "BAD_REQUEST", "GRAPHQL_VALIDATION_FAILED", "TOO_MANY_REQUESTS"])(
    "프로덕션에서 %s 에러는 메시지를 유지하고 code만 남긴다",
    (code) => {
      const error = { message: "접근 권한이 없습니다.", extensions: { code, stacktrace: ["at x"] } };
      expect(formatGqlError(error, true)).toEqual({ message: error.message, path: undefined, extensions: { code } });
    },
  );

  it("프로덕션에서 4xx HttpException은 메시지를 유지하고 상태 이름을 code로 쓴다", () => {
    const conflict = {
      message: "이미 가입된 이메일입니다.",
      path: ["createUser"],
      extensions: {
        code: "INTERNAL_SERVER_ERROR",
        status: 409,
        originalError: { message: "이미 가입된 이메일입니다.", error: "Conflict", statusCode: 409 },
      },
    };
    expect(formatGqlError(conflict, true)).toEqual({
      message: "이미 가입된 이메일입니다.",
      path: ["createUser"],
      extensions: { code: "CONFLICT" },
    });
  });

  it("프로덕션에서 5xx 상태는 숨긴다", () => {
    const error = { message: "db down", extensions: { code: "INTERNAL_SERVER_ERROR", status: 500 } };
    expect(formatGqlError(error, true).message).toBe(INTERNAL_ERROR_MESSAGE);
  });
});
