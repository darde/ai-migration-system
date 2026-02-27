import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import { BaseAgent } from "./base-agent";
export declare class AnalyzerAgent extends BaseAgent {
    readonly agentId = "analyzer";
    readonly agentType: AgentType;
    protected readonly systemPrompt = "You are a code analysis specialist. Your job is to thoroughly analyze a source codebase to understand its structure, detect the framework in use, and identify all files that need to be migrated.\n\nYou follow the Observe \u2192 Think \u2192 Act loop:\n- Use list_directory to explore the project structure\n- Use detect_framework to identify the framework and version\n- Use read_file to inspect key files\n- Use extract_imports to understand dependencies\n- Use log_observation to record your findings\n\nBe thorough but focused. When you have fully analyzed the codebase, summarize your findings in plain text and stop calling tools.\n\nYour final text response should include:\n1. The detected framework and version\n2. Total files found and how many need migration\n3. Key patterns detected (e.g. class-component, lifecycle-method, require-statements)\n4. Any important observations about the codebase structure";
    protected registerTools(): void;
    protected buildInitialPrompt(input: AgentInput): string;
    protected extractResult(steps: ReActStep[]): Record<string, unknown>;
}
