import type { RegisteredTool, ToolContext } from "../types/tool.types";
import { readFile } from "../utils/file-system";
import { MigrationError } from "../utils/error-handler";

export const readFileTool: RegisteredTool = {
  definition: {
    name: "read_file",
    description:
      "Read the contents of a file at the given path. Returns the file content as a string.",
    input_schema: {
      type: "object" as const,
      properties: {
        filePath: {
          type: "string",
          description: "Absolute or relative path to the file to read",
        },
      },
      required: ["filePath"],
    },
  },
  handler: async (input: Record<string, unknown>, _ctx: ToolContext) => {
    const filePath = input.filePath as string;
    try {
      const content = await readFile(filePath);
      return { content, sizeBytes: Buffer.byteLength(content, "utf-8") };
    } catch (err) {
      throw new MigrationError(
        "FILE_NOT_FOUND",
        `Could not read file: ${filePath}`,
        err
      );
    }
  },
};

export const logObservationTool: RegisteredTool = {
  definition: {
    name: "log_observation",
    description:
      "Persist a named observation or finding into working memory for other agents to access.",
    input_schema: {
      type: "object" as const,
      properties: {
        key: {
          type: "string",
          description: "Unique key under which to store the observation",
        },
        value: {
          type: "object" as const,
          description: "The structured observation data",
        },
      },
      required: ["key", "value"],
    },
  },
  handler: async (input: Record<string, unknown>, ctx: ToolContext) => {
    const key = input.key as string;
    const value = input.value;
    ctx.workingMemory.set(key, value);
    ctx.logger.debug(`Observation stored: ${key}`);
    return { stored: true, key };
  },
};
