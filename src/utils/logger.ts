const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const BLUE = "\x1b[34m";
const CYAN = "\x1b[36m";
const GRAY = "\x1b[90m";

export type LogLevel = "debug" | "info" | "warn" | "error";

export class Logger {
  private level: LogLevel;
  private verbose: boolean;

  constructor(level: LogLevel = "info", verbose = false) {
    this.level = level;
    this.verbose = verbose;
  }

  private shouldLog(level: LogLevel): boolean {
    const order: LogLevel[] = ["debug", "info", "warn", "error"];
    return order.indexOf(level) >= order.indexOf(this.level);
  }

  private timestamp(): string {
    return `${GRAY}${new Date().toISOString()}${RESET}`;
  }

  debug(msg: string, ...args: unknown[]): void {
    if (!this.shouldLog("debug") && !this.verbose) return;
    console.log(`${DIM}[DBG]${RESET} ${this.timestamp()} ${msg}`, ...args);
  }

  info(msg: string, ...args: unknown[]): void {
    if (!this.shouldLog("info")) return;
    console.log(`${BLUE}[INF]${RESET} ${this.timestamp()} ${msg}`, ...args);
  }

  success(msg: string, ...args: unknown[]): void {
    console.log(`${GREEN}  ✓${RESET} ${msg}`, ...args);
  }

  warn(msg: string, ...args: unknown[]): void {
    if (!this.shouldLog("warn")) return;
    console.warn(`${YELLOW}[WRN]${RESET} ${this.timestamp()} ${msg}`, ...args);
  }

  error(msg: string, ...args: unknown[]): void {
    if (!this.shouldLog("error")) return;
    console.error(`${RED}[ERR]${RESET} ${this.timestamp()} ${msg}`, ...args);
  }

  step(msg: string): void {
    console.log(`${CYAN}  →${RESET} ${msg}`);
  }

  section(title: string): void {
    console.log(`\n${BOLD}${title}${RESET}`);
  }

  reactStep(phase: string, content: string): void {
    if (!this.verbose) return;
    const colors: Record<string, string> = {
      observe: CYAN,
      think: YELLOW,
      act: GREEN,
    };
    const color = colors[phase] ?? GRAY;
    const truncated =
      content.length > 200 ? content.slice(0, 200) + "..." : content;
    console.log(`  ${color}[${phase.toUpperCase()}]${RESET} ${DIM}${truncated}${RESET}`);
  }
}

export const defaultLogger = new Logger("info", false);
