import { StateGraph, END, MessagesAnnotation } from "@langchain/langgraph";
import { agentNode } from "./nodes/agentNode";
import { toolNode } from "./nodes/toolNode";
import { shouldContinue } from "./conditions/shouldContinue";
import { memory } from "../memory/shortTerm";

const graph = new StateGraph(MessagesAnnotation);

graph.addNode("agent", agentNode);
graph.addNode("tools", toolNode);

graph.setEntryPoint("agent");

// agent → tools (if tool_calls) or END
graph.addConditionalEdges("agent", shouldContinue, {
  tools: "tools",
  end: END,
});

graph.addEdge("tools", "agent");

// interruptBefore: ["tools"] pauses the graph automatically before
// running any tool, enabling human-in-the-loop approval.
export const app = graph.compile({
  checkpointer: memory,
  interruptBefore: ["tools"],
});
