"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultLogger = exports.Logger = void 0;
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const BLUE = "\x1b[34m";
const CYAN = "\x1b[36m";
const GRAY = "\x1b[90m";
class Logger {
    level;
    verbose;
    constructor(level = "info", verbose = false) {
        this.level = level;
        this.verbose = verbose;
    }
    shouldLog(level) {
        const order = ["debug", "info", "warn", "error"];
        return order.indexOf(level) >= order.indexOf(this.level);
    }
    timestamp() {
        return `${GRAY}${new Date().toISOString()}${RESET}`;
    }
    debug(msg, ...args) {
        if (!this.shouldLog("debug") && !this.verbose)
            return;
        console.log(`${DIM}[DBG]${RESET} ${this.timestamp()} ${msg}`, ...args);
    }
    info(msg, ...args) {
        if (!this.shouldLog("info"))
            return;
        console.log(`${BLUE}[INF]${RESET} ${this.timestamp()} ${msg}`, ...args);
    }
    success(msg, ...args) {
        console.log(`${GREEN}  ✓${RESET} ${msg}`, ...args);
    }
    warn(msg, ...args) {
        if (!this.shouldLog("warn"))
            return;
        console.warn(`${YELLOW}[WRN]${RESET} ${this.timestamp()} ${msg}`, ...args);
    }
    error(msg, ...args) {
        if (!this.shouldLog("error"))
            return;
        console.error(`${RED}[ERR]${RESET} ${this.timestamp()} ${msg}`, ...args);
    }
    step(msg) {
        console.log(`${CYAN}  →${RESET} ${msg}`);
    }
    section(title) {
        console.log(`\n${BOLD}${title}${RESET}`);
    }
    reactStep(phase, content) {
        if (!this.verbose)
            return;
        const colors = {
            observe: CYAN,
            think: YELLOW,
            act: GREEN,
        };
        const color = colors[phase] ?? GRAY;
        const truncated = content.length > 200 ? content.slice(0, 200) + "..." : content;
        console.log(`  ${color}[${phase.toUpperCase()}]${RESET} ${DIM}${truncated}${RESET}`);
    }
}
exports.Logger = Logger;
exports.defaultLogger = new Logger("info", false);
//# sourceMappingURL=logger.js.map