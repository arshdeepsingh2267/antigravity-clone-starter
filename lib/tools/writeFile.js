import fs from "fs";
import pathModule from "path";
import { tool } from "@langchain/core/tools";

export const writeFile = tool(
  async ({ path, content }) => {
    try {
      // Ensure directory exists
      const dir = pathModule.dirname(path);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(path, content, "utf-8");
      return `Successfully wrote content to ${path}`;
    } catch (e) {
      return `Error writing file: ${e.message}`;
    }
  },
  {
    name: "write_file",
    description: "Write content to a file. Overwrites the file if it exists. Will create necessary directories.",
    schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The path to the file to write to",
        },
        content: {
          type: "string",
          description: "The text content to write into the file",
        },
      },
      required: ["path", "content"],
    },
  }
);
