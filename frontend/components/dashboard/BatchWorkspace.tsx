"use client"

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Check, Layers, Sparkles, Trash2, Upload, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { BatchInsightsData, BatchItem, CurrentInsightsState } from "./types";

export default function BatchWorkspace() {
  const [batches, setBatches] = useState<BatchItem[]>([
    { id: 1, filename: "customer_feedback_q4.csv", status: "completed", items: 1240, processed: 1240 },
    { id: 2, filename: "survey_responses_2024.json", status: "processing", items: 856, processed: 573 },
  ])
  
  const [currentInsights, setCurrentInsights] = useState<CurrentInsightsState | null>(null)
  const [batchInsights, setBatchInsights] = useState<BatchInsightsData | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState<boolean>(false)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  useEffect(() => {
    const loadLatestBatch = async () => {
      try {
        const res = await apiFetch("/batch/latest")
        if (!res.ok) return

        const json = await res.json()
        if (!json.exists) return

        const data = json.data

        setCurrentInsights({
          filename: data.filename,
          data: data.preview
        })

        setBatchInsights(data.insights)

        setBatches(prev => [
          {
            id: Date.now(),
            filename: data.filename,
            status: data.status,
            items: data.items,
            processed: data.processed
          },
          ...prev
        ])
      } catch (e) {
        console.error("The most recent batch could not be restored.", e)
      }
    }

    loadLatestBatch()
  }, [])
  const [showHistory, setShowHistory] = useState<boolean>(false)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const handleAreaClick = () => fileInputRef.current?.click()
  
  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return
    setSelectedFile(files[0])
    setUploadSuccess(null)
    setCurrentInsights(null)
    setBatchInsights(null)
  }

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }
  const handleDragLeave = () => setIsDragging(false)
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    handleFileSelect(e.dataTransfer.files)
  }

  const handleStartAnalysis = async () => {
    if (!selectedFile) return
    
    setIsProcessing(true)
    const formData = new FormData()
    formData.append("file", selectedFile)

    try {
      const response = await apiFetch("/batch/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) throw new Error(`Upload failed: ${response.status}`)

      const result = await response.json()
      
      const newBatch: BatchItem = {
        id: result.id,
        filename: result.filename,
        status: result.status,
        items: result.items,
        processed: result.processed
      }
      setBatches(prev => [newBatch, ...prev])
      
      setCurrentInsights({
        filename: result.filename,
        data: result.preview
      })

      if (result.insights) {
        setBatchInsights(result.insights)
      }

      setUploadSuccess(`Successfully processed ${result.items.toLocaleString()} records from ${result.filename}`)
      setSelectedFile(null) 

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error"
      console.error("Batch upload failed.", error)
      setUploadSuccess(`Upload failed: ${message}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleRemoveFile = (e: React.MouseEvent) => {
    e.stopPropagation()
    setSelectedFile(null)
  }
  const totalProcessed = batches.reduce((sum, b) => sum + b.processed, 0)
  const tableData = currentInsights ? currentInsights.data : []
  const latestBatch = batches.length > 0 ? batches[0] : null;
  const autoResolvedCount = batchInsights ? batchInsights.auto_resolved : 0;
  
  let resolutionRate = "0.0";
  if (batchInsights && latestBatch && latestBatch.processed > 0) {
      resolutionRate = ((autoResolvedCount / latestBatch.processed) * 100).toFixed(1);
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-6 py-8 relative">
      <div className="max-w-screen-2xl mx-auto space-y-6">
        
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-auto lg:h-[180px]">
            
            
            <div className="lg:col-span-9 h-[180px]">
                <input type="file" ref={fileInputRef} onChange={(e) => handleFileSelect(e.target.files)} className="hidden" accept=".csv" />
                
                {!selectedFile ? (
                  <motion.div
                    onClick={handleAreaClick}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative h-full flex flex-row items-center justify-center gap-6 px-6 rounded-2xl border border-dashed transition-all cursor-pointer group ${
                      isDragging ? "border-blue-400 bg-blue-500/10" : "border-white/10 bg-zinc-900/30 hover:bg-zinc-900/50"
                    }`}
                  >
                    <div className="p-3 rounded-full bg-zinc-900 shadow-md group-hover:scale-110 transition-transform border border-white/5">
                          <Upload className="w-5 h-5 text-blue-400" />
                    </div>
                    <div className="text-left">
                        <p className="text-lg font-medium text-white">Upload Dataset</p>
                        <p className="text-sm text-zinc-500">Drag & drop or click to browse (CSV)</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative h-full flex flex-col items-center justify-center p-6 rounded-2xl border border-white/10 bg-zinc-900/50 backdrop-blur-sm"
                  >
                      <div className="w-full max-w-lg flex items-center gap-4">
                        <div className="flex-1 flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                            <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400">
                                <Layers className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{selectedFile.name}</p>
                                <p className="text-xs text-zinc-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                            </div>
                            <button onClick={handleRemoveFile} className="p-2 hover:bg-white/10 rounded-lg text-zinc-500 hover:text-red-400 transition-colors">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>

                        <button 
                            onClick={handleStartAnalysis}
                            disabled={isProcessing}
                            className={`px-6 py-3.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all whitespace-nowrap ${
                                isProcessing 
                                ? "bg-zinc-800 text-zinc-500 cursor-wait" 
                                : "bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white shadow-lg"
                            }`}
                        >
                            {isProcessing ? (
                                <>
                                    <Sparkles className="w-4 h-4 animate-spin" />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <Zap className="w-4 h-4 fill-current" />
                                    Run Analysis
                                </>
                            )}
                        </button>
                      </div>
                  </motion.div>
                )}
            </div>

            
            <div className="lg:col-span-3 flex flex-col gap-3 h-[180px]">
                
                
                <motion.div 
                    whileHover={{ scale: 1.02 }}
                    onClick={() => setShowHistory(!showHistory)}
                    className="flex-1 px-5 py-3 rounded-xl bg-zinc-900/40 backdrop-blur-xl border border-white/10 cursor-pointer hover:border-blue-500/30 transition-colors flex flex-col justify-center relative overflow-hidden"
                >
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Total Processed</span>
                        <Layers className="w-4 h-4 text-zinc-600" />
                    </div>
                    <div className="text-3xl font-mono font-bold text-white tracking-tight">
                        {(totalProcessed || 0).toLocaleString()}
                    </div>
                    
                    
                    <AnimatePresence>
                        {showHistory && (
                            <motion.div 
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-zinc-900 z-20 p-4 flex flex-col justify-center items-center text-center"
                            >
                                <p className="text-xs text-zinc-400 mb-2">Check history in dashboard</p>
                                <button onClick={(e) => { e.stopPropagation(); setShowHistory(false); }} className="text-xs bg-white/10 px-2 py-1 rounded text-white">Close</button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>

                
                <div className="flex-1 px-5 py-3 rounded-xl bg-zinc-900/40 backdrop-blur-xl border border-white/10 flex flex-col justify-center">
                    <div className="flex justify-between items-center mb-1">
                         <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Auto-Resolution</span>
                         <span className="text-[10px] text-green-400 font-medium bg-green-500/10 px-1.5 py-0.5 rounded">CPU Tier</span>
                    </div>
                    <div className="flex items-end gap-2">
                        <div className="text-3xl font-mono font-bold text-white tracking-tight">{resolutionRate}%</div>
                    </div>
                    <div className="w-full bg-white/5 rounded-full h-1 mt-2">
                        <div className="bg-green-500 h-1 rounded-full" style={{ width: `${Math.min(parseFloat(resolutionRate), 100)}%` }} />
                    </div>
                </div>
            </div>
        </div>

        
        <AnimatePresence>
            {uploadSuccess && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-xl bg-green-500/10 border border-green-500/20 p-3 flex items-center gap-3 text-green-400 text-sm"
                >
                    <Check className="w-4 h-4" />
                    <span className="font-medium">{uploadSuccess}</span>
                </motion.div>
            )}
        </AnimatePresence>

        
        {currentInsights ? (
            <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-white/10 overflow-hidden"
            >
                
                <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
                    <div className="flex items-center gap-3">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                        <h3 className="text-sm font-semibold text-white">
                            Live Analysis: <span className="text-zinc-400">{currentInsights.filename}</span>
                        </h3>
                    </div>
                    <div className="text-[10px] font-medium text-zinc-500 bg-white/5 px-2 py-1 rounded border border-white/5">
                        Showing All Records
                    </div>
                </div>

                
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/5 bg-black/20">
                                <th className="text-left py-3 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">ID</th>
                                <th className="text-left py-3 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-wider w-[50%]">Complaint Text</th>
                                <th className="text-left py-3 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Sentiment</th>
                                <th className="text-right py-3 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Tag</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {tableData.map((row, idx) => (
                                <tr key={idx} className="group hover:bg-white/[0.02] transition-colors">
                                    <td className="py-3 px-6 font-mono text-[10px] text-zinc-600">{row.id}</td>
                                    <td className="py-3 px-6 text-xs text-zinc-300">
                                        <p className="line-clamp-1 group-hover:line-clamp-none transition-all">{row.text}</p>
                                    </td>
                                    
                                    <td className="py-3 px-6">
                                        <div className="flex flex-col gap-1 w-20">
                                            <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-500">
                                                <span>{row.sentiment}</span>
                                                <span>{row.sentiment_score}%</span>
                                            </div>
                                            <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                                                <div 
                                                    className={`h-full rounded-full ${
                                                        row.sentiment === 'Negative' ? 'bg-red-500' :
                                                        row.sentiment === 'Positive' ? 'bg-green-500' : 'bg-yellow-500'
                                                    }`}
                                                    style={{ width: `${row.sentiment_score}%` }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-3 px-6 text-right">
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                                            row.tag === 'Critical' ? 'bg-red-500/5 text-red-400 border-red-500/20' :
                                            row.tag === 'Complex' ? 'bg-orange-500/5 text-orange-400 border-orange-500/20' :
                                            'bg-blue-500/5 text-blue-400 border-blue-500/20'
                                        }`}>
                                            {row.tag}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </motion.div>
        ) : (
            <div className="flex flex-col items-center justify-center py-20 text-zinc-600 border border-dashed border-white/10 rounded-2xl bg-zinc-900/20">
                <BarChart3 className="w-10 h-10 mb-3 opacity-20" />
                <p className="text-zinc-500 text-sm font-medium">Upload a CSV to generate live preview</p>
            </div>
        )}

      </div>
    </div>
  )
}
