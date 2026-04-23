import { ChatOpenAI } from "@langchain/openai";
import { tools } from "../tools";

export const model = new ChatOpenAI({
  model: "gpt-4o",
  temperature: 0,
});

export const llmWithTools = model.bindTools(tools);
