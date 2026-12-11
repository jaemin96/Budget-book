import { GraphQLFormattedError } from "graphql";

const EXPOSED_CODES = new Set([
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "BAD_REQUEST",
  "BAD_USER_INPUT",
  "TOO_MANY_REQUESTS",
  "GRAPHQL_PARSE_FAILED",
  "GRAPHQL_VALIDATION_FAILED",
]);

export const INTERNAL_ERROR_MESSAGE = "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";

function clientErrorCode(error: GraphQLFormattedError): string | undefined {
  const ext = error.extensions ?? {};
  const code = typeof ext.code === "string" ? ext.code : undefined;
  if (code && EXPOSED_CODES.has(code)) return code;

  const status = typeof ext.status === "number" ? ext.status : undefined;
  if (status && status >= 400 && status < 500) {
    const name = (ext.originalError as { error?: unknown } | undefined)?.error;
    return typeof name === "string" ? name.toUpperCase().replace(/\s+/g, "_") : "BAD_REQUEST";
  }
  return undefined;
}

export function formatGqlError(error: GraphQLFormattedError, isProd: boolean): GraphQLFormattedError {
  if (!isProd) return error;

  const code = clientErrorCode(error);
  if (code) {
    return { message: error.message, path: error.path, extensions: { code } };
  }
  return { message: INTERNAL_ERROR_MESSAGE, path: error.path, extensions: { code: "INTERNAL_SERVER_ERROR" } };
}
