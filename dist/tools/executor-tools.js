"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.markStepCompleteTool = exports.runCommandTool = exports.applyTransformTool = exports.writeFileTool = exports.copyFileTool = void 0;
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
const file_system_1 = require("../utils/file-system");
const defaults_1 = require("../config/defaults");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
exports.copyFileTool = {
    definition: {
        name: "copy_file",
        description: "Copy a file from the source project to the output project unchanged. Use this for static assets (CSS, images, fonts, JSON) that do not need code transformation.",
        input_schema: {
            type: "object",
            properties: {
                sourcePath: {
                    type: "string",
                    description: "Absolute path to the source file to copy",
                },
                destPath: {
                    type: "string",
                    description: "Absolute path of the destination file in the output project",
                },
            },
            required: ["sourcePath", "destPath"],
        },
    },
    handler: async (input, _ctx) => {
        const sourcePath = input.sourcePath;
        const destPath = input.destPath;
        const content = await (0, file_system_1.readFile)(sourcePath);
        await (0, file_system_1.writeFile)(destPath, content);
        return { copied: true, sourcePath, destPath, sizeBytes: Buffer.byteLength(content, "utf-8") };
    },
};
exports.writeFileTool = {
    definition: {
        name: "write_file",
        description: "Write content to a file at the specified output path. Creates parent directories if needed.",
        input_schema: {
            type: "object",
            properties: {
                filePath: {
                    type: "string",
                    description: "Destination file path",
                },
                content: {
                    type: "string",
                    description: "Full file content to write",
                },
            },
            required: ["filePath", "content"],
        },
    },
    handler: async (input, _ctx) => {
        const filePath = input.filePath;
        const content = input.content;
        await (0, file_system_1.writeFile)(filePath, content);
        return { written: true, filePath, sizeBytes: Buffer.byteLength(content, "utf-8") };
    },
};
exports.applyTransformTool = {
    definition: {
        name: "apply_transform",
        description: "Apply a specific code transformation to a source file using Claude. Returns the transformed code.",
        input_schema: {
            type: "object",
            properties: {
                sourcePath: {
                    type: "string",
                    description: "Path to the source file",
                },
                transformationType: {
                    type: "string",
                    description: "e.g. 'class-to-hooks', 'require-to-import', 'express-to-fastify'",
                },
                instructions: {
                    type: "string",
                    description: "Specific transformation instructions",
                },
            },
            required: ["sourcePath", "transformationType", "instructions"],
        },
    },
    handler: async (input, ctx) => {
        const sourcePath = input.sourcePath;
        const transformationType = input.transformationType;
        const instructions = input.instructions;
        let sourceContent = "";
        try {
            sourceContent = await (0, file_system_1.readFile)(sourcePath);
        }
        catch {
            return { error: `Could not read source file: ${sourcePath}` };
        }
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
            return { error: "ANTHROPIC_API_KEY not set" };
        }
        const client = new sdk_1.default({ apiKey });
        const response = await client.messages.create({
            model: defaults_1.DEFAULTS.MODEL_ID,
            max_tokens: defaults_1.DEFAULTS.MAX_TOKENS,
            system: `You are a code transformation specialist. Your task is to transform source code as instructed.
Return ONLY the transformed code — no explanations, no markdown fences, no extra commentary.
Preserve all logic, just adapt the syntax/patterns as instructed.`,
            messages: [
                {
                    role: "user",
                    content: `Transform this ${transformationType} code as follows:
${instructions}

SOURCE CODE:
\`\`\`
${sourceContent}
\`\`\`

Return only the transformed code.`,
                },
            ],
        });
        const transformed = response.content[0]?.type === "text" ? response.content[0].text : "";
        return {
            transformed,
            sourcePath,
            transformationType,
            originalLength: sourceContent.length,
            transformedLength: transformed.length,
        };
    },
};
exports.runCommandTool = {
    definition: {
        name: "run_command",
        description: "Run an allow-listed shell command. Permitted commands: prettier, eslint, tsc.",
        input_schema: {
            type: "object",
            properties: {
                command: {
                    type: "string",
                    enum: ["prettier", "eslint", "tsc"],
                    description: "Command name",
                },
                args: {
                    type: "array",
                    items: { type: "string" },
                    description: "Command arguments",
                },
                cwd: {
                    type: "string",
                    description: "Working directory for the command",
                },
            },
            required: ["command"],
        },
    },
    handler: async (input, ctx) => {
        const command = input.command;
        const args = input.args ?? [];
        const cwd = input.cwd ?? process.cwd();
        if (!defaults_1.DEFAULTS.ALLOWED_COMMANDS.includes(command)) {
            return { error: `Command not allowed: ${command}` };
        }
        try {
            const { stdout, stderr } = await execFileAsync(command, args, {
                cwd,
                timeout: 30000,
            });
            return { success: true, stdout, stderr };
        }
        catch (err) {
            const e = err;
            return {
                success: false,
                stdout: e.stdout ?? "",
                stderr: e.stderr ?? "",
                error: e.message ?? String(err),
            };
        }
    },
};
exports.markStepCompleteTool = {
    definition: {
        name: "mark_step_complete",
        description: "Mark the current migration step as completed and record its result.",
        input_schema: {
            type: "object",
            properties: {
                stepId: { type: "string" },
                diff: {
                    type: "string",
                    description: "Summary of changes made",
                },
                notes: {
                    type: "string",
                    description: "Optional notes about the transformation",
                },
            },
            required: ["stepId"],
        },
    },
    handler: async (input, ctx) => {
        const stepId = input.stepId;
        const plan = ctx.workingMemory.get("migrationPlan");
        if (!plan)
            throw new Error("No plan in working memory");
        const step = plan.steps.find((s) => s.id === stepId);
        if (!step)
            return { error: `Step not found: ${stepId}` };
        // Scan the written file for dangling relative imports and warn before
        // marking complete — so the agent can act on missing assets immediately.
        const danglingImports = [];
        try {
            const content = await (0, file_system_1.readFile)(step.filePath);
            const namedRe = /from\s+['"](\.[^'"]+)['"]/g;
            const bareRe = /^import\s+['"](\.[^'"]+)['"]/gm;
            const importPaths = new Set();
            let m;
            while ((m = namedRe.exec(content)) !== null)
                importPaths.add(m[1]);
            while ((m = bareRe.exec(content)) !== null)
                importPaths.add(m[1]);
            for (const imp of importPaths) {
                const resolved = path_1.default.resolve(path_1.default.dirname(step.filePath), imp);
                const candidates = [
                    resolved,
                    `${resolved}.ts`, `${resolved}.tsx`,
                    `${resolved}.js`, `${resolved}.vue`,
                    `${resolved}/index.ts`,
                ];
                const found = await Promise.all(candidates.map(file_system_1.exists));
                if (!found.some(Boolean))
                    danglingImports.push(imp);
            }
        }
        catch {
            // file not yet written or unreadable — skip scan
        }
        step.status = "completed";
        step.result = {
            success: true,
            diff: input.diff ?? "",
            durationMs: 0,
        };
        ctx.workingMemory.set("migrationPlan", plan);
        ctx.logger.debug(`Step ${step.order} (${step.title}) marked complete`);
        return {
            stepId,
            status: "completed",
            ...(danglingImports.length > 0 && {
                warning: "Dangling imports detected — these files are referenced but do not exist yet",
                danglingImports,
            }),
        };
    },
};
//# sourceMappingURL=executor-tools.js.map