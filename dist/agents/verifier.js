"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerifierAgent = void 0;
const base_agent_1 = require("./base-agent");
const verifier_tools_1 = require("../tools/verifier-tools");
const shared_tools_1 = require("../tools/shared-tools");
class VerifierAgent extends base_agent_1.BaseAgent {
    agentId = "verifier";
    agentType = "verifier";
    systemPrompt = `You are a migration verification specialist. Your job is to validate that a code migration was performed correctly and completely.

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
    registerTools() {
        this.registry.registerAll([
            verifier_tools_1.checkDependenciesTool,
            verifier_tools_1.checkSyntaxTool,
            verifier_tools_1.validateImportsTool,
            verifier_tools_1.diffOutputTool,
            verifier_tools_1.runTestsTool,
            shared_tools_1.logObservationTool,
        ]);
    }
    buildInitialPrompt(input) {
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
    extractResult(_steps) {
        const result = this.workingMemory.get("verificationResult");
        return { verificationResult: result ?? null };
    }
}
exports.VerifierAgent = VerifierAgent;
//# sourceMappingURL=verifier.js.map