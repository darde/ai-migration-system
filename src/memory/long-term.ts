import path from "path";
import type {
  ILongTermMemory,
  LearnedPattern,
  SessionSummary,
} from "../types/memory.types";
import type { MigrationSession } from "../types/migration.types";
import { ensureDir, readJsonFile, writeJsonFile } from "../utils/file-system";
import { DEFAULTS } from "../config/defaults";

export class LongTermMemory implements ILongTermMemory {
  private readonly sessionsDir: string;
  private readonly patternsDir: string;
  private readonly indexPath: string;

  constructor() {
    this.sessionsDir = DEFAULTS.SESSIONS_DIR;
    this.patternsDir = DEFAULTS.PATTERNS_DIR;
    this.indexPath = path.join(this.sessionsDir, "index.json");
  }

  async saveSession(session: MigrationSession): Promise<void> {
    await ensureDir(this.sessionsDir);
    const sessionPath = path.join(this.sessionsDir, `${session.id}.json`);
    await writeJsonFile(sessionPath, session);
    await this.updateIndex(session);
  }

  async loadSession(id: string): Promise<MigrationSession | null> {
    const sessionPath = path.join(this.sessionsDir, `${id}.json`);
    return readJsonFile<MigrationSession>(sessionPath);
  }

  async listSessions(): Promise<SessionSummary[]> {
    const index = await readJsonFile<SessionSummary[]>(this.indexPath);
    return index ?? [];
  }

  async savePattern(pattern: LearnedPattern): Promise<void> {
    await ensureDir(this.patternsDir);
    const patternPath = path.join(
      this.patternsDir,
      `${pattern.migrationType}.json`
    );
    const existing =
      (await readJsonFile<LearnedPattern[]>(patternPath)) ?? [];
    const idx = existing.findIndex((p) => p.patternName === pattern.patternName);
    if (idx >= 0) {
      existing[idx] = pattern;
    } else {
      existing.push(pattern);
    }
    await writeJsonFile(patternPath, existing);
  }

  async loadPatterns(migrationType: string): Promise<LearnedPattern[]> {
    const patternPath = path.join(this.patternsDir, `${migrationType}.json`);
    return (await readJsonFile<LearnedPattern[]>(patternPath)) ?? [];
  }

  private async updateIndex(session: MigrationSession): Promise<void> {
    const existing = (await readJsonFile<SessionSummary[]>(this.indexPath)) ?? [];
    const summary: SessionSummary = {
      id: session.id,
      type: session.type,
      status: session.status,
      sourcePath: session.sourcePath,
      createdAt: session.createdAt,
      completedAt:
        session.status === "completed" || session.status === "failed"
          ? session.updatedAt
          : undefined,
    };
    const idx = existing.findIndex((s) => s.id === session.id);
    if (idx >= 0) {
      existing[idx] = summary;
    } else {
      existing.push(summary);
    }
    await writeJsonFile(this.indexPath, existing);
  }
}
