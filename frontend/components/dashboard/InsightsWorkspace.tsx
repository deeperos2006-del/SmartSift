"use client"

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, BarChart3, Sparkles, Target, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { readSessionValue, writeSessionValue } from "./session";

export default function InsightsWorkspace() {
  const [stats, setStats] = useState({ total_processed: 0, human_review_count: 0, auto_resolved: 0, critical_count: 0, growth_rate: "..." });
  
  const [strategyData, setStrategyData] = useState<{
    top_issues: { issue: string; count: number; severity: string }[];
    remediation_plan: string;
  } | null>(null);
  
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const statsRes = await apiFetch("/stats");
      if (statsRes.ok) setStats(await statsRes.json());
      
      const reportRes = await apiFetch("/generate-report");
      if (reportRes.ok) {
        const json = await reportRes.json();
        if (json.report && json.report.top_issues && Array.isArray(json.report.top_issues)) {
            setStrategyData(json.report);
            setStatusMsg("Updated");
            setTimeout(() => setStatusMsg(null), 3000);
        } else {
            setStatusMsg("AI Busy - Retaining Data");
            setTimeout(() => setStatusMsg(null), 3000);
        }
      }
    } catch {
      setStatusMsg("Connection Failed");
      setTimeout(() => setStatusMsg(null), 3000);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const savedStats = readSessionValue<typeof stats | null>("strat_stats", null);
      const savedReport = readSessionValue<typeof strategyData>("strat_report", null);
      if (savedStats) setStats(savedStats);
      if (savedReport) setStrategyData(savedReport);
      setStorageReady(true);
      if (!savedReport) void fetchData();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [fetchData]);

  useEffect(() => {
    if (!storageReady) return;
    writeSessionValue("strat_report", strategyData);
    writeSessionValue("strat_stats", stats);
  }, [storageReady, strategyData, stats]);

  const getSeverityColor = (sev: string) => {
    const s = (sev || "").toLowerCase();
    if (s.includes("high")) return "bg-red-500";
    if (s.includes("medium")) return "bg-orange-500";
    return "bg-blue-500";
  };

  const cleanText = (text: string) => {
    if (!text) return "";
    return text.replace(/\*\*/g, "").replace(/###/g, "").replace(/- /g, "• ").trim();
  };

  const maxCount = strategyData?.top_issues.reduce((max, item) => Math.max(max, item.count), 0) || 1;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-6 py-12">
      <div className="max-w-6xl mx-auto">
        
        
        {statusMsg && (
            <div className="fixed top-24 right-10 z-50">
                <span className="text-xs text-zinc-400 font-mono animate-pulse bg-zinc-900/80 px-3 py-1 rounded-full border border-white/10">
                    {statusMsg}
                </span>
            </div>
        )}

        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-10">
          <div className="p-5 rounded-xl bg-zinc-900/40 border border-white/10">
            <div className="flex items-center gap-2 mb-1 text-zinc-500 text-xs font-bold uppercase tracking-wider"><BarChart3 className="w-4 h-4" /> Total Volume</div>
            <div className="text-3xl font-mono font-bold text-white">{stats.total_processed}</div>
          </div>
          
          <div className="p-5 rounded-xl bg-zinc-900/40 border border-white/10">
            <div className="flex items-center gap-2 mb-1 text-zinc-500 text-xs font-bold uppercase tracking-wider"><Zap className="w-4 h-4 text-green-400" /> Efficiency</div>
            <div className="text-3xl font-mono font-bold text-white">{stats.auto_resolved} <span className="text-sm text-zinc-500 font-sans font-normal">Auto-Resolved</span></div>
          </div>

          <div className="p-5 rounded-xl bg-zinc-900/40 border border-white/10">
            <div className="flex items-center gap-2 mb-1 text-zinc-500 text-xs font-bold uppercase tracking-wider"><AlertTriangle className="w-4 h-4 text-red-400" /> Critical Issues</div>
            <div className="text-3xl font-mono font-bold text-white text-red-400">{stats.critical_count}</div>
          </div>

          <div className="p-5 rounded-xl bg-zinc-900/40 border border-white/10">
            <div className="flex items-center gap-2 mb-1 text-zinc-500 text-xs font-bold uppercase tracking-wider"><Target className="w-4 h-4 text-purple-400" /> Issue Mentions</div>
            <div className="text-3xl font-mono font-bold text-white">
                {strategyData ? strategyData.top_issues.reduce((acc, curr) => acc + curr.count, 0) : 0}
            </div>
          </div>
        </div>

        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex flex-col h-full">
                <div className="text-center pb-3">
                    <h2 className="text-lg font-semibold text-white">Risk Radar</h2>
                </div>
                
                <div className="flex-1 p-6 rounded-xl bg-zinc-900/40 border border-white/10 flex flex-col justify-center min-h-[320px]">
                    {loading && !strategyData ? (
                        <div className="h-full flex items-center justify-center opacity-30"><BarChart3 className="w-12 h-12 animate-pulse" /></div>
                    ) : strategyData?.top_issues ? (
                        <div className="flex flex-col justify-between h-full py-2 gap-6">
                            {strategyData.top_issues.map((issue, idx) => (
                                <div key={idx} className="group">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-sm font-medium text-zinc-200">{issue.issue}</span>
                                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wide ${
                                            issue.severity === 'High' ? 'text-red-400 bg-red-400/10' : 
                                            issue.severity === 'Medium' ? 'text-orange-400 bg-orange-400/10' : 
                                            'text-blue-400 bg-blue-400/10'
                                        }`}>
                                            {issue.severity}
                                        </span>
                                    </div>
                                    <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                                        <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(issue.count / maxCount) * 100}%` }}
                                            transition={{ duration: 1, ease: "easeOut" }}
                                            className={`h-full rounded-full ${getSeverityColor(issue.severity)}`}
                                        />
                                    </div>
                                    <p className="text-xs text-zinc-500 mt-1.5 text-right">{issue.count} occurrences</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-2">
                            <p className="text-sm">No data available.</p>
                        </div>
                    )}
                </div>
            </motion.div>

            
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex flex-col h-full">
                <div className="text-center pb-3">
                    <h2 className="text-lg font-semibold text-white">Recommended Action Plan</h2>
                </div>
                
                <div className="flex-1 p-8 rounded-xl bg-zinc-900/40 border border-white/10 relative overflow-hidden min-h-[320px]">
                    {loading && !strategyData ? (
                        <div className="h-full flex items-center justify-center opacity-30"><Sparkles className="w-12 h-12 animate-spin" /></div>
                    ) : (
                        <div className="h-full flex flex-col">
                            <div className="prose prose-invert prose-sm max-w-none text-zinc-300 leading-relaxed whitespace-pre-line flex-grow">
                                {cleanText(strategyData?.remediation_plan || "No plan generated.")}
                            </div>
                            
                            
                            
                            <div className="flex justify-center mt-6">
                                <button 
                                    onClick={fetchData} 
                                    disabled={loading} 
                                    className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition-all border ${
                                        loading 
                                        ? "bg-zinc-800/50 text-zinc-500 cursor-not-allowed" 
                                        : "bg-zinc-800 border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white hover:border-white/20"
                                    }`}
                                >
                                    
                                    {loading ? "Regenerating..." : "Refresh Analysis"}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </motion.div>

        </div>
      </div>
    </div>
  )
}
