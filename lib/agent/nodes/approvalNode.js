import { interrupt } from "@langchain/langgraph";

export const approvalNode = async (state) => {
  return interrupt({
    message: "Approve this action?",
    data: state.messages.at(-1),
  });
};
