"use client";
import { useState, useRef, useEffect } from "react";
import ChatInput from "./components/ChatInput";
import MessageList from "./components/MessageList";
import StepLogger from "./components/StepLogger";
import ApprovalPanel from "./components/ApprovalPanel";
import { Bot } from "lucide-react";

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [approvalData, setApprovalData] = useState(null);
  const threadId = useRef(Math.random().toString(36).substring(7));

  const addLog = (msg) => {
    setLogs((prev) => [...prev, { time: new Date().toLocaleTimeString(), message: msg }]);
  };

  const handleSend = async (text) => {
    const newMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, newMsg]);
    setIsLoading(true);
    addLog(`User task: "${text}"`);
    
    try {
      addLog("Initializing agent run...");
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, newMsg],
          thread_id: threadId.current,
        }),
      });
      
      const data = await res.json();
      
      if (data.state && data.state.messages) {
         setMessages(data.state.messages);
      }
      
      if (data.pendingApproval) {
        addLog("Agent execution paused for Human-In-The-Loop approval.");
        setPendingApproval(true);
        setApprovalData(data.approvalData);
      } else {
        addLog("Agent run completed.");
      }
      
    } catch (err) {
      addLog(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResume = async (approved) => {
    setIsLoading(true);
    setPendingApproval(false);
    setApprovalData(null);
    addLog(`User ${approved ? "approved" : "rejected"} action.`);
    
    try {
      const res = await fetch("/api/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approved,
          thread_id: threadId.current,
        }),
      });
      
      const data = await res.json();
      
      if (data.state && data.state.messages) {
         setMessages(data.state.messages);
      }
      
      if (data.pendingApproval) {
        addLog("Agent execution paused for next component approval.");
        setPendingApproval(true);
        setApprovalData(data.approvalData);
      } else {
        addLog("Agent run completed.");
      }
    } catch (err) {
      addLog(`Error resuming: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full bg-[var(--background)] overflow-hidden">
      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col h-full relative">
        <header className="px-6 py-4 flex items-center justify-between border-b border-white/5 bg-[var(--surface)]/50 backdrop-blur-md z-20 shadow-sm">
           <div className="flex items-center gap-3">
             <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
               <Bot className="text-indigo-400 w-5 h-5" />
             </div>
             <div>
               <h1 className="text-slate-100 font-semibold tracking-tight">Antigravity Agent</h1>
               <p className="text-xs text-slate-400">Autonomous workflow ready</p>
             </div>
           </div>
        </header>
        
        <MessageList messages={messages} />
        
        <div className="p-4 bg-gradient-to-t from-[var(--background)] to-transparent pt-12 relative z-20">
          <div className="max-w-3xl mx-auto w-full">
            <ChatInput onSend={handleSend} isLoading={isLoading} />
          </div>
        </div>

        {pendingApproval && (
          <ApprovalPanel 
            approvalData={approvalData} 
            onApprove={() => handleResume(true)}
            onReject={() => handleResume(false)}
          />
        )}
      </main>

      {/* Side Logger Panel */}
      <StepLogger logs={logs} />
    </div>
  );
}
