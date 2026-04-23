/**
 * Serialize LangChain message objects to plain JSON objects
 * Ensures proper structure for API transmission
 */
export const serializeMessages = (messages) => {
  return messages.map((msg) => {
    // Handle different message types
    if (msg._getType) {
      const type = msg._getType();
      
      return {
        role: type === "human" ? "user" : type === "ai" ? "assistant" : type,
        content: msg.content || "",
        tool_calls: msg.tool_calls || [],
        type: type,
      };
    }

    // Fallback for already serialized messages
    return {
      role: msg.role || "assistant",
      content: msg.content || "",
      tool_calls: msg.tool_calls || [],
      type: msg.type,
    };
  });
};
