"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Orchestrator = void 0;
const path_1 = __importDefault(require("path"));
const crypto_1 = require("crypto");
const analyzer_1 = require("./analyzer");
const planner_1 = require("./planner");
const executor_1 = require("./executor");
const verifier_1 = require("./verifier");
const logger_1 = require("../utils/logger");
const error_handler_1 = require("../utils/error-handler");
const renderer = __importStar(require("../cli/renderer"));
class Orchestrator {
    client;
    workingMemory;
    longTermMemory;
    options;
    analyzer;
    planner;
    executor;
    verifier;
    logger;
    constructor(client, workingMemory, longTermMemory, options = {}) {
        this.client = client;
        this.workingMemory = workingMemory;
        this.longTermMemory = longTermMemory;
        this.options = options;
        const agentOpts = { verbose: options.verbose ?? false };
        // The planner needs more iterations: it adds all steps in one batch call
        // but may still need several rounds for large codebases.
        const plannerOpts = { ...agentOpts, maxIterations: 30 };
        this.analyzer = new analyzer_1.AnalyzerAgent(client, workingMemory, agentOpts);
        this.planner = new planner_1.PlannerAgent(client, workingMemory, plannerOpts);
        this.executor = new executor_1.ExecutorAgent(client, workingMemory, agentOpts);
        this.verifier = new verifier_1.VerifierAgent(client, workingMemory, agentOpts);
        this.logger = new logger_1.Logger("info", options.verbose ?? false);
    }
    async run(sourcePath, outputPath, migrationType) {
        const startTime = Date.now();
        // Create and persist the session
        const session = {
            id: (0, crypto_1.randomUUID)(),
            type: migrationType,
            sourcePath,
            outputPath,
            status: "pending",
            createdAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.workingMemory.session = session;
        await this.longTermMemory.saveSession(session);
        renderer.printSessionInfo(session);
        try {
            await this.runPhase1Analyze(sourcePath, migrationType, session);
            await this.runPhase2Plan(migrationType, session);
            if (!this.options.dryRun) {
                await this.runPhase3Execute(sourcePath, outputPath, migrationType, session);
                await this.runPhase4Verify(sourcePath, outputPath, migrationType, session);
            }
            else {
                console.log("\n  [dry-run] Skipping execution and verification.");
            }
            session.status = "completed";
            session.updatedAt = Date.now();
            await this.longTermMemory.saveSession(session);
            renderer.printSummary("completed", Date.now() - startTime, session.id);
        }
        catch (err) {
            session.status = "failed";
            session.updatedAt = Date.now();
            await this.longTermMemory.saveSession(session);
            renderer.printSummary("failed", Date.now() - startTime, session.id);
            this.logger.error(`Migration failed: ${(0, error_handler_1.formatError)(err)}`);
            throw err;
        }
    }
    async resume(sessionId) {
        const session = await this.longTermMemory.loadSession(sessionId);
        if (!session) {
            throw new Error(`Session not found: ${sessionId}`);
        }
        this.workingMemory.session = session;
        if (session.plan) {
            this.workingMemory.set("migrationPlan", session.plan);
        }
        if (session.analysisResult) {
            this.workingMemory.set("analysisResult", session.analysisResult);
        }
        const { sourcePath, outputPath, type: migrationType } = session;
        const startTime = Date.now();
        this.logger.info(`Resuming session ${sessionId} (status: ${session.status})`);
        renderer.printSessionInfo(session);
        try {
            if (!session.analysisResult) {
                await this.runPhase1Analyze(sourcePath, migrationType, session);
            }
            if (!session.plan) {
                await this.runPhase2Plan(migrationType, session);
            }
            await this.runPhase3Execute(sourcePath, outputPath, migrationType, session);
            await this.runPhase4Verify(sourcePath, outputPath, migrationType, session);
            session.status = "completed";
            session.updatedAt = Date.now();
            await this.longTermMemory.saveSession(session);
            renderer.printSummary("completed", Date.now() - startTime, session.id);
        }
        catch (err) {
            session.status = "failed";
            session.updatedAt = Date.now();
            await this.longTermMemory.saveSession(session);
            throw err;
        }
    }
    async runPhase1Analyze(sourcePath, migrationType, session) {
        renderer.printPhaseHeader(1, 4, "Analyzing codebase");
        session.status = "analyzing";
        session.updatedAt = Date.now();
        const result = await this.analyzer.run({
            task: `Analyze the codebase at ${sourcePath} for ${migrationType} migration`,
            context: { sourcePath, migrationType },
        });
        if (!result.success) {
            throw new Error(`Analysis failed: ${result.error}`);
        }
        // Retrieve what the analyzer stored in working memory
        const analysisResult = this.workingMemory.get("analysisResult");
        if (analysisResult) {
            session.analysisResult = analysisResult;
        }
        await this.longTermMemory.saveSession(session);
        renderer.printSuccess(`Analysis complete — ${result.steps.filter(s => s.phase === "act").length} tool calls`);
    }
    async runPhase2Plan(migrationType, session) {
        renderer.printPhaseHeader(2, 4, "Planning migration");
        session.status = "planning";
        session.updatedAt = Date.now();
        const analysisResult = session.analysisResult ?? this.workingMemory.get("analysisResult");
        const result = await this.planner.run({
            task: `Create a migration plan for ${migrationType}`,
            context: { analysisResult, migrationType },
        });
        if (!result.success) {
            throw new Error(`Planning failed: ${result.error}`);
        }
        const plan = this.workingMemory.get("migrationPlan");
        if (plan) {
            session.plan = plan;
            await this.longTermMemory.saveSession(session);
            renderer.printSuccess(`Plan created — ${plan.steps.length} steps`);
        }
        else {
            renderer.printWarning("No plan stored in working memory");
        }
    }
    async runPhase3Execute(sourcePath, outputPath, migrationType, session) {
        renderer.printPhaseHeader(3, 4, "Executing migration");
        session.status = "executing";
        session.updatedAt = Date.now();
        const plan = this.workingMemory.get("migrationPlan");
        if (!plan || plan.steps.length === 0) {
            renderer.printWarning("No migration steps to execute");
            return;
        }
        const steps = plan.steps.filter((s) => s.status === "pending");
        const startFrom = this.options.startFrom ?? 1;
        const maxSteps = this.options.maxSteps ?? steps.length;
        let executedCount = 0;
        for (const step of steps) {
            if (step.order < startFrom)
                continue;
            if (executedCount >= maxSteps)
                break;
            // Check dependencies
            const unmet = step.dependsOn.filter((depId) => {
                const dep = plan.steps.find((s) => s.id === depId);
                return dep && dep.status !== "completed";
            });
            if (unmet.length > 0) {
                this.logger.warn(`Skipping step ${step.order} — unmet dependencies`);
                step.status = "skipped";
                continue;
            }
            step.status = "in-progress";
            this.workingMemory.currentStep = step;
            renderer.printStepProgress(step.order, plan.steps.length, path_1.default.basename(step.filePath), "in-progress");
            const outputFilePath = this.resolveOutputPath(step.filePath, sourcePath, outputPath);
            const result = await this.executor.run({
                task: `Execute step ${step.order}: ${step.title}`,
                context: {
                    step,
                    sourcePath,
                    outputPath,
                    outputFilePath,
                    migrationType,
                },
            });
            if (result.success) {
                step.status = "completed";
                renderer.printStepProgress(step.order, plan.steps.length, path_1.default.basename(step.filePath), "done");
            }
            else {
                step.status = "failed";
                renderer.printStepProgress(step.order, plan.steps.length, path_1.default.basename(step.filePath), "failed");
                this.logger.warn(`Step ${step.order} failed: ${result.error}`);
            }
            executedCount++;
            // Checkpoint: persist session after each step
            session.plan = plan;
            session.updatedAt = Date.now();
            await this.longTermMemory.saveSession(session);
        }
        const completed = plan.steps.filter((s) => s.status === "completed").length;
        renderer.printSuccess(`Executed ${completed}/${plan.steps.length} steps`);
    }
    async runPhase4Verify(sourcePath, outputPath, migrationType, session) {
        renderer.printPhaseHeader(4, 4, "Verifying migration");
        session.status = "verifying";
        session.updatedAt = Date.now();
        const plan = this.workingMemory.get("migrationPlan");
        const completedSteps = plan?.steps.filter((s) => s.status === "completed").length ?? 0;
        const totalSteps = plan?.steps.length ?? 0;
        const result = await this.verifier.run({
            task: "Verify the migration output",
            context: {
                sourcePath,
                outputPath,
                migrationType,
                completedSteps,
                totalSteps,
            },
        });
        const verificationResult = this.workingMemory.get("verificationResult");
        if (verificationResult) {
            session.verificationResult = verificationResult;
            renderer.printVerificationResult(verificationResult);
        }
        else {
            renderer.printWarning("Verification result not stored");
        }
        session.updatedAt = Date.now();
        await this.longTermMemory.saveSession(session);
    }
    resolveOutputPath(filePath, sourcePath, outputPath) {
        const relative = path_1.default.relative(sourcePath, filePath);
        return path_1.default.join(outputPath, relative);
    }
}
exports.Orchestrator = Orchestrator;
//# sourceMappingURL=orchestrator.js.map