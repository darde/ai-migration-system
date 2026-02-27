import { randomUUID } from "crypto";
import type { RegisteredTool, ToolContext } from "../types/tool.types";
import type { MigrationPlan, MigrationStep, StepAction } from "../types/migration.types";

export const createPlanTool: RegisteredTool = {
  definition: {
    name: "create_plan",
    description: "Initialize a new migration plan for the current session.",
    input_schema: {
      type: "object" as const,
      properties: {
        estimatedStepCount: {
          type: "number",
          description: "Estimated total number of migration steps",
        },
      },
      required: ["estimatedStepCount"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const session = ctx.workingMemory.session;
    if (!session) throw new Error("No active session");

    const plan: MigrationPlan = {
      id: randomUUID(),
      sessionId: ctx.sessionId,
      steps: [],
      estimatedStepCount: input.estimatedStepCount as number,
      createdAt: Date.now(),
    };
    ctx.workingMemory.set("migrationPlan", plan);
    return { planId: plan.id, message: "Plan initialized" };
  },
};

export const addStepTool: RegisteredTool = {
  definition: {
    name: "add_step",
    description: "Add a single migration step to the plan.",
    input_schema: {
      type: "object" as const,
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        filePath: {
          type: "string",
          description: "File this step operates on",
        },
        action: {
          type: "string",
          enum: [
            "transform-file",
            "update-imports",
            "add-dependency",
            "remove-dependency",
            "create-file",
            "delete-file",
            "run-command",
          ],
        },
        dependsOn: {
          type: "array",
          items: { type: "string" },
          description: "IDs of steps that must complete before this one",
        },
      },
      required: ["title", "description", "filePath", "action"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const plan = ctx.workingMemory.get<MigrationPlan>("migrationPlan");
    if (!plan) throw new Error("No plan initialized. Call create_plan first.");

    const step: MigrationStep = {
      id: randomUUID(),
      order: plan.steps.length + 1,
      title: input.title as string,
      description: input.description as string,
      filePath: input.filePath as string,
      action: input.action as StepAction,
      dependsOn: (input.dependsOn as string[]) ?? [],
      status: "pending",
    };
    plan.steps.push(step);
    ctx.workingMemory.set("migrationPlan", plan);
    return { stepId: step.id, order: step.order };
  },
};

export const addStepsBatchTool: RegisteredTool = {
  definition: {
    name: "add_steps_batch",
    description:
      "Add multiple migration steps to the plan in a single call. " +
      "Prefer this over add_step when you have more than 2 steps to add — it uses one iteration instead of N.",
    input_schema: {
      type: "object" as const,
      properties: {
        steps: {
          type: "array",
          description: "Array of steps to add",
          items: {
            type: "object" as const,
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              filePath: {
                type: "string",
                description: "File this step operates on",
              },
              action: {
                type: "string",
                enum: [
                  "transform-file",
                  "update-imports",
                  "add-dependency",
                  "remove-dependency",
                  "create-file",
                  "delete-file",
                  "run-command",
                ],
              },
              dependsOn: {
                type: "array",
                items: { type: "string" },
                description: "IDs of steps that must complete before this one",
              },
            },
            required: ["title", "description", "filePath", "action"],
          },
        },
      },
      required: ["steps"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const plan = ctx.workingMemory.get<MigrationPlan>("migrationPlan");
    if (!plan) throw new Error("No plan initialized. Call create_plan first.");

    const rawSteps = input.steps as Array<Record<string, unknown>>;
    const added: Array<{ stepId: string; order: number; title: string }> = [];

    for (const raw of rawSteps) {
      const step: MigrationStep = {
        id: randomUUID(),
        order: plan.steps.length + 1,
        title: raw.title as string,
        description: raw.description as string,
        filePath: raw.filePath as string,
        action: raw.action as StepAction,
        dependsOn: (raw.dependsOn as string[]) ?? [],
        status: "pending",
      };
      plan.steps.push(step);
      added.push({ stepId: step.id, order: step.order, title: step.title });
    }

    ctx.workingMemory.set("migrationPlan", plan);
    return { added, totalSteps: plan.steps.length };
  },
};

export const setDependenciesTool: RegisteredTool = {
  definition: {
    name: "set_dependencies",
    description: "Set or update dependency relationships between existing plan steps.",
    input_schema: {
      type: "object" as const,
      properties: {
        edges: {
          type: "array",
          items: {
            type: "object" as const,
            properties: {
              stepId: { type: "string" },
              dependsOn: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["stepId", "dependsOn"],
          },
        },
      },
      required: ["edges"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const plan = ctx.workingMemory.get<MigrationPlan>("migrationPlan");
    if (!plan) throw new Error("No plan initialized.");

    const edges = input.edges as Array<{ stepId: string; dependsOn: string[] }>;
    for (const edge of edges) {
      const step = plan.steps.find((s) => s.id === edge.stepId);
      if (step) {
        step.dependsOn = edge.dependsOn;
      }
    }
    ctx.workingMemory.set("migrationPlan", plan);
    return { updated: edges.length };
  },
};

export const prioritizeStepsTool: RegisteredTool = {
  definition: {
    name: "prioritize_steps",
    description:
      "Apply topological sort to all plan steps based on their declared dependencies and assign final execution order.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  handler: async (_input: Record<string, unknown>, ctx: ToolContext) => {
    const plan = ctx.workingMemory.get<MigrationPlan>("migrationPlan");
    if (!plan) throw new Error("No plan initialized.");

    const sorted = topologicalSort(plan.steps);
    sorted.forEach((step, idx) => {
      step.order = idx + 1;
    });
    plan.steps = sorted;
    ctx.workingMemory.set("migrationPlan", plan);
    return { totalSteps: sorted.length, ordered: sorted.map((s) => s.id) };
  },
};

export const getLearnedPatternsTool: RegisteredTool = {
  definition: {
    name: "get_learned_patterns",
    description:
      "Retrieve previously learned migration patterns from long-term memory to inform planning.",
    input_schema: {
      type: "object" as const,
      properties: {
        migrationType: { type: "string" },
      },
      required: ["migrationType"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    // Long-term memory is accessed via working memory store
    const patterns = ctx.workingMemory.get<unknown[]>("learnedPatterns") ?? [];
    return { patterns, count: patterns.length };
  },
};

function topologicalSort(steps: MigrationStep[]): MigrationStep[] {
  const idToStep = new Map(steps.map((s) => [s.id, s]));
  const visited = new Set<string>();
  const result: MigrationStep[] = [];

  function visit(stepId: string): void {
    if (visited.has(stepId)) return;
    visited.add(stepId);
    const step = idToStep.get(stepId);
    if (!step) return;
    for (const dep of step.dependsOn) {
      visit(dep);
    }
    result.push(step);
  }

  for (const step of steps) {
    visit(step.id);
  }

  return result;
}
