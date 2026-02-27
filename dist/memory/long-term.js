"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LongTermMemory = void 0;
const path_1 = __importDefault(require("path"));
const file_system_1 = require("../utils/file-system");
const defaults_1 = require("../config/defaults");
class LongTermMemory {
    sessionsDir;
    patternsDir;
    indexPath;
    constructor() {
        this.sessionsDir = defaults_1.DEFAULTS.SESSIONS_DIR;
        this.patternsDir = defaults_1.DEFAULTS.PATTERNS_DIR;
        this.indexPath = path_1.default.join(this.sessionsDir, "index.json");
    }
    async saveSession(session) {
        await (0, file_system_1.ensureDir)(this.sessionsDir);
        const sessionPath = path_1.default.join(this.sessionsDir, `${session.id}.json`);
        await (0, file_system_1.writeJsonFile)(sessionPath, session);
        await this.updateIndex(session);
    }
    async loadSession(id) {
        const sessionPath = path_1.default.join(this.sessionsDir, `${id}.json`);
        return (0, file_system_1.readJsonFile)(sessionPath);
    }
    async listSessions() {
        const index = await (0, file_system_1.readJsonFile)(this.indexPath);
        return index ?? [];
    }
    async savePattern(pattern) {
        await (0, file_system_1.ensureDir)(this.patternsDir);
        const patternPath = path_1.default.join(this.patternsDir, `${pattern.migrationType}.json`);
        const existing = (await (0, file_system_1.readJsonFile)(patternPath)) ?? [];
        const idx = existing.findIndex((p) => p.patternName === pattern.patternName);
        if (idx >= 0) {
            existing[idx] = pattern;
        }
        else {
            existing.push(pattern);
        }
        await (0, file_system_1.writeJsonFile)(patternPath, existing);
    }
    async loadPatterns(migrationType) {
        const patternPath = path_1.default.join(this.patternsDir, `${migrationType}.json`);
        return (await (0, file_system_1.readJsonFile)(patternPath)) ?? [];
    }
    async updateIndex(session) {
        const existing = (await (0, file_system_1.readJsonFile)(this.indexPath)) ?? [];
        const summary = {
            id: session.id,
            type: session.type,
            status: session.status,
            sourcePath: session.sourcePath,
            createdAt: session.createdAt,
            completedAt: session.status === "completed" || session.status === "failed"
                ? session.updatedAt
                : undefined,
        };
        const idx = existing.findIndex((s) => s.id === session.id);
        if (idx >= 0) {
            existing[idx] = summary;
        }
        else {
            existing.push(summary);
        }
        await (0, file_system_1.writeJsonFile)(this.indexPath, existing);
    }
}
exports.LongTermMemory = LongTermMemory;
//# sourceMappingURL=long-term.js.map