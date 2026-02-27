export type LogLevel = "debug" | "info" | "warn" | "error";
export declare class Logger {
    private level;
    private verbose;
    constructor(level?: LogLevel, verbose?: boolean);
    private shouldLog;
    private timestamp;
    debug(msg: string, ...args: unknown[]): void;
    info(msg: string, ...args: unknown[]): void;
    success(msg: string, ...args: unknown[]): void;
    warn(msg: string, ...args: unknown[]): void;
    error(msg: string, ...args: unknown[]): void;
    step(msg: string): void;
    section(title: string): void;
    reactStep(phase: string, content: string): void;
}
export declare const defaultLogger: Logger;
