import type {
  MigrationSession,
  MigrationStep,
} from "../types/migration.types";
import type { IWorkingMemory } from "../types/memory.types";

class WorkingMemoryImpl implements IWorkingMemory {
  session: MigrationSession | null = null;
  currentStep: MigrationStep | null = null;
  agentOutputs: Record<string, unknown> = {};
  private store: Map<string, unknown> = new Map();

  set<T>(key: string, value: T): void {
    this.store.set(key, value);
  }

  get<T>(key: string): T | undefined {
    return this.store.get(key) as T | undefined;
  }

  reset(): void {
    this.session = null;
    this.currentStep = null;
    this.agentOutputs = {};
    this.store.clear();
  }
}

// Singleton export for use throughout a migration run
export const workingMemory = new WorkingMemoryImpl();
export type { IWorkingMemory };
