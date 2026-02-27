"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MigrationError = void 0;
exports.isRateLimitError = isRateLimitError;
exports.withRetry = withRetry;
exports.sleep = sleep;
exports.formatError = formatError;
class MigrationError extends Error {
    code;
    cause;
    constructor(code, message, cause) {
        super(message);
        this.code = code;
        this.cause = cause;
        this.name = "MigrationError";
    }
}
exports.MigrationError = MigrationError;
function isRateLimitError(err) {
    if (err instanceof Error) {
        return (err.message.includes("rate limit") ||
            err.message.includes("529") ||
            err.message.includes("overloaded"));
    }
    return false;
}
async function withRetry(fn, maxAttempts = 3, baseDelayMs = 1000) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        }
        catch (err) {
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
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function formatError(err) {
    if (err instanceof MigrationError) {
        return `[${err.code}] ${err.message}`;
    }
    if (err instanceof Error) {
        return err.message;
    }
    return String(err);
}
//# sourceMappingURL=error-handler.js.map