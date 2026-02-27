"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractImportsTool = exports.detectFrameworkTool = exports.listDirectoryTool = void 0;
const path_1 = __importDefault(require("path"));
const file_system_1 = require("../utils/file-system");
const file_system_2 = require("../utils/file-system");
exports.listDirectoryTool = {
    definition: {
        name: "list_directory",
        description: "List files and subdirectories at a given path. Returns names, sizes, and extensions.",
        input_schema: {
            type: "object",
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
    handler: async (input, _ctx) => {
        const dirPath = input.path;
        const recursive = input.recursive ?? false;
        const extensions = input.extensions ?? undefined;
        const entries = await (0, file_system_2.listDirectory)(dirPath, recursive, extensions);
        return { entries, count: entries.length };
    },
};
exports.detectFrameworkTool = {
    definition: {
        name: "detect_framework",
        description: "Inspect package.json to identify the framework and version in use.",
        input_schema: {
            type: "object",
            properties: {
                projectRoot: {
                    type: "string",
                    description: "Root directory of the project",
                },
            },
            required: ["projectRoot"],
        },
    },
    handler: async (input, _ctx) => {
        const projectRoot = input.projectRoot;
        const pkgPath = path_1.default.join(projectRoot, "package.json");
        let pkg = {};
        try {
            const content = await (0, file_system_1.readFile)(pkgPath);
            pkg = JSON.parse(content);
        }
        catch {
            return { framework: "unknown", version: "unknown", packageJson: null };
        }
        const deps = {
            ...(pkg.dependencies ?? {}),
            ...(pkg.devDependencies ?? {}),
        };
        const detections = [];
        const checks = [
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
                    version: (deps[key] ?? deps[`@${key}/core`] ?? "unknown"),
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
exports.extractImportsTool = {
    definition: {
        name: "extract_imports",
        description: "Parse and return all import or require statements from a source file.",
        input_schema: {
            type: "object",
            properties: {
                filePath: {
                    type: "string",
                    description: "Path to the source file to parse",
                },
            },
            required: ["filePath"],
        },
    },
    handler: async (input, _ctx) => {
        const filePath = input.filePath;
        let content = "";
        try {
            content = await (0, file_system_1.readFile)(filePath);
        }
        catch {
            return { imports: [], error: `Could not read file: ${filePath}` };
        }
        const imports = [];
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
//# sourceMappingURL=analyzer-tools.js.map