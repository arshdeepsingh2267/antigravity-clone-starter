import { llmWithTools } from "../../llm/model";

export const agentNode = async (state) => {
  const res = await llmWithTools.invoke(state.messages);

  return {
    messages: [res], // Return the delta message
  };
};
