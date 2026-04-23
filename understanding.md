# Antigravity Clone — Developer Understanding Guide

A complete walkthrough of the architecture, data flow, and every module in the project. Written for developers who want to understand how this system works end-to-end before modifying it.

---

## Table of Contents

1. [What This Project Is](#1-what-this-project-is)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Core Concept: The Agent Loop](#4-core-concept-the-agent-loop)
5. [The LangGraph State Machine](#5-the-langgraph-state-machine)
6. [Layer-by-Layer Code Walkthrough](#6-layer-by-layer-code-walkthrough)
   - [LLM — `lib/llm/model.js`](#61-llm--libllmmodeljs)
   - [Tools — `lib/tools/`](#62-tools--libtools)
   - [Memory — `lib/memory/shortTerm.js`](#63-memory--libmemoryshortTermjs)
   - [Agent Node — `lib/agent/nodes/agentNode.js`](#64-agent-node--libagentnodesagentnodejs)
   - [Tool Node — `lib/agent/nodes/toolNode.js`](#65-tool-node--libagentnostoolnodejs)
   - [Routing — `lib/agent/conditions/shouldContinue.js`](#66-routing--libagentconditionsshouldcontinuejs)
   - [Graph — `lib/agent/graph.js`](#67-graph--libagentgraphjs)
   - [Utilities — `lib/utils/serializeMessages.js`](#68-utilities--libutilsserializemessagesjs)
7. [API Routes](#7-api-routes)
   - [`POST /api/agent`](#71-post-apiagent)
   - [`POST /api/resume`](#72-post-apiresume)
8. [Frontend Architecture](#8-frontend-architecture)
   - [Page — `app/chat/page.jsx`](#81-page--appchatpagejsx)
   - [Components](#82-components)
9. [Complete Request Flow: Happy Path](#9-complete-request-flow-happy-path)
10. [Complete Request Flow: Rejection Path](#10-complete-request-flow-rejection-path)
11. [Human-in-the-Loop: Deep Dive](#11-human-in-the-loop-deep-dive)
12. [Memory & Thread Identity](#12-memory--thread-identity)
13. [Why Certain Decisions Were Made](#13-why-certain-decisions-were-made)
14. [Known Limitations & Production TODOs](#14-known-limitations--production-todos)

---

## 1. What This Project Is

This is an **AI coding agent** that can autonomously read and write files on the host machine (your Mac/server), with a **human-in-the-loop approval gate** before any tool is executed.

The user interacts via a chat UI in the browser. The agent (GPT-4o) decides what actions to take, but **cannot act unilaterally** — every tool call is paused and shown to the user for approval before it runs.

Think of it as: **ChatGPT + file system access + mandatory human approval for every action**.

---

## 2. Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Framework | Next.js 16 (App Router) | Server-side API routes + React UI in one repo |
| UI | React 19 + Tailwind CSS v4 | Modern, fast |
| Animations | Framer Motion | Smooth approval panel transitions |
| Icons | Lucide React | Consistent iconography |
| LLM | OpenAI GPT-4o via `@langchain/openai` | Best tool-calling model |
| Agent Orchestration | LangGraph JS (`@langchain/langgraph`) | Stateful graph that manages the agent loop |
| LangChain Core | `@langchain/core` | Message types, tool definitions |
| Memory (checkpointer) | `MemorySaver` (in-memory) | Persists graph state between API calls per thread |

---

## 3. Project Structure

```
antigravity-clone/
│
├── app/                          # Next.js App Router
│   ├── layout.js                 # Root layout (fonts, body styles)
│   ├── page.js                   # Root route — redirects to /chat
│   ├── globals.css               # Global CSS design tokens
│   ├── api/
│   │   ├── agent/route.js        # POST /api/agent — starts a new agent run
│   │   └── resume/route.js       # POST /api/resume — resumes after approval
│   └── chat/
│       ├── page.jsx              # Main chat UI page (client component)
│       └── components/
│           ├── ChatInput.jsx     # Message input form
│           ├── MessageList.jsx   # Renders conversation messages
│           ├── ApprovalPanel.jsx # Floating approval/reject UI
│           └── StepLogger.jsx    # Side panel showing execution logs
│
├── lib/                          # All server-side agent logic
│   ├── llm/
│   │   └── model.js              # LLM instance + tool binding
│   ├── tools/
│   │   ├── index.js              # Exports all tools as an array
│   │   ├── readFile.js           # read_file tool (Node.js fs.readFileSync)
│   │   └── writeFile.js          # write_file tool (Node.js fs.writeFileSync)
│   ├── memory/
│   │   └── shortTerm.js          # MemorySaver — in-process state store
│   ├── agent/
│   │   ├── graph.js              # The LangGraph state machine definition
│   │   ├── nodes/
│   │   │   ├── agentNode.js      # Calls the LLM with current messages
│   │   │   └── toolNode.js       # Executes approved tools
│   │   └── conditions/
│   │       ├── shouldContinue.js # Routes: tools? → "tools" : → END
│   │       └── afterApproval.js  # (Unused since Option A refactor)
│   └── utils/
│       └── serializeMessages.js  # Converts LangChain message objects → plain JSON
│
├── next.config.mjs               # Next.js config (currently default)
├── package.json                  # Dependencies
└── .env                          # OPENAI_API_KEY (not committed)
```

---

## 4. Core Concept: The Agent Loop

This is a **ReAct-style agent loop** (Reason + Act):

```
User message
    ↓
[Agent thinks] — LLM receives conversation, decides: respond OR call a tool
    ↓
If plain response → done, show to user
If tool call → pause, ask user to approve
    ↓ (if approved)
[Tool runs] → result appended to messages
    ↓
[Agent thinks again] — now sees the tool result, decides next step
    ↓
... loop continues until agent gives a final text response
```

The agent keeps looping (thinking → acting → thinking) until it finishes the task or the user rejects an action.

---

## 5. The LangGraph State Machine

LangGraph models the agent as a **directed graph of nodes**. Each node is a function that receives the current state and returns a partial state update (which is merged back in).

### Graph Definition (`lib/agent/graph.js`)

```
            ┌─────────┐
START ──→   │  agent  │
            └────┬────┘
                 │ shouldContinue()
        ┌────────┴────────┐
        │                 │
   "tools"              "end"
        │                 │
        ▼                 ▼
  ┌──── PAUSE ────┐     END
  │ (interruptBefore)│
  └────────┬──────┘
           │ (user approves)
           ▼
     ┌──────────┐
     │  tools   │
     └────┬─────┘
          │
          ▼
       [back to agent]
```

### State Shape

The graph uses `MessagesAnnotation` from LangGraph, which means the state is:
```js
{
  messages: BaseMessage[]   // the full conversation history
}
```

Returning `{ messages: [newMsg] }` from any node **appends** to the array (not replaces it), because LangGraph uses a reducer that concatenates message arrays.

### The `interruptBefore` Mechanism

```js
export const app = graph.compile({
  checkpointer: memory,
  interruptBefore: ["tools"],   // ← this is the key
});
```

When the graph is about to execute the `"tools"` node, it **automatically pauses** and saves its state to the checkpointer. The `app.stream()` call returns as if the graph finished — but `app.getState(config).next` will be `["tools"]`, indicating it is suspended and waiting.

This is the idiomatic LangGraph way to implement HITL (human-in-the-loop). No custom approval node needed.

---

## 6. Layer-by-Layer Code Walkthrough

### 6.1 LLM — `lib/llm/model.js`

```js
import { ChatOpenAI } from "@langchain/openai";
import { tools } from "../tools";

export const model = new ChatOpenAI({ model: "gpt-4o", temperature: 0 });
export const llmWithTools = model.bindTools(tools);
```

- Creates a GPT-4o instance with `temperature: 0` for deterministic, consistent tool use decisions.
- `.bindTools(tools)` attaches the tool schemas to every request. The LLM uses these schemas to decide when to call `read_file` or `write_file` and with what arguments.
- `llmWithTools` is what the agent node uses — it knows about the tools but doesn't execute them itself.

---

### 6.2 Tools — `lib/tools/`

Tools are defined using `@langchain/core`'s `tool()` factory. Each tool has:
- A **function** (what actually runs on the server)
- A **name** (how the LLM identifies it)
- A **description** (how the LLM decides when to use it)
- A **JSON schema** for its arguments (so the LLM formats calls correctly)

#### `readFile.js` — `read_file` tool

```js
import fs from "fs";   // ← Node.js built-in, server-only
```

Reads a file at a given path. Returns the content as a string. Returns an error string if the file doesn't exist. The LLM uses this when it needs to inspect existing code/files before taking action.

#### `writeFile.js` — `write_file` tool

```js
import fs from "fs";
import pathModule from "path";
```

Writes content to a file path. Creates parent directories automatically if they don't exist (`recursive: true`). This is the **destructive tool** — which is why it requires approval.

#### `index.js`

```js
export const tools = [readFile, writeFile];
```

Single source of truth for the tools array. Both the LLM binding (`model.js`) and the tool executor (`toolNode.js`) import from here.

> **Important:** These tools use Node.js `fs` — they only run inside Next.js API Routes (server-side). They cannot run in browser components. The approval gate prevents them from running automatically.

---

### 6.3 Memory — `lib/memory/shortTerm.js`

```js
import { MemorySaver } from "@langchain/langgraph";
export const memory = new MemorySaver();
```

`MemorySaver` is LangGraph's built-in in-memory checkpointer. It stores the full graph state (all messages, `next` queue, etc.) keyed by `{ thread_id }`.

Every `app.stream()` or `app.updateState()` call passes a `config` object:
```js
const config = { configurable: { thread_id: "some-unique-id" } };
```

This is how LangGraph knows which conversation thread to load/save.

> **Production note:** `MemorySaver` is process-bound. If the Next.js server restarts, all threads are lost. For production, replace with `PostgresSaver` or `RedisSaver` from `@langchain/langgraph-checkpoint-*` packages. The `memory` variable is a module-level singleton — this works in dev (single process) but not in serverless/edge deployments.

---

### 6.4 Agent Node — `lib/agent/nodes/agentNode.js`

```js
import { llmWithTools } from "../../llm/model";

export const agentNode = async (state) => {
  const res = await llmWithTools.invoke(state.messages);
  return { messages: [res] };
};
```

This is the "brain" of the agent. It:
1. Receives the current state (all messages so far)
2. Sends the full conversation to GPT-4o (with tool schemas attached)
3. Gets back an `AIMessage` — either with a text response OR with `tool_calls` populated
4. Returns it as `{ messages: [res] }` — LangGraph merges (appends) this into state

The LLM response determines what happens next via `shouldContinue()`.

---

### 6.5 Tool Node — `lib/agent/nodes/toolNode.js`

```js
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { tools } from "../../tools";

export const toolNode = new ToolNode(tools);
```

`ToolNode` is a prebuilt LangGraph utility. It:
1. Reads the last `AIMessage` in state
2. Finds all `tool_calls` on it
3. For each tool call, looks up the tool by name in the `tools` array and invokes it
4. Returns a `ToolMessage` for each result, appended to state

Multiple tools can be called in parallel by the LLM in a single turn — `ToolNode` handles this automatically.

This node **only runs after the user approves**, because of `interruptBefore: ["tools"]`.

---

### 6.6 Routing — `lib/agent/conditions/shouldContinue.js`

```js
export const shouldContinue = (state) => {
  const last = state.messages.at(-1);
  if (last.tool_calls?.length) return "tools";
  return "end";
};
```

After the agent node runs, this function inspects the last message:
- If the LLM decided to call tools (`tool_calls` array is non-empty) → route to `"tools"` (which will be intercepted by `interruptBefore`)
- Otherwise → route to `END` (the conversation turn is complete)

---

### 6.7 Graph — `lib/agent/graph.js`

```js
const graph = new StateGraph(MessagesAnnotation);

graph.addNode("agent", agentNode);
graph.addNode("tools", toolNode);
graph.setEntryPoint("agent");

graph.addConditionalEdges("agent", shouldContinue, {
  tools: "tools",
  end: END,
});

graph.addEdge("tools", "agent");  // ← after tools run, always go back to agent

export const app = graph.compile({
  checkpointer: memory,
  interruptBefore: ["tools"],
});
```

Key points:
- `graph.addEdge("tools", "agent")` — after tools execute and the results are in state, the agent always thinks again. It can call more tools or give a final response.
- `interruptBefore: ["tools"]` — the compiled graph will pause execution just before `toolNode` is invoked, every single time.
- The compiled `app` object is exported and shared across both API routes. Since it's a module singleton, it shares the same `MemorySaver` instance.

---

### 6.8 Utilities — `lib/utils/serializeMessages.js`

```js
export const serializeMessages = (messages) => {
  return messages.map((msg) => {
    if (msg._getType) {
      const type = msg._getType();
      return {
        role: type === "human" ? "user" : type === "ai" ? "assistant" : type,
        content: msg.content || "",
        tool_calls: msg.tool_calls || [],
        type: type,
      };
    }
    // Fallback for already-serialized messages
    return { role: msg.role || "assistant", content: msg.content || "", ... };
  });
};
```

LangChain message objects (like `HumanMessage`, `AIMessage`, `ToolMessage`) are class instances with methods. They cannot be sent as JSON directly. This utility converts them to plain objects for the API response.

The frontend receives these plain objects and displays them. It **does NOT send them back** to the next agent run — the checkpointer already has the full history.

---

## 7. API Routes

### 7.1 `POST /api/agent`

**Trigger:** User types a message and hits send.

**Request body:**
```json
{
  "messages": [{ "role": "user", "content": "Create a portfolio.html file" }, ...],
  "thread_id": "abc123"
}
```

**What it does:**

```
1. Extract thread_id from body → build config object
2. Take ONLY the last message from body.messages (the new user message)
   ↑ Critical: the checkpointer already has full history.
     Sending all messages would re-inject old AI/tool messages that can't be coerced.
3. new HumanMessage(lastMsg.content) → proper LangChain message instance
4. app.stream({ messages: [newMessage] }, config)
   → LangGraph loads thread state from MemorySaver
   → Appends the new message
   → Runs the agent node (LLM call)
   → shouldContinue() checks if tool_calls exist
   → If yes: graph PAUSES before tools (interruptBefore fires)
   → Stream iterator ends
5. app.getState(config)
   → if graphState.next includes "tools" → pendingApproval = true
   → Extract the last AIMessage (which has the pending tool_calls)
6. serializeMessages(graphState.values.messages)
7. Return JSON: { state: { messages }, pendingApproval, approvalData }
```

**Response:**
```json
{
  "state": { "messages": [...serialized conversation...] },
  "pendingApproval": true,
  "approvalData": { "tool_calls": [{ "name": "write_file", "args": {...}, "id": "call_abc" }], ... }
}
```

---

### 7.2 `POST /api/resume`

**Trigger:** User clicks "Approve" or "Reject" in the approval panel.

**Request body:**
```json
{
  "approved": true,
  "thread_id": "abc123"
}
```

**What it does:**

#### If APPROVED:

```
1. Verify graphState.next.includes("tools") (graph is actually paused)
2. app.stream(null, config)
   → Passing null means "resume from where you left off"
   → LangGraph continues from the interrupted point
   → toolNode runs — reads/writes actual files
   → result is a ToolMessage appended to state
   → Graph edges back to agentNode
   → Agent thinks again and gives a final text response (or calls more tools)
3. Get final state, serialize, return
```

#### If REJECTED:

```
1. Verify graph is paused at "tools"
2. Read the last AIMessage — it has the pending tool_calls
3. For EACH tool_call, create a ToolMessage:
   { tool_call_id: tc.id, content: "Tool execution rejected by user." }
4. app.updateState(config, { messages: rejectionMsgs }, "tools")
   ↑ The third argument "tools" is critical.
     It makes LangGraph attribute this state update AS IF it came from the tools node.
     The graph then proceeds to the next edge from "tools" → which is back to "agent".
5. app.stream(null, config)
   → Agent sees the rejection ToolMessages in its history
   → Responds to user explaining the action was rejected
6. Return final state
```

---

## 8. Frontend Architecture

### 8.1 Page — `app/chat/page.jsx`

This is a **client component** (`"use client"`). It owns all the UI state:

| State variable | Type | Purpose |
|---|---|---|
| `messages` | `Array` | The full conversation (serialized plain objects from API) |
| `logs` | `Array` | Execution log entries shown in the side panel |
| `isLoading` | `boolean` | Blocks input while agent is running |
| `pendingApproval` | `boolean` | Shows/hides the ApprovalPanel |
| `approvalData` | `Object \| null` | The AIMessage with pending tool_calls (for display) |
| `threadId` | `ref` | Random string generated once per browser session — identifies the conversation thread |

**Key functions:**

`handleSend(text)` — sends a new message:
1. Appends the user message to local `messages` state (instant display)
2. `POST /api/agent` with `[...messages, newMsg]` + `thread_id`
3. Sets `messages` to the API response (now includes AI's response)
4. If `pendingApproval` is true in the response → show ApprovalPanel

`handleResume(approved)` — called by approve/reject buttons:
1. Hides the approval panel immediately
2. `POST /api/resume` with `{ approved, thread_id }`
3. Sets `messages` to the full updated conversation
4. If there's another pending approval (agent chained multiple tools) → show panel again

---

### 8.2 Components

#### `ChatInput.jsx`
Simple controlled input + submit button. Disabled during `isLoading`. Shows a spinner while waiting. Fires `onSend(text)` on form submit. Clears itself after sending.

#### `MessageList.jsx`
Renders every message in the conversation. Determines message type from `msg.role` and `msg.type`:
- `role === "user"` → right-aligned, indigo bubble
- `type === "ai"` or `role === "assistant"` → left-aligned, glass panel with bot icon
- `type === "tool"` or `role === "tool"` → left-aligned, orange/mono style with wrench icon (shows tool result)
- If `msg.tool_calls.length > 0` and content is empty → shows "Executing Tool: {name}..." (the AI's tool-call message before a result)

Uses Framer Motion `AnimatePresence` for smooth message entry animations.

#### `ApprovalPanel.jsx`
Floating panel (fixed positioning, centered above input) that appears when `pendingApproval === true`. Shows:
- The tool name (e.g. `write_file`)
- The tool arguments as formatted JSON
- Approve (green) and Reject (grey) buttons

Uses Framer Motion for slide-up/fade animation. Only renders the first tool call in `approvalData.tool_calls[0]` — multi-tool batches show one at a time.

#### `StepLogger.jsx`
Right-side panel (hidden on mobile, `hidden lg:flex`) showing timestamped execution logs. Each log entry is rendered with HTML, where the word "Node" is highlighted in pink. Auto-scrolls to the bottom when new logs arrive.

---

## 9. Complete Request Flow: Happy Path

Here's what happens when a user says **"Create a portfolio.html file"** and approves:

```
Browser                     Next.js API               LangGraph               OpenAI / fs
──────                      ────────────               ──────────               ──────────
User types "Create..."
handleSend("Create...")
  POST /api/agent ──────→  route.js:
                            new HumanMessage(...)
                            app.stream({messages:[HM]}, config)
                                            ──────→ [agent node]
                                                         ──────→ GPT-4o
                                                         ←───── AIMessage {
                                                                 tool_calls: [
                                                                   { name: "write_file",
                                                                     args: { path: "portfolio.html",
                                                                             content: "..." } }
                                                                 ]
                                                                }
                                            ←───── shouldContinue → "tools"
                                            PAUSE (interruptBefore fires)
                            ←─────
                            getState() → next: ["tools"] → pendingApproval: true
  ←───── { pendingApproval: true, approvalData: {tool_calls:[...]}, state: {messages} }

setMessages(data.state.messages)   ← conversation updated
setPendingApproval(true)           ← approval panel appears
setApprovalData(data.approvalData) ← shows write_file args to user

User clicks "Approve"
handleResume(true)
  POST /api/resume ─────→  route.js:
                            getState() → confirms next: ["tools"]
                            app.stream(null, config) ← resume
                                            ──────→ [tools node]
                                                         ──────→ fs.writeFileSync("portfolio.html", ...)
                                                         ← "Successfully wrote content to portfolio.html"
                                            ← ToolMessage appended to state
                                            ──────→ [agent node]
                                                         ──────→ GPT-4o (sees tool result)
                                                         ←───── AIMessage {
                                                                 content: "I've created portfolio.html ..."
                                                                }
                                            ←───── shouldContinue → "end"
                                            DONE
  ←───── { pendingApproval: false, state: { messages: [...full conversation...] } }

setMessages(data.state.messages)  ← final reply shown in chat
setPendingApproval(false)         ← panel dismissed
```

---

## 10. Complete Request Flow: Rejection Path

User says **"Delete all my files"** and clicks "Reject":

```
[Same as above up through the PAUSE point]

User clicks "Reject"
handleResume(false)
  POST /api/resume ─────→  route.js:
                            approved = false
                            lastMsg = messages.at(-1)  ← the AIMessage with tool_calls
                            For each tool_call:
                              new ToolMessage({ tool_call_id: tc.id,
                                               content: "Tool execution rejected by user." })
                            app.updateState(config, { messages: [rejectionMsg] }, "tools")
                              ↑ "tools" as asNode: graph treats this as tools node output
                              ↑ Next edge from tools → agent
                            app.stream(null, config)  ← resume
                                            ──────→ [agent node]
                                                         ──────→ GPT-4o (sees rejection ToolMessage)
                                                         ←───── AIMessage {
                                                                 content: "Understood, I won't delete your files."
                                                                }
                                            ←───── shouldContinue → "end"
                            ←─────
  ←───── { pendingApproval: false, state: { messages: [...] } }

Agent's apology message rendered in chat.
```

---

## 11. Human-in-the-Loop: Deep Dive

### Why `interruptBefore` instead of a custom approval node?

The previous implementation had an `approvalNode` that called LangGraph's `interrupt()` function mid-node. This caused a conflict: the graph would pause inside the node, but when resumed, it would **re-enter** the same approval node rather than route past it. The `afterApproval` edge condition was never consulted.

`interruptBefore: ["tools"]` is the correct approach because:
1. The pause happens at the **graph level**, not inside a node
2. When `app.stream(null, config)` is called to resume, LangGraph knows to skip the interrupt and actually run the `tools` node
3. No custom state fields (`approved: boolean`) needed
4. Clean separation: approval logic lives in the API route, graph logic stays pure

### How rejection works without a real tool node run

After `app.updateState(config, messages, "tools")`, LangGraph's checkpointer records the `ToolMessage`s as if the tools node had produced them. When `app.stream(null, config)` is called, the graph sees that the `"tools"` node has already "completed" (its output is in state) and moves to the next edge — which is `tools → agent`. The agent node then sees the rejection messages in its history and responds accordingly.

---

## 12. Memory & Thread Identity

### Thread ID

The browser generates a random `thread_id` once per page load:
```js
const threadId = useRef(Math.random().toString(36).substring(7));
```

This is passed with every API request. LangGraph uses it as the key for the `MemorySaver`. As long as you don't refresh the page, all messages in a session share the same thread.

### What the checkpointer stores

For each `thread_id`, `MemorySaver` stores a snapshot of:
```
{
  values: {
    messages: [HumanMessage, AIMessage, ToolMessage, AIMessage, ...]
  },
  next: ["tools"] | []   // what node is queued next (if interrupted)
}
```

This is why `/api/agent` only needs to pass the **new** user message — the rest is already in the checkpointer. Passing the full history would duplicate it and cause coercion errors on non-human message types.

---

## 13. Why Certain Decisions Were Made

### "Only pass the new user message to app.stream()"

The frontend `handleSend` sends `[...messages, newMsg]` — the full conversation plus the new message. In `/api/agent`, we only take `body.messages.at(-1)` (the new user message) and pass `[newMessage]` to `app.stream()`.

**Reason:** LangGraph's checkpointer already has every prior message. Appending `{ messages: [newHumanMessage] }` to the graph state means LangGraph stores `[...existingMessages, newHumanMessage]`. If you passed all messages, LangGraph would store `[...existingMessages, ...allMessages, newHumanMessage]`, creating duplicates — and the old AI/ToolMessage serialized objects would fail coercion.

### "Tools run on the server, not in the browser"

All files in `lib/` are server-only modules. The `import fs from "fs"` in `readFile.js` and `writeFile.js` is Node.js's built-in file system module — it only exists in Node.js environments, not in browsers. Next.js API Routes run in Node.js on your machine. When the agent calls `write_file`, `fs.writeFileSync` runs on **your Mac's filesystem**, not in the browser sandbox.

### `temperature: 0` for the LLM

Tool-calling requires precise, structured output (valid JSON arguments matching the schema). With `temperature: 0`, the model is fully deterministic and doesn't "hallucinate" tool arguments.

---

## 14. Known Limitations & Production TODOs

| Issue | Impact | Fix |
|---|---|---|
| `MemorySaver` is in-process | Threads lost on server restart; doesn't work in serverless/edge | Replace with `PostgresSaver` or `RedisSaver` |
| `thread_id` is random per page load | Refreshing starts a new conversation | Store thread ID in `localStorage` or a session cookie |
| Only first tool call shown in ApprovalPanel | If LLM calls 2 tools in one turn, only first is displayed | Loop through `tool_calls` array in `ApprovalPanel` |
| No streaming to the browser | UI shows nothing until full agent run completes | Use `ReadableStream` / SSE and LangGraph's streaming token events |
| `afterApproval.js` is now dead code | Minor confusion | Delete the file |
| Tools have unrestricted filesystem access | Agent can read/write any path the Node process has access to | Sandbox paths to a workspace directory |
| No authentication on API routes | Anyone who can reach the server can run the agent | Add auth middleware |
| OPENAI_API_KEY in `.env` | Fine for dev; do not commit | Handled by `.gitignore` |
