import type { AgentMessage } from "../types/agent.types";
import type { IShortTermMemory } from "../types/memory.types";
export declare class ShortTermMemory implements IShortTermMemory {
    private readonly windowSize;
    private messages;
    constructor(windowSize: number);
    add(message: AgentMessage): void;
    /**
     * Evicts the oldest evictable message(s) after the seed (index 0).
     * If the message at index 1 is an assistant message that contains
     * tool_use blocks, its paired user tool_result message at index 2
     * is evicted together with it.
     */
    private evictOldestRound;
    getWindow(): AgentMessage[];
    clear(): void;
    get size(): number;
}
