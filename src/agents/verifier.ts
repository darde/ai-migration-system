import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import type { VerificationResult } from "../types/migration.types";
import { BaseAgent } from "./base-agent";
import {
  checkSyntaxTool,
  validateImportsTool,
  diffOutputTool,
  runTestsTool,
  checkDependenciesTool,
} from "../tools/verifier-tools";
import { logObservationTool } from "../tools/shared-tools";

export class VerifierAgent extends BaseAgent {
  readonly agentId = "verifier";
  readonly agentType: AgentType = "verifier";

  protected readonly systemPrompt = `You are a migration verification specialist. Your job is to validate that a code migration was performed correctly and completely.

You follow the Observe → Think → Act loop:
- Use check_dependencies to run npm --dry-run and detect peer dependency conflicts
- Use diff_output to see what changed between source and output
- Use validate_imports to check all import paths resolve correctly
- Use check_syntax to run TypeScript type checking (if applicable)
- Use run_tests to execute the test suite (if present)
- Use log_observation to store the verification result under key "verificationResult"

Your verification result must follow this structure when stored via log_observation:
{
  "passed": boolean,
  "checks": [
    { "name": "string", "passed": boolean, "details": "string", "severity": "error"|"warning"|"info" }
  ],
  "summary": "string"
}

Be thorough. A migration is only "passed" if there are no error-severity failures.
Warnings are acceptable — note them but do not fail the overall result for them.

When done, provide a plain-text summary and stop calling tools.`;

  protected registerTools(): void {
    this.registry.registerAll([
      checkDependenciesTool,
      checkSyntaxTool,
      validateImportsTool,
      diffOutputTool,
      runTestsTool,
      logObservationTool,
    ]);
  }

  protected buildInitialPrompt(input: AgentInput): string {
    const { context } = input;

    return `Verify the following migration:

Source path: ${context.sourcePath}
Output path: ${context.outputPath}
Migration type: ${context.migrationType}

Steps completed: ${context.completedSteps ?? 0} / ${context.totalSteps ?? 0}

Please:
1. Run check_dependencies to detect any peer dependency conflicts in the output package.json
2. Compare source and output using diff_output
3. Validate all import paths in the output
4. Check syntax if the output contains TypeScript files
5. Run tests if a test suite is detected
6. Store the final verification result using log_observation with key "verificationResult"`;
  }

  protected extractResult(_steps: ReActStep[]): Record<string, unknown> {
    const result = this.workingMemory.get<VerificationResult>("verificationResult");
    return { verificationResult: result ?? null };
  }
}
