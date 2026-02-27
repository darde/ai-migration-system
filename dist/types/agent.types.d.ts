import type { ToolCall, ToolDefinition, ToolResult } from "./tool.types";
export type ReActPhase = "observe" | "think" | "act";
export interface ReActStep {
    phase: ReActPhase;
    content: string;
    toolCall?: ToolCall;
    toolResult?: ToolResult;
    timestamp: number;
}
export type MessageContent = string | ContentBlock[];
export interface ContentBlock {
    type: "text" | "tool_use" | "tool_result";
    text?: string;
    id?: string;
    name?: string;
    input?: Record<string, unknown>;
    tool_use_id?: string;
    content?: string | ContentBlock[];
}
export interface AgentMessage {
    role: "user" | "assistant";
    content: MessageContent;
}
export interface AgentConfig {
    agentId: string;
    agentType: AgentType;
    systemPrompt: string;
    tools: ToolDefinition[];
    shortTermWindowSize: number;
    maxReActIterations: number;
}
export type AgentType = "orchestrator" | "analyzer" | "planner" | "executor" | "verifier";
export interface IAgent {
    agentId: string;
    agentType: AgentType;
    run(input: AgentInput): Promise<AgentOutput>;
    reset(): void;
}
export interface AgentInput {
    task: string;
    context: Record<string, unknown>;
}
export interface AgentOutput {
    success: boolean;
    result: Record<string, unknown>;
    steps: ReActStep[];
    error?: string;
}
