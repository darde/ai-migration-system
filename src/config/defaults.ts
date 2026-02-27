import path from "path";

const DATA_DIR = path.join(process.cwd(), "data", "migrations");

export const DEFAULTS = {
  MODEL_ID: "claude-sonnet-4-6",
  MAX_TOKENS: 8096,
  SHORT_TERM_WINDOW: 20,
  MAX_REACT_ITERATIONS: 15,
  MAX_CONCURRENT_STEPS: 1,
  DATA_DIR,
  SESSIONS_DIR: path.join(DATA_DIR, "sessions"),
  PATTERNS_DIR: path.join(DATA_DIR, "patterns"),
  SUPPORTED_MIGRATION_TYPES: [
    "react-class-to-hooks",
    "commonjs-to-esm",
    "express-to-fastify",
    "custom",
  ] as const,
  ALLOWED_COMMANDS: ["prettier", "eslint", "tsc"] as const,
  LOG_LEVEL: "info" as const,
} as const;

export type SupportedMigrationType =
  (typeof DEFAULTS.SUPPORTED_MIGRATION_TYPES)[number];
export type AllowedCommand = (typeof DEFAULTS.ALLOWED_COMMANDS)[number];
