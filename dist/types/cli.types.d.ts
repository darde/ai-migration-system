export interface ParsedCommand {
    command: CLICommand;
    flags: CLIFlags;
    args: string[];
}
export type CLICommand = "migrate" | "status" | "history" | "resume" | "help" | "version";
export interface CLIFlags {
    source?: string;
    output?: string;
    type?: string;
    sessionId?: string;
    dryRun?: boolean;
    verbose?: boolean;
    maxSteps?: number;
    startFrom?: number;
}
