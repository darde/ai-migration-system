import path from "path";
import { randomUUID } from "crypto";
import Anthropic from "@anthropic-ai/sdk";
import type { MigrationSession, MigrationStep, MigrationType } from "../types/migration.types";
import type { IWorkingMemory } from "../types/memory.types";
import type { LongTermMemory } from "../memory/long-term";
import { AnalyzerAgent } from "./analyzer";
import { PlannerAgent } from "./planner";
import { ExecutorAgent } from "./executor";
import { VerifierAgent } from "./verifier";
import { Logger } from "../utils/logger";
import { formatError } from "../utils/error-handler";
import * as renderer from "../cli/renderer";

export interface OrchestratorOptions {
  dryRun?: boolean;
  verbose?: boolean;
  maxSteps?: number;
  startFrom?: number;
}

export class Orchestrator {
  private readonly analyzer: AnalyzerAgent;
  private readonly planner: PlannerAgent;
  private readonly executor: ExecutorAgent;
  private readonly verifier: VerifierAgent;
  private readonly logger: Logger;

  constructor(
    private readonly client: Anthropic,
    private readonly workingMemory: IWorkingMemory,
    private readonly longTermMemory: LongTermMemory,
    private readonly options: OrchestratorOptions = {}
  ) {
    const agentOpts = { verbose: options.verbose ?? false };
    // The planner needs more iterations: it adds all steps in one batch call
    // but may still need several rounds for large codebases.
    const plannerOpts = { ...agentOpts, maxIterations: 30 };
    this.analyzer = new AnalyzerAgent(client, workingMemory, agentOpts);
    this.planner = new PlannerAgent(client, workingMemory, plannerOpts);
    this.executor = new ExecutorAgent(client, workingMemory, agentOpts);
    this.verifier = new VerifierAgent(client, workingMemory, agentOpts);
    this.logger = new Logger("info", options.verbose ?? false);
  }

  async run(
    sourcePath: string,
    outputPath: string,
    migrationType: string
  ): Promise<void> {
    const startTime = Date.now();

    // Create and persist the session
    const session: MigrationSession = {
      id: randomUUID(),
      type: migrationType as MigrationType,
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
      } else {
        console.log("\n  [dry-run] Skipping execution and verification.");
      }

      session.status = "completed";
      session.updatedAt = Date.now();
      await this.longTermMemory.saveSession(session);

      renderer.printSummary("completed", Date.now() - startTime, session.id);
    } catch (err) {
      session.status = "failed";
      session.updatedAt = Date.now();
      await this.longTermMemory.saveSession(session);

      renderer.printSummary("failed", Date.now() - startTime, session.id);
      this.logger.error(`Migration failed: ${formatError(err)}`);
      throw err;
    }
  }

  async resume(sessionId: string): Promise<void> {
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
    } catch (err) {
      session.status = "failed";
      session.updatedAt = Date.now();
      await this.longTermMemory.saveSession(session);
      throw err;
    }
  }

  private async runPhase1Analyze(
    sourcePath: string,
    migrationType: string,
    session: MigrationSession
  ): Promise<void> {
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
      session.analysisResult = analysisResult as MigrationSession["analysisResult"];
    }
    await this.longTermMemory.saveSession(session);

    renderer.printSuccess(`Analysis complete — ${result.steps.filter(s => s.phase === "act").length} tool calls`);
  }

  private async runPhase2Plan(
    migrationType: string,
    session: MigrationSession
  ): Promise<void> {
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

    const plan = this.workingMemory.get("migrationPlan") as MigrationSession["plan"];
    if (plan) {
      session.plan = plan;
      await this.longTermMemory.saveSession(session);
      renderer.printSuccess(`Plan created — ${plan.steps.length} steps`);
    } else {
      renderer.printWarning("No plan stored in working memory");
    }
  }

  private async runPhase3Execute(
    sourcePath: string,
    outputPath: string,
    migrationType: string,
    session: MigrationSession
  ): Promise<void> {
    renderer.printPhaseHeader(3, 4, "Executing migration");
    session.status = "executing";
    session.updatedAt = Date.now();

    const plan = this.workingMemory.get("migrationPlan") as MigrationSession["plan"];
    if (!plan || plan.steps.length === 0) {
      renderer.printWarning("No migration steps to execute");
      return;
    }

    const steps = plan.steps.filter((s) => s.status === "pending");
    const startFrom = this.options.startFrom ?? 1;
    const maxSteps = this.options.maxSteps ?? steps.length;

    let executedCount = 0;

    for (const step of steps) {
      if (step.order < startFrom) continue;
      if (executedCount >= maxSteps) break;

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
      renderer.printStepProgress(step.order, plan.steps.length, path.basename(step.filePath), "in-progress");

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
        renderer.printStepProgress(step.order, plan.steps.length, path.basename(step.filePath), "done");
      } else {
        step.status = "failed";
        renderer.printStepProgress(step.order, plan.steps.length, path.basename(step.filePath), "failed");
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

  private async runPhase4Verify(
    sourcePath: string,
    outputPath: string,
    migrationType: string,
    session: MigrationSession
  ): Promise<void> {
    renderer.printPhaseHeader(4, 4, "Verifying migration");
    session.status = "verifying";
    session.updatedAt = Date.now();

    const plan = this.workingMemory.get("migrationPlan") as MigrationSession["plan"];
    const completedSteps = plan?.steps.filter((s: MigrationStep) => s.status === "completed").length ?? 0;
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

    const verificationResult = this.workingMemory.get("verificationResult") as MigrationSession["verificationResult"];
    if (verificationResult) {
      session.verificationResult = verificationResult;
      renderer.printVerificationResult(verificationResult);
    } else {
      renderer.printWarning("Verification result not stored");
    }

    session.updatedAt = Date.now();
    await this.longTermMemory.saveSession(session);
  }

  private resolveOutputPath(
    filePath: string,
    sourcePath: string,
    outputPath: string
  ): string {
    const relative = path.relative(sourcePath, filePath);
    return path.join(outputPath, relative);
  }
}
