"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLearnedPatternsTool = exports.prioritizeStepsTool = exports.setDependenciesTool = exports.addStepsBatchTool = exports.addStepTool = exports.createPlanTool = void 0;
const crypto_1 = require("crypto");
exports.createPlanTool = {
    definition: {
        name: "create_plan",
        description: "Initialize a new migration plan for the current session.",
        input_schema: {
            type: "object",
            properties: {
                estimatedStepCount: {
                    type: "number",
                    description: "Estimated total number of migration steps",
                },
            },
            required: ["estimatedStepCount"],
        },
    },
    handler: async (input, ctx) => {
        const session = ctx.workingMemory.session;
        if (!session)
            throw new Error("No active session");
        const plan = {
            id: (0, crypto_1.randomUUID)(),
            sessionId: ctx.sessionId,
            steps: [],
            estimatedStepCount: input.estimatedStepCount,
            createdAt: Date.now(),
        };
        ctx.workingMemory.set("migrationPlan", plan);
        return { planId: plan.id, message: "Plan initialized" };
    },
};
exports.addStepTool = {
    definition: {
        name: "add_step",
        description: "Add a single migration step to the plan.",
        input_schema: {
            type: "object",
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
    handler: async (input, ctx) => {
        const plan = ctx.workingMemory.get("migrationPlan");
        if (!plan)
            throw new Error("No plan initialized. Call create_plan first.");
        const step = {
            id: (0, crypto_1.randomUUID)(),
            order: plan.steps.length + 1,
            title: input.title,
            description: input.description,
            filePath: input.filePath,
            action: input.action,
            dependsOn: input.dependsOn ?? [],
            status: "pending",
        };
        plan.steps.push(step);
        ctx.workingMemory.set("migrationPlan", plan);
        return { stepId: step.id, order: step.order };
    },
};
exports.addStepsBatchTool = {
    definition: {
        name: "add_steps_batch",
        description: "Add multiple migration steps to the plan in a single call. " +
            "Prefer this over add_step when you have more than 2 steps to add — it uses one iteration instead of N.",
        input_schema: {
            type: "object",
            properties: {
                steps: {
                    type: "array",
                    description: "Array of steps to add",
                    items: {
                        type: "object",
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
    handler: async (input, ctx) => {
        const plan = ctx.workingMemory.get("migrationPlan");
        if (!plan)
            throw new Error("No plan initialized. Call create_plan first.");
        const rawSteps = input.steps;
        const added = [];
        for (const raw of rawSteps) {
            const step = {
                id: (0, crypto_1.randomUUID)(),
                order: plan.steps.length + 1,
                title: raw.title,
                description: raw.description,
                filePath: raw.filePath,
                action: raw.action,
                dependsOn: raw.dependsOn ?? [],
                status: "pending",
            };
            plan.steps.push(step);
            added.push({ stepId: step.id, order: step.order, title: step.title });
        }
        ctx.workingMemory.set("migrationPlan", plan);
        return { added, totalSteps: plan.steps.length };
    },
};
exports.setDependenciesTool = {
    definition: {
        name: "set_dependencies",
        description: "Set or update dependency relationships between existing plan steps.",
        input_schema: {
            type: "object",
            properties: {
                edges: {
                    type: "array",
                    items: {
                        type: "object",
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
    handler: async (input, ctx) => {
        const plan = ctx.workingMemory.get("migrationPlan");
        if (!plan)
            throw new Error("No plan initialized.");
        const edges = input.edges;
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
exports.prioritizeStepsTool = {
    definition: {
        name: "prioritize_steps",
        description: "Apply topological sort to all plan steps based on their declared dependencies and assign final execution order.",
        input_schema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
    handler: async (_input, ctx) => {
        const plan = ctx.workingMemory.get("migrationPlan");
        if (!plan)
            throw new Error("No plan initialized.");
        const sorted = topologicalSort(plan.steps);
        sorted.forEach((step, idx) => {
            step.order = idx + 1;
        });
        plan.steps = sorted;
        ctx.workingMemory.set("migrationPlan", plan);
        return { totalSteps: sorted.length, ordered: sorted.map((s) => s.id) };
    },
};
exports.getLearnedPatternsTool = {
    definition: {
        name: "get_learned_patterns",
        description: "Retrieve previously learned migration patterns from long-term memory to inform planning.",
        input_schema: {
            type: "object",
            properties: {
                migrationType: { type: "string" },
            },
            required: ["migrationType"],
        },
    },
    handler: async (input, ctx) => {
        // Long-term memory is accessed via working memory store
        const patterns = ctx.workingMemory.get("learnedPatterns") ?? [];
        return { patterns, count: patterns.length };
    },
};
function topologicalSort(steps) {
    const idToStep = new Map(steps.map((s) => [s.id, s]));
    const visited = new Set();
    const result = [];
    function visit(stepId) {
        if (visited.has(stepId))
            return;
        visited.add(stepId);
        const step = idToStep.get(stepId);
        if (!step)
            return;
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
//# sourceMappingURL=planner-tools.js.map