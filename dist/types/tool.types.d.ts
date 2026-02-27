import type Anthropic from "@anthropic-ai/sdk";
export type ToolDefinition = Anthropic.Tool;
export interface ToolCall {
    id: string;
    name: string;
    input: Record<string, unknown>;
}
export interface ToolResult {
    toolCallId: string;
    content: string;
    isError: boolean;
}
export interface ToolContext {
    sessionId: string;
    workingMemory: import("./memory.types").IWorkingMemory;
    logger: import("../utils/logger").Logger;
}
export type ToolHandler = (input: Record<string, unknown>, context: ToolContext) => Promise<unknown>;
export interface RegisteredTool {
    definition: ToolDefinition;
    handler: ToolHandler;
}
