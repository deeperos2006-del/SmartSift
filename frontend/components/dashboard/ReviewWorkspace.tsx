"use client"

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Trash2, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AnnotatorItem, RawQueueItem } from "./types";

export default function ReviewWorkspace() {
  const [queue, setQueue] = useState<AnnotatorItem[]>([])
  const [remarks, setRemarks] = useState<Record<string, string>>({})
  const [labels, setLabels] = useState<Record<string, string>>({})
  
  const [sessionImpact, setSessionImpact] = useState<number>(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const handleRemarkChange = (id: string, value: string) => {
    setRemarks(prev => ({ ...prev, [id]: value }))
  }

  const handleLabelChange = (id: string, value: string) => {
    setLabels(prev => ({ ...prev, [id]: value }))
  }

  const handleDelete = async (id: string) => {
    setActionError(null)
    try {
      const response = await apiFetch(`/annotator/queue/${encodeURIComponent(id)}`, { method: "DELETE" })
      if (!response.ok) throw new Error(`Request failed (${response.status})`)
      setQueue(prev => prev.filter(item => item.id !== id))
      setRemarks(prev => Object.fromEntries(Object.entries(prev).filter(([itemId]) => itemId !== id)))
      setLabels(prev => Object.fromEntries(Object.entries(prev).filter(([itemId]) => itemId !== id)))
    } catch (error) {
      console.error(`Could not delete review item ${id}.`, error)
      setActionError("The review item could not be deleted. Please try again.")
    }
  }

  const handlePushAll = async () => {
    const completedIds = new Set<string>()
    for (const item of queue) {
      try {
        const response = await apiFetch("/annotator/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: item.id,
            text: item.text,
            corrected_label: labels[item.id] || "Validated",
            remark: remarks[item.id] || ""
          })
        })
        if (!response.ok) throw new Error(`Request failed (${response.status})`)
        completedIds.add(item.id)
      } catch (error) {
        console.error(`Could not validate review item ${item.id}.`, error)
      }
    }

    setSessionImpact(prev => prev + completedIds.size)
    setQueue(prev => prev.filter(item => !completedIds.has(item.id)))
    setRemarks(prev => Object.fromEntries(Object.entries(prev).filter(([id]) => !completedIds.has(id))))
    setLabels(prev => Object.fromEntries(Object.entries(prev).filter(([id]) => !completedIds.has(id))))
  }

  useEffect(() => {
    apiFetch("/annotator/queue")
      .then(res => res.json())
      .then((data: RawQueueItem[]) => { 
        if (Array.isArray(data)) {
          setQueue(
            data.map(row => ({
              id: row.id,
              text: row.text,
              flag: (row.reason?.toLowerCase() || "").includes("critical")
                ? "high"
                : (row.reason?.toLowerCase() || "").includes("contrast")
                ? "medium"
                : "low"
            }))
          )
        }
      })
      .catch(err => {
        console.error("The review queue could not be loaded.", err)
      })
  }, [])

  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-6 py-12 relative flex justify-center">
      <div className="w-full max-w-[85rem] space-y-8">
        {actionError && <p role="alert" className="text-center text-sm text-red-400">{actionError}</p>}

        
        <div className="flex items-center justify-center gap-12">
          <div className="flex items-center gap-4 px-6 py-3 rounded-2xl bg-zinc-900/40 border border-white/10 min-w-[200px]">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-mono font-bold text-white leading-none">
                {queue.length}
              </div>
              <div className="text-xs text-zinc-500 uppercase tracking-wider font-bold mt-1.5">
                Pending Review
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 px-6 py-3 rounded-2xl bg-zinc-900/40 border border-white/10 min-w-[200px]">
            <div className="text-right">
              <div className="text-2xl font-mono font-bold text-white leading-none">
                {sessionImpact}
              </div>
              <div className="text-xs text-zinc-500 uppercase tracking-wider font-bold mt-1.5">
                Validated
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-green-500/10 text-green-400">
              <Check className="w-5 h-5" />
            </div>
          </div>
        </div>

        
        <div className="rounded-2xl bg-zinc-900/60 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5 bg-black/20">
                <th className="px-8 py-5 text-center text-sm font-bold text-zinc-500 uppercase w-24">Flag</th>
                <th className="px-8 py-5 text-sm font-bold text-zinc-500 uppercase w-[45%]">Complaint Text</th>
                <th className="px-8 py-5 text-sm font-bold text-zinc-500 uppercase">Reviewer Remark</th>
                <th className="px-8 py-5 text-sm font-bold text-zinc-500 uppercase w-56">Correct Label</th>
                <th className="px-8 py-5 text-center text-sm font-bold text-zinc-500 uppercase w-24">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5">
              {queue.map(item => (
                <tr key={item.id} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="px-8 py-5 text-center">
                    <div className={`w-2.5 h-2.5 mx-auto rounded-full ${
                      item.flag === "high"
                        ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
                        : item.flag === "medium"
                        ? "bg-orange-500"
                        : "bg-blue-500"
                    }`} />
                  </td>

                  <td className="px-8 py-5 text-zinc-200">{item.text}</td>

                  <td className="px-8 py-5">
                    <input
                      type="text"
                      value={remarks[item.id] || ""}
                      onChange={(e) => handleRemarkChange(item.id, e.target.value)}
                      placeholder="Add note..."
                      className="w-full bg-transparent border-b border-transparent hover:border-white/10 focus:border-blue-500/50 text-sm text-zinc-200 outline-none transition-colors"
                    />
                  </td>

                  <td className="px-8 py-5">
                    
                    <select
                      value={labels[item.id] || ""}
                      onChange={(e) => handleLabelChange(item.id, e.target.value)}
                      className="w-full bg-transparent text-sm text-zinc-300 outline-none cursor-pointer"
                    >
                      <option value="" className="bg-zinc-900 text-zinc-400">Select Label</option>
                      <option value="sarcasm" className="bg-zinc-900 text-zinc-200">Sarcasm</option>
                      <option value="negative" className="bg-zinc-900 text-zinc-200">Negative</option>
                      <option value="positive" className="bg-zinc-900 text-zinc-200">Positive</option>
                      <option value="neutral" className="bg-zinc-900 text-zinc-200">Neutral</option>
                    </select>
                  </td>

                  <td className="px-8 py-5 text-center">
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}

              {queue.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-32 text-center text-zinc-500">
                    <Check className="w-10 h-10 mx-auto text-green-500 mb-4" />
                    All caught up!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        
        <AnimatePresence>
          {queue.length > 0 && (
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className="fixed bottom-10 right-10 z-50"
            >
              <button
                onClick={handlePushAll}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-lg shadow-blue-900/20 flex items-center gap-3 transition-all"
              >
                Push Verified Data
                <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-xs">
                  {queue.length}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  )
}
