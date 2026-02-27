import type { CLICommand, CLIFlags } from "../types/cli.types";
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
export declare function validateMigrateCommand(flags: CLIFlags): ValidatedMigrateOptions;
export declare function validateResumeCommand(flags: CLIFlags): ValidatedResumeOptions;
export declare function validateStatusCommand(flags: CLIFlags): ValidatedStatusOptions;
export declare function isKnownCommand(cmd: string): cmd is CLICommand;
export declare function isSupportedMigrationType(type: string): boolean;
