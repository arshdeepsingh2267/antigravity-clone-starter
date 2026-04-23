"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Send, Loader2 } from "lucide-react";

export default function ChatInput({ onSend, isLoading }) {
  const [input, setInput] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSend(input);
    setInput("");
  };

  return (
    <motion.form 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-2 rounded-2xl flex items-center gap-2 shadow-2xl relative"
      onSubmit={handleSubmit}
    >
      <input
        type="text"
        value={input}
        disabled={isLoading}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Ask the agent to perform a task..."
        className="w-full bg-transparent border-none outline-none text-slate-200 px-4 py-3 placeholder:text-slate-500"
      />
      <button
        type="submit"
        disabled={!input.trim() || isLoading}
        className="bg-indigo-600 hover:bg-indigo-500 transition-colors disabled:bg-indigo-900 disabled:text-indigo-400 disabled:cursor-not-allowed p-3 rounded-xl flex items-center justify-center text-white mr-1 shadow-lg shadow-indigo-600/20"
      >
        {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
      </button>
    </motion.form>
  );
}
