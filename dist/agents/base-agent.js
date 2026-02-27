"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseAgent = void 0;
const short_term_1 = require("../memory/short-term");
const registry_1 = require("../tools/registry");
const logger_1 = require("../utils/logger");
const error_handler_1 = require("../utils/error-handler");
const defaults_1 = require("../config/defaults");
class BaseAgent {
    registry;
    memory;
    client;
    workingMemory;
    logger;
    maxIterations;
    constructor(client, workingMemory, options = {}) {
        this.client = client;
        this.workingMemory = workingMemory;
        this.registry = new registry_1.ToolRegistry();
        this.memory = new short_term_1.ShortTermMemory(options.windowSize ?? defaults_1.DEFAULTS.SHORT_TERM_WINDOW);
        this.maxIterations = options.maxIterations ?? defaults_1.DEFAULTS.MAX_REACT_ITERATIONS;
        this.logger = new logger_1.Logger("info", options.verbose ?? false);
        this.registerTools();
    }
    async run(input) {
        const steps = [];
        this.memory.clear();
        const sessionId = this.workingMemory.session?.id ?? "unknown";
        const toolContext = {
            sessionId,
            workingMemory: this.workingMemory,
            logger: this.logger,
        };
        // Observe: seed the conversation with the task
        const initialMessage = {
            role: "user",
            content: this.buildInitialPrompt(input),
        };
        this.memory.add(initialMessage);
        steps.push({
            phase: "observe",
            content: initialMessage.content,
            timestamp: Date.now(),
        });
        for (let iteration = 0; iteration < this.maxIterations; iteration++) {
            // Think + Act: call Claude
            let response;
            try {
                response = await (0, error_handler_1.withRetry)(() => this.client.messages.create({
                    model: defaults_1.DEFAULTS.MODEL_ID,
                    max_tokens: defaults_1.DEFAULTS.MAX_TOKENS,
                    system: this.systemPrompt,
                    tools: this.registry.getDefinitions(),
                    messages: this.memory
                        .getWindow()
                        .map((m) => ({ role: m.role, content: m.content })),
                }));
            }
            catch (err) {
                return {
                    success: false,
                    result: {},
                    steps,
                    error: `API error: ${err instanceof Error ? err.message : String(err)}`,
                };
            }
            // Store assistant message in short-term memory
            const assistantContent = response.content;
            this.memory.add({ role: "assistant", content: assistantContent });
            // Parse text and tool calls from response
            const toolCalls = [];
            let textContent = "";
            for (const block of assistantContent) {
                if (block.type === "text" && block.text) {
                    textContent += block.text;
                }
                else if (block.type === "tool_use" && block.id && block.name) {
                    toolCalls.push({
                        id: block.id,
                        name: block.name,
                        input: (block.input ?? {}),
                    });
                }
            }
            if (textContent) {
                steps.push({
                    phase: "think",
                    content: textContent,
                    timestamp: Date.now(),
                });
                this.logger.reactStep("think", textContent);
            }
            // Terminate: no tool calls means the agent is done reasoning
            if (toolCalls.length === 0 || response.stop_reason === "end_turn") {
                return {
                    success: true,
                    result: this.extractResult(steps),
                    steps,
                };
            }
            // Act + Observe: execute tools and feed results back
            const toolResultBlocks = [];
            for (const toolCall of toolCalls) {
                steps.push({
                    phase: "act",
                    content: `${toolCall.name}(${JSON.stringify(toolCall.input)})`,
                    toolCall,
                    timestamp: Date.now(),
                });
                this.logger.reactStep("act", toolCall.name);
                let resultContent;
                let isError = false;
                try {
                    const result = await this.registry.dispatch(toolCall.name, toolCall.input, toolContext);
                    resultContent = JSON.stringify(result);
                }
                catch (err) {
                    resultContent = JSON.stringify({
                        error: err instanceof Error ? err.message : String(err),
                    });
                    isError = true;
                }
                steps.push({
                    phase: "observe",
                    content: resultContent,
                    toolResult: {
                        toolCallId: toolCall.id,
                        content: resultContent,
                        isError,
                    },
                    timestamp: Date.now(),
                });
                this.logger.reactStep("observe", resultContent);
                toolResultBlocks.push({
                    type: "tool_result",
                    tool_use_id: toolCall.id,
                    content: resultContent,
                });
            }
            // Feed observations back into short-term memory
            this.memory.add({ role: "user", content: toolResultBlocks });
        }
        return {
            success: false,
            result: {},
            steps,
            error: `Max iterations (${this.maxIterations}) reached without completion`,
        };
    }
    reset() {
        this.memory.clear();
    }
}
exports.BaseAgent = BaseAgent;
//# sourceMappingURL=base-agent.js.map