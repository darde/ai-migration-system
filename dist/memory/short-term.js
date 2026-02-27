"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortTermMemory = void 0;
class ShortTermMemory {
    windowSize;
    messages = [];
    constructor(windowSize) {
        this.windowSize = windowSize;
    }
    add(message) {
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
    evictOldestRound() {
        if (this.messages.length <= 1)
            return;
        const candidate = this.messages[1];
        const hasToolUse = Array.isArray(candidate.content) &&
            candidate.content.some((b) => b.type === "tool_use");
        if (candidate.role === "assistant" &&
            hasToolUse &&
            this.messages.length > 2) {
            // Drop the tool_use assistant message AND the tool_result user message
            this.messages.splice(1, 2);
        }
        else {
            this.messages.splice(1, 1);
        }
    }
    getWindow() {
        return [...this.messages];
    }
    clear() {
        this.messages = [];
    }
    get size() {
        return this.messages.length;
    }
}
exports.ShortTermMemory = ShortTermMemory;
//# sourceMappingURL=short-term.js.map