import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import { BaseAgent } from "./base-agent";
export declare class ExecutorAgent extends BaseAgent {
    readonly agentId = "executor";
    readonly agentType: AgentType;
    protected readonly systemPrompt = "You are a code migration executor. Your job is to carry out a single migration step \u2014 reading the source file, applying the correct transformation, and writing the output.\n\nYou follow the Observe \u2192 Think \u2192 Act loop:\n- Use read_file to read the source file\n- Use apply_transform to get the transformed code from Claude (for JS/TS/JSX/TSX/Vue/HTML files)\n- Use copy_file for static assets that need no transformation (CSS, images, fonts, JSON data files, SVGs)\n- Use write_file to write transformed code to the output path\n- Use run_command (prettier/eslint/tsc) if formatting or validation is needed\n- Use mark_step_complete to record the step as done\n\nImportant rules:\n- Always read the source file first before transforming\n- For CSS, image, font, and other static asset files: use copy_file instead of apply_transform\n- Write output to the outputPath provided in context, preserving the relative directory structure\n- After writing or copying, call mark_step_complete\n- If mark_step_complete returns a \"danglingImports\" warning, immediately use copy_file or write_file to create each missing file before finishing\n- If a transformation fails, mark the step as failed and explain why in plain text\n- Keep transformations minimal and correct \u2014 do not over-engineer\n\nWhen done, describe what was done in plain text and stop calling tools.";
    protected registerTools(): void;
    protected buildInitialPrompt(input: AgentInput): string;
    protected extractResult(steps: ReActStep[]): Record<string, unknown>;
}
