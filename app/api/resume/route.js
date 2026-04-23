import { app } from "@/lib/agent/graph";
import { ToolMessage } from "@langchain/core/messages";
import { serializeMessages } from "@/lib/utils/serializeMessages";

export async function POST(req) {
  try {
    const body = await req.json();
    const config = { configurable: { thread_id: body.thread_id || "default-thread" } };

    const lastState = await app.getState(config);
    if (!lastState.next.includes("tools")) {
      return Response.json({ error: "Graph is not currently awaiting approval." }, { status: 400 });
    }

    if (!body.approved) {
      // Rejection: fabricate a ToolMessage for every pending tool_call.
      // Attributing the update to "tools" tricks LangGraph into treating
      // this as the tools node's output, so it routes back to the agent
      // without ever executing real tools.
      const lastMsg = lastState.values.messages.at(-1);
      if (lastMsg?.tool_calls?.length) {
        const rejectionMsgs = lastMsg.tool_calls.map(
          (tc) =>
            new ToolMessage({
              tool_call_id: tc.id,
              content: "Tool execution rejected by user.",
            })
        );
        await app.updateState(config, { messages: rejectionMsgs }, "tools");
      }
    }

    // Resume the graph (for approval: runs tools node; for rejection: jumps
    // straight to agent because the tools node's output is already injected)
    const resumedStream = await app.stream(null, config);
    for await (const chunk of resumedStream) {
      console.log(`Resumed stream tick:`, Object.keys(chunk)[0]);
    }

    const graphState = await app.getState(config);
    const pendingApproval = graphState.next.includes("tools");
    const approvalData = pendingApproval
      ? graphState.values.messages.at(-1)
      : null;

    const serializedMessages = serializeMessages(graphState.values.messages);

    return Response.json({
      state: { messages: serializedMessages },
      pendingApproval,
      approvalData,
    });
  } catch (error) {
    console.error("Agent Resume Error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
