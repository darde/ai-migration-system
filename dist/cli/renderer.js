"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.printBanner = printBanner;
exports.printSessionInfo = printSessionInfo;
exports.printPhaseHeader = printPhaseHeader;
exports.printSuccess = printSuccess;
exports.printWarning = printWarning;
exports.printError = printError;
exports.printStepProgress = printStepProgress;
exports.printVerificationResult = printVerificationResult;
exports.printSummary = printSummary;
exports.printHistory = printHistory;
exports.printHelp = printHelp;
exports.startSpinner = startSpinner;
exports.stopSpinner = stopSpinner;
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";
const DIVIDER = "━".repeat(52);
function printBanner() {
    console.log(`\n${BOLD}[mws] Migration Workflow System v1.0.0${RESET}`);
    console.log(DIVIDER + "\n");
}
function printSessionInfo(session) {
    console.log(`Session: ${DIM}${session.id}${RESET}`);
    console.log(`Type:    ${CYAN}${session.type}${RESET}`);
    console.log(`Source:  ${session.sourcePath}`);
    console.log(`Output:  ${session.outputPath}`);
    console.log();
}
function printPhaseHeader(phaseNum, total, label) {
    console.log(`${BOLD}[${phaseNum}/${total}] ${label}...${RESET}`);
}
function printSuccess(msg) {
    console.log(`  ${GREEN}✓${RESET} ${msg}`);
}
function printWarning(msg) {
    console.log(`  ${YELLOW}⚠${RESET} ${msg}`);
}
function printError(msg) {
    console.log(`  ${RED}✗${RESET} ${msg}`);
}
function printStepProgress(current, total, label, status) {
    const barLen = 20;
    const filled = Math.round((current / total) * barLen);
    const bar = "=".repeat(filled) + ">".padEnd(barLen - filled, " ");
    let statusIcon;
    if (status === "done")
        statusIcon = `${GREEN}✓${RESET}`;
    else if (status === "failed")
        statusIcon = `${RED}✗${RESET}`;
    else
        statusIcon = `${CYAN}⟳${RESET}`;
    const step = String(current).padStart(String(total).length, " ");
    console.log(`  Step ${step}/${total}  [${bar}] ${label.padEnd(24).slice(0, 24)}  ${statusIcon}`);
}
function printVerificationResult(result) {
    for (const check of result.checks) {
        if (check.passed) {
            printSuccess(`${check.name}: ${check.details}`);
        }
        else if (check.severity === "warning") {
            printWarning(`${check.name}: ${check.details}`);
        }
        else {
            printError(`${check.name}: ${check.details}`);
        }
    }
}
function printSummary(status, durationMs, sessionId) {
    console.log("\n" + DIVIDER);
    const dur = formatDuration(durationMs);
    if (status === "completed") {
        console.log(`${GREEN}Migration completed${RESET} in ${dur}`);
    }
    else {
        console.log(`${RED}Migration failed${RESET} after ${dur}`);
    }
    console.log(`Session saved: data/migrations/sessions/${sessionId}.json`);
}
function printHistory(sessions) {
    if (sessions.length === 0) {
        console.log("No migration sessions found.");
        return;
    }
    console.log(`\n${BOLD}Migration History${RESET}`);
    console.log(DIVIDER);
    for (const s of sessions) {
        const statusColor = s.status === "completed" ? GREEN : s.status === "failed" ? RED : YELLOW;
        console.log(`  ${DIM}${s.id.slice(0, 8)}...${RESET}  ${statusColor}${s.status.padEnd(12)}${RESET}  ${s.type.padEnd(24)}  ${s.sourcePath}`);
    }
    console.log();
}
function printHelp() {
    console.log(`
${BOLD}Usage:${RESET}
  mws <command> [options]

${BOLD}Commands:${RESET}
  migrate    Start a new migration
  status     Show status of a session
  history    List all migration sessions
  resume     Resume a paused/failed session
  help       Show this help message

${BOLD}Options for migrate:${RESET}
  --source <path>     Source directory to migrate
  --output <path>     Output directory (default: <source>-migrated)
  --type <type>       Migration type (see below)
  --dry-run           Analyze and plan only, no file writes
  --verbose           Print detailed ReAct steps
  --max-steps <n>     Limit execution to N steps
  --start-from <n>    Resume from step N

${BOLD}Supported migration types:${RESET}
  react-class-to-hooks    React class components → hooks
  commonjs-to-esm         require/module.exports → import/export
  express-to-fastify      Express.js → Fastify
  custom                  Freeform migration (describe in --type)

${BOLD}Examples:${RESET}
  mws migrate --source ./my-app --type react-class-to-hooks
  mws migrate --source ./lib --type commonjs-to-esm --dry-run
  mws history
  mws resume --session abc12345
`);
}
function formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const remaining = s % 60;
    if (m > 0)
        return `${m}m ${remaining}s`;
    return `${s}s`;
}
let spinnerInterval = null;
const spinnerFrames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
let spinnerFrame = 0;
function startSpinner(label) {
    spinnerFrame = 0;
    spinnerInterval = setInterval(() => {
        process.stdout.write(`\r  ${CYAN}${spinnerFrames[spinnerFrame % spinnerFrames.length]}${RESET} ${label}   `);
        spinnerFrame++;
    }, 80);
}
function stopSpinner() {
    if (spinnerInterval) {
        clearInterval(spinnerInterval);
        spinnerInterval = null;
        process.stdout.write("\r" + " ".repeat(60) + "\r");
    }
}
//# sourceMappingURL=renderer.js.map