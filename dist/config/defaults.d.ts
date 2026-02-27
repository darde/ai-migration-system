export declare const DEFAULTS: {
    readonly MODEL_ID: "claude-sonnet-4-6";
    readonly MAX_TOKENS: 8096;
    readonly SHORT_TERM_WINDOW: 20;
    readonly MAX_REACT_ITERATIONS: 15;
    readonly MAX_CONCURRENT_STEPS: 1;
    readonly DATA_DIR: string;
    readonly SESSIONS_DIR: string;
    readonly PATTERNS_DIR: string;
    readonly SUPPORTED_MIGRATION_TYPES: readonly ["react-class-to-hooks", "commonjs-to-esm", "express-to-fastify", "custom"];
    readonly ALLOWED_COMMANDS: readonly ["prettier", "eslint", "tsc"];
    readonly LOG_LEVEL: "info";
};
export type SupportedMigrationType = (typeof DEFAULTS.SUPPORTED_MIGRATION_TYPES)[number];
export type AllowedCommand = (typeof DEFAULTS.ALLOWED_COMMANDS)[number];
