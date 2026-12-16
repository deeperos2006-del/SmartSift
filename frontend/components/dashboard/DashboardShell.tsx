"use client"

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Layers, Sparkles, Users } from "lucide-react";
import BatchWorkspace from "./BatchWorkspace";
import ComplaintWorkspace from "./ComplaintWorkspace";
import InsightsWorkspace from "./InsightsWorkspace";
import ReviewWorkspace from "./ReviewWorkspace";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("user-dashboard")
  
  const tabs = [
    { id: "user-dashboard", label: "User Dashboard", icon: Sparkles },
    { id: "batch", label: "Batch Processing", icon: Layers },
    { id: "annotator", label: "Annotator Workspace", icon: Users },
    { id: "strategy", label: "Strategic Insights", icon: BarChart3 },
  ]

  return (
    <div className="dark"> 
      <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-blue-500/30">
        <div className="fixed inset-0 overflow-hidden pointer-events-none"><div className="aurora-gradient" /></div>
        
        
        <header className="sticky top-0 z-50 h-16 backdrop-blur-xl bg-zinc-950/50 border-b border-white/5">
          <div className="h-full max-w-6xl mx-auto px-6 flex items-center justify-between">
            
            
            <div className="flex items-center gap-3">
                <span className="font-bold text-2xl tracking-tight bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
                  SmartSift
                </span>
            </div>

            
            <nav className="flex items-center gap-8">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id
                return (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)} className="relative flex items-center gap-2 text-sm font-medium transition-colors py-1 group">
                    <span className={`transition-colors ${isActive ? "text-white" : "text-zinc-500 group-hover:text-zinc-300"}`}>{tab.label}</span>
                    {isActive && (<motion.div layoutId="active-indicator" className="absolute -bottom-[21px] left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" transition={{ type: "spring", stiffness: 380, damping: 30 }} />)}
                  </button>
                )
              })}
            </nav>

            <div className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              Feedback operations
            </div>
          </div>
        </header>

        <main className="relative">
          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
              {activeTab === "user-dashboard" && <ComplaintWorkspace />}
              {activeTab === "batch" && <BatchWorkspace />}
              {activeTab === "annotator" && <ReviewWorkspace />}
              {activeTab === "strategy" && <InsightsWorkspace />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}