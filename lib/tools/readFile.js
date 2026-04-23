import fs from "fs";
import { tool } from "@langchain/core/tools";

export const readFile = tool(
  async ({ path }) => {
    try {
      return fs.readFileSync(path, "utf-8");
    } catch (e) {
      return `Error reading file: ${e.message}`;
    }
  },
  {
    name: "read_file",
    description: "Read file content from a given path. Use this to examine code or text files.",
    schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The absolute or relative path to the file to read",
        },
      },
      required: ["path"],
    },
  }
);
