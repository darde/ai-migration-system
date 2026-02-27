import type { AgentMessage, ContentBlock } from "../types/agent.types";
import type { IShortTermMemory } from "../types/memory.types";

export class ShortTermMemory implements IShortTermMemory {
  private messages: AgentMessage[] = [];

  constructor(private readonly windowSize: number) {}

  add(message: AgentMessage): void {
    this.messages.push(message);
    // Evict one round at a time to stay within the window.
    // Always evict complete tool_use + tool_result pairs so the API
    // never receives an orphaned tool_result without its tool_use.
    while (this.messages.length > this.windowSize) {
      this.evictOldestRound();
    }
  }

  /**
   * Evicts the oldest evictable message(s) after the seed (index 0).
   * If the message at index 1 is an assistant message that contains
   * tool_use blocks, its paired user tool_result message at index 2
   * is evicted together with it.
   */
  private evictOldestRound(): void {
    if (this.messages.length <= 1) return;

    const candidate = this.messages[1];
    const hasToolUse =
      Array.isArray(candidate.content) &&
      (candidate.content as ContentBlock[]).some((b) => b.type === "tool_use");

    if (
      candidate.role === "assistant" &&
      hasToolUse &&
      this.messages.length > 2
    ) {
      // Drop the tool_use assistant message AND the tool_result user message
      this.messages.splice(1, 2);
    } else {
      this.messages.splice(1, 1);
    }
  }

  getWindow(): AgentMessage[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages = [];
  }

  get size(): number {
    return this.messages.length;
  }
}
