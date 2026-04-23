import { MemorySaver } from "@langchain/langgraph";

// We instantiate a global MemorySaver so we can persist state between API route calls.
// Note: In production Next.js apps, this should be mapped to a real DB like Postgres/Redis.
export const memory = new MemorySaver();
