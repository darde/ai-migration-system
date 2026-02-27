import path from "path";
import type { CLICommand, CLIFlags } from "../types/cli.types";
import { DEFAULTS } from "../config/defaults";
import { MigrationError } from "../utils/error-handler";

export interface ValidatedMigrateOptions {
  sourcePath: string;
  outputPath: string;
  migrationType: string;
  dryRun: boolean;
  verbose: boolean;
  maxSteps?: number;
  startFrom?: number;
}

export interface ValidatedResumeOptions {
  sessionId: string;
  verbose: boolean;
}

export interface ValidatedStatusOptions {
  sessionId: string;
}

export function validateMigrateCommand(flags: CLIFlags): ValidatedMigrateOptions {
  if (!flags.source) {
    throw new MigrationError(
      "INVALID_CONFIG",
      "Missing required flag: --source <path>"
    );
  }

  const migrationType = flags.type ?? "custom";
  const sourcePath = path.resolve(flags.source);
  const outputPath = flags.output
    ? path.resolve(flags.output)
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

export function validateResumeCommand(flags: CLIFlags): ValidatedResumeOptions {
  if (!flags.sessionId) {
    throw new MigrationError(
      "INVALID_CONFIG",
      "Missing required flag: --session <id>"
    );
  }
  return { sessionId: flags.sessionId, verbose: flags.verbose ?? false };
}

export function validateStatusCommand(flags: CLIFlags): ValidatedStatusOptions {
  if (!flags.sessionId) {
    throw new MigrationError(
      "INVALID_CONFIG",
      "Missing required flag: --session <id>"
    );
  }
  return { sessionId: flags.sessionId };
}

export function isKnownCommand(cmd: string): cmd is CLICommand {
  const known: CLICommand[] = [
    "migrate",
    "status",
    "history",
    "resume",
    "help",
    "version",
  ];
  return known.includes(cmd as CLICommand);
}

export function isSupportedMigrationType(type: string): boolean {
  return (DEFAULTS.SUPPORTED_MIGRATION_TYPES as readonly string[]).includes(
    type
  );
}
