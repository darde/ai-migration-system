import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import type { RegisteredTool, ToolContext } from "../types/tool.types";
import {
  listDirectory,
  readFile,
  exists,
} from "../utils/file-system";
import { DEFAULTS } from "../config/defaults";

const execFileAsync = promisify(execFile);

export const checkSyntaxTool: RegisteredTool = {
  definition: {
    name: "check_syntax",
    description:
      "Run the TypeScript compiler in --noEmit mode to check for syntax and type errors.",
    input_schema: {
      type: "object" as const,
      properties: {
        targetPath: {
          type: "string",
          description: "File or directory to check",
        },
        tsConfigPath: {
          type: "string",
          description: "Optional path to tsconfig.json",
        },
      },
      required: ["targetPath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const targetPath = input.targetPath as string;
    const tsConfigPath = input.tsConfigPath as string | undefined;

    const args = ["--noEmit"];
    if (tsConfigPath) {
      args.push("--project", tsConfigPath);
    } else {
      args.push(targetPath);
    }

    try {
      await execFileAsync("tsc", args, { cwd: process.cwd(), timeout: 60000 });
      return { passed: true, errors: 0, output: "" };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string };
      const output = (e.stdout ?? "") + (e.stderr ?? "");
      const errorCount = (output.match(/error TS/g) ?? []).length;
      return { passed: errorCount === 0, errors: errorCount, output };
    }
  },
};

export const validateImportsTool: RegisteredTool = {
  definition: {
    name: "validate_imports",
    description:
      "Verify that all import statements in migrated files reference existing modules or packages.",
    input_schema: {
      type: "object" as const,
      properties: {
        outputPath: {
          type: "string",
          description: "Root directory of migrated output",
        },
      },
      required: ["outputPath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const outputPath = input.outputPath as string;
    const files = await listDirectory(outputPath, true, [
      ".ts",
      ".tsx",
      ".js",
      ".jsx",
      ".vue",
    ]);
    const issues: string[] = [];
    let checked = 0;

    for (const file of files) {
      if (file.isDirectory) continue;
      try {
        const content = await readFile(file.path);

        // Collect all relative import paths:
        // 1. Named imports:  import Foo from "./foo"
        // 2. Bare imports:   import "./index.css"  (assets, global CSS, etc.)
        const importPaths = new Set<string>();
        const namedRe = /from\s+['"](\.[^'"]+)['"]/g;
        const bareRe = /^import\s+['"](\.[^'"]+)['"]/gm;
        let match;
        while ((match = namedRe.exec(content)) !== null) importPaths.add(match[1]);
        while ((match = bareRe.exec(content)) !== null) importPaths.add(match[1]);

        for (const importPath of importPaths) {
          const resolved = path.resolve(path.dirname(file.path), importPath);
          const resolvedWithExt = [
            resolved,
            `${resolved}.ts`,
            `${resolved}.tsx`,
            `${resolved}.js`,
            `${resolved}.vue`,
            `${resolved}/index.ts`,
          ];
          const found = await Promise.all(resolvedWithExt.map(exists));
          if (!found.some(Boolean)) {
            issues.push(`${file.path}: unresolved import '${importPath}'`);
          }
        }
        checked++;
      } catch {
        // skip unreadable files
      }
    }

    return {
      passed: issues.length === 0,
      filesChecked: checked,
      issues,
      issueCount: issues.length,
    };
  },
};

export const diffOutputTool: RegisteredTool = {
  definition: {
    name: "diff_output",
    description:
      "Generate a summary of differences between the source and migrated output directories.",
    input_schema: {
      type: "object" as const,
      properties: {
        sourcePath: { type: "string" },
        outputPath: { type: "string" },
        includeContent: { type: "boolean" },
      },
      required: ["sourcePath", "outputPath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const sourcePath = input.sourcePath as string;
    const outputPath = input.outputPath as string;

    const sourceFiles = await listDirectory(sourcePath, true);
    const outputFiles = await listDirectory(outputPath, true);

    const sourceSet = new Set(
      sourceFiles.filter((f) => !f.isDirectory).map((f) =>
        path.relative(sourcePath, f.path)
      )
    );
    const outputSet = new Set(
      outputFiles.filter((f) => !f.isDirectory).map((f) =>
        path.relative(outputPath, f.path)
      )
    );

    const added = [...outputSet].filter((f) => !sourceSet.has(f));
    const removed = [...sourceSet].filter((f) => !outputSet.has(f));
    const common = [...sourceSet].filter((f) => outputSet.has(f));

    return {
      sourceFiles: sourceSet.size,
      outputFiles: outputSet.size,
      added,
      removed,
      modified: common.length,
      summary: `${common.length} modified, ${added.length} added, ${removed.length} removed`,
    };
  },
};

export const checkDependenciesTool: RegisteredTool = {
  definition: {
    name: "check_dependencies",
    description:
      "Run `npm install --dry-run` in the output directory to detect peer dependency conflicts before the user installs packages.",
    input_schema: {
      type: "object" as const,
      properties: {
        outputPath: {
          type: "string",
          description: "Root directory of the migrated output (must contain package.json)",
        },
      },
      required: ["outputPath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const outputPath = input.outputPath as string;

    const pkgPath = path.join(outputPath, "package.json");
    if (!(await exists(pkgPath))) {
      return { skipped: true, reason: "No package.json found in output directory" };
    }

    try {
      const { stdout, stderr } = await execFileAsync(
        "npm",
        ["install", "--dry-run", "--legacy-peer-deps=false"],
        { cwd: outputPath, timeout: 30000 }
      );
      return { passed: true, conflicts: [], stdout, stderr };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      const output = (e.stderr ?? "") + (e.stdout ?? "");

      // Extract peer dep conflict lines from npm error output
      const conflictLines = output
        .split("\n")
        .filter(
          (l) =>
            l.includes("peer") ||
            l.includes("ERESOLVE") ||
            l.includes("Could not resolve")
        )
        .map((l) => l.trim())
        .filter(Boolean);

      return {
        passed: false,
        conflicts: conflictLines,
        summary: conflictLines.slice(0, 5).join(" | "),
        stdout: e.stdout ?? "",
        stderr: e.stderr ?? "",
      };
    }
  },
};

export const runTestsTool: RegisteredTool = {
  definition: {
    name: "run_tests",
    description:
      "Run the test suite in the output directory if a test runner is detected (jest, vitest).",
    input_schema: {
      type: "object" as const,
      properties: {
        outputPath: { type: "string" },
        timeout: {
          type: "number",
          description: "Max time in ms to wait for tests",
        },
      },
      required: ["outputPath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const outputPath = input.outputPath as string;
    const timeout = (input.timeout as number) ?? 60000;

    const pkgPath = path.join(outputPath, "package.json");
    let testRunner: string | null = null;

    try {
      const content = await readFile(pkgPath);
      const pkg = JSON.parse(content) as Record<string, unknown>;
      const deps = {
        ...((pkg.dependencies as Record<string, string>) ?? {}),
        ...((pkg.devDependencies as Record<string, string>) ?? {}),
      };
      if (deps["vitest"]) testRunner = "vitest";
      else if (deps["jest"]) testRunner = "jest";
    } catch {
      return { skipped: true, reason: "No package.json found" };
    }

    if (!testRunner) {
      return { skipped: true, reason: "No test runner detected (jest/vitest)" };
    }

    try {
      const { stdout, stderr } = await execFileAsync(
        "npx",
        [testRunner, "--run"],
        { cwd: outputPath, timeout }
      );
      const passed = !stderr.includes("FAIL") && !stdout.includes("FAIL");
      return { passed, runner: testRunner, stdout, stderr };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string };
      return {
        passed: false,
        runner: testRunner,
        stdout: e.stdout ?? "",
        stderr: e.stderr ?? "",
      };
    }
  },
};
