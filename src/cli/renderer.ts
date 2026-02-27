import type { MigrationSession, VerificationResult } from "../types/migration.types";
import type { SessionSummary } from "../types/memory.types";

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";

const DIVIDER = "━".repeat(52);

export function printBanner(): void {
  console.log(`\n${BOLD}[mws] Migration Workflow System v1.0.0${RESET}`);
  console.log(DIVIDER + "\n");
}

export function printSessionInfo(session: MigrationSession): void {
  console.log(`Session: ${DIM}${session.id}${RESET}`);
  console.log(`Type:    ${CYAN}${session.type}${RESET}`);
  console.log(`Source:  ${session.sourcePath}`);
  console.log(`Output:  ${session.outputPath}`);
  console.log();
}

export function printPhaseHeader(phaseNum: number, total: number, label: string): void {
  console.log(`${BOLD}[${phaseNum}/${total}] ${label}...${RESET}`);
}

export function printSuccess(msg: string): void {
  console.log(`  ${GREEN}✓${RESET} ${msg}`);
}

export function printWarning(msg: string): void {
  console.log(`  ${YELLOW}⚠${RESET} ${msg}`);
}

export function printError(msg: string): void {
  console.log(`  ${RED}✗${RESET} ${msg}`);
}

export function printStepProgress(
  current: number,
  total: number,
  label: string,
  status: "done" | "in-progress" | "failed"
): void {
  const barLen = 20;
  const filled = Math.round((current / total) * barLen);
  const bar = "=".repeat(filled) + ">".padEnd(barLen - filled, " ");

  let statusIcon: string;
  if (status === "done") statusIcon = `${GREEN}✓${RESET}`;
  else if (status === "failed") statusIcon = `${RED}✗${RESET}`;
  else statusIcon = `${CYAN}⟳${RESET}`;

  const step = String(current).padStart(String(total).length, " ");
  console.log(
    `  Step ${step}/${total}  [${bar}] ${label.padEnd(24).slice(0, 24)}  ${statusIcon}`
  );
}

export function printVerificationResult(result: VerificationResult): void {
  for (const check of result.checks) {
    if (check.passed) {
      printSuccess(`${check.name}: ${check.details}`);
    } else if (check.severity === "warning") {
      printWarning(`${check.name}: ${check.details}`);
    } else {
      printError(`${check.name}: ${check.details}`);
    }
  }
}

export function printSummary(
  status: "completed" | "failed",
  durationMs: number,
  sessionId: string
): void {
  console.log("\n" + DIVIDER);
  const dur = formatDuration(durationMs);
  if (status === "completed") {
    console.log(`${GREEN}Migration completed${RESET} in ${dur}`);
  } else {
    console.log(`${RED}Migration failed${RESET} after ${dur}`);
  }
  console.log(`Session saved: data/migrations/sessions/${sessionId}.json`);
}

export function printHistory(sessions: SessionSummary[]): void {
  if (sessions.length === 0) {
    console.log("No migration sessions found.");
    return;
  }
  console.log(`\n${BOLD}Migration History${RESET}`);
  console.log(DIVIDER);
  for (const s of sessions) {
    const statusColor = s.status === "completed" ? GREEN : s.status === "failed" ? RED : YELLOW;
    console.log(
      `  ${DIM}${s.id.slice(0, 8)}...${RESET}  ${statusColor}${s.status.padEnd(12)}${RESET}  ${s.type.padEnd(24)}  ${s.sourcePath}`
    );
  }
  console.log();
}

export function printHelp(): void {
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

function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const remaining = s % 60;
  if (m > 0) return `${m}m ${remaining}s`;
  return `${s}s`;
}

let spinnerInterval: ReturnType<typeof setInterval> | null = null;
const spinnerFrames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
let spinnerFrame = 0;

export function startSpinner(label: string): void {
  spinnerFrame = 0;
  spinnerInterval = setInterval(() => {
    process.stdout.write(
      `\r  ${CYAN}${spinnerFrames[spinnerFrame % spinnerFrames.length]}${RESET} ${label}   `
    );
    spinnerFrame++;
  }, 80);
}

export function stopSpinner(): void {
  if (spinnerInterval) {
    clearInterval(spinnerInterval);
    spinnerInterval = null;
    process.stdout.write("\r" + " ".repeat(60) + "\r");
  }
}
