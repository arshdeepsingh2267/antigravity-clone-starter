export const shouldContinue = (state) => {
  const last = state.messages.at(-1);

  if (last.tool_calls?.length) return "tools";
  return "end";
};
