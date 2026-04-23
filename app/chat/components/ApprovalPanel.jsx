"use client";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Check, X } from "lucide-react";

export default function ApprovalPanel({ approvalData, onApprove, onReject }) {
  if (!approvalData) return null;

  const toolCall = approvalData.tool_calls?.[0];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 50, scale: 0.9 }}
        className="fixed bottom-24 max-w-lg w-full left-1/2 -translate-x-1/2 md:max-w-xl z-50 px-4 lg:left-[calc(50%-10rem)] lg:translate-x-[-12rem]"
      >
        <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-5 shadow-2xl shadow-amber-900/20 backdrop-blur-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-amber-500" />
          
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
               <AlertTriangle className="text-amber-500 w-5 h-5" />
            </div>
            
            <div className="flex-1">
              <h3 className="text-slate-100 font-semibold mb-1">Action Approval Required</h3>
              <p className="text-sm text-slate-400 mb-4 leading-relaxed">
                The agent wants to execute <span className="text-amber-400 font-mono text-xs bg-amber-500/10 px-1 py-0.5 rounded">{toolCall?.name}</span>. Do you approve?
              </p>
              
              {toolCall?.args && (
                <div className="bg-black/50 p-3 rounded-lg border border-white/5 mb-4 max-h-32 overflow-y-auto">
                    <pre className="text-xs font-mono text-amber-200/80 whitespace-pre-wrap">
                      {JSON.stringify(toolCall.args, null, 2)}
                    </pre>
                </div>
              )}
              
              <div className="flex items-center gap-3">
                 <button
                   onClick={onApprove}
                   className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-xl flex items-center justify-center gap-2 transition-colors font-medium text-sm"
                 >
                    <Check size={16} /> Approve
                 </button>
                 <button
                   onClick={onReject}
                   className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-2 rounded-xl flex items-center justify-center gap-2 border border-slate-700 transition-colors font-medium text-sm"
                 >
                    <X size={16} /> Reject
                 </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
