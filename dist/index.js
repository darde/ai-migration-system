#!/usr/bin/env node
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
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
const parser_1 = require("./cli/parser");
const commands_1 = require("./cli/commands");
const renderer = __importStar(require("./cli/renderer"));
const working_memory_1 = require("./memory/working-memory");
const long_term_1 = require("./memory/long-term");
const orchestrator_1 = require("./agents/orchestrator");
const error_handler_1 = require("./utils/error-handler");
async function main() {
    const parsed = (0, parser_1.parseArgs)(process.argv);
    const { command, flags } = parsed;
    const longTermMemory = new long_term_1.LongTermMemory();
    switch (command) {
        case "migrate": {
            const opts = (0, commands_1.validateMigrateCommand)(flags);
            if (!process.env.ANTHROPIC_API_KEY) {
                console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
                console.error("Create a .env file from .env.example and set your key.");
                process.exit(1);
            }
            renderer.printBanner();
            const client = new sdk_1.default({ apiKey: process.env.ANTHROPIC_API_KEY });
            working_memory_1.workingMemory.reset();
            const orchestrator = new orchestrator_1.Orchestrator(client, working_memory_1.workingMemory, longTermMemory, {
                dryRun: opts.dryRun,
                verbose: opts.verbose,
                maxSteps: opts.maxSteps,
                startFrom: opts.startFrom,
            });
            // Graceful shutdown on Ctrl+C
            process.on("SIGINT", async () => {
                console.log("\n\nInterrupted — saving session state...");
                const session = working_memory_1.workingMemory.session;
                if (session) {
                    session.status = "paused";
                    session.updatedAt = Date.now();
                    await longTermMemory.saveSession(session);
                    console.log(`Session paused. Resume with: mws resume --session ${session.id}`);
                }
                process.exit(0);
            });
            await orchestrator.run(opts.sourcePath, opts.outputPath, opts.migrationType);
            break;
        }
        case "resume": {
            const opts = (0, commands_1.validateResumeCommand)(flags);
            if (!process.env.ANTHROPIC_API_KEY) {
                console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
                process.exit(1);
            }
            renderer.printBanner();
            const client = new sdk_1.default({ apiKey: process.env.ANTHROPIC_API_KEY });
            working_memory_1.workingMemory.reset();
            const orchestrator = new orchestrator_1.Orchestrator(client, working_memory_1.workingMemory, longTermMemory, { verbose: opts.verbose });
            await orchestrator.resume(opts.sessionId);
            break;
        }
        case "status": {
            const opts = (0, commands_1.validateStatusCommand)(flags);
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
    if (err instanceof error_handler_1.MigrationError) {
        console.error(`\nError [${err.code}]: ${err.message}`);
    }
    else {
        console.error(`\nError: ${(0, error_handler_1.formatError)(err)}`);
    }
    process.exit(1);
});
//# sourceMappingURL=index.js.map