import type {
  RegisteredTool,
  ToolContext,
  ToolDefinition,
} from "../types/tool.types";
import { MigrationError } from "../utils/error-handler";

export class ToolRegistry {
  private tools: Map<string, RegisteredTool> = new Map();

  register(tool: RegisteredTool): void {
    this.tools.set(tool.definition.name, tool);
  }

  registerAll(tools: RegisteredTool[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  getDefinitions(): ToolDefinition[] {
    return [...this.tools.values()].map((t) => t.definition);
  }

  async dispatch(
    name: string,
    input: Record<string, unknown>,
    context: ToolContext
  ): Promise<unknown> {
    const registered = this.tools.get(name);
    if (!registered) {
      throw new MigrationError(
        "UNKNOWN",
        `Tool not found in registry: ${name}`
      );
    }
    try {
      return await registered.handler(input, context);
    } catch (err) {
      throw new MigrationError(
        "UNKNOWN",
        `Tool '${name}' threw an error: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  list(): string[] {
    return [...this.tools.keys()];
  }
}
