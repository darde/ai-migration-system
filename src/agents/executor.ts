import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import type { MigrationStep } from "../types/migration.types";
import { BaseAgent } from "./base-agent";
import {
  copyFileTool,
  writeFileTool,
  applyTransformTool,
  runCommandTool,
  markStepCompleteTool,
} from "../tools/executor-tools";
import { readFileTool } from "../tools/shared-tools";

export class ExecutorAgent extends BaseAgent {
  readonly agentId = "executor";
  readonly agentType: AgentType = "executor";

  protected readonly systemPrompt = `You are a code migration executor. Your job is to carry out a single migration step — reading the source file, applying the correct transformation, and writing the output.

You follow the Observe → Think → Act loop:
- Use read_file to read the source file
- Use apply_transform to get the transformed code from Claude (for JS/TS/JSX/TSX/Vue/HTML files)
- Use copy_file for static assets that need no transformation (CSS, images, fonts, JSON data files, SVGs)
- Use write_file to write transformed code to the output path
- Use run_command (prettier/eslint/tsc) if formatting or validation is needed
- Use mark_step_complete to record the step as done

Important rules:
- Always read the source file first before transforming
- For CSS, image, font, and other static asset files: use copy_file instead of apply_transform
- Write output to the outputPath provided in context, preserving the relative directory structure
- After writing or copying, call mark_step_complete
- If mark_step_complete returns a "danglingImports" warning, immediately use copy_file or write_file to create each missing file before finishing
- If a transformation fails, mark the step as failed and explain why in plain text
- Keep transformations minimal and correct — do not over-engineer

When done, describe what was done in plain text and stop calling tools.`;

  protected registerTools(): void {
    this.registry.registerAll([
      readFileTool,
      copyFileTool,
      writeFileTool,
      applyTransformTool,
      runCommandTool,
      markStepCompleteTool,
    ]);
  }

  protected buildInitialPrompt(input: AgentInput): string {
    const { context } = input;
    const step = context.step as MigrationStep;

    return `Execute this migration step:

Step ID: ${step.id}
Step ${step.order}: ${step.title}
Description: ${step.description}
Action: ${step.action}
File: ${step.filePath}
Output path: ${context.outputPath}
Migration type: ${context.migrationType}

Source directory: ${context.sourcePath}

Please:
1. Read the source file
2. If the file is a static asset (CSS, image, font, SVG, JSON data): use copy_file to copy it unchanged
3. Otherwise: apply the appropriate transformation using apply_transform, then write_file
4. Mark the step as complete`;
  }

  protected extractResult(steps: ReActStep[]): Record<string, unknown> {
    const thinkSteps = steps
      .filter((s) => s.phase === "think")
      .map((s) => s.content)
      .join("\n");
    return { summary: thinkSteps };
  }
}
