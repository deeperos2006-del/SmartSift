"use client"

import { useEffect, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Layers, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { readSessionValue, writeSessionValue } from "./session";
import type { BackendResponse } from "./types";

export default function ComplaintWorkspace() {
  const [inputValue, setInputValue] = useState<string>("")
  const [result, setResult] = useState<BackendResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [history, setHistory] = useState<BackendResponse[]>([])
  const [sessionReady, setSessionReady] = useState<boolean>(false)
  const [requestError, setRequestError] = useState<string | null>(null)
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setInputValue(readSessionValue("dash_input", ""))
      setResult(readSessionValue<BackendResponse | null>("dash_result", null))
      setHistory(readSessionValue<BackendResponse[]>("dash_history", []))
      setSessionReady(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (!sessionReady) return
    writeSessionValue("dash_input", inputValue)
    writeSessionValue("dash_result", result)
    writeSessionValue("dash_history", history)
  }, [sessionReady, inputValue, result, history])

  const handleAnalyze = async () => {
    const complaintText = inputValue.trim()
    if (Array.from(complaintText).length < 5) {
      setRequestError("Enter at least 5 characters to analyze a complaint.")
      return
    }

    setRequestError(null)
    setIsLoading(true)
    setResult(null)

    try {
      const response = await apiFetch("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: complaintText,
          id: "req_" + Date.now().toString(),
        }),
      });

      if (!response.ok) throw new Error(`Server error: ${response.status}`);

      const data: BackendResponse = await response.json();
      setResult(data);
      setHistory(prev => [data, ...prev]);

    } catch (error) {
      console.error("Complaint analysis request failed.", error)
      setRequestError(error instanceof Error ? error.message : "Complaint analysis failed. Please try again.")
    } finally {
      setIsLoading(false);
    }
  }

  const getSentimentColor = (sentiment: string) => {
    const s = sentiment?.toLowerCase() || "";
    if (s.includes('negative')) return 'text-red-400 border-red-500/20 bg-red-500/10';
    if (s.includes('positive')) return 'text-green-400 border-green-500/20 bg-green-500/10';
    return 'text-blue-400 border-blue-500/20 bg-blue-500/10';
  }

  return (
    <div className="pt-24 px-6 min-h-screen flex flex-col items-center justify-start">
      <div className="w-full max-w-6xl space-y-12">
        
        <div className="space-y-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative group max-w-3xl mx-auto"
          >
            <textarea
              value={inputValue}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
                setInputValue(e.target.value)
                setRequestError(null)
              }}
              placeholder="Enter complaint or feedback..."
              rows={2}
              className="w-full text-4xl font-semibold bg-transparent border-none outline-none text-white placeholder:text-zinc-700 focus:placeholder:text-zinc-600 transition-colors resize-none text-center overflow-hidden"
            />
            {requestError && <p role="alert" className="mt-2 text-sm text-red-400">{requestError}</p>}
          </motion.div>

          <motion.button
            onClick={handleAnalyze}
            disabled={isLoading}
            className={`group relative px-8 py-4 rounded-xl border transition-all overflow-hidden ${
                isLoading 
                ? "bg-zinc-800 border-zinc-700 text-zinc-500 cursor-not-allowed" 
                : "bg-zinc-900/40 border-white/10 text-zinc-200 hover:text-white hover:border-white/20 hover:bg-zinc-900/60"
            }`}
          >
            <div className={`absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-cyan-500/10 transition-opacity ${isLoading ? "opacity-0" : "opacity-0 group-hover:opacity-100"}`} />
            
            <span className="relative flex items-center justify-center font-medium text-lg">
              {isLoading ? "Analyzing..." : "Analyze with AI"}
            </span>
          </motion.button>
        </div>

        
        {result && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12"
          >
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-8 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-white/10" 
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Routing Decision</span>
                  {result.routing.decision === 'Review_Queue' ? (
                      <span className="flex items-center gap-2 text-xs font-bold text-orange-400 bg-orange-400/10 px-3 py-1 rounded-full border border-orange-400/20">
                        <AlertTriangle className="w-3 h-3" />
                        Needs Review
                      </span>
                  ) : (
                      <span className="flex items-center gap-2 text-xs font-bold text-blue-400 bg-blue-400/10 px-3 py-1 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-blue-400" />
                        Active
                      </span>
                  )}
                </div>
                <p className="text-2xl font-bold text-white">
                    {result.routing.decision === 'Simple' ? "Simple (Handled by CPU)" : 
                     result.routing.decision === 'Review_Queue' ? "Flagged for Human Review" : 
                     "Complex (Deep LLM Analysis)"}
                </p> 
                <p className="text-sm text-zinc-400">{result.routing.reason}</p>
              </div>
            </motion.div>

            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="p-8 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-white/10"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">GPU Analysis</span>
                  <span className="flex items-center gap-2 text-xs font-bold text-green-400 bg-green-400/10 px-3 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-green-400" />
                    Complete
                  </span>
                </div>
                {result.analysis ? (
                    <div className="space-y-4">
                        <p className="text-lg font-medium text-zinc-200 leading-relaxed">
                            {result.analysis.summary}
                        </p>
                        {result.analysis.aspects && result.analysis.aspects.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                                {result.analysis.aspects.map((aspect, idx) => (
                                    <div key={idx} className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-xs font-medium ${getSentimentColor(aspect.sentiment)}`}>
                                        <span className="text-zinc-200">{aspect.aspect}</span>
                                        <span className="opacity-40">|</span>
                                        <span>{aspect.sentiment}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <p className="text-lg font-medium text-zinc-200 leading-relaxed">
                        {result.status}
                    </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}

        
        {history.length > 0 && (
            <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="pt-12 border-t border-white/5"
            >
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Recent Activity</h3>
                    <span className="text-xs text-zinc-600">Session History</span>
                </div>
                <div className="space-y-3">
                    {history.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="group flex items-center justify-between p-4 rounded-xl bg-zinc-900/20 border border-white/5 hover:bg-zinc-900/40 hover:border-white/10 transition-all">
                            <div className="flex items-center gap-4 overflow-hidden">
                                <div className={`p-2 rounded-lg ${
                                    item.routing.decision === 'Simple' ? 'bg-blue-500/10 text-blue-400' :
                                    item.routing.decision === 'Review_Queue' ? 'bg-orange-500/10 text-orange-400' :
                                    'bg-purple-500/10 text-purple-400'
                                }`}>
                                    {item.routing.decision === 'Simple' ? <Zap className="w-4 h-4" /> : 
                                     item.routing.decision === 'Review_Queue' ? <AlertTriangle className="w-4 h-4" /> : 
                                     <Layers className="w-4 h-4" />}
                                </div>
                                <span className="text-zinc-400 text-sm truncate max-w-md group-hover:text-zinc-200 transition-colors">
                                    {item.text}
                                </span>
                            </div>
                            <span className={`text-xs px-2.5 py-1 rounded font-medium ${
                                item.routing.decision === 'Simple' ? 'text-blue-400 bg-blue-400/10' :
                                item.routing.decision === 'Review_Queue' ? 'text-orange-400 bg-orange-400/10' :
                                'text-purple-400 bg-purple-400/10'
                            }`}>
                                {item.routing.decision === 'Review_Queue' ? 'Flagged' : item.routing.decision}
                            </span>
                        </div>
                    ))}
                </div>
            </motion.div>
        )}
      </div>
    </div>
  )
}
