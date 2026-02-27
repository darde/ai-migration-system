"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyzerAgent = void 0;
const base_agent_1 = require("./base-agent");
const analyzer_tools_1 = require("../tools/analyzer-tools");
const shared_tools_1 = require("../tools/shared-tools");
class AnalyzerAgent extends base_agent_1.BaseAgent {
    agentId = "analyzer";
    agentType = "analyzer";
    systemPrompt = `You are a code analysis specialist. Your job is to thoroughly analyze a source codebase to understand its structure, detect the framework in use, and identify all files that need to be migrated.

You follow the Observe → Think → Act loop:
- Use list_directory to explore the project structure
- Use detect_framework to identify the framework and version
- Use read_file to inspect key files
- Use extract_imports to understand dependencies
- Use log_observation to record your findings

Be thorough but focused. When you have fully analyzed the codebase, summarize your findings in plain text and stop calling tools.

Your final text response should include:
1. The detected framework and version
2. Total files found and how many need migration
3. Key patterns detected (e.g. class-component, lifecycle-method, require-statements)
4. Any important observations about the codebase structure`;
    registerTools() {
        this.registry.registerAll([
            analyzer_tools_1.listDirectoryTool,
            analyzer_tools_1.detectFrameworkTool,
            analyzer_tools_1.extractImportsTool,
            shared_tools_1.readFileTool,
            shared_tools_1.logObservationTool,
        ]);
    }
    buildInitialPrompt(input) {
        const { task, context } = input;
        return `${task}

Context:
- Source path: ${context.sourcePath}
- Migration type: ${context.migrationType}

Please analyze the codebase at the source path above. Start by listing the directory structure, then detect the framework, and inspect key source files to understand what needs to be migrated.`;
    }
    extractResult(steps) {
        // Retrieve analysis stored via log_observation tool calls
        const analysisResult = this.workingMemory.get("analysisResult");
        // Build a summary from ReAct steps if not explicitly stored
        const thinkSteps = steps
            .filter((s) => s.phase === "think")
            .map((s) => s.content)
            .join("\n");
        return {
            analysisResult: analysisResult ?? null,
            summary: thinkSteps,
        };
    }
}
exports.AnalyzerAgent = AnalyzerAgent;
//# sourceMappingURL=analyzer.js.map