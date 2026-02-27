"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULTS = void 0;
const path_1 = __importDefault(require("path"));
const DATA_DIR = path_1.default.join(process.cwd(), "data", "migrations");
exports.DEFAULTS = {
    MODEL_ID: "claude-sonnet-4-6",
    MAX_TOKENS: 8096,
    SHORT_TERM_WINDOW: 20,
    MAX_REACT_ITERATIONS: 15,
    MAX_CONCURRENT_STEPS: 1,
    DATA_DIR,
    SESSIONS_DIR: path_1.default.join(DATA_DIR, "sessions"),
    PATTERNS_DIR: path_1.default.join(DATA_DIR, "patterns"),
    SUPPORTED_MIGRATION_TYPES: [
        "react-class-to-hooks",
        "commonjs-to-esm",
        "express-to-fastify",
        "custom",
    ],
    ALLOWED_COMMANDS: ["prettier", "eslint", "tsc"],
    LOG_LEVEL: "info",
};
//# sourceMappingURL=defaults.js.map