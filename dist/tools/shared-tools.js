"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logObservationTool = exports.readFileTool = void 0;
const file_system_1 = require("../utils/file-system");
const error_handler_1 = require("../utils/error-handler");
exports.readFileTool = {
    definition: {
        name: "read_file",
        description: "Read the contents of a file at the given path. Returns the file content as a string.",
        input_schema: {
            type: "object",
            properties: {
                filePath: {
                    type: "string",
                    description: "Absolute or relative path to the file to read",
                },
            },
            required: ["filePath"],
        },
    },
    handler: async (input, _ctx) => {
        const filePath = input.filePath;
        try {
            const content = await (0, file_system_1.readFile)(filePath);
            return { content, sizeBytes: Buffer.byteLength(content, "utf-8") };
        }
        catch (err) {
            throw new error_handler_1.MigrationError("FILE_NOT_FOUND", `Could not read file: ${filePath}`, err);
        }
    },
};
exports.logObservationTool = {
    definition: {
        name: "log_observation",
        description: "Persist a named observation or finding into working memory for other agents to access.",
        input_schema: {
            type: "object",
            properties: {
                key: {
                    type: "string",
                    description: "Unique key under which to store the observation",
                },
                value: {
                    type: "object",
                    description: "The structured observation data",
                },
            },
            required: ["key", "value"],
        },
    },
    handler: async (input, ctx) => {
        const key = input.key;
        const value = input.value;
        ctx.workingMemory.set(key, value);
        ctx.logger.debug(`Observation stored: ${key}`);
        return { stored: true, key };
    },
};
//# sourceMappingURL=shared-tools.js.map