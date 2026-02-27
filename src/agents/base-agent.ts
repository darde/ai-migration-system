import Anthropic from "@anthropic-ai/sdk";
import type {
  AgentInput,
  AgentMessage,
  AgentOutput,
  AgentType,
  ContentBlock,
  IAgent,
  ReActStep,
} from "../types/agent.types";
import type { ToolCall } from "../types/tool.types";
import type { IWorkingMemory } from "../types/memory.types";
import { ShortTermMemory } from "../memory/short-term";
import { ToolRegistry } from "../tools/registry";
import { Logger } from "../utils/logger";
import { withRetry, MigrationError } from "../utils/error-handler";
import { DEFAULTS } from "../config/defaults";

export interface BaseAgentOptions {
  windowSize?: number;
  maxIterations?: number;
  verbose?: boolean;
}

export abstract class BaseAgent implements IAgent {
  abstract readonly agentId: string;
  abstract readonly agentType: AgentType;
  protected abstract readonly systemPrompt: string;

  protected readonly registry: ToolRegistry;
  protected readonly memory: ShortTermMemory;
  protected readonly client: Anthropic;
  protected readonly workingMemory: IWorkingMemory;
  protected readonly logger: Logger;
  private readonly maxIterations: number;

  constructor(
    client: Anthropic,
    workingMemory: IWorkingMemory,
    options: BaseAgentOptions = {}
  ) {
    this.client = client;
    this.workingMemory = workingMemory;
    this.registry = new ToolRegistry();
    this.memory = new ShortTermMemory(
      options.windowSize ?? DEFAULTS.SHORT_TERM_WINDOW
    );
    this.maxIterations = options.maxIterations ?? DEFAULTS.MAX_REACT_ITERATIONS;
    this.logger = new Logger("info", options.verbose ?? false);
    this.registerTools();
  }

  protected abstract registerTools(): void;
  protected abstract buildInitialPrompt(input: AgentInput): string;
  protected abstract extractResult(steps: ReActStep[]): Record<string, unknown>;

  async run(input: AgentInput): Promise<AgentOutput> {
    const steps: ReActStep[] = [];
    this.memory.clear();

    const sessionId = this.workingMemory.session?.id ?? "unknown";
    const toolContext = {
      sessionId,
      workingMemory: this.workingMemory,
      logger: this.logger,
    };

    // Observe: seed the conversation with the task
    const initialMessage: AgentMessage = {
      role: "user",
      content: this.buildInitialPrompt(input),
    };
    this.memory.add(initialMessage);
    steps.push({
      phase: "observe",
      content: initialMessage.content as string,
      timestamp: Date.now(),
    });

    for (let iteration = 0; iteration < this.maxIterations; iteration++) {
      // Think + Act: call Claude
      let response: Awaited<ReturnType<typeof this.client.messages.create>>;
      try {
        response = await withRetry(() =>
          this.client.messages.create({
            model: DEFAULTS.MODEL_ID,
            max_tokens: DEFAULTS.MAX_TOKENS,
            system: this.systemPrompt,
            tools: this.registry.getDefinitions(),
            messages: this.memory
              .getWindow()
              .map((m) => ({ role: m.role, content: m.content })) as Anthropic.MessageParam[],
          })
        );
      } catch (err) {
        return {
          success: false,
          result: {},
          steps,
          error: `API error: ${err instanceof Error ? err.message : String(err)}`,
        };
      }

      // Store assistant message in short-term memory
      const assistantContent = response.content as ContentBlock[];
      this.memory.add({ role: "assistant", content: assistantContent });

      // Parse text and tool calls from response
      const toolCalls: ToolCall[] = [];
      let textContent = "";

      for (const block of assistantContent) {
        if (block.type === "text" && block.text) {
          textContent += block.text;
        } else if (block.type === "tool_use" && block.id && block.name) {
          toolCalls.push({
            id: block.id,
            name: block.name,
            input: (block.input ?? {}) as Record<string, unknown>,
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
      const toolResultBlocks: ContentBlock[] = [];

      for (const toolCall of toolCalls) {
        steps.push({
          phase: "act",
          content: `${toolCall.name}(${JSON.stringify(toolCall.input)})`,
          toolCall,
          timestamp: Date.now(),
        });
        this.logger.reactStep("act", toolCall.name);

        let resultContent: string;
        let isError = false;

        try {
          const result = await this.registry.dispatch(
            toolCall.name,
            toolCall.input,
            toolContext
          );
          resultContent = JSON.stringify(result);
        } catch (err) {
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

  reset(): void {
    this.memory.clear();
  }
}
