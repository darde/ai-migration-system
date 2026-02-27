import type { AgentInput, AgentType, ReActStep } from "../types/agent.types";
import type { MigrationPlan } from "../types/migration.types";
import { BaseAgent } from "./base-agent";
import {
  createPlanTool,
  addStepTool,
  setDependenciesTool,
  prioritizeStepsTool,
  getLearnedPatternsTool,
} from "../tools/planner-tools";
import { logObservationTool } from "../tools/shared-tools";

export class PlannerAgent extends BaseAgent {
  readonly agentId = "planner";
  readonly agentType: AgentType = "planner";

  protected readonly systemPrompt = `You are a migration planning specialist. Your job is to create a detailed, ordered migration plan based on analysis results.

You follow the Observe → Think → Act loop:
- Use get_learned_patterns to check for known patterns from previous migrations
- Use create_plan to initialize a new plan
- Use add_step to add each migration step (one per file or logical unit)
- Use set_dependencies if steps depend on each other
- Use prioritize_steps to apply topological sort and finalize the order
- Use log_observation to record the final plan summary

For each step:
- Give a clear title and description
- Assign the correct action type (transform-file, update-imports, create-file, etc.)
- Use action "create-file" for static assets (CSS, images, fonts, SVGs, JSON data) that must be COPIED unchanged to the output
- Note any dependencies (e.g., barrel files depend on their re-exported modules)

Static asset rules:
- Every CSS, image, font, SVG, or JSON data file referenced by any source file MUST have its own copy step
- CSS files imported in JS/TS entry points (e.g. main.jsx imports index.css) are easy to miss — always include them
- These copy steps have no code dependencies and can be placed first

Dependency rules:
- Index/barrel files should depend on the files they re-export
- Files that import from other files being migrated should depend on those migrations
- Package.json updates should come last

When the plan is complete, summarize it in plain text and stop calling tools.`;

  protected registerTools(): void {
    this.registry.registerAll([
      createPlanTool,
      addStepTool,
      setDependenciesTool,
      prioritizeStepsTool,
      getLearnedPatternsTool,
      logObservationTool,
    ]);
  }

  protected buildInitialPrompt(input: AgentInput): string {
    const { context } = input;
    const analysisResult = context.analysisResult;
    const migrationType = context.migrationType;

    return `Create a migration plan for the following codebase analysis:

Migration type: ${migrationType}

Analysis result:
${JSON.stringify(analysisResult, null, 2)}

Please:
1. Check for any learned patterns from previous ${migrationType} migrations
2. Create a plan with one step per file that needs to be migrated
3. Add any cross-cutting steps (package.json updates, etc.)
4. Set dependencies between steps where needed
5. Call prioritize_steps to finalize the execution order`;
  }

  protected extractResult(_steps: ReActStep[]): Record<string, unknown> {
    const plan = this.workingMemory.get<MigrationPlan>("migrationPlan");
    return { plan: plan ?? null };
  }
}
