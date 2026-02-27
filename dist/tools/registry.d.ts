import type { RegisteredTool, ToolContext, ToolDefinition } from "../types/tool.types";
export declare class ToolRegistry {
    private tools;
    register(tool: RegisteredTool): void;
    registerAll(tools: RegisteredTool[]): void;
    getDefinitions(): ToolDefinition[];
    dispatch(name: string, input: Record<string, unknown>, context: ToolContext): Promise<unknown>;
    has(name: string): boolean;
    list(): string[];
}
