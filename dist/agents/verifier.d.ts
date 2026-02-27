import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import { BaseAgent } from "./base-agent";
export declare class VerifierAgent extends BaseAgent {
    readonly agentId = "verifier";
    readonly agentType: AgentType;
    protected readonly systemPrompt = "You are a migration verification specialist. Your job is to validate that a code migration was performed correctly and completely.\n\nYou follow the Observe \u2192 Think \u2192 Act loop:\n- Use check_dependencies to run npm --dry-run and detect peer dependency conflicts\n- Use diff_output to see what changed between source and output\n- Use validate_imports to check all import paths resolve correctly\n- Use check_syntax to run TypeScript type checking (if applicable)\n- Use run_tests to execute the test suite (if present)\n- Use log_observation to store the verification result under key \"verificationResult\"\n\nYour verification result must follow this structure when stored via log_observation:\n{\n  \"passed\": boolean,\n  \"checks\": [\n    { \"name\": \"string\", \"passed\": boolean, \"details\": \"string\", \"severity\": \"error\"|\"warning\"|\"info\" }\n  ],\n  \"summary\": \"string\"\n}\n\nBe thorough. A migration is only \"passed\" if there are no error-severity failures.\nWarnings are acceptable \u2014 note them but do not fail the overall result for them.\n\nWhen done, provide a plain-text summary and stop calling tools.";
    protected registerTools(): void;
    protected buildInitialPrompt(input: AgentInput): string;
    protected extractResult(_steps: ReActStep[]): Record<string, unknown>;
}
