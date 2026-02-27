"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runTestsTool = exports.checkDependenciesTool = exports.diffOutputTool = exports.validateImportsTool = exports.checkSyntaxTool = void 0;
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const file_system_1 = require("../utils/file-system");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
exports.checkSyntaxTool = {
    definition: {
        name: "check_syntax",
        description: "Run the TypeScript compiler in --noEmit mode to check for syntax and type errors.",
        input_schema: {
            type: "object",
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
    handler: async (input, _ctx) => {
        const targetPath = input.targetPath;
        const tsConfigPath = input.tsConfigPath;
        const args = ["--noEmit"];
        if (tsConfigPath) {
            args.push("--project", tsConfigPath);
        }
        else {
            args.push(targetPath);
        }
        try {
            await execFileAsync("tsc", args, { cwd: process.cwd(), timeout: 60000 });
            return { passed: true, errors: 0, output: "" };
        }
        catch (err) {
            const e = err;
            const output = (e.stdout ?? "") + (e.stderr ?? "");
            const errorCount = (output.match(/error TS/g) ?? []).length;
            return { passed: errorCount === 0, errors: errorCount, output };
        }
    },
};
exports.validateImportsTool = {
    definition: {
        name: "validate_imports",
        description: "Verify that all import statements in migrated files reference existing modules or packages.",
        input_schema: {
            type: "object",
            properties: {
                outputPath: {
                    type: "string",
                    description: "Root directory of migrated output",
                },
            },
            required: ["outputPath"],
        },
    },
    handler: async (input, _ctx) => {
        const outputPath = input.outputPath;
        const files = await (0, file_system_1.listDirectory)(outputPath, true, [
            ".ts",
            ".tsx",
            ".js",
            ".jsx",
            ".vue",
        ]);
        const issues = [];
        let checked = 0;
        for (const file of files) {
            if (file.isDirectory)
                continue;
            try {
                const content = await (0, file_system_1.readFile)(file.path);
                // Collect all relative import paths:
                // 1. Named imports:  import Foo from "./foo"
                // 2. Bare imports:   import "./index.css"  (assets, global CSS, etc.)
                const importPaths = new Set();
                const namedRe = /from\s+['"](\.[^'"]+)['"]/g;
                const bareRe = /^import\s+['"](\.[^'"]+)['"]/gm;
                let match;
                while ((match = namedRe.exec(content)) !== null)
                    importPaths.add(match[1]);
                while ((match = bareRe.exec(content)) !== null)
                    importPaths.add(match[1]);
                for (const importPath of importPaths) {
                    const resolved = path_1.default.resolve(path_1.default.dirname(file.path), importPath);
                    const resolvedWithExt = [
                        resolved,
                        `${resolved}.ts`,
                        `${resolved}.tsx`,
                        `${resolved}.js`,
                        `${resolved}.vue`,
                        `${resolved}/index.ts`,
                    ];
                    const found = await Promise.all(resolvedWithExt.map(file_system_1.exists));
                    if (!found.some(Boolean)) {
                        issues.push(`${file.path}: unresolved import '${importPath}'`);
                    }
                }
                checked++;
            }
            catch {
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
exports.diffOutputTool = {
    definition: {
        name: "diff_output",
        description: "Generate a summary of differences between the source and migrated output directories.",
        input_schema: {
            type: "object",
            properties: {
                sourcePath: { type: "string" },
                outputPath: { type: "string" },
                includeContent: { type: "boolean" },
            },
            required: ["sourcePath", "outputPath"],
        },
    },
    handler: async (input, _ctx) => {
        const sourcePath = input.sourcePath;
        const outputPath = input.outputPath;
        const sourceFiles = await (0, file_system_1.listDirectory)(sourcePath, true);
        const outputFiles = await (0, file_system_1.listDirectory)(outputPath, true);
        const sourceSet = new Set(sourceFiles.filter((f) => !f.isDirectory).map((f) => path_1.default.relative(sourcePath, f.path)));
        const outputSet = new Set(outputFiles.filter((f) => !f.isDirectory).map((f) => path_1.default.relative(outputPath, f.path)));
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
exports.checkDependenciesTool = {
    definition: {
        name: "check_dependencies",
        description: "Run `npm install --dry-run` in the output directory to detect peer dependency conflicts before the user installs packages.",
        input_schema: {
            type: "object",
            properties: {
                outputPath: {
                    type: "string",
                    description: "Root directory of the migrated output (must contain package.json)",
                },
            },
            required: ["outputPath"],
        },
    },
    handler: async (input, _ctx) => {
        const outputPath = input.outputPath;
        const pkgPath = path_1.default.join(outputPath, "package.json");
        if (!(await (0, file_system_1.exists)(pkgPath))) {
            return { skipped: true, reason: "No package.json found in output directory" };
        }
        try {
            const { stdout, stderr } = await execFileAsync("npm", ["install", "--dry-run", "--legacy-peer-deps=false"], { cwd: outputPath, timeout: 30000 });
            return { passed: true, conflicts: [], stdout, stderr };
        }
        catch (err) {
            const e = err;
            const output = (e.stderr ?? "") + (e.stdout ?? "");
            // Extract peer dep conflict lines from npm error output
            const conflictLines = output
                .split("\n")
                .filter((l) => l.includes("peer") ||
                l.includes("ERESOLVE") ||
                l.includes("Could not resolve"))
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
exports.runTestsTool = {
    definition: {
        name: "run_tests",
        description: "Run the test suite in the output directory if a test runner is detected (jest, vitest).",
        input_schema: {
            type: "object",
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
    handler: async (input, _ctx) => {
        const outputPath = input.outputPath;
        const timeout = input.timeout ?? 60000;
        const pkgPath = path_1.default.join(outputPath, "package.json");
        let testRunner = null;
        try {
            const content = await (0, file_system_1.readFile)(pkgPath);
            const pkg = JSON.parse(content);
            const deps = {
                ...(pkg.dependencies ?? {}),
                ...(pkg.devDependencies ?? {}),
            };
            if (deps["vitest"])
                testRunner = "vitest";
            else if (deps["jest"])
                testRunner = "jest";
        }
        catch {
            return { skipped: true, reason: "No package.json found" };
        }
        if (!testRunner) {
            return { skipped: true, reason: "No test runner detected (jest/vitest)" };
        }
        try {
            const { stdout, stderr } = await execFileAsync("npx", [testRunner, "--run"], { cwd: outputPath, timeout });
            const passed = !stderr.includes("FAIL") && !stdout.includes("FAIL");
            return { passed, runner: testRunner, stdout, stderr };
        }
        catch (err) {
            const e = err;
            return {
                passed: false,
                runner: testRunner,
                stdout: e.stdout ?? "",
                stderr: e.stderr ?? "",
            };
        }
    },
};
//# sourceMappingURL=verifier-tools.js.map