"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseArgs = parseArgs;
function parseArgs(argv) {
    const args = argv.slice(2);
    const command = args[0] ?? "help";
    const flags = {};
    const positional = [];
    for (let i = 1; i < args.length; i++) {
        const arg = args[i];
        switch (arg) {
            case "--source":
                flags.source = args[++i];
                break;
            case "--output":
                flags.output = args[++i];
                break;
            case "--type":
                flags.type = args[++i];
                break;
            case "--session":
                flags.sessionId = args[++i];
                break;
            case "--dry-run":
                flags.dryRun = true;
                break;
            case "--verbose":
                flags.verbose = true;
                break;
            case "--max-steps":
                flags.maxSteps = parseInt(args[++i], 10);
                break;
            case "--start-from":
                flags.startFrom = parseInt(args[++i], 10);
                break;
            case "--help":
            case "-h":
                // treat as help command
                return { command: "help", flags: {}, args: [] };
            default:
                if (!arg.startsWith("--")) {
                    positional.push(arg);
                }
        }
    }
    return { command, flags, args: positional };
}
//# sourceMappingURL=parser.js.map