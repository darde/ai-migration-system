"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMigrateCommand = validateMigrateCommand;
exports.validateResumeCommand = validateResumeCommand;
exports.validateStatusCommand = validateStatusCommand;
exports.isKnownCommand = isKnownCommand;
exports.isSupportedMigrationType = isSupportedMigrationType;
const path_1 = __importDefault(require("path"));
const defaults_1 = require("../config/defaults");
const error_handler_1 = require("../utils/error-handler");
function validateMigrateCommand(flags) {
    if (!flags.source) {
        throw new error_handler_1.MigrationError("INVALID_CONFIG", "Missing required flag: --source <path>");
    }
    const migrationType = flags.type ?? "custom";
    const sourcePath = path_1.default.resolve(flags.source);
    const outputPath = flags.output
        ? path_1.default.resolve(flags.output)
        : sourcePath + "-migrated";
    return {
        sourcePath,
        outputPath,
        migrationType,
        dryRun: flags.dryRun ?? false,
        verbose: flags.verbose ?? false,
        maxSteps: flags.maxSteps,
        startFrom: flags.startFrom,
    };
}
function validateResumeCommand(flags) {
    if (!flags.sessionId) {
        throw new error_handler_1.MigrationError("INVALID_CONFIG", "Missing required flag: --session <id>");
    }
    return { sessionId: flags.sessionId, verbose: flags.verbose ?? false };
}
function validateStatusCommand(flags) {
    if (!flags.sessionId) {
        throw new error_handler_1.MigrationError("INVALID_CONFIG", "Missing required flag: --session <id>");
    }
    return { sessionId: flags.sessionId };
}
function isKnownCommand(cmd) {
    const known = [
        "migrate",
        "status",
        "history",
        "resume",
        "help",
        "version",
    ];
    return known.includes(cmd);
}
function isSupportedMigrationType(type) {
    return defaults_1.DEFAULTS.SUPPORTED_MIGRATION_TYPES.includes(type);
}
//# sourceMappingURL=commands.js.map