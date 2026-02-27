import type { MigrationSession, MigrationStep } from "../types/migration.types";
import type { IWorkingMemory } from "../types/memory.types";
declare class WorkingMemoryImpl implements IWorkingMemory {
    session: MigrationSession | null;
    currentStep: MigrationStep | null;
    agentOutputs: Record<string, unknown>;
    private store;
    set<T>(key: string, value: T): void;
    get<T>(key: string): T | undefined;
    reset(): void;
}
export declare const workingMemory: WorkingMemoryImpl;
export type { IWorkingMemory };
