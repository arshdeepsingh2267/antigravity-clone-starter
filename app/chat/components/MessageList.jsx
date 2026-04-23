"use client";
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, User, Wrench } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function MessageList({ messages }) {
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth" ref={listRef}>
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <AnimatePresence>
          {messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            const isTool = msg.role === "tool" || msg.type === "tool" || !!msg.tool_calls?.length;
            const isAssistant = msg.role === "assistant" || msg.type === "ai" || (!isUser && !isTool);
            
            // Display only if there's actual content
            const displayContent = msg.content && msg.content.trim();
            
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`flex gap-4 max-w-[85%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center shadow-lg ${isUser ? "bg-indigo-500" : isTool ? "bg-orange-500/20 text-orange-400" : "bg-[var(--surface-hover)] border border-[var(--surface-border)]"}`}>
                  {isUser ? <User size={20} className="text-white" /> : isTool ? <Wrench size={18} /> : <Bot size={20} className="text-indigo-400" />}
                </div>
                
                <div className={`flex flex-col gap-1 min-w-0 ${isUser ? "items-end" : "items-start"}`}>
                  <span className="text-xs text-slate-500 font-medium px-1">
                    {isUser ? "You" : isTool ? "Agent Tool" : "Antigravity Agent"}
                  </span>
                  <div className={`p-4 rounded-2xl break-words leading-relaxed shadow-sm
                    ${isUser 
                      ? "bg-indigo-600 text-white rounded-tr-sm" 
                      : isTool 
                        ? "glass-panel text-orange-200/90 font-mono text-sm rounded-tl-sm border-orange-500/20" 
                        : "glass-panel text-slate-200 rounded-tl-sm"
                    }`}
                  >
                    {displayContent ? (
                      <ReactMarkdown 
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                          ul: ({node, ...props}) => <ul className="list-disc ml-4 mb-2" {...props} />,
                          ol: ({node, ...props}) => <ol className="list-decimal ml-4 mb-2" {...props} />,
                          li: ({node, ...props}) => <li className="mb-1" {...props} />,
                          code: ({node, inline, ...props}) => (
                            <code className={`${inline ? "bg-black/20 px-1 py-0.5 rounded" : "block bg-black/30 p-2 rounded-lg my-2 overflow-x-auto"}`} {...props} />
                          ),
                          a: ({node, ...props}) => <a className="text-indigo-400 underline hover:text-indigo-300" target="_blank" rel="noopener noreferrer" {...props} />,
                          h1: ({node, ...props}) => <h1 className="text-xl font-bold mb-2" {...props} />,
                          h2: ({node, ...props}) => <h2 className="text-lg font-bold mb-2" {...props} />,
                          h3: ({node, ...props}) => <h3 className="text-md font-bold mb-1" {...props} />,
                        }}
                      >
                        {displayContent}
                      </ReactMarkdown>
                    ) : (
                      msg.tool_calls?.length > 0 ? `Executing Tool: ${msg.tool_calls[0].name}...` : "..."
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
