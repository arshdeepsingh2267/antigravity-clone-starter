import fs from "fs";
import { tool } from "@langchain/core/tools";

export const listDir = tool(
  async ({ path = "." }) => {
    try {
      const files = fs.readdirSync(path, { withFileTypes: true });
      if (files.length === 0) return "Directory is empty.";
      
      return files
        .map((f) => `${f.isDirectory() ? "[DIR]" : "[FILE]"} ${f.name}`)
        .join("\n");
    } catch (e) {
      return `Error listing directory: ${e.message}`;
    }
  },
  {
    name: "list_dir",
    description: "List the contents of a directory. Use this to explore the project structure and find files to read.",
    schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The path to the directory to list (defaults to current directory '.')",
        },
      },
    },
  }
);
