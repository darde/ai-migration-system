export type ErrorCode =
  | "API_ERROR"
  | "RATE_LIMIT"
  | "INVALID_CONFIG"
  | "FILE_NOT_FOUND"
  | "PARSE_ERROR"
  | "SESSION_NOT_FOUND"
  | "MAX_ITERATIONS"
  | "COMMAND_FAILED"
  | "UNKNOWN";

export class MigrationError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "MigrationError";
  }
}

export function isRateLimitError(err: unknown): boolean {
  if (err instanceof Error) {
    return (
      err.message.includes("rate limit") ||
      err.message.includes("529") ||
      err.message.includes("overloaded")
    );
  }
  return false;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 1000
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isRateLimitError(err) || attempt === maxAttempts) {
        throw err;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await sleep(delay);
    }
  }
  throw lastError;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatError(err: unknown): string {
  if (err instanceof MigrationError) {
    return `[${err.code}] ${err.message}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}
