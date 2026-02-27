import Anthropic from "@anthropic-ai/sdk";
import type { IWorkingMemory } from "../types/memory.types";
import type { LongTermMemory } from "../memory/long-term";
export interface OrchestratorOptions {
    dryRun?: boolean;
    verbose?: boolean;
    maxSteps?: number;
    startFrom?: number;
}
export declare class Orchestrator {
    private readonly client;
    private readonly workingMemory;
    private readonly longTermMemory;
    private readonly options;
    private readonly analyzer;
    private readonly planner;
    private readonly executor;
    private readonly verifier;
    private readonly logger;
    constructor(client: Anthropic, workingMemory: IWorkingMemory, longTermMemory: LongTermMemory, options?: OrchestratorOptions);
    run(sourcePath: string, outputPath: string, migrationType: string): Promise<void>;
    resume(sessionId: string): Promise<void>;
    private runPhase1Analyze;
    private runPhase2Plan;
    private runPhase3Execute;
    private runPhase4Verify;
    private resolveOutputPath;
}
