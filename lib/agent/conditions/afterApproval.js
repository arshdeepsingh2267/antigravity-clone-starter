export const afterApproval = (state) => {
  // If approved is set to explicitly false/null, return back to agent or end.
  // Wait, if not approved, we want the agent to know. 
  // Let's implement basic boolean logic for state.approved
  if (state.approved) return "tools";
  return "agent";
};
