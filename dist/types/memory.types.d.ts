import type { AgentMessage } from "./agent.types";
import type { MigrationSession, MigrationStep } from "./migration.types";
export interface IShortTermMemory {
    add(message: AgentMessage): void;
    getWindow(): AgentMessage[];
    clear(): void;
    readonly size: number;
}
export interface IWorkingMemory {
    session: MigrationSession | null;
    currentStep: MigrationStep | null;
    agentOutputs: Record<string, unknown>;
    set<T>(key: string, value: T): void;
    get<T>(key: string): T | undefined;
    reset(): void;
}
export interface ILongTermMemory {
    saveSession(session: MigrationSession): Promise<void>;
    loadSession(id: string): Promise<MigrationSession | null>;
    listSessions(): Promise<SessionSummary[]>;
    savePattern(pattern: LearnedPattern): Promise<void>;
    loadPatterns(migrationType: string): Promise<LearnedPattern[]>;
}
export interface SessionSummary {
    id: string;
    type: string;
    status: string;
    sourcePath: string;
    createdAt: number;
    completedAt?: number;
}
export interface LearnedPattern {
    id: string;
    migrationType: string;
    patternName: string;
    description: string;
    exampleBefore: string;
    exampleAfter: string;
    successRate: number;
    usedCount: number;
    lastUsed: number;
}
