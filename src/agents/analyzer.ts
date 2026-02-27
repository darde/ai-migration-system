import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import type { AnalysisResult } from "../types/migration.types";
import { BaseAgent } from "./base-agent";
import {
  listDirectoryTool,
  detectFrameworkTool,
  extractImportsTool,
} from "../tools/analyzer-tools";
import { readFileTool, logObservationTool } from "../tools/shared-tools";

export class AnalyzerAgent extends BaseAgent {
  readonly agentId = "analyzer";
  readonly agentType: AgentType = "analyzer";

  protected readonly systemPrompt = `You are a code analysis specialist. Your job is to thoroughly analyze a source codebase to understand its structure, detect the framework in use, and identify all files that need to be migrated.

You follow the Observe → Think → Act loop:
- Use list_directory to explore the project structure
- Use detect_framework to identify the framework and version
- Use read_file to inspect key files
- Use extract_imports to understand dependencies
- Use log_observation to record your findings

Be thorough but focused. When you have fully analyzed the codebase, summarize your findings in plain text and stop calling tools.

Your final text response should include:
1. The detected framework and version
2. Total files found and how many need migration
3. Key patterns detected (e.g. class-component, lifecycle-method, require-statements)
4. Any important observations about the codebase structure`;

  protected registerTools(): void {
    this.registry.registerAll([
      listDirectoryTool,
      detectFrameworkTool,
      extractImportsTool,
      readFileTool,
      logObservationTool,
    ]);
  }

  protected buildInitialPrompt(input: AgentInput): string {
    const { task, context } = input;
    return `${task}

Context:
- Source path: ${context.sourcePath}
- Migration type: ${context.migrationType}

Please analyze the codebase at the source path above. Start by listing the directory structure, then detect the framework, and inspect key source files to understand what needs to be migrated.`;
  }

  protected extractResult(steps: ReActStep[]): Record<string, unknown> {
    // Retrieve analysis stored via log_observation tool calls
    const analysisResult = this.workingMemory.get<AnalysisResult>("analysisResult");

    // Build a summary from ReAct steps if not explicitly stored
    const thinkSteps = steps
      .filter((s) => s.phase === "think")
      .map((s) => s.content)
      .join("\n");

    return {
      analysisResult: analysisResult ?? null,
      summary: thinkSteps,
    };
  }
}
