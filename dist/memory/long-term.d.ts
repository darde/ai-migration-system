import type { ILongTermMemory, LearnedPattern, SessionSummary } from "../types/memory.types";
import type { MigrationSession } from "../types/migration.types";
export declare class LongTermMemory implements ILongTermMemory {
    private readonly sessionsDir;
    private readonly patternsDir;
    private readonly indexPath;
    constructor();
    saveSession(session: MigrationSession): Promise<void>;
    loadSession(id: string): Promise<MigrationSession | null>;
    listSessions(): Promise<SessionSummary[]>;
    savePattern(pattern: LearnedPattern): Promise<void>;
    loadPatterns(migrationType: string): Promise<LearnedPattern[]>;
    private updateIndex;
}
