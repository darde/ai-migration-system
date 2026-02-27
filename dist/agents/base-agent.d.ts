import Anthropic from "@anthropic-ai/sdk";
import type { AgentInput, AgentOutput, AgentType, IAgent, ReActStep } from "../types/agent.types";
import type { IWorkingMemory } from "../types/memory.types";
import { ShortTermMemory } from "../memory/short-term";
import { ToolRegistry } from "../tools/registry";
import { Logger } from "../utils/logger";
export interface BaseAgentOptions {
    windowSize?: number;
    maxIterations?: number;
    verbose?: boolean;
}
export declare abstract class BaseAgent implements IAgent {
    abstract readonly agentId: string;
    abstract readonly agentType: AgentType;
    protected abstract readonly systemPrompt: string;
    protected readonly registry: ToolRegistry;
    protected readonly memory: ShortTermMemory;
    protected readonly client: Anthropic;
    protected readonly workingMemory: IWorkingMemory;
    protected readonly logger: Logger;
    private readonly maxIterations;
    constructor(client: Anthropic, workingMemory: IWorkingMemory, options?: BaseAgentOptions);
    protected abstract registerTools(): void;
    protected abstract buildInitialPrompt(input: AgentInput): string;
    protected abstract extractResult(steps: ReActStep[]): Record<string, unknown>;
    run(input: AgentInput): Promise<AgentOutput>;
    reset(): void;
}
