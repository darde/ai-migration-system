import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import Anthropic from "@anthropic-ai/sdk";
import type { RegisteredTool, ToolContext } from "../types/tool.types";
import type { MigrationPlan, MigrationStep } from "../types/migration.types";
import { exists, readFile, writeFile } from "../utils/file-system";
import { DEFAULTS } from "../config/defaults";

const execFileAsync = promisify(execFile);

export const copyFileTool: RegisteredTool = {
  definition: {
    name: "copy_file",
    description:
      "Copy a file from the source project to the output project unchanged. Use this for static assets (CSS, images, fonts, JSON) that do not need code transformation.",
    input_schema: {
      type: "object" as const,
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
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const sourcePath = input.sourcePath as string;
    const destPath = input.destPath as string;
    const content = await readFile(sourcePath);
    await writeFile(destPath, content);
    return { copied: true, sourcePath, destPath, sizeBytes: Buffer.byteLength(content, "utf-8") };
  },
};

export const writeFileTool: RegisteredTool = {
  definition: {
    name: "write_file",
    description:
      "Write content to a file at the specified output path. Creates parent directories if needed.",
    input_schema: {
      type: "object" as const,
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
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const filePath = input.filePath as string;
    const content = input.content as string;
    await writeFile(filePath, content);
    return { written: true, filePath, sizeBytes: Buffer.byteLength(content, "utf-8") };
  },
};

export const applyTransformTool: RegisteredTool = {
  definition: {
    name: "apply_transform",
    description:
      "Apply a specific code transformation to a source file using Claude. Returns the transformed code.",
    input_schema: {
      type: "object" as const,
      properties: {
        sourcePath: {
          type: "string",
          description: "Path to the source file",
        },
        transformationType: {
          type: "string",
          description:
            "e.g. 'class-to-hooks', 'require-to-import', 'express-to-fastify'",
        },
        instructions: {
          type: "string",
          description: "Specific transformation instructions",
        },
      },
      required: ["sourcePath", "transformationType", "instructions"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const sourcePath = input.sourcePath as string;
    const transformationType = input.transformationType as string;
    const instructions = input.instructions as string;

    let sourceContent = "";
    try {
      sourceContent = await readFile(sourcePath);
    } catch {
      return { error: `Could not read source file: ${sourcePath}` };
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return { error: "ANTHROPIC_API_KEY not set" };
    }

    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: DEFAULTS.MODEL_ID,
      max_tokens: DEFAULTS.MAX_TOKENS,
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

    const transformed =
      response.content[0]?.type === "text" ? response.content[0].text : "";

    return {
      transformed,
      sourcePath,
      transformationType,
      originalLength: sourceContent.length,
      transformedLength: transformed.length,
    };
  },
};

export const runCommandTool: RegisteredTool = {
  definition: {
    name: "run_command",
    description:
      "Run an allow-listed shell command. Permitted commands: prettier, eslint, tsc.",
    input_schema: {
      type: "object" as const,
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
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const command = input.command as string;
    const args = (input.args as string[]) ?? [];
    const cwd = (input.cwd as string) ?? process.cwd();

    if (!(DEFAULTS.ALLOWED_COMMANDS as readonly string[]).includes(command)) {
      return { error: `Command not allowed: ${command}` };
    }

    try {
      const { stdout, stderr } = await execFileAsync(command, args, {
        cwd,
        timeout: 30000,
      });
      return { success: true, stdout, stderr };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return {
        success: false,
        stdout: e.stdout ?? "",
        stderr: e.stderr ?? "",
        error: e.message ?? String(err),
      };
    }
  },
};

export const markStepCompleteTool: RegisteredTool = {
  definition: {
    name: "mark_step_complete",
    description:
      "Mark the current migration step as completed and record its result.",
    input_schema: {
      type: "object" as const,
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
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const stepId = input.stepId as string;
    const plan = ctx.workingMemory.get<MigrationPlan>("migrationPlan");
    if (!plan) throw new Error("No plan in working memory");

    const step = plan.steps.find((s: MigrationStep) => s.id === stepId);
    if (!step) return { error: `Step not found: ${stepId}` };

    // Scan the written file for dangling relative imports and warn before
    // marking complete — so the agent can act on missing assets immediately.
    const danglingImports: string[] = [];
    try {
      const content = await readFile(step.filePath);
      const namedRe = /from\s+['"](\.[^'"]+)['"]/g;
      const bareRe = /^import\s+['"](\.[^'"]+)['"]/gm;
      const importPaths = new Set<string>();
      let m;
      while ((m = namedRe.exec(content)) !== null) importPaths.add(m[1]);
      while ((m = bareRe.exec(content)) !== null) importPaths.add(m[1]);

      for (const imp of importPaths) {
        const resolved = path.resolve(path.dirname(step.filePath), imp);
        const candidates = [
          resolved,
          `${resolved}.ts`, `${resolved}.tsx`,
          `${resolved}.js`, `${resolved}.vue`,
          `${resolved}/index.ts`,
        ];
        const found = await Promise.all(candidates.map(exists));
        if (!found.some(Boolean)) danglingImports.push(imp);
      }
    } catch {
      // file not yet written or unreadable — skip scan
    }

    step.status = "completed";
    step.result = {
      success: true,
      diff: (input.diff as string) ?? "",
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
