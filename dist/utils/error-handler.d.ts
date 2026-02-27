export type ErrorCode = "API_ERROR" | "RATE_LIMIT" | "INVALID_CONFIG" | "FILE_NOT_FOUND" | "PARSE_ERROR" | "SESSION_NOT_FOUND" | "MAX_ITERATIONS" | "COMMAND_FAILED" | "UNKNOWN";
export declare class MigrationError extends Error {
    readonly code: ErrorCode;
    readonly cause?: unknown | undefined;
    constructor(code: ErrorCode, message: string, cause?: unknown | undefined);
}
export declare function isRateLimitError(err: unknown): boolean;
export declare function withRetry<T>(fn: () => Promise<T>, maxAttempts?: number, baseDelayMs?: number): Promise<T>;
export declare function sleep(ms: number): Promise<void>;
export declare function formatError(err: unknown): string;
