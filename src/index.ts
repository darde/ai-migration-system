#!/usr/bin/env node

import Anthropic from "@anthropic-ai/sdk";
import { parseArgs } from "./cli/parser";
import {
  validateMigrateCommand,
  validateResumeCommand,
  validateStatusCommand,
} from "./cli/commands";
import * as renderer from "./cli/renderer";
import { workingMemory } from "./memory/working-memory";
import { LongTermMemory } from "./memory/long-term";
import { Orchestrator } from "./agents/orchestrator";
import { formatError, MigrationError } from "./utils/error-handler";

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv);
  const { command, flags } = parsed;

  const longTermMemory = new LongTermMemory();

  switch (command) {
    case "migrate": {
      const opts = validateMigrateCommand(flags);

      if (!process.env.ANTHROPIC_API_KEY) {
        console.error(
          "Error: ANTHROPIC_API_KEY environment variable is not set."
        );
        console.error("Create a .env file from .env.example and set your key.");
        process.exit(1);
      }

      renderer.printBanner();

      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

      workingMemory.reset();

      const orchestrator = new Orchestrator(
        client,
        workingMemory,
        longTermMemory,
        {
          dryRun: opts.dryRun,
          verbose: opts.verbose,
          maxSteps: opts.maxSteps,
          startFrom: opts.startFrom,
        }
      );

      // Graceful shutdown on Ctrl+C
      process.on("SIGINT", async () => {
        console.log("\n\nInterrupted — saving session state...");
        const session = workingMemory.session;
        if (session) {
          session.status = "paused";
          session.updatedAt = Date.now();
          await longTermMemory.saveSession(session);
          console.log(`Session paused. Resume with: mws resume --session ${session.id}`);
        }
        process.exit(0);
      });

      await orchestrator.run(
        opts.sourcePath,
        opts.outputPath,
        opts.migrationType
      );
      break;
    }

    case "resume": {
      const opts = validateResumeCommand(flags);

      if (!process.env.ANTHROPIC_API_KEY) {
        console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
        process.exit(1);
      }

      renderer.printBanner();

      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
      workingMemory.reset();

      const orchestrator = new Orchestrator(
        client,
        workingMemory,
        longTermMemory,
        { verbose: opts.verbose }
      );

      await orchestrator.resume(opts.sessionId);
      break;
    }

    case "status": {
      const opts = validateStatusCommand(flags);
      const session = await longTermMemory.loadSession(opts.sessionId);
      if (!session) {
        console.error(`Session not found: ${opts.sessionId}`);
        process.exit(1);
      }
      renderer.printBanner();
      renderer.printSessionInfo(session);

      const plan = session.plan;
      if (plan) {
        const completed = plan.steps.filter((s) => s.status === "completed").length;
        const failed = plan.steps.filter((s) => s.status === "failed").length;
        console.log(`Plan: ${plan.steps.length} steps total`);
        console.log(`  Completed: ${completed}`);
        console.log(`  Failed:    ${failed}`);
        console.log(`  Pending:   ${plan.steps.length - completed - failed}`);
      }
      break;
    }

    case "history": {
      const sessions = await longTermMemory.listSessions();
      renderer.printHistory(sessions);
      break;
    }

    case "version": {
      console.log("mws v1.0.0");
      break;
    }

    case "help":
    default: {
      renderer.printHelp();
      break;
    }
  }
}

main().catch((err) => {
  if (err instanceof MigrationError) {
    console.error(`\nError [${err.code}]: ${err.message}`);
  } else {
    console.error(`\nError: ${formatError(err)}`);
  }
  process.exit(1);
});
