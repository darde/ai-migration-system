import path from "path";
import { readFile as fsReadFile } from "../utils/file-system";
import { listDirectory } from "../utils/file-system";
import type { RegisteredTool, ToolContext } from "../types/tool.types";

export const listDirectoryTool: RegisteredTool = {
  definition: {
    name: "list_directory",
    description:
      "List files and subdirectories at a given path. Returns names, sizes, and extensions.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: {
          type: "string",
          description: "Directory path to list",
        },
        recursive: {
          type: "boolean",
          description: "Whether to list recursively",
        },
        extensions: {
          type: "array",
          items: { type: "string" },
          description: "Filter by file extensions, e.g. [\".ts\", \".js\"]",
        },
      },
      required: ["path"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const dirPath = input.path as string;
    const recursive = (input.recursive as boolean) ?? false;
    const extensions = (input.extensions as string[]) ?? undefined;
    const entries = await listDirectory(dirPath, recursive, extensions);
    return { entries, count: entries.length };
  },
};

export const detectFrameworkTool: RegisteredTool = {
  definition: {
    name: "detect_framework",
    description:
      "Inspect package.json to identify the framework and version in use.",
    input_schema: {
      type: "object" as const,
      properties: {
        projectRoot: {
          type: "string",
          description: "Root directory of the project",
        },
      },
      required: ["projectRoot"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const projectRoot = input.projectRoot as string;
    const pkgPath = path.join(projectRoot, "package.json");
    let pkg: Record<string, unknown> = {};
    try {
      const content = await fsReadFile(pkgPath);
      pkg = JSON.parse(content) as Record<string, unknown>;
    } catch {
      return { framework: "unknown", version: "unknown", packageJson: null };
    }

    const deps = {
      ...(pkg.dependencies as Record<string, string> ?? {}),
      ...(pkg.devDependencies as Record<string, string> ?? {}),
    };

    const detections: Array<{ framework: string; version: string }> = [];

    const checks: Array<[string, string]> = [
      ["react", "React"],
      ["next", "Next.js"],
      ["vue", "Vue"],
      ["angular", "@angular/core"],
      ["express", "Express"],
      ["fastify", "Fastify"],
      ["koa", "Koa"],
      ["nestjs", "@nestjs/core"],
    ];

    for (const [key, label] of checks) {
      if (deps[key] || deps[`@${key}/core`]) {
        detections.push({
          framework: label,
          version: (deps[key] ?? deps[`@${key}/core`] ?? "unknown") as string,
        });
      }
    }

    return {
      detected: detections,
      primary: detections[0] ?? { framework: "unknown", version: "unknown" },
      allDependencies: deps,
    };
  },
};

export const extractImportsTool: RegisteredTool = {
  definition: {
    name: "extract_imports",
    description:
      "Parse and return all import or require statements from a source file.",
    input_schema: {
      type: "object" as const,
      properties: {
        filePath: {
          type: "string",
          description: "Path to the source file to parse",
        },
      },
      required: ["filePath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const filePath = input.filePath as string;
    let content = "";
    try {
      content = await fsReadFile(filePath);
    } catch {
      return { imports: [], error: `Could not read file: ${filePath}` };
    }

    const imports: string[] = [];

    // ES module imports
    const esImportRe = /^import\s+.*?\s+from\s+['"]([^'"]+)['"]/gm;
    let match;
    while ((match = esImportRe.exec(content)) !== null) {
      imports.push(match[1]);
    }

    // Dynamic imports
    const dynamicImportRe = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = dynamicImportRe.exec(content)) !== null) {
      imports.push(match[1]);
    }

    // CommonJS require
    const requireRe = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = requireRe.exec(content)) !== null) {
      imports.push(match[1]);
    }

    return { imports: [...new Set(imports)], total: imports.length };
  },
};
