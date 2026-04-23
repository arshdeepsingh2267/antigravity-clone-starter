import { app } from "@/lib/agent/graph";
import { HumanMessage } from "@langchain/core/messages";
import { serializeMessages } from "@/lib/utils/serializeMessages";

export async function POST(req) {
  try {
    const body = await req.json();
    const config = { configurable: { thread_id: body.thread_id || "default-thread" } };

    // The checkpointer already holds the full thread history.
    // Only pass the new user message — sending the full array would
    // re-inject old AI/tool messages that can't be coerced.
    const lastMsg = body.messages.at(-1);
    const newMessage = new HumanMessage(lastMsg.content);

    const stream = await app.stream({ messages: [newMessage] }, config);
    for await (const chunk of stream) {
      const nodeName = Object.keys(chunk)[0];
      console.log(`Node [${nodeName}] emitted data.`);
    }

    // With interruptBefore: ["tools"], the graph pauses with next === ["tools"]
    const graphState = await app.getState(config);
    const pendingApproval = graphState.next.includes("tools");

    // The last AI message holds the pending tool_calls
    const lastMessage = graphState.values.messages.at(-1);
    const approvalData = pendingApproval && lastMessage?.tool_calls
      ? lastMessage
      : null;

    const serializedMessages = serializeMessages(graphState.values.messages);

    return Response.json({
      state: { messages: serializedMessages },
      pendingApproval,
      approvalData,
    });
  } catch (error) {
    console.error("Agent Error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
