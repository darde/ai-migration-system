"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ToolRegistry = void 0;
const error_handler_1 = require("../utils/error-handler");
class ToolRegistry {
    tools = new Map();
    register(tool) {
        this.tools.set(tool.definition.name, tool);
    }
    registerAll(tools) {
        for (const tool of tools) {
            this.register(tool);
        }
    }
    getDefinitions() {
        return [...this.tools.values()].map((t) => t.definition);
    }
    async dispatch(name, input, context) {
        const registered = this.tools.get(name);
        if (!registered) {
            throw new error_handler_1.MigrationError("UNKNOWN", `Tool not found in registry: ${name}`);
        }
        try {
            return await registered.handler(input, context);
        }
        catch (err) {
            throw new error_handler_1.MigrationError("UNKNOWN", `Tool '${name}' threw an error: ${err instanceof Error ? err.message : String(err)}`, err);
        }
    }
    has(name) {
        return this.tools.has(name);
    }
    list() {
        return [...this.tools.keys()];
    }
}
exports.ToolRegistry = ToolRegistry;
//# sourceMappingURL=registry.js.map