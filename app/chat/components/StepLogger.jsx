"use client";
import { useEffect, useRef } from "react";
import { Terminal, Activity } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function StepLogger({ logs }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="w-96 border-l border-white/5 bg-[#0a0b10] flex flex-col h-full shadow-2xl relative z-10 hidden lg:flex">
      <div className="px-5 py-4 border-b border-white/5 bg-[#0a0b10]/80 backdrop-blur flex items-center justify-between sticky top-0">
        <div className="flex items-center gap-2">
          <Terminal size={18} className="text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-200 tracking-wide">Execution Logs</h2>
        </div>
        <div className="flex items-center gap-2">
           <Activity size={14} className="text-emerald-400 animate-pulse" />
           <span className="text-xs text-slate-500">Live</span>
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs max-h-full pb-10"
      >
        {logs.length === 0 && (
          <div className="text-slate-600 italic">No execution logs yet.</div>
        )}
        <AnimatePresence>
          {logs.map((log, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex gap-3 text-slate-400 break-all bg-white/[0.02] p-2 rounded border border-white/5"
            >
              <span className="text-indigo-500/50 shrink-0">[{log.time}]</span>
              <span dangerouslySetInnerHTML={{ __html: log.message.replace(/Node/g, '<span class="text-pink-400">Node</span>') }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
